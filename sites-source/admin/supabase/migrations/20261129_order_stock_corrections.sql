alter table public.store_orders add column stock_deduction_lines jsonb;

create or replace function public.deduct_fulfilled_order_stock() returns trigger
language plpgsql set search_path='' as $$
declare line record; variant record; deducted integer; ledger jsonb := '[]';
begin
 if old.stock_deducted then
  new.stock_deducted:=true;
  new.stock_deduction_lines:=old.stock_deduction_lines;
  if old.order_status='ready' and new.order_status in ('received','preparing') then
   if new.order_status<>'preparing' then raise exception 'Move Ready back to Preparing to correct stock.'; end if;
   if old.stock_deduction_lines is null then raise exception 'This Ready order predates stock undo. Check inventory manually before correcting it.'; end if;
   for line in select * from jsonb_to_recordset(old.stock_deduction_lines) as row_data(product text,variant text,quantity int) order by product,variant loop
    update public.product_colors set stock_quantity=stock_quantity+line.quantity
    where product_slug=line.product and slug=line.variant and stock_quantity is not null;
    if not found then raise exception 'A deducted variant is missing or no longer tracks stock. Review inventory first.'; end if;
   end loop;
   new.stock_deducted:=false;
   new.stock_deduction_lines:=null;
  elsif new.order_status in ('shipped','completed','cancelled') then
   new.stock_deduction_lines:=null;
  end if;
  return new;
 end if;
 if new.order_status not in ('ready','shipped','completed') then return new; end if;
 for line in
  select item->>'slug' as product,item->>'color' as color,sum((item->>'quantity')::int)::int as quantity
  from jsonb_array_elements(new.items) item group by 1,2 order by 1,2
 loop
  if (select count(*) from public.product_colors c where c.product_slug=line.product and c.name=line.color)>1
  then raise exception 'This order has an ambiguous variant. Review inventory first.'; end if;
  select c.slug,c.stock_quantity into variant from public.product_colors c
  where c.product_slug=line.product and c.name=line.color for update;
  if variant.stock_quantity is null then continue; end if;
  deducted:=least(variant.stock_quantity,line.quantity);
  if deducted>0 then
   update public.product_colors set stock_quantity=stock_quantity-deducted where product_slug=line.product and slug=variant.slug;
   ledger:=ledger||jsonb_build_array(jsonb_build_object('product',line.product,'variant',variant.slug,'quantity',deducted));
  end if;
 end loop;
 new.stock_deducted:=true;
 new.stock_deduction_lines:=case when new.order_status='ready' then ledger end;
 return new;
end $$;

create function public.save_order_stock_notice(p_order uuid,p_expected_updated_at timestamptz,p_lines int[],p_action text,p_amount int,p_expected_stock jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare target public.store_orders; v record; item jsonb; zero_stock jsonb:='[]'; notice text; changed int:=0;
begin
 if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
  raise exception 'Store admin access required.' using errcode='42501';
 end if;
 if p_action is null or p_action not in ('notice','flag','stock') or p_lines is null then raise exception 'Invalid stock action.'; end if;
 if p_action='stock' and (p_amount is null or p_amount not between 0 and 1000000)
 then raise exception 'Enter a stock amount from 0 to 1,000,000.'; end if;
 select * into target from public.store_orders where id=p_order for update;
 if not found or target.updated_at is distinct from p_expected_updated_at or target.stock_deducted
   or target.order_status not in ('received','preparing') or target.payment_status='cancelled'
 then raise exception 'This order changed or is past the editable stage. Refresh the queue.'; end if;
 if exists(select 1 from unnest(p_lines) i where i is null or i<0 or i>=jsonb_array_length(target.items))
 then raise exception 'An order item changed. Refresh the queue.'; end if;
 if p_action<>'notice' and cardinality(p_lines)=0 then raise exception 'Select at least one item.'; end if;
 select 'lines:'||string_agg(i::text,',' order by i) into notice from (select distinct unnest(p_lines) i) indices;

 if p_action<>'notice' then
  for item in
   select distinct jsonb_build_object('product',target.items->i->>'slug','color',target.items->i->>'color')
   from unnest(p_lines) i order by 1
  loop
   select c.product_slug,c.slug,c.name,c.stock_quantity into strict v from public.product_colors c
    where c.product_slug=item->>'product' and c.name=item->>'color' for update;
   if p_action='stock' then
    if p_expected_stock is null or not (p_expected_stock @> jsonb_build_array(item||jsonb_build_object('stock',v.stock_quantity))) then
     raise exception 'Inventory changed since it was shown. Refresh before setting stock.';
    end if;
    update public.product_colors set stock_quantity=p_amount where product_slug=v.product_slug and slug=v.slug;
   end if;
   if v.stock_quantity=0 then zero_stock:=zero_stock||jsonb_build_array(jsonb_build_object('slug',v.product_slug,'color',v.name)); end if;
  end loop;
  if p_action='flag' and jsonb_array_length(zero_stock)=0 then
   raise exception 'None of the selected variants has zero stock. Save the notice for this order only, or update inventory first.';
  end if;
 end if;

 update public.store_orders set unavailable_items=notice,
   payment_ready=case when notice is not null and payment_status='demo_unpaid'
    and transfer_reported_at is null and transfer_reference is null then false else payment_ready end
 where id=target.id;

 if p_action='flag' then
  with candidates as materialized (
   select o.id,o.items,o.unavailable_items from public.store_orders o
   where o.id<>target.id and o.order_status in ('received','preparing') and not o.stock_deducted
    and o.payment_status='demo_unpaid' and o.transfer_reported_at is null and o.transfer_reference is null
    and (o.unavailable_items is null or o.unavailable_items like 'lines:%')
    and exists(select 1 from jsonb_array_elements(o.items) i where zero_stock @> jsonb_build_array(jsonb_build_object('slug',i->>'slug','color',i->>'color')))
   order by o.id for update
  ), affected as (
   select o.id,'lines:'||string_agg((line.pos-1)::text,',' order by line.pos) as notice
   from candidates o cross join lateral jsonb_array_elements(o.items) with ordinality as line(item,pos)
   where zero_stock @> jsonb_build_array(jsonb_build_object('slug',line.item->>'slug','color',line.item->>'color'))
    or (line.pos-1)::text=any(string_to_array(substr(o.unavailable_items,7),','))
   group by o.id
  )
  update public.store_orders o set unavailable_items=a.notice,payment_ready=false
   from affected a where o.id=a.id and (o.unavailable_items is distinct from a.notice or o.payment_ready);
  get diagnostics changed=row_count;
 end if;
 return changed;
exception when no_data_found or too_many_rows then
 raise exception 'A selected variant is missing or ambiguous. Review inventory before running this action.';
end $$;
revoke all on function public.save_order_stock_notice(uuid,timestamptz,int[],text,int,jsonb) from public;
grant execute on function public.save_order_stock_notice(uuid,timestamptz,int[],text,int,jsonb) to authenticated;

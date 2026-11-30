create function public.flag_late_sold_out_orders(p_paid_order uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare paid public.store_orders; updated_count int;
begin
 if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
  raise exception 'Store admin access required.' using errcode='42501';
 end if;
 select * into paid from public.store_orders where id=p_paid_order for update;
 if not found or paid.payment_status not in ('transfer_verified','demo_confirmed') or paid.order_status='cancelled' then
  raise exception 'Select a confirmed paid order.';
 end if;
 with sold_out as (
  select distinct c.product_slug,c.name from jsonb_array_elements(paid.items) item
  join public.product_colors c on c.product_slug=item->>'slug' and c.name=item->>'color'
  where c.stock_quantity=0
 ), affected as (
  select o.id,'lines:'||string_agg((part.position-1)::text,',' order by part.position) as notice
  from public.store_orders o cross join lateral jsonb_array_elements(o.items) with ordinality as part(item,position)
  where o.created_at>paid.created_at and o.order_status='received' and o.payment_status='demo_unpaid' and o.transfer_reported_at is null and o.transfer_reference is null
   and (o.unavailable_items is null or o.unavailable_items like 'lines:%')
   and (exists(select 1 from sold_out s where s.product_slug=part.item->>'slug' and s.name=part.item->>'color')
      or (part.position-1)::text=any(string_to_array(substr(o.unavailable_items,7),',')))
  group by o.id
  having bool_or(exists(select 1 from sold_out s where s.product_slug=part.item->>'slug' and s.name=part.item->>'color'))
 )
 update public.store_orders o set unavailable_items=a.notice,payment_ready=false from affected a
 where o.id=a.id and o.order_status='received' and o.payment_status='demo_unpaid' and o.transfer_reported_at is null and o.transfer_reference is null
 and (o.unavailable_items is distinct from a.notice or o.payment_ready);
 get diagnostics updated_count=row_count;
 return updated_count;
end $$;
revoke all on function public.flag_late_sold_out_orders(uuid) from public;
grant execute on function public.flag_late_sold_out_orders(uuid) to authenticated;

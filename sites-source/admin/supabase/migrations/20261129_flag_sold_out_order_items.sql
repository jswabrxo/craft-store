create function public.flag_sold_out_order_items() returns integer
language plpgsql security definer set search_path='' as $$
declare updated_count int;
begin
 if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
  raise exception 'Store admin access required.' using errcode='42501';
 end if;

 with candidates as materialized (
  select o.id,o.items,o.unavailable_items
  from public.store_orders o
  where o.order_status in ('received','preparing')
    and o.payment_status <> 'cancelled' and not o.stock_deducted
    and (o.unavailable_items is null or o.unavailable_items like 'lines:%')
    and exists (
      select 1 from jsonb_array_elements(o.items) item
      join public.product_colors c on c.product_slug=item->>'slug' and c.name=item->>'color'
      where c.stock_quantity=0
    )
  order by o.id
  for update of o
 ), affected as (
  select o.id,'lines:'||string_agg((part.position-1)::text,',' order by part.position) as notice
  from candidates o cross join lateral jsonb_array_elements(o.items) with ordinality as part(item,position)
  where exists (
    select 1 from public.product_colors c
    where c.product_slug=part.item->>'slug' and c.name=part.item->>'color' and c.stock_quantity=0
  ) or (part.position-1)::text=any(string_to_array(substr(o.unavailable_items,7),','))
  group by o.id
 )
 update public.store_orders o set
  unavailable_items=a.notice,
  payment_ready=case when o.payment_status='demo_unpaid' and o.transfer_reported_at is null
     and o.transfer_reference is null then false else o.payment_ready end
 from affected a
 where o.id=a.id and (o.unavailable_items is distinct from a.notice or
   (o.payment_ready and o.payment_status='demo_unpaid' and o.transfer_reported_at is null and o.transfer_reference is null));
 get diagnostics updated_count=row_count;
 return updated_count;
end $$;
revoke all on function public.flag_sold_out_order_items() from public;
grant execute on function public.flag_sold_out_order_items() to authenticated;

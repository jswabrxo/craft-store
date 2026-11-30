alter table public.store_orders add column stock_deducted boolean not null default false;
update public.store_orders set stock_deducted=true where order_status in ('shipped','completed');
create function public.deduct_fulfilled_order_stock() returns trigger language plpgsql set search_path='' as $$
declare item record;
begin
 if old.stock_deducted then new.stock_deducted:=true; return new; end if;
 if new.order_status not in ('shipped','completed') then return new; end if;
 for item in select line->>'slug' as slug,line->>'color' as color,sum((line->>'quantity')::int) qty from jsonb_array_elements(new.items) line group by 1,2 order by 1,2 loop
   if (select count(*) from public.product_colors c where c.product_slug=item.slug and c.name=item.color)>1 then
     raise exception 'This order has an ambiguous variation. Check its inventory before shipping.';
   end if;
   update public.product_colors c set stock_quantity=greatest(0,c.stock_quantity-item.qty)::integer
   where c.product_slug=item.slug and c.name=item.color and c.stock_quantity is not null;
 end loop;
 new.stock_deducted:=true;
 return new;
end $$;
create trigger deduct_fulfilled_order_stock before update of order_status on public.store_orders
for each row execute function public.deduct_fulfilled_order_stock();
create function public.delete_all_cancelled_store_orders() returns integer language plpgsql security definer set search_path='' as $$
declare id_to_delete uuid; removed integer:=0;
begin
 if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then raise exception 'Store admin access required.' using errcode='42501'; end if;
 for id_to_delete in select id from public.store_orders where order_status='cancelled' order by id loop
   if public.delete_cancelled_store_order(id_to_delete) then removed:=removed+1; end if;
 end loop;
 return removed;
end $$;
revoke all on function public.delete_all_cancelled_store_orders() from public,anon;
grant execute on function public.delete_all_cancelled_store_orders() to authenticated;
update public.product_colors set stock_quantity=1 where product_slug='blue-hour' and slug='cobalt';
CREATE OR REPLACE FUNCTION public.lookup_sample_order(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('code',o.code,'total_centavos',o.total_centavos,'payment_status',o.payment_status,
 'order_status',o.order_status,'created_at',o.created_at,'updated_at',o.updated_at,
 'transfer_reported',o.transfer_reported_at is not null,'payment_ready',o.payment_ready,
 'payment_review',o.payment_review,'transfer_method',o.transfer_method,
 'tracking_code',case when o.order_status in ('shipped','completed') then o.tracking_code end,
 'tracking_url',case when o.order_status in ('shipped','completed') then o.tracking_url end,
 'availability_items',case when not o.payment_ready and o.order_status='received' then (select jsonb_agg(jsonb_build_object('name',line->>'name','color',line->>'color','stock',(select min(c.stock_quantity) from public.product_colors c where c.product_slug=line->>'slug' and c.name=line->>'color'))) from jsonb_array_elements(o.items) line) end,
 'qr_configured',coalesce(nullif(d.theme->>'qr-gcash','') is not null or nullif(d.theme->>'qr-maribank','') is not null,false),
 'qr_theme',case when o.payment_ready and o.order_status<>'cancelled' and o.payment_status='demo_unpaid'
 then jsonb_build_object('qr-gcash',d.theme->>'qr-gcash','qr-maribank',d.theme->>'qr-maribank') end)
 from public.store_orders o left join public.products p on p.slug=o.items->0->>'slug'
 left join public.drops d on d.slug=p.drop_slug where upper(o.code)=upper(trim(p_code));
$function$;

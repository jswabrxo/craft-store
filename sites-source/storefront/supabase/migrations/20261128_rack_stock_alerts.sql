create function public.rack_stock_alerts(p_drop text) returns table(product_slug text, variant_slug text, stock integer, over_capacity boolean)
language sql stable security definer set search_path='' as $$
with demand as (
 select line->>'slug' as slug,line->>'color' as name,sum((line->>'quantity')::int) as qty
 from public.store_orders o cross join lateral jsonb_array_elements(o.items) line
 join public.products p on p.slug=line->>'slug' and p.drop_slug=p_drop
 where o.order_status<>'cancelled' and o.payment_status<>'cancelled'
 group by 1,2
)
select c.product_slug,c.slug,c.stock_quantity,coalesce(d.qty,0)>c.stock_quantity
from public.product_colors c join public.products p on p.slug=c.product_slug
join public.drops dr on dr.slug=p.drop_slug
left join demand d on d.slug=c.product_slug and d.name=c.name
where p.drop_slug=p_drop and dr.is_published and p.status='published' and c.is_visible and c.stock_quantity is not null;
$$;
revoke all on function public.rack_stock_alerts(text) from public;
grant execute on function public.rack_stock_alerts(text) to anon,authenticated;

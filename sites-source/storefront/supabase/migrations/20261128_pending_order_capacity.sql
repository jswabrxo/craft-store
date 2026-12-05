create function public.rack_cart_capacity(p_drop text) returns table(product_slug text, variant_slug text, stock integer, available_for_cart integer)
language sql stable security definer set search_path='' as $$
with demand as (
 select line->>'slug' as slug,line->>'color' as name,sum((line->>'quantity')::int) as qty
 from public.store_orders o cross join lateral jsonb_array_elements(o.items) line
 join public.products p on p.slug=line->>'slug' and p.drop_slug=p_drop
 where o.order_status<>'cancelled' and o.payment_status<>'cancelled'
 group by 1,2
)
select c.product_slug,c.slug,c.stock_quantity,greatest(0,c.stock_quantity-coalesce(d.qty,0))::integer
from public.product_colors c join public.products p on p.slug=c.product_slug
join public.drops dr on dr.slug=p.drop_slug
left join demand d on d.slug=c.product_slug and d.name=c.name
where p.drop_slug=p_drop and dr.is_published and p.status='published' and c.is_visible and c.stock_quantity is not null;
$$;
revoke all on function public.rack_cart_capacity(text) from public;
grant execute on function public.rack_cart_capacity(text) to anon,authenticated;

create or replace function public.auto_enable_store_payment() returns trigger
language plpgsql set search_path='' as $$
declare item record; stock record; committed bigint; recent boolean;
begin
  new.payment_ready:=false;
  for item in
    select line->>'slug' as slug,line->>'color' as name,sum((line->>'quantity')::int) as qty
    from jsonb_array_elements(new.items) line group by 1,2 order by 1,2
  loop
    select c.stock_quantity,c.preorder_limit,d.theme into stock
    from public.product_colors c join public.products p on p.slug=c.product_slug
    join public.drops d on d.slug=p.drop_slug
    where c.product_slug=item.slug and c.name=item.name and c.is_visible
    for update of c;
    if not found or stock.stock_quantity is null or
      (nullif(stock.theme->>'qr-gcash','') is null and nullif(stock.theme->>'qr-maribank','') is null) then
      return new;
    end if;
    select coalesce(sum((line->>'quantity')::int) filter (where
        o.order_status in ('received','preparing','ready') and not o.stock_deducted),0),
      coalesce(bool_or(o.created_at >= statement_timestamp()-interval '1 minute'),false)
    into committed,recent
    from public.store_orders o cross join lateral jsonb_array_elements(o.items) line
    where o.order_status<>'cancelled' and o.payment_status<>'cancelled'
      and (o.order_status in ('received','preparing','ready') or o.created_at>=statement_timestamp()-interval '1 minute')
      and line->>'slug'=item.slug and line->>'color'=item.name;
    if least(stock.stock_quantity,coalesce(stock.preorder_limit,stock.stock_quantity))-committed < item.qty
       or stock.stock_quantity-committed <= 1
       or (stock.stock_quantity-committed <= 3 and recent) then return new; end if;
  end loop;
  new.payment_ready:=jsonb_array_length(new.items)>0;
  return new;
end;
$$;

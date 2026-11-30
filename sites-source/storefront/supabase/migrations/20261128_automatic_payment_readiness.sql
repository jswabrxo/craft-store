create function public.auto_enable_store_payment() returns trigger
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
        (o.payment_ready or o.payment_status='transfer_verified') and
        o.order_status in ('received','preparing','ready')),0),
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
revoke all on function public.auto_enable_store_payment() from public,anon,authenticated;
create trigger auto_enable_store_payment before insert on public.store_orders
for each row execute function public.auto_enable_store_payment();

CREATE OR REPLACE FUNCTION public.create_store_order_with_address(p_name text, p_email text, p_items jsonb, p_request_id uuid, p_contact_platform text, p_contact_handle text, p_shipping_address jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if p_shipping_address is not null and (
    jsonb_typeof(p_shipping_address) <> 'object' or
    length(p_shipping_address::text)>1200 or
    coalesce(p_shipping_address->>'country','')<>'PH' or
    coalesce(p_shipping_address->>'zip','') !~ '^[0-9]{4}$' or
    length(trim(coalesce(p_shipping_address->>'street','')))<3 or
    length(trim(coalesce(p_shipping_address->>'city','')))<2 or
    length(trim(coalesce(p_shipping_address->>'barangay','')))<2
  ) then raise exception 'Enter a complete Philippine shipping address.'; end if;
  result:=public.create_store_order(p_name,p_email,p_items,p_request_id,p_contact_platform,p_contact_handle);
  if p_shipping_address is not null then
    update public.store_orders set shipping_address=p_shipping_address
    where request_id=p_request_id and code=result->>'code' and shipping_address is null;
  end if;
  return public.lookup_sample_order(result->>'code');
end;
$function$;

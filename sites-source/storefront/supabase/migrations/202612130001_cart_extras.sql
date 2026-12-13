-- Order snapshots contain server-validated item prices and quantities.
create function public.check_cart_extras() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    with lines as (
      select p.drop_slug, lower(btrim(p.product_type)) as kind,
        (x->>'quantity')::bigint * (x->>'price_centavos')::bigint as cents,
        lower(btrim(p.product_type)) ~ '^(stickers?|button[ -]?pins?|add[ -]?ons?)$' as extra
      from jsonb_array_elements(new.items) x
      join public.products p on p.slug=x->>'slug'
    )
    select 1 from lines l join public.drops d on d.slug=l.drop_slug
    group by l.drop_slug,d.theme->>'addon-min'
    having bool_or(extra)
      and not bool_or(kind in ('bracelet','bracelets'))
      and coalesce(sum(cents) filter (where not extra),0) <
        case when (d.theme->>'addon-min') ~ '^[1-9][0-9]{0,14}$'
          then (d.theme->>'addon-min')::numeric * 100 else 'Infinity'::numeric end
  ) then
    raise exception 'This cart no longer qualifies for add-ons. Refresh and review the cart.';
  end if;
  return new;
end;
$$;
revoke all on function public.check_cart_extras() from public, anon, authenticated;
create trigger check_cart_extras before insert on public.store_orders
for each row execute function public.check_cart_extras();

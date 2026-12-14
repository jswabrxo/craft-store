-- Evaluate server-priced lines per drop. The trigger already runs before order insertion.
create or replace function public.check_cart_extras() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    with lines as (
      select p.drop_slug, lower(btrim(p.product_type)) as kind,
        (x->>'quantity')::bigint as units,
        (x->>'quantity')::bigint * (x->>'price_centavos')::bigint as cents,
        d.theme->>'addon-min' as minimum, d.theme->>'addon-bracelets' as required,
        (lower(btrim(p.product_type)) ~ '^(stickers?|button[ -]?pins?|add[ -]?ons?|ikakabit)$'
          or (coalesce(d.theme->>'addon-anik','')='required'
            and lower(btrim(p.product_type)) ~ '^anik[ -]?aniks?$')) as extra
      from jsonb_array_elements(new.items) x
      join public.products p on p.slug=x->>'slug'
      join public.drops d on d.slug=p.drop_slug
    )
    select 1 from lines
    group by drop_slug,minimum,required
    having bool_or(extra)
      and coalesce(sum(units) filter (where kind in ('bracelet','bracelets')),0) <
        case when required ~ '^[1-9][0-9]?$' then required::int else 1 end
      and coalesce(sum(cents) filter (where not extra),0) <
        case when minimum ~ '^[1-9][0-9]{0,14}$' then minimum::numeric * 100 else 'Infinity'::numeric end
  ) then
    raise exception 'This cart no longer qualifies for add-ons. Refresh and review the cart.';
  end if;
  return new;
end;
$$;
revoke all on function public.check_cart_extras() from public, anon, authenticated;

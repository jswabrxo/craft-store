-- Samples participate in the cart preview but must never create an order.
alter table public.products add column is_sample boolean not null default false;

create function public.reject_sample_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from jsonb_array_elements(new.items) line
    join public.products p on p.slug = line->>'slug'
    where p.is_sample
  ) then
    raise exception 'Remove preview samples before submitting an order.';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_sample_order() from public, anon, authenticated;
create trigger reject_sample_order before insert on public.store_orders
for each row execute function public.reject_sample_order();

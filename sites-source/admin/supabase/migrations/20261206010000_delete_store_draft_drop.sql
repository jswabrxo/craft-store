create or replace function public.delete_store_draft_drop(p_slug text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
    raise exception 'Store admin access required.' using errcode = '42501';
  end if;

  perform 1 from public.drops
  where slug = p_slug and not is_active and not is_published
  for update;
  if not found then
    raise exception 'Only an unpublished, inactive drop can be deleted.';
  end if;

  if exists (
    select 1
    from public.store_orders o
    cross join lateral jsonb_array_elements(o.items) as item
    join public.products p on p.slug = item->>'slug'
    where p.drop_slug = p_slug
  ) then
    raise exception 'This drop has order history and cannot be deleted.';
  end if;

  delete from public.product_colors where product_slug in
    (select slug from public.products where drop_slug = p_slug);
  delete from public.product_images where product_slug in
    (select slug from public.products where drop_slug = p_slug);
  delete from public.products where drop_slug = p_slug;
  delete from public.shelves where drop_slug = p_slug;
  delete from public.drops where slug = p_slug;
end;
$$;

revoke all on function public.delete_store_draft_drop(text) from public, anon;
grant execute on function public.delete_store_draft_drop(text) to authenticated;

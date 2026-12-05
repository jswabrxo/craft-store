create function public.delete_cancelled_store_order(p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
    raise exception 'Store admin access required.' using errcode='42501';
  end if;
  perform 1 from public.store_orders where id=p_id and order_status='cancelled' for update;
  if not found then return false; end if;
  delete from public.order_events where order_id=p_id;
  delete from public.store_orders where id=p_id;
  return true;
end;
$$;
revoke all on function public.delete_cancelled_store_order(uuid) from public,anon;
grant execute on function public.delete_cancelled_store_order(uuid) to authenticated;

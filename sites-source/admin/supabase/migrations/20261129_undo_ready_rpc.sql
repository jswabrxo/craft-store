create function public.undo_ready_order(p_order uuid,p_updated_at timestamptz) returns void
language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->'app_metadata'->>'role') is distinct from 'store_admin' then
  raise exception 'Store admin access required.' using errcode='42501';
 end if;
 update public.store_orders set order_status='preparing'
 where id=p_order and order_status='ready' and updated_at=p_updated_at
   and stock_deducted and stock_deduction_lines is not null;
 if not found then
  raise exception 'This Ready order changed or has no recorded deduction. Refresh the order queue and check inventory.';
 end if;
end $$;
revoke all on function public.undo_ready_order(uuid,timestamptz) from public;
grant execute on function public.undo_ready_order(uuid,timestamptz) to authenticated;

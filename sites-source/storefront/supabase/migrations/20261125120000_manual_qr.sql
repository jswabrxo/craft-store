alter table public.store_orders
  add column transfer_method text check (transfer_method in ('gcash','maribank')),
  add column transfer_reference text,
  add column transfer_reported_at timestamptz,
  drop constraint store_orders_payment_status_check,
  add constraint store_orders_payment_status_check check (
    payment_status in ('demo_unpaid','demo_confirmed','cancelled','transfer_verified')
    and (payment_status <> 'transfer_verified' or transfer_reported_at is not null)
  );
create unique index store_orders_transfer_reference_unique on public.store_orders(transfer_method,transfer_reference)
  where transfer_reference is not null;

create function public.report_store_transfer(p_code text,p_method text,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
declare ref text := upper(regexp_replace(trim(p_reference),'[[:space:]-]','','g'));
begin
  if p_method is null or p_method not in ('gcash','maribank') or ref is null or ref !~ '^[A-Z0-9]{6,40}$' then
    raise exception 'Enter a valid transfer reference.';
  end if;
  update public.store_orders o set transfer_method=p_method,transfer_reference=ref,transfer_reported_at=now()
  where upper(o.code)=upper(trim(p_code)) and o.payment_status='demo_unpaid'
    and o.order_status<>'cancelled' and o.transfer_reference is null
    and exists(select 1 from public.products p join public.drops d on d.slug=p.drop_slug
      where p.slug=o.items->0->>'slug' and d.is_published
        and coalesce(d.theme->>('qr-'||p_method),'')<>'');
  if not found and not exists(select 1 from public.store_orders o where upper(o.code)=upper(trim(p_code))
       and o.transfer_method=p_method and o.transfer_reference=ref) then
    raise exception 'This order cannot accept that payment report.';
  end if;
exception when unique_violation then
  raise exception 'This transfer reference has already been reported.';
end $$;
revoke all on function public.report_store_transfer(text,text,text) from public;
grant execute on function public.report_store_transfer(text,text,text) to anon,authenticated;

create or replace function public.lookup_sample_order(p_code text)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object('code',code,'total_centavos',total_centavos,'payment_status',payment_status,
    'order_status',order_status,'created_at',created_at,'updated_at',updated_at,'transfer_reported',transfer_reported_at is not null)
  from public.store_orders where upper(code)=upper(trim(p_code));
$$;

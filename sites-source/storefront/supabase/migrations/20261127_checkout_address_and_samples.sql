alter table public.store_orders add column if not exists shipping_address jsonb;

create function public.create_store_order_with_address(
  p_name text,p_email text,p_items jsonb,p_request_id uuid,p_contact_platform text,
  p_contact_handle text,p_shipping_address jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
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
  return result;
end;
$$;
revoke all on function public.create_store_order_with_address(text,text,jsonb,uuid,text,text,jsonb) from public;
grant execute on function public.create_store_order_with_address(text,text,jsonb,uuid,text,text,jsonb) to anon,authenticated;

create table public.store_checkout_samples (
  code uuid primary key default gen_random_uuid(),
  state text not null default 'received' check(state in ('received','payment_ready','transfer_reported','verified','payment_review','preparing','shipped','completed','cancelled')),
  created_at timestamptz not null default now(),
  transfer_amount integer
);
alter table public.store_checkout_samples enable row level security;
revoke all on public.store_checkout_samples from anon, authenticated;
grant select,update(state) on public.store_checkout_samples to authenticated;
create policy checkout_sample_admin_select on public.store_checkout_samples for select to authenticated
  using ((auth.jwt()->'app_metadata'->>'role')='store_admin');
create policy checkout_sample_admin_update on public.store_checkout_samples for update to authenticated
  using ((auth.jwt()->'app_metadata'->>'role')='store_admin')
  with check ((auth.jwt()->'app_metadata'->>'role')='store_admin');

create function public.create_checkout_sample() returns jsonb language plpgsql security definer set search_path='' as $$
declare sample public.store_checkout_samples;
begin
  perform pg_advisory_xact_lock(90119811);
  if (select count(*) from public.store_checkout_samples where created_at > now()-interval '1 hour')>=40 then
    raise exception 'Sample limit reached. Try again later.';
  end if;
  delete from public.store_checkout_samples where created_at < now()-interval '7 days';
  insert into public.store_checkout_samples default values returning * into sample;
  return to_jsonb(sample);
end;
$$;
create function public.lookup_checkout_sample(p_code uuid) returns jsonb language sql security definer set search_path='' as $$
 select to_jsonb(s) from public.store_checkout_samples s where code=p_code and created_at>=now()-interval '7 days';
$$;
create function public.report_checkout_sample(p_code uuid,p_amount integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare sample public.store_checkout_samples;
begin
  if p_amount is null or p_amount<1 or p_amount>100000000 then raise exception 'Enter a valid amount.'; end if;
  update public.store_checkout_samples
  set state=case when p_amount=32000 then 'transfer_reported' else 'payment_review' end,transfer_amount=p_amount
  where code=p_code and state in ('payment_ready','payment_review') and created_at>=now()-interval '7 days' returning * into sample;
  if not found then raise exception 'Refresh sample status before reporting a transfer.'; end if;
  return to_jsonb(sample);
end;
$$;
revoke all on function public.create_checkout_sample(),public.lookup_checkout_sample(uuid),public.report_checkout_sample(uuid,integer) from public;
grant execute on function public.create_checkout_sample(),public.lookup_checkout_sample(uuid),public.report_checkout_sample(uuid,integer) to anon,authenticated;


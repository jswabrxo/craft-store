alter table public.store_orders add column payment_ready boolean not null default false,
 add column transfer_amount_centavos integer check(transfer_amount_centavos > 0),
 add column payment_review boolean not null default false;
create table public.store_support (
 id bigint generated always as identity primary key, created_at timestamptz not null default now(),
 email text not null, category text not null, message text not null, resolved boolean not null default false
);
alter table public.store_support enable row level security;
create policy support_admin on public.store_support for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='store_admin')
 with check ((select auth.jwt()->'app_metadata'->>'role')='store_admin');
grant select,update on public.store_support to authenticated;
revoke all on public.store_support from anon;

create function public.request_store_support(p_email text,p_category text,p_message text)
returns void language plpgsql security definer set search_path='' as $$
declare address text := lower(trim(p_email));
begin
 if address is null or length(address)>254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 or p_category is null or p_category not in ('recovery','payment','question','suggestion')
 or p_message is null or length(trim(p_message)) not between 4 and 1000 then
 raise exception 'Enter a valid email and message.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(address,0));
 if (select count(*) from public.store_support where email=address and created_at>now()-interval '1 hour')>=3 then return; end if;
 insert into public.store_support(email,category,message) values(address,p_category,trim(p_message));
end $$;
revoke all on function public.request_store_support(text,text,text) from public;
grant execute on function public.request_store_support(text,text,text) to anon,authenticated;

create or replace function public.lookup_sample_order(p_code text)
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('code',o.code,'total_centavos',o.total_centavos,'payment_status',o.payment_status,
 'order_status',o.order_status,'created_at',o.created_at,'updated_at',o.updated_at,
 'transfer_reported',o.transfer_reported_at is not null,'payment_ready',o.payment_ready,
 'payment_review',o.payment_review,'transfer_method',o.transfer_method,
 'qr_theme',case when o.payment_ready and o.order_status<>'cancelled' and o.payment_status='demo_unpaid'
 then jsonb_build_object('qr-gcash',d.theme->>'qr-gcash','qr-maribank',d.theme->>'qr-maribank') end)
 from public.store_orders o left join public.products p on p.slug=o.items->0->>'slug'
 left join public.drops d on d.slug=p.drop_slug where upper(o.code)=upper(trim(p_code));
$$;

create function public.save_store_transfer(p_code text,p_method text,p_reference text,p_amount integer)
returns void language plpgsql security definer set search_path='' as $$
declare ref text := upper(regexp_replace(trim(p_reference),'[[:space:]-]','','g')); o public.store_orders;
begin
 if p_method is null or p_method not in ('gcash','maribank') or ref is null or ref !~ '^[A-Z0-9]{6,40}$'
 or p_amount is null or p_amount<=0 then raise exception 'Enter a valid amount and transfer reference.'; end if;
 select * into o from public.store_orders where upper(code)=upper(trim(p_code)) for update;
 if not found or o.payment_status<>'demo_unpaid' or o.order_status='cancelled'
 or not (o.payment_ready or o.transfer_reported_at is not null) then
 raise exception 'This order cannot accept a transfer report. Contact the shop if you already paid.'; end if;
 if not exists(select 1 from public.products p join public.drops d on d.slug=p.drop_slug
 where p.slug=o.items->0->>'slug' and coalesce(d.theme->>('qr-'||p_method),'')<>'')
 then raise exception 'This payment method is not available for your order.'; end if;
 if o.transfer_method=p_method and o.transfer_reference=ref and o.transfer_amount_centavos=p_amount then return; end if;
 if o.transfer_reported_at is not null then
 insert into public.order_events(order_id,details) values(o.id,jsonb_build_object('event','transfer corrected','previous_method',o.transfer_method,'previous_reference',o.transfer_reference,'previous_amount',o.transfer_amount_centavos));
 end if;
 update public.store_orders set transfer_method=p_method,transfer_reference=ref,transfer_amount_centavos=p_amount,
 transfer_reported_at=now(),payment_review=p_amount<>o.total_centavos where id=o.id;
exception when unique_violation then raise exception 'This reference already belongs to another order. Contact the shop before sending more money.';
end $$;
revoke all on function public.save_store_transfer(text,text,text,integer) from public;
grant execute on function public.save_store_transfer(text,text,text,integer) to anon,authenticated;
revoke all on function public.report_store_transfer(text,text,text) from anon,authenticated;

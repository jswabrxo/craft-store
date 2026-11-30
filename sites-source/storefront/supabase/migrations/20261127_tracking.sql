alter table public.store_orders add column tracking_code text check (length(tracking_code)<=100), add column tracking_url text check (length(tracking_url)<=500 and tracking_url like 'https://%');
alter table public.store_checkout_samples add column tracking_code text check (length(tracking_code)<=100), add column tracking_url text check (length(tracking_url)<=500 and tracking_url like 'https://%');
grant update(tracking_code,tracking_url) on public.store_checkout_samples to authenticated;
CREATE OR REPLACE FUNCTION public.lookup_sample_order(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('code',o.code,'total_centavos',o.total_centavos,'payment_status',o.payment_status,
 'order_status',o.order_status,'created_at',o.created_at,'updated_at',o.updated_at,
 'transfer_reported',o.transfer_reported_at is not null,'payment_ready',o.payment_ready,
 'payment_review',o.payment_review,'transfer_method',o.transfer_method,
 'tracking_code',case when o.order_status in ('shipped','completed') then o.tracking_code end,
 'tracking_url',case when o.order_status in ('shipped','completed') then o.tracking_url end,
 'qr_theme',case when o.payment_ready and o.order_status<>'cancelled' and o.payment_status='demo_unpaid'
 then jsonb_build_object('qr-gcash',d.theme->>'qr-gcash','qr-maribank',d.theme->>'qr-maribank') end)
 from public.store_orders o left join public.products p on p.slug=o.items->0->>'slug'
 left join public.drops d on d.slug=p.drop_slug where upper(o.code)=upper(trim(p_code));
$function$
;

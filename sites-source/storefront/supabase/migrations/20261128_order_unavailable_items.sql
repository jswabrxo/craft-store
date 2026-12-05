alter table public.store_orders add column unavailable_items text check (length(unavailable_items)<=500 and (unavailable_items is null or not payment_ready));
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
 'unavailable_items',o.unavailable_items,
 'availability_items',case when not o.payment_ready and o.order_status='received' then (select jsonb_agg(jsonb_build_object('name',line->>'name','color',line->>'color','image_path',(select coalesce(c.image_path,c.lifestyle_path) from public.product_colors c where c.product_slug=line->>'slug' and c.name=line->>'color' order by c.slug limit 1),'stock',(select min(c.stock_quantity) from public.product_colors c where c.product_slug=line->>'slug' and c.name=line->>'color'))) from jsonb_array_elements(o.items) line) end,
 'qr_configured',coalesce(nullif(d.theme->>'qr-gcash','') is not null or nullif(d.theme->>'qr-maribank','') is not null,false),
 'qr_theme',case when o.payment_ready and o.order_status<>'cancelled' and o.payment_status='demo_unpaid'
 then jsonb_build_object('qr-gcash',d.theme->>'qr-gcash','qr-maribank',d.theme->>'qr-maribank') end)
 from public.store_orders o left join public.products p on p.slug=o.items->0->>'slug'
 left join public.drops d on d.slug=p.drop_slug where upper(o.code)=upper(trim(p_code));
$function$;

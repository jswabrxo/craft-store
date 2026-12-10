update public.drops
set brand_name = 'ANO BA ''TO?';

update public.drops
set title = case slug
  when 'drop-03' then 'GM POH :">'
  when 'drop-04' then 'BAWAL MANGUTANG'
  when 'pixel-arcade' then 'PA-EXTEND PO'
end,
hero_eyebrow = case slug
  when 'drop-03' then 'ONLINE NA P0H'
  when 'drop-04' then 'MAY TINDA • WALANG UTANG'
  when 'pixel-arcade' then 'COMPUTER SHOP • TIME IN'
end
where slug in ('drop-03', 'drop-04', 'pixel-arcade');

update public.drops
set theme = jsonb_set(coalesce(theme,'{}'::jsonb), '{layout}', '"aero"'::jsonb)
where theme->>'layout' = 'last-trip';

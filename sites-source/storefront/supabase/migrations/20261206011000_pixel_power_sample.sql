insert into public.products
  (slug, drop_slug, shelf_code, object_code, name, product_type, price_centavos, description, display_order, status)
values
  ('pixel-power-keychain','pixel-arcade','01','PIXEL-POWER','Pixel Power Keychain','keychain',24000,
   'Sample arcade keychain with lilac and mint pixel beads and a silver star charm.',90,'published')
on conflict (slug) do nothing;

insert into public.product_colors
  (product_slug,slug,name,swatch_hex,image_path,image_alt,lifestyle_path,display_order,is_visible,stock_quantity,low_stock_threshold,shape)
select p.slug,'mint-lilac','Mint Lilac','#AD9BE8','/images/pixel-power-keychain.webp',
       'Lilac and mint pixel-bead sample keychain','/images/pixel-power-keychain-lifestyle.webp',1,true,8,3,'star'
from public.products p
where p.slug='pixel-power-keychain' and p.drop_slug='pixel-arcade'
on conflict (product_slug,slug) do nothing;

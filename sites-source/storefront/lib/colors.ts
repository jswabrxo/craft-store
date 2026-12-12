import { projectUrl, publishableKey } from './supabase';


export type ProductColor = {
  slug: string;
  name: string;
  swatch_hex: string;
  shape?: "star" | "diamond" | "crescent" | "triangle" | "square" | "circle";
  image_path: string | null;
  image_alt: string | null;
  mockup_paths?: string[];
  lifestyle_path?: string | null;
  preorder_limit?: number | null;
  stock_quantity?: number | null;
  low_stock_threshold?: number;
};

export const placeholderColors: ProductColor[] = [
  { slug: 'silver', name: 'Silver', swatch_hex: '#9BA4BA', image_path: null, image_alt: null },
  { slug: 'bubblegum', name: 'Bubblegum', swatch_hex: '#E489BA', image_path: null, image_alt: null },
  { slug: 'lilac', name: 'Lilac', swatch_hex: '#A78BE0', image_path: null, image_alt: null },
];

export function colorImageUrl(path: string) {
  const source=path.trim();
  if (/^https:\/\//i.test(source))return source;
  if (/^\/?images\//.test(source))return '/'+source.replace(/^\//,'');
  path=source.replace(/^\/+|^product-images\//g,'');
  return projectUrl + '/storage/v1/object/public/product-images/' +
    path.split('/').map(encodeURIComponent).join('/');
}

export async function loadColors(signal: AbortSignal) {
  const response = await fetch(projectUrl + '/rest/v1/product_colors?select=product_slug,slug,name,swatch_hex,shape,mockup_paths,image_path,image_alt,stock_quantity,low_stock_threshold,lifestyle_path,preorder_limit&is_visible=eq.true&order=display_order', {
    headers: { apikey: publishableKey }, cache: 'no-store', signal,
  });
  if (!response.ok) throw new Error('Unable to load product colors');
  const rows: (ProductColor & { product_slug: string })[] = await response.json();
  const grouped: Record<string, ProductColor[]> = {};
  for (const row of rows) (grouped[row.product_slug] ??= []).push(row);
  return grouped;
}

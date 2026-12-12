import type {Drop} from './catalog';

export function requireOne<T>(rows:T[]):T {
  if(!Array.isArray(rows)||rows.length!==1)throw Error('No single change confirmed. Refresh and check the latest saved values before retrying.');
  return rows[0];
}
export function orderVersion(order:{id:string;updated_at:string}){
  return 'id=eq.'+encodeURIComponent(order.id)+'&updated_at=eq.'+encodeURIComponent(order.updated_at);
}
export function variantVersion(row:{slug:string;product_slug:string;stock_quantity?:number|null}){
  return 'product_slug=eq.'+encodeURIComponent(row.product_slug)+'&slug=eq.'+encodeURIComponent(row.slug)+
    '&stock_quantity='+(row.stock_quantity==null?'is.null':'eq.'+row.stock_quantity);
}

const fields = ['title','brand_name','hero_eyebrow','hero_copy','preorder_details','sample_notice','about_copy',
  'heading_font_key','body_font_key','heading_font_path','body_font_path','is_published','preorder_opens_at','preorder_closes_at'] as const;

export function sameDrop(a:Drop,b:Drop){
  if(a.slug!==b.slug||a.is_active!==b.is_active)return false;
  if(fields.some(key=>(a[key]??null)!==(b[key]??null)))return false;
  return Object.keys({...a.theme,...b.theme}).every(key=>a.theme[key]===b.theme[key]);
}

export function dropUpdate(base:Drop,draft:Drop,latest:Drop|undefined){
  if(!latest||!sameDrop(base,latest)||draft.slug!==base.slug)
    throw Error('This drop changed elsewhere. Your edits are still here. Reload the saved drop before editing again.');
  if(base.is_active&&!draft.is_published)throw Error('Make another published drop live before unpublishing this one.');
  if(!draft.title.trim()||!draft.brand_name.trim())throw Error('Enter a drop title and brand under Storefront text.');
  if(draft.preorder_opens_at&&draft.preorder_closes_at&&Date.parse(draft.preorder_closes_at)<=Date.parse(draft.preorder_opens_at))
    throw Error('Preorders must close after they open. Check Sales & visibility.');
  const changes:Record<string,unknown>={};
  for(const field of fields){
    if((base[field]??null)!==(draft[field]??null))changes[field]=draft[field]??null;
  }
  if(Object.keys({...base.theme,...draft.theme}).some(key=>base.theme[key]!==draft.theme[key]))changes.theme=draft.theme;
  // Activation is handled exclusively by activate_drop. Never echo a stale active flag.
  const filter='slug=eq.'+encodeURIComponent(base.slug)+'&is_active=eq.'+base.is_active+'&is_published=eq.'+base.is_published;
  return {filter,changes};
}

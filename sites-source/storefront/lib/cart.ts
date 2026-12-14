import type {Drop,Product,Shelf} from './catalog';
import type {ProductColor} from './colors';

export type CartLine = {slug:string; color:ProductColor; quantity:number};
export type Catalog = {drop:Drop;products:Product[];shelves:Shelf[]};
export type Snapshot = {catalog:Catalog;colors:Record<string,ProductColor[]>};

export function salePhase(drop:Drop,now:number){
  if(!drop.is_active||!drop.is_published||Date.parse(drop.preorder_closes_at??'')<=now)return 'closed';
  if(Date.parse(drop.preorder_opens_at??'')>now)return 'upcoming';
  return 'open';
}

// Match create_store_order: the variant overrides the product, then the
// low-stock rule. A hard stock count and the 20-unit ceiling always apply.
export function quantityLimit(drop:Drop,product:Product,color:ProductColor){
  const threshold=drop.theme['low-stock-threshold'];
  const lowLimit=drop.theme['low-stock-limit'];
  const fallback=color.stock_quantity!=null&&/^\d{1,3}$/.test(threshold)&&
    color.stock_quantity<Number(threshold)&&/^(1[0-9]|20|[1-9])$/.test(lowLimit)?Number(lowLimit):20;
  return Math.max(0,Math.min(20,color.stock_quantity??20,color.preorder_limit??product.order_limit??fallback));
}

export function changeLine(cart:CartLine[],snapshot:Snapshot,slug:string,variant:string,delta:number){
  const current=cart.find(line=>line.slug===slug&&line.color.slug===variant);
  const item=snapshot.catalog.products.find(row=>row.slug===slug);
  const color=snapshot.colors[slug]?.find(row=>row.slug===variant);
  if(!item||!color||!Number.isInteger(delta))return cart;
  if(delta>0&&isExtra(item,snapshot.catalog.drop.theme)&&!extrasOpen(snapshot.catalog,cart))return cart;
  const quantity=Math.min(quantityLimit(snapshot.catalog.drop,item,color),(current?.quantity??0)+delta);
  if(quantity<=0)return current?cart.filter(line=>line!==current):cart;
  if(quantity===current?.quantity)return cart;
  const next={slug,color,quantity};
  return current?cart.map(line=>line===current?next:line):[...cart,next];
}

export function reconcileCart(cart:CartLine[],previous:Catalog|null,snapshot:Snapshot){
  const {catalog,colors}=snapshot;
  const changes:string[]=[];
  const next:CartLine[]=[];
  for(const line of cart){
    const old=previous?.products.find(row=>row.slug===line.slug);
    const item=catalog.products.find(row=>row.slug===line.slug);
    const color=colors[line.slug]?.find(row=>row.slug===line.color.slug);
    const label=(old?.name??line.slug)+' · '+line.color.name;
    if(previous?.drop.slug!==catalog.drop.slug||!item||!color||color.stock_quantity===0){
      changes.push(label+' is no longer available and was removed.');
      continue;
    }
    const quantity=Math.min(line.quantity,quantityLimit(catalog.drop,item,color));
    if(quantity<line.quantity)changes.push(label+' was reduced from '+line.quantity+' to '+quantity+'.');
    if(old&&old.price!==item.price)changes.push(label+' changed from ₱'+old.price+' to ₱'+item.price+'.');
    if(old?.name!==item.name||color.name!==line.color.name)changes.push(label+' is now '+item.name+' · '+color.name+'.');
    next.push({slug:line.slug,quantity,color});
  }
  const eligible=visibleCatalog(catalog,next);
  const kept=next.filter(line=>eligible.products.some(p=>p.slug===line.slug));
  if(kept.length!==next.length)changes.push('Add-ons removed because the cart no longer qualifies.');
  return {cart:kept,changes};
}

export function isAnik(item:Product){
  return /^anik[ -]?aniks?$/i.test(item.type?.trim()??'');
}

export function isExtra(item:Product,theme:Record<string,string>={}){
  return /^(stickers?|button[ -]?pins?|add[ -]?ons?|ikakabit)$/i.test(item.type?.trim()??'')
    || (theme['addon-anik']==='required' && isAnik(item));
}

export function onExtrasTab(item:Product){
  return isExtra(item)||isAnik(item);
}

export function extraProgress(catalog:Catalog,cart:CartLine[]){
  const theme=catalog.drop.theme;
  const required=/^[1-9][0-9]?$/.test(theme['addon-bracelets'])?Number(theme['addon-bracelets']):1;
  const minimum=/^[1-9][0-9]{0,14}$/.test(theme['addon-min'])?Number(theme['addon-min']):0;
  let cents=0, bracelets=0;
  for(const line of cart){
    const item=catalog.products.find(p=>p.slug===line.slug);
    if(!item||!Number.isSafeInteger(line.quantity)||line.quantity<=0||isExtra(item,theme))continue;
    if(/^bracelets?$/i.test(item.type?.trim()??''))bracelets+=line.quantity;
    cents+=Math.round(item.price*100)*line.quantity;
  }
  const open=bracelets>=required||(minimum>0&&cents>=minimum*100);
  const stocked=catalog.products.some(p=>isExtra(p,theme));
  return {required,minimum,cents,bracelets,open,stocked};
}

export function extrasOpen(catalog:Catalog,cart:CartLine[]){
  return extraProgress(catalog,cart).open;
}

export function visibleCatalog(catalog:Catalog,cart:CartLine[]):Catalog{
  if(extrasOpen(catalog,cart))return catalog;
  const products=catalog.products.filter(p=>!isExtra(p,catalog.drop.theme));
  const shelves=catalog.shelves.filter(s=>products.some(p=>p.shelf===s.shelf_code)||!catalog.products.some(p=>p.shelf===s.shelf_code));
  return {...catalog,products,shelves};
}

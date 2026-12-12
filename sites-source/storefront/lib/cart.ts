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
  return {cart:next,changes};
}

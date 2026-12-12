export const orderPageSize = 25;
const reported = 'or(transfer_reported_at.not.is.null,transfer_reference.not.is.null)';
const unreported = 'and(transfer_reported_at.is.null,transfer_reference.is.null)';
export const orderFilters = [
  {id:'all', label:'All orders', where:''},
  {id:'stock', label:'Needs stock check', where:
    'and(order_status.in.(received,preparing),payment_status.neq.cancelled,'+
    'or(unavailable_items.not.is.null,and(payment_status.eq.demo_unpaid,payment_ready.is.false,'+unreported+')))'},
  {id:'transfer', label:'Transfer to verify', where:
    'and(order_status.neq.cancelled,payment_status.eq.demo_unpaid,'+reported+')'},
  {id:'shipping', label:'Ready to ship', where:'and(order_status.eq.ready,payment_status.neq.cancelled)'},
] as const;
export type Queue = typeof orderFilters[number]['id'];
const payments: Record<string,string> = {
  unpaid:'and(payment_status.eq.demo_unpaid,'+unreported+')',
  reported:'and(payment_status.eq.demo_unpaid,'+reported+')',
  confirmed:'payment_status.in.(demo_confirmed,transfer_verified)',
  cancelled:'payment_status.eq.cancelled',
};
const sorts: Record<string,string> = {
  review:'payment_review.desc,updated_at.desc', high:'total_centavos.desc',
  low:'total_centavos.asc', oldest:'created_at.asc', newest:'created_at.desc',
  status:'order_status.asc', updated:'updated_at.desc',
};
type Filters = {query:string; fulfillment:string; payment:string; products:string[]};

// Quote the PostgREST logic value before URL encoding. Commas and parentheses
// in customer names must stay in the value, outside the filter grammar.
export function orderPredicate({query,fulfillment,payment,products}:Filters) {
  const terms:string[]=[];
  const text=query.trim();
  if(text) {
    const pattern=JSON.stringify('*'+text.replace(/[\\%_]/g,'\\$&')+'*');
    terms.push('or('+['code','customer_name','email','transfer_reference']
      .map(column=>column+'.ilike.'+pattern).join(',')+')');
  }
  if(fulfillment)terms.push('order_status.eq.'+JSON.stringify(fulfillment));
  if(payment && Object.hasOwn(payments,payment))terms.push(payments[payment]);
  if(products.length)terms.push('or('+products.map(slug=>
    'items.cs.'+JSON.stringify(JSON.stringify([{slug}]))).join(',')+')');
  return terms.join(',');
}

export function orderPath(predicate:string,queue:Queue,sort?:string,page=0){
  const conditions=[predicate,orderFilters.find(filter=>filter.id===queue)?.where].filter(Boolean);
  const params=new URLSearchParams({select:sort?'*':'id'});
  if(conditions.length)params.set('and','('+conditions.join(',')+')');
  if(sort){
    params.set('order',(Object.hasOwn(sorts,sort)?sorts[sort]:sorts.review)+',id.desc');
    params.set('limit',String(orderPageSize));
    params.set('offset',String(page*orderPageSize));
  }else params.set('limit','1');
  return '/rest/v1/store_orders?'+params;
}

export function readCount(headers:Headers){
  const total=headers.get('content-range')?.split('/').pop();
  return total&&/^\d+$/.test(total)?Number(total):null;
}

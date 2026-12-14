// Run from the repository root with node --experimental-strip-types --test sites-source/tests/*.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderPath,orderPredicate,readCount} from '../admin/lib/order-query.ts';
import {dropUpdate,orderVersion,variantVersion,requireOne,sameDrop} from '../admin/lib/write-guards.ts';
import {orderEmail,storefrontOrigin} from '../admin/lib/storefront-url.ts';
import {changeLine,quantityLimit,reconcileCart,salePhase} from '../storefront/lib/cart.ts';

const drop={slug:'drop-1',title:'One',brand_name:'Brand',is_active:true,is_published:true,
  theme:{'low-stock-threshold':'5','low-stock-limit':'2'}};
const item={slug:'stone',name:'Stone',price:120};
const blue={slug:'blue',name:'Blue',stock_quantity:6};
const catalog={drop,products:[item],shelves:[]};
const cart=[{slug:item.slug,color:blue,quantity:4}];
const snapshot={catalog,colors:{stone:[blue]}};

test('a mutation must return exactly one row',()=>{
  for(const rows of [[],null,undefined,{},[{},{}]])assert.throws(()=>requireOne(rows));
  assert.equal(requireOne([drop]),drop);
});
test('guards include the exact order revision and distinguish zero from untracked stock',()=>{
  const updated_at='2026-12-12T19:00:00.123456+08:00';
  const q=new URLSearchParams(orderVersion({id:'i',updated_at}));
  assert.equal(q.get('updated_at'),'eq.'+updated_at);
  for(const [value,filter] of [[0,'eq.0'],[null,'is.null'],[5,'eq.5']]){
    const row={product_slug:'stone',slug:'blue&red',stock_quantity:value};
    const params=new URLSearchParams(variantVersion(row));
    assert.equal(params.get('stock_quantity'),filter);
    assert.equal(params.get('slug'),'eq.blue&red');
  }
});
test('save includes edited brand and explicit date removal, never activation or unrelated theme',()=>{
  const base={...drop,preorder_closes_at:'2026-12-12T23:00:00+08:00'};
  const result=dropUpdate(base,{...base,brand_name:'Edited',preorder_closes_at:undefined},base);
  assert.deepEqual(result.changes,{brand_name:'Edited',preorder_closes_at:null});
  assert.match(result.filter,/is_active=eq.true&is_published=eq.true/);
  assert.ok(sameDrop(drop,{...drop,theme:Object.fromEntries(Object.entries(drop.theme).reverse())}));
});
test('a stale settings draft cannot overwrite a changed theme, QR or live state',()=>{
  for(const latest of [undefined,{...drop,is_active:false},{...drop,theme:{...drop.theme,'qr-gcash':'other.png'}}])
    assert.throws(()=>dropUpdate(drop,{...drop,title:'Draft'},latest),/changed elsewhere/);
});
test('an invalid schedule and unpublishing the active drop are rejected',()=>{
  assert.throws(()=>dropUpdate(drop,{...drop,is_published:false},drop),/another published/);
  assert.throws(()=>dropUpdate(drop,{...drop,preorder_opens_at:'2026-12-13',preorder_closes_at:'2026-12-12'},drop),/close after/);
});
test('page 5 includes offsets beyond the old 100-order cutoff with deterministic ordering',()=>{
  const params=new URL(orderPath('','all','oldest',4),'https://example.test').searchParams;
  assert.equal(params.get('offset'),'100');
  assert.equal(params.get('limit'),'25');
  assert.equal(params.get('order'),'created_at.asc,id.desc');
  assert.equal(readCount(new Headers({'content-range':'100-112/113'})),113);
  assert.equal(readCount(new Headers({'content-range':'*/0'})),0);
  assert.equal(readCount(new Headers({'content-range':'0-24/*'})),null);
});
test('page and count apply the same filters, including product JSON and punctuation in search',()=>{
  const predicate=orderPredicate({query:'Lee, "A" (test)&x=1',payment:'reported',fulfillment:'received',products:['red','blue']});
  const params=sort=>new URL(orderPath(predicate,'transfer',sort),'https://example.test').searchParams;
  assert.equal(params('review').get('and'),params().get('and'));
  assert.equal(params('review').has('x'),false);
  assert.ok(predicate.includes('email.ilike.'+JSON.stringify('*Lee, "A" (test)&x=1*')));
  assert.ok(predicate.includes('items.cs.'+JSON.stringify('[{"slug":"blue"}]')));
  assert.match(predicate,/transfer_reported_at.not.is.null/);
});
test('the customer resume code stays in the URL fragment on the configured storefront',()=>{
  const code='ODD-'+'a'.repeat(32);
  const body=new URL(orderEmail('a+b@example.test',code,'Shop')).searchParams.get('body');
  const link=new URL(body.split('\n').find(line=>line.startsWith('https://')));
  assert.equal(link.origin,storefrontOrigin);
  assert.equal(link.hash,'#resume='+code);
  assert.equal(link.search,'');
});
test('sales open at the start instant and stop exactly at the closing instant',()=>{
  const now=Date.parse('2026-12-12T08:00:00Z');
  const scheduled={...drop,preorder_opens_at:'2026-12-12T16:00:00+08:00',preorder_closes_at:'2026-12-12T16:01:00+08:00'};
  assert.equal(salePhase(scheduled,now-1),'upcoming');
  assert.equal(salePhase(scheduled,now),'open');
  assert.equal(salePhase(scheduled,now+60000),'closed');
  assert.equal(salePhase({...drop,is_active:false},now),'closed');
  assert.equal(salePhase({...drop,is_published:false},now),'closed');
});
test('quantity precedence matches the store order rule',()=>{
  const low={...blue,stock_quantity:4};
  assert.equal(quantityLimit(drop,item,low),2);
  assert.equal(quantityLimit(drop,{...item,order_limit:3},low),3);
  assert.equal(quantityLimit(drop,{...item,order_limit:1},{...low,preorder_limit:4}),4);
  assert.equal(quantityLimit(drop,item,{...low,preorder_limit:8}),4);
  assert.equal(quantityLimit(drop,item,{...blue,stock_quantity:null}),20);
  assert.equal(quantityLimit(drop,item,{...blue,stock_quantity:5}),5);
});
test('repeated additions obey the limit, and an unknown variant cannot be added',()=>{
  let lines=[];
  for(let i=0;i<10;i++)lines=changeLine(lines,snapshot,'stone','blue',1);
  assert.equal(lines[0].quantity,6);
  assert.equal(changeLine(lines,snapshot,'stone','missing',1),lines);
  assert.deepEqual(changeLine(lines,snapshot,'stone','blue',-6),[]);
});
test('refresh removes hidden, sold out and retired items without substituting another color',()=>{
  for(const next of [
    {...snapshot,colors:{stone:[{...blue,slug:'green'}]}},
    {...snapshot,colors:{stone:[{...blue,stock_quantity:0}]}},
    {...snapshot,catalog:{...catalog,products:[]}},
    {...snapshot,catalog:{...catalog,drop:{...drop,slug:'drop-2'}}},
  ]){
    const result=reconcileCart(cart,catalog,next);
    assert.deepEqual(result.cart,[]);
    assert.match(result.changes[0],/Blue.*removed/);
  }
});
test('price, quantity and name changes are disclosed once and new photos follow the variant',()=>{
  const next={catalog:{...catalog,products:[{...item,price:105}]},
    colors:{stone:[{...blue,stock_quantity:3,name:'Ocean',image_path:'new.webp'}]}};
  const updated=reconcileCart(cart,catalog,next);
  assert.equal(updated.cart[0].quantity,2);
  assert.equal(updated.cart[0].color.image_path,'new.webp');
  assert.equal(updated.changes.length,3);
  assert.equal(reconcileCart(updated.cart,next.catalog,next).changes.length,0);
  assert.equal(cart[0].quantity,4);
});

import {visibleCatalog,extrasOpen,extraProgress} from '../storefront/lib/cart.ts';
test('extras stay in the cart while checkout locks and unlocks',()=>{
 const catalog={drop,products:[{...item,type:'Sticker'},{...item,slug:'pin',type:'Button pin'},{...item,slug:'b',type:'Bracelet'}],shelves:[]};
 const snapshot={catalog,colors:{stone:[blue],b:[blue]}};
 assert.deepEqual(visibleCatalog(catalog,[]).products.map(p=>p.slug),['b']);
 assert.equal(extraProgress(catalog,changeLine([],snapshot,'stone','blue',1)).blocked,true);
 const full=changeLine([],snapshot,'b','blue',1);
 assert.equal(visibleCatalog(catalog,full).products.length,3);
 const both=changeLine(full,snapshot,'stone','blue',1);
 assert.equal(both.length,2);
 const changed=reconcileCart(changeLine(both,snapshot,'b','blue',-1),catalog,snapshot);
 assert.equal(changed.cart.length,1);
 assert.equal(extraProgress(catalog,changed.cart).blocked,true);
 assert.equal(extraProgress(catalog,both).blocked,false);
});
test('only regular items qualify for the optional minimum',()=>{
 const catalog={drop:{...drop,theme:{}},products:[{...item,type:'Anik-anik'},{...item,slug:'pin',type:'Add-on'}],shelves:[]};
 const lines=[...cart,{...cart[0],slug:'pin'}];
 assert.equal(extrasOpen(catalog,lines),false);
 catalog.drop.theme['addon-min']='481';
 assert.equal(extrasOpen(catalog,lines),false);
 catalog.drop.theme['addon-min']='480';
 assert.equal(extrasOpen(catalog,lines),true);
});

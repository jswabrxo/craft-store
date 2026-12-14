import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rackPicks} from '../storefront/lib/rack-picks.ts';
import {visibleCatalog} from '../storefront/lib/cart.ts';

test('both builds ship identical rack and night logic',()=>{
 for(const file of ['rack-picks','night']){
  const read=app=>readFileSync(new URL('../'+app+'/lib/'+file+'.ts',import.meta.url),'utf8');
  assert.equal(read('admin'),read('storefront'));
 }
});
test('auto, manual order, empty and stale product choices',()=>{
 const products=Array.from({length:10},(_,n)=>({slug:String(n)}));
 assert.equal(rackPicks(products).length,4);
 products[8].featured=true;
 assert.deepEqual(rackPicks(products),[products[8]]);
 assert.deepEqual(rackPicks(products,['2','removed','1','2']),[products[2],products[1]]);
 assert.deepEqual(rackPicks(products,[]),[]);
 assert.equal(rackPicks(products,products.map(p=>p.slug)).length,8);
});
test('featured picks respect same-cart sticker and pin eligibility',()=>{
 const products=['Bracelet','Sticker','Button pin'].map(type=>({type,slug:type,price:20,featured:true}));
 const catalog={products,shelves:[],drop:{theme:{}}};
 const picks=cart=>rackPicks(visibleCatalog(catalog,cart).products,['Sticker','Button pin']);
 assert.equal(picks([]).length,0);
 assert.equal(picks([{slug:'Bracelet',quantity:1}]).length,2);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extraProgress,changeLine,visibleCatalog,reconcileCart,onExtrasTab} from '../storefront/lib/cart.ts';

const products=['Bracelet','Keychain','Anik-anik','Sticker','Button pin','Ikakabit','Add-on'].map(type=>({slug:type,type,name:type,price:100}));
const color={slug:'mint',name:'Mint',stock_quantity:8};
const colors=Object.fromEntries(products.map(p=>[p.slug,[color]]));
const line=(slug,quantity=1)=>({slug,color,quantity});
const catalog=(theme={})=>({drop:{theme,slug:'drop'},products,shelves:[]});

test('one bracelet by default, no price shortcut, standalone anik-aniks remain browsable',()=>{
 const c=catalog();
 assert.equal(extraProgress(c,[line('Keychain',8)]).open,false);
 assert.deepEqual(visibleCatalog(c,[]).products.filter(onExtrasTab).map(p=>p.slug),['Anik-anik']);
 assert.equal(visibleCatalog(c,[line('Bracelet')]).products.length,7);
});
test('quantity applies across bracelets and variants and removal relocks all dependent lines',()=>{
 const c=catalog({'addon-bracelets':'2','addon-anik':'required'});
 const snapshot={catalog:c,colors};
 assert.equal(extraProgress(c,[line('Bracelet'),{...line('Bracelet'),color:{...color,slug:'sky'}}]).open,true);
 assert.equal(visibleCatalog(c,[line('Bracelet')]).products.length,2);
 const cart=changeLine([line('Bracelet',2)],snapshot,'Button pin','mint',1);
 assert.equal(cart.length,2);
 const next=changeLine(cart,snapshot,'Bracelet','mint',-1);
 const checked=reconcileCart(next,c,snapshot);
 assert.deepEqual(checked.cart,[line('Bracelet'),line('Button pin')]);
 assert.equal(extraProgress(c,checked.cart).blocked,true);
 assert.equal(extraProgress(c,cart).blocked,false);
 assert.equal(extraProgress(c,[line('Keychain')]).blocked,false);
});
test('only regular items count toward an optional peso alternative',()=>{
 const c=catalog({'addon-min':'200','addon-bracelets':'3','addon-anik':'required'});
 assert.equal(extraProgress(c,[line('Keychain'),line('Anik-anik'),line('Sticker')]).open,false);
 assert.equal(extraProgress(c,[line('Keychain',2)]).open,true);
 assert.equal(extraProgress(catalog({'addon-bracelets':'0','addon-min':'-5'}),[]).open,false);
});

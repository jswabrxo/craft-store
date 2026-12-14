'use client';
import {useState} from 'react';
import {onExtrasTab,quantityLimit,visibleCatalog} from '@/lib/cart';
import type {Product} from '@/lib/catalog';
import {peso} from '@/lib/products';
import {readStudio} from '@/lib/drop-studio';
import {useRackSession,useProductColor} from './rack-session';
import {ColorArt,ColorChooser} from './color-controls';

export function ExtraProgress({cartLink}:{cartLink?:()=>void}){
 const {catalog,extras}=useRackSession();
 if(!catalog||!extras)return null;
 const {open,required,minimum,cents,bracelets,stocked}=extras;
 const title=catalog.drop.theme['addon-title']?.trim()||'Ikakabit';
 if(!stocked||(cartLink&&!extras.blocked&&!open))return null;
 const left=required-bracelets;
 return <div className="extra-progress" id={cartLink?'cart-requirement':undefined} role="status">
  <div><strong>{open?title+' · Minimum met':extras.blocked?'Checkout minimum not met':title+' · Checkout minimum'}</strong>
   {!open&&<p>Add {left} {left===1?'bracelet':'bracelets'}{minimum>0&&<> or spend {peso((minimum*100-cents)/100)} more on qualifying items</>}{extras.blocked?' or remove the restricted extras.':' for stickers, pins and add-ons.'}</p>}
  </div>
  {cartLink&&!extras.blocked&&<button type="button" className="extra-action" onClick={cartLink}>View extras</button>}
 </div>;
}

function Suggestion({item}:{item:Product}){
 const {catalog,cart,changeQuantity,phase}=useRackSession();
 const {options,color,select}=useProductColor(item.slug);
 const available=options.filter(c=>c.stock_quantity!==0);
 const selected=color&&color.stock_quantity!==0?color:available[0];
 if(!selected||!catalog)return null;
 const qty=cart.find(l=>l.slug===item.slug&&l.color.slug===selected.slug)?.quantity??0;
 return <article className="extra-suggestion">
   <div className="extra-photo"><ColorArt type={item.type} color={selected} decorative/></div>
   <div><strong>{item.name} · {peso(item.price)}</strong>{item.is_sample&&<small className="sample-label">Preview sample</small>}
    <ColorChooser slug={item.slug} name={item.name} options={available} color={selected} select={select}/>
    <div className="extra-buttons">
     <button type="button" className="extra-action" disabled={phase!=='open'||qty>=quantityLimit(catalog.drop,item,selected)}
      onClick={()=>changeQuantity(item.slug,selected,1)}>+ Add</button>
     {qty>0&&<><output>{qty} in cart</output>
      <button type="button" className="extra-action" aria-label={'Remove one '+item.name} onClick={()=>changeQuantity(item.slug,selected,-1)}>−</button></>}
    </div>
   </div>
 </article>;
}

export function CheckoutExtras({busy,total}:{busy:boolean;total:number}){
 const {catalog,colors,cart}=useRackSession();
 const [skip,setSkip]=useState(false);
 if(!catalog||catalog.drop.theme['addon-suggest']==='off')return null;
 const studio=readStudio(catalog.drop.theme);
 const items=visibleCatalog(catalog,cart).products.filter(p=>onExtrasTab(p)&&!studio.pictureShelves?.[p.shelf]?.enabled&&
   colors?.[p.slug]?.some(c=>c.stock_quantity!==0)).sort((a,b)=>a.price-b.price).slice(0,3);
 if(!items.length)return null;
 return <fieldset className="checkout-extras" disabled={busy}>
   <legend>Extra anik-aniks?</legend>
   {!skip&&items.map(item=><Suggestion key={item.slug} item={item}/>)}
   <div className="extra-buttons">
    <button type="button" className="extra-action" aria-expanded={!skip} onClick={()=>setSkip(!skip)}>{skip?'Show extras':'Continue without more'}</button>
    <strong aria-live="polite">Subtotal {peso(total)}</strong>
   </div>
 </fieldset>;
}

import {useState} from 'react';
import {colorImageUrl} from '@/lib/colors';
import type {Studio} from '@/lib/drop-studio';
import {rackPicks,rackTitle} from '@/lib/rack-picks';

type Item={slug:string;name:string;featured:boolean;price_centavos:number;product_type:string};
type Config=NonNullable<Studio['featuredRack']>;
export function FeaturedRackEditor({config={},save,products,colors,layout,disabled}:{
 config?:Config;save:(change:Config)=>void;products:Item[];layout?:string;disabled:boolean;
 colors:{product_slug:string;image_path:string|null;swatch_hex:string;is_visible:boolean}[];
}){
 const [search,filter]=useState('');
 const picks=rackPicks(products,config.items);
 const ids=picks.map(p=>p.slug);
 const update=(change:Config)=>save({...config,...change});
 function move(index:number,delta:number){
  const items=[...ids];
  items.splice(index+delta,0,...items.splice(index,1));update({items});
 }
 function thumb(p:Item){
  const c=colors.find(v=>v.product_slug===p.slug&&v.is_visible);
  return c?.image_path?<img src={colorImageUrl(c.image_path)} alt=""/>:<span style={{color:c?.swatch_hex}}>★</span>;
 }
 return <details className="studio-card"><summary>Featured rack · {config.hidden?'Off':picks.length+' products'}</summary>
  <div className="store-form shelf-form">
   <label><input type="checkbox" checked={!config.hidden} onChange={e=>update({hidden:!e.target.checked})}/> Show above shelves</label>
   <label>Rack title<input placeholder={rackTitle(layout)} value={config.title??''} onChange={e=>update({title:e.target.value})}/></label>
   {layout==='sari-sari'&&<label><input type="checkbox" checked={config.motion!==false} onChange={e=>update({motion:e.target.checked})}/> Let packets sway</label>}
   <div className="studio-button-group">
    <button type="button" aria-pressed={!config.items} onClick={()=>update({items:undefined})}>Automatic</button>
    <button type="button" aria-pressed={!!config.items} onClick={()=>update({items:ids})}>Pick products</button>
   </div>
   <small>{config.items?'Choose up to eight. Removing the last pick hides this rack.':'Uses starred products, or the first four published products. Editing the order switches to manual picks.'} Add-ons appear only when the cart qualifies.</small>
   <fieldset className="shelf-option"><legend>{config.title?.trim()||rackTitle(layout)} · Preview</legend>
    {picks.map((p,i)=><div key={p.slug} className="pick-row">
     {thumb(p)}<strong>{p.name} · ₱{p.price_centavos/100}</strong>
     <div className="studio-button-group">
      <button type="button" aria-label={'Move '+p.name+' earlier'} disabled={!i} onClick={()=>move(i,-1)}>↑</button>
      <button type="button" aria-label={'Move '+p.name+' later'} disabled={i===ids.length-1} onClick={()=>move(i,1)}>↓</button>
      <button type="button" onClick={()=>update({items:ids.filter(id=>id!==p.slug)})}>Remove</button>
     </div>
    </div>)}
    {!picks.length&&<p>No picks yet. Add a product below.</p>}
   </fieldset>
   <label>Add published products<input type="search" placeholder="Search products" value={search} onChange={e=>filter(e.target.value)}/></label>
   {products.filter(p=>!ids.includes(p.slug)&&p.name.toLowerCase().includes(search.trim().toLowerCase())).map(p=>
    <div className="pick-row" key={p.slug}>{thumb(p)}<span>{p.name}</span>
     <button type="button" disabled={ids.length>=8} onClick={()=>update({items:[...ids,p.slug]})}>+ Add</button></div>)}
   <div className="studio-button-group"><button form="drop-settings-form" disabled={disabled}>Save changes</button></div>
  </div>
 </details>;
}

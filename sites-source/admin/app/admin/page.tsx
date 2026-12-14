'use client';

import { MoreDropSettings } from '@/components/more-drop-settings';
import {FeaturedRackEditor} from '@/components/featured-rack-editor';
import { FeaturedEditor } from '@/components/featured-editor';
import { DropStudioEditor } from '@/components/drop-studio-editor';
import { BRAND, readStudio, safeMedia, type Studio } from '@/lib/drop-studio';
import {closedDropArt} from '@/lib/theme-art';
import {backgroundOptions,themeBackground} from '@/lib/theme-backgrounds';
import eightBitPalette from '@/lib/eight-bit-palette.json';
import { UnavailableItemsForm } from '@/components/unavailable-items-form';
import { OrderArtworkEditor } from '@/components/order-artwork-editor';
import { StoreLoading } from '@/components/store-loading';
import {LinkedTextarea} from '@/components/linked-textarea';
import {SupportInbox} from '@/components/support-inbox';
import {LinkedCopy} from '@/components/linked-copy';
import {TrackingFields,trackingFrom} from '@/components/tracking-fields';
import {CheckoutSampleAdmin} from '@/components/checkout-sample-admin';
import {OrderAlerts} from '@/components/order-alerts';
import {useEffect,useReducer,useState,type FormEvent} from 'react';
import Link from 'next/link';

import './studio.css';
import { SquarePhoto, squareCrop } from '@/components/square-photo';
import { PaletteMixer } from '@/components/palette-mixer';
import { fontSuggestions,googleFontUrl,parseGoogleFont,secondaryTones } from '@/lib/theme-fonts';
import { colorImageUrl } from '@/lib/colors';
import { packagingCaptions } from '@/lib/packaging-captions';
import { PackagingGallery } from '@/components/packaging-gallery';
import { RackEditor, uploadRackPhoto } from '@/components/rack-editor';
import {orderEmail,storefrontOrigin} from '@/lib/storefront-url';
import {api,writeOne} from '@/lib/supabase';
import {orderFilters,orderPath,orderPredicate,readCount} from '@/lib/order-query';
import {useOrderQueue} from '@/components/use-order-queue';
import {dropUpdate,sameDrop,orderVersion,variantVersion} from '@/lib/write-guards';
import type {ProductColor} from '@/lib/colors';
type ProductRow={is_sample?:boolean;slug:string;drop_slug:string;shelf_code:string;product_type:string;name:string;status:string;price_centavos:number;featured:boolean;order_limit:number|null;description:string;materials:string;sizing:string};
type VariantRow=ProductColor & {product_slug:string;is_visible:boolean;shape:string;display_order:number};
import type {Drop} from '@/lib/catalog';
type Order={stock_deducted?:boolean;stock_deduction_lines?:unknown;transfer_reported_at?:string|null;unavailable_items?:string|null;tracking_code?:string|null;tracking_url?:string|null;shipping_address?:{street:string;barangay:string;city:string;province?:string;region?:string;zip:string};payment_ready?:boolean;payment_review?:boolean;transfer_amount_centavos?:number;transfer_method?:string;transfer_reference?:string;id:string;code:string;customer_name:string;email:string;contact_platform?:string;contact_handle?:string;total_centavos:number;payment_status:string;order_status:string;created_at:string;updated_at:string;items:{slug?:string;name:string;color:string;quantity:number}[]};

type DropEdit = Drop|null|((current:Drop|null)=>Drop|null);
type DropDraft = { selected:Drop|null; history:Drop[] };
function dropDraftReducer(state:DropDraft, action:{type:'edit';value:DropEdit}|{type:'undo'}|{type:'reset';value:Drop|null}):DropDraft {
 if(action.type==='reset')return {selected:action.value,history:[]};
 if(action.type==='undo'){
  const previous=state.history.at(-1);
  return previous?{selected:previous,history:state.history.slice(0,-1)}:state;
 }
 const next=typeof action.value==='function'?action.value(state.selected):action.value;
 if(!next||next.slug!==state.selected?.slug)return {selected:next,history:[]};
 if(JSON.stringify(next)===JSON.stringify(state.selected))return state;
 return {selected:next,history:[...state.history.slice(-49),state.selected]};
}

const fulfillmentStatuses = ['received','preparing','ready','shipped','completed','cancelled'] as const;
const paymentFilters = [
 ['unpaid','Unpaid'],
 ['reported','Reported · awaiting verification'],
 ['confirmed','Confirmed'],
 ['cancelled','Cancelled'],
] as const;

export default function Admin(){
 const [session,setSession]=useState(0);
 return <StudioSession key={session} signOut={()=>setSession(value=>value+1)}/>;
}

function StudioSession({signOut}:{signOut:()=>void}){
 const [token,setToken]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[drops,setDrops]=useState<Drop[]>([]),[products,setProducts]=useState<ProductRow[]>([]),[colors,setColors]=useState<VariantRow[]>([]),[query,setQuery]=useState('');
 const [workspace,setWorkspace]=useState('rack');
 const [dropPanel,setDropPanel]=useState('content');
 const [studioMode,setStudioMode]=useState('system');
 useEffect(()=>{try{setStudioMode(localStorage.getItem('studio-mode')||'system');}catch{}},[]);
 const [appearance,setAppearance]=useState('palette');
 const [activeOrder,setActiveOrder]=useState<string|null>(null);
 const [orderPanel,setOrderPanel]=useState('queue');
 const [orderFilter,setOrderFilter]=useState<(typeof orderFilters)[number]['id']>('all');
 const [fulfillmentFilter,setFulfillmentFilter]=useState('');
 const [paymentFilter,setPaymentFilter]=useState('');
 const [orderProducts,setOrderProducts]=useState<string[]>([]);
 const [alertMessage,setAlertMessage]=useState('');
 const [{selected,history:dropHistory},dispatchDrop]=useReducer(dropDraftReducer,{selected:null,history:[]});
 function setSelected(value:DropEdit){dispatchDrop({type:'edit',value});}
 const [savedDrop,setSavedDrop]=useState<Drop|null>(null);
 function resetSelected(value:Drop|null){
  setSavedDrop(value);
  dispatchDrop({type:'reset',value});
 }
 const packagingPhotos=[...new Set((selected?.theme['packaging-photos']??'').split('\n').filter(Boolean))].slice(0,4);
 const captions=packagingCaptions(selected?.theme['packaging-captions']);
 const dropDirty=!!selected&&(!savedDrop||!sameDrop(selected,savedDrop));
 useEffect(()=>{
  if(!dropDirty)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[dropDirty]);
 const [orderCount,setOrderCount]=useState<number|null>(null);
 const [sort,setSort]=useState('review');
 const [dropTitle,setDropTitle]=useState('');
 const [newLayout,setNewLayout]=useState('aero');
 const [removeColor,setRemoveColor]=useState('');
 const [editing,setEditing]=useState("");
 const [tab,setTab]=useState("Details");
 const [variantSlug,setVariantSlug]=useState('');
 const editedProduct=products.find(p=>p.slug===editing&&p.drop_slug===selected?.slug);
 const productVariants=colors.filter(c=>c.product_slug===editedProduct?.slug);
 const variant=productVariants.find(c=>c.slug===variantSlug)??productVariants[0];
 const [restocks,setRestocks]=useState<{product_slug:string;color_slug:string;email:string}[]>([]);
 const [shelves,setShelves]=useState<{drop_slug:string;shelf_code:string;title:string;display_order:number;rack_rank:number|null}[]>([]);
 const [revision,setRevision]=useState(0);
 const predicate=orderPredicate({query,fulfillment:fulfillmentFilter,payment:paymentFilter,products:orderProducts});
 const queue=useOrderQueue<Order>(token,workspace==='orders'&&orderPanel==='queue',predicate,orderFilter,sort,revision);
 async function load(t=token){
  const [d,p,c,r,h]=await Promise.all([
   api('/rest/v1/drops?select=*&order=slug',{},t),
   api('/rest/v1/products?select=*&order=display_order',{},t),
   api('/rest/v1/product_colors?select=*&order=display_order',{},t),
   api('/rest/v1/restock_requests?select=product_slug,color_slug,email&order=requested_at.desc&limit=100',{},t),
   api('/rest/v1/shelves?select=*',{},t),
   api(orderPath('','all'),{method:'HEAD',headers:{Prefer:'count=exact'}},t,headers=>setOrderCount(readCount(headers))).catch(()=>setOrderCount(null))
  ]);
  setRestocks(r);setShelves(h);setDrops(d);setProducts(p);setColors(c);
  setRevision(value=>value+1);
  return d as Drop[];
 }
 async function action(fn:()=>Promise<void>){if(busy)return;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);await action(async()=>{const session=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});if(session.user?.app_metadata?.role!=='store_admin')throw new Error('This account has no store admin role. Ask the project owner to grant access.');const available=await load(session.access_token);resetSelected(available.find(d=>d.is_active)??available[0]??null);setToken(session.access_token);});}
 async function patch(table:string,filter:string,values:object){
  await writeOne(table,filter,token,values);
  try{await load();}
  catch{throw Error('Saved, but refresh failed. Reload the latest values before editing again.');}
  setMessage(table==='store_orders'?'Order updated.':'Saved. The storefront refreshes automatically.');
 }
 async function fetchDrop(slug:string):Promise<Drop|undefined>{
  const rows=await api('/rest/v1/drops?select=*&slug=eq.'+encodeURIComponent(slug),{},token);
  return rows[0];
 }
 async function saveDrop(draft:Drop){
  if(!savedDrop)throw Error('Select a drop first.');
  const latest=await fetchDrop(savedDrop.slug);
  const {filter,changes}=dropUpdate(savedDrop,draft,latest);
  if(!Object.keys(changes).length)return;
  const saved=await writeOne<Drop>('drops',filter,token,changes);
  setDrops(current=>current.map(row=>row.slug===saved.slug?saved:row));
  resetSelected(saved);
  setMessage(saved.is_published?'Saved. The storefront refreshes automatically.':'Draft saved.');
 }
 async function uploadArtwork(file:File){
  setBusy(true);
  try{return await uploadRackPhoto(file,token);}
  finally{setBusy(false);}
 }
 function schedule(name:'preorder_opens_at'|'preorder_closes_at',label:string){
  const value=selected?.[name];const local=value?new Date(Date.parse(value)+8*3600000).toISOString().slice(0,16):'';
  return <label>{label}<input type="datetime-local" value={local} onChange={e=>{if(selected)setSelected({...selected,[name]:e.target.value?e.target.value+':00+08:00':undefined});}}/><small>Philippine time. Leave blank for no limit.</small></label>;
 }
 function setThemeField(key:string,value:string){
  setSelected(current=>current&&current.slug===selected?.slug?{...current,theme:{...current.theme,[key]:value}}:current);
 }
 const studio=readStudio(selected?.theme);
 function artUpload(slot:'cover'|'background'|'loading',label:string){
  const media=studio.media?.[slot];
  return <div className="quick-art"><label>{label}<input type="file" accept="image/png,image/webp,image/jpeg,image/gif" disabled={busy} onChange={e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(file)void action(async()=>{
      const image=colorImageUrl(await uploadRackPhoto(file,token));
      updateStudio(v=>({...v,library:[...new Set([...(v.library??[]),image])],media:{...v.media,[slot]:{image,hidden:false}}}));
      setMessage('Image ready. Save changes to apply.');
    });
  }}/></label>
  {safeMedia(media?.image)&&<><img alt={label+' preview'} src={media?.image}/><button type="button" onClick={()=>updateStudio(v=>({...v,media:{...v.media,[slot]:{...media,hidden:!media?.hidden}}}))}>{media?.hidden?'Show image':'Hide image'}</button></>}
  </div>;
 }

 const closedArt=closedDropArt(selected?.theme['closed-drop-image']);
 function setStudio(value:Studio){
  const keys=(Object.keys({...studio,...value}) as (keyof Studio)[]).filter(key=>value[key]!==studio[key]);
  setSelected(current=>{
   if(!current||current.slug!==selected?.slug)return current;
   const updated=Object.fromEntries(keys.map(key=>[key,value[key]]));
   return {...current,theme:{...current.theme,'drop-studio':JSON.stringify({...readStudio(current.theme),...updated})}};
  });
 }
 function updateStudio(patch:(value:Studio)=>Studio){
  setSelected(current=>current?{...current,theme:{...current.theme,'drop-studio':JSON.stringify(patch(readStudio(current.theme)))}}:null);
 }
 function field(name:keyof Drop,label:string){
 const value=String(selected?.[name]??'');
 if (['title','brand_name','hero_eyebrow','hero_copy','preorder_details','sample_notice','about_copy'].includes(name)) {
   return <LinkedTextarea key={selected?.slug+":"+name} label={label} value={value} onChange={value=>setSelected(current=>current?{...current,[name]:value}:null)}/>;
 }
 return <label key={name}>{label}<textarea value={String(selected?.[name]??'')} onChange={e=>setSelected(selected?{...selected,[name]:e.target.value}:null)}/></label>;}
 const productEditor = selected&&editing&&<details id="edit-product" className="admin-panel admin-fold" open><summary>Edit {editedProduct?.name??"product"}</summary><div className="checkout-actions editor-tabs" aria-label="Product settings">{['Details','Colors & Stock','Photos'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setRemoveColor("");}}>{t}</button>)}</div>
 {tab!=="Details"&&(variant?<label className="variant-picker">Editing variation
   <select disabled={busy} value={variant.slug} onChange={e=>{setVariantSlug(e.target.value);setRemoveColor('');}}>
    {productVariants.map(c=><option key={c.slug} value={c.slug}>{c.name} · {c.is_visible?'Visible':'Hidden'} · {c.stock_quantity==null?'Untracked stock':c.stock_quantity+' in stock'}</option>)}
   </select>
   <small>Save changes before switching variations or tabs.</small>
 </label>:<p>No variations yet. Add one under Colors &amp; Stock.</p>)}
 {products.filter(p=>p.drop_slug===selected.slug&&p.slug===editing).map(p=><article key={p.slug} className="admin-product">{tab==="Details"&&<form className="store-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(()=>patch('products','slug=eq.'+encodeURIComponent(p.slug)+'&status=eq.'+p.status+'&is_sample=eq.'+!!p.is_sample,{is_sample:f.get('is_sample')==='on',product_type:f.get('product_type'),name:f.get('name'),description:f.get('description'),materials:f.get('materials'),sizing:f.get('sizing'),featured:f.get('featured')==='on',order_limit:f.get('order_limit')?Number(f.get('order_limit')):null,price_centavos:Math.round(Number(f.get('price'))*100)}));}}><h3>{p.name}</h3>
 <label><input type="checkbox" name="is_sample" defaultChecked={p.is_sample}/> Preview sample</label>
 <small>Shoppers can try samples in their cart and checkout. Clear this and save only when the product is ready for orders.</small>
 <label><input name="featured" type="checkbox" defaultChecked={p.featured}/> Featured on shelf</label><label>Type<select name="product_type" defaultValue={p.product_type}>{[...new Set([p.product_type,'Bracelet','Keychain','Anik-anik','Sticker','Button pin','Add-on','Ikakabit'])].map(t=><option key={t}>{t}</option>)}</select></label><label>Name<input name="name" defaultValue={p.name} required/></label><label>Per-order product limit<input name="order_limit" type="number" min="1" max="20" defaultValue={p.order_limit??""} placeholder="Use drop default"/></label><label>Price in pesos<input name="price" type="number" min="1" step="0.01" defaultValue={p.price_centavos/100} required/></label>{(['description','materials','sizing'] as const).map(k=><LinkedTextarea key={k} label={k} name={k} initialValue={p[k]??''}/>)}<button disabled={busy}>Save product</button></form>}
 {tab==='Details'&&<details className="studio-card"><summary>Certificate of Kalat</summary>
  <label>Certificate text <small>Optional. Use Save changes in the toolbar to publish.</small>
   <textarea value={studio.certificates?.[p.slug]??''} placeholder="Specimen number, personality, or backstory"
    onChange={event=>{const text=event.target.value;updateStudio(value=>({...value,certificates:{...value.certificates,[p.slug]:text}}));}}/>
  </label>
 </details>}
 {tab==='Colors & Stock'&&<details className="variant-create"><summary>Add a variation</summary><form className="store-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const slug=crypto.randomUUID().slice(0,8);void action(async()=>{await api('/rest/v1/product_colors',{method:'POST',body:JSON.stringify({product_slug:p.slug,slug,name:String(f.get('name')).trim(),shape:f.get('shape'),swatch_hex:f.get('hex'),stock_quantity:0,is_visible:false,display_order:Math.max(0,...colors.filter(c=>c.product_slug===p.slug).map(c=>Number(c.display_order)))+1})},token);await load();setVariantSlug(slug);setMessage('Variation added as hidden. Add a photo and enable visibility when ready.');});}}><label>Variation name<input name="name" required pattern=".*\S.*"/></label><label>Swatch<input name="hex" type="color" defaultValue="#a8a0dd"/></label><VariantSymbol/><button disabled={busy}>Create hidden variation</button></form></details>}
 {tab==='Photos'&&productVariants.filter(c=>c.slug===variant?.slug).map(c=><form className="store-form color-editor" key={JSON.stringify([c.slug,c.image_path,c.lifestyle_path,c.mockup_paths])} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(async()=>{const values:Record<string,string|string[]|null>={};for(const field of ['image_path','lifestyle_path']){const file=f.get(field);if(file instanceof File&&file.size)values[field]=await uploadRackPhoto(await squareCrop(file,JSON.parse(String(f.get(field+"_crop")||"null"))??undefined),token);}if(f.get("lifestyle_remove")==="on"&&!values.lifestyle_path)values.lifestyle_path=null;const mockups:string[]=[];for(let i=0;i<Math.max(3,c.mockup_paths?.length??0);i++){const field='mockup_'+i;const file=f.get(field);if(file instanceof File&&file.size){mockups.push(await uploadRackPhoto(await squareCrop(file,JSON.parse(String(f.get(field+"_crop")||"null"))??undefined),token));}else if(f.get(field+'_remove')!=='on'&&c.mockup_paths?.[i])mockups.push(c.mockup_paths[i]);}values.mockup_paths=mockups;if(Object.keys(values).length)await patch('product_colors',variantVersion(c),values);});}}><h4>{c.name}</h4><div className="variant-fields"><SquarePhoto name="image_path" label="Product photo" current={c.image_path?colorImageUrl(c.image_path):undefined}/><SquarePhoto name="lifestyle_path" label="Mockup 1 · Lifestyle photo" current={c.lifestyle_path?colorImageUrl(c.lifestyle_path):undefined}/>{c.lifestyle_path&&<label><input type="checkbox" name="lifestyle_remove"/> Remove lifestyle photo</label>}</div><details className="variant-advanced"><summary>More gallery mockups</summary><fieldset className="variant-fields"><small className="variant-help">Mockup 1 appears first when extra mockups are set. The primary product photo stays on the rack.</small>{Array.from({length:Math.max(3,c.mockup_paths?.length??0)},(_,i)=><div key={i}><SquarePhoto name={'mockup_'+i} label={'Mockup '+(i+2)} current={c.mockup_paths?.[i]?colorImageUrl(c.mockup_paths[i]):undefined}/>{c.mockup_paths?.[i]&&<label><input type="checkbox" name={'mockup_'+i+'_remove'}/> Remove mockup {i+2}</label>}</div>)}</fieldset></details><button disabled={busy}>Save photos</button></form>)}
 {tab==='Colors & Stock'&&productVariants.filter(c=>c.slug===variant?.slug).map(c=><form className="store-form color-editor" key={JSON.stringify(c)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(()=>patch('product_colors',variantVersion(c),{name:f.get('name'),shape:f.get('shape'),is_visible:f.get('visible')==='on',stock_quantity:f.get('stock')===''?null:Number(f.get('stock')),low_stock_threshold:Number(f.get('threshold')),preorder_limit:f.get('limit')?Number(f.get('limit')):null,lifestyle_path:f.get('lifestyle')||null,swatch_hex:f.get('hex'),image_path:f.get('image')||null,image_alt:f.get('alt')||null}));}}><h4>{c.name}</h4>
 <div className="variant-fields">
  <label>Variation name<input name="name" defaultValue={c.name} required/></label>
  <VariantSymbol value={c.shape}/>
  <label>Swatch color<input name="hex" type="color" defaultValue={c.swatch_hex}/></label>
  <label>Stock<input name="stock" type="number" min="0" defaultValue={c.stock_quantity??''}/><small>Blank means stock is untracked.</small></label>
 </div>
 <label><input type="checkbox" name="visible" defaultChecked={c.is_visible}/> Show on storefront</label>
 <details className="variant-advanced"><summary>Limits and image paths</summary><div className="variant-fields">
  <label>Per-order limit<input name="limit" type="number" min="1" max="20" defaultValue={c.preorder_limit??''}/></label>
  <label>Low stock threshold<input name="threshold" type="number" min="0" required defaultValue={c.low_stock_threshold??3}/></label>
  <label>Product image path<input name="image" defaultValue={c.image_path??''}/></label>
  <label>Lifestyle image path<input name="lifestyle" defaultValue={c.lifestyle_path??''}/></label>
  <label>Image description<input name="alt" defaultValue={c.image_alt??''}/></label>
 </div></details>
 <button disabled={busy}>Save variation</button>
 {p.status==='draft'&&<button type="button" className="admin-action danger" disabled={busy} onClick={()=>setRemoveColor(removeColor===c.slug?'':c.slug)}>Remove draft color</button>}
 {p.status==='draft'&&removeColor===c.slug&&<div><p>Remove {c.name} from this draft?</p><button type="button" disabled={busy} onClick={()=>void action(async()=>{await writeOne('product_colors',variantVersion(c),token);setRemoveColor('');await load();setMessage('Color removed.');})}>Confirm removal</button></div>}
 </form>)}</article>)}</details>;
 return <main className="admin-page" data-mode={studioMode}><header>
 <label className="studio-mode">Admin theme<select value={studioMode} onChange={e=>{
   setStudioMode(e.target.value);try{localStorage.setItem('studio-mode',e.target.value);}catch{}
 }}><option value="system">Device</option><option value="light">Light</option><option value="night">Dark</option></select></label><Link className="admin-action admin-link-button" href={storefrontOrigin}>Open storefront</Link><p className="eyebrow">{BRAND} / STUDIO</p><h1>Store control room</h1><p>Drops, colors and orders in one place.</p>{token&&<button className="admin-action" disabled={busy} onClick={()=>{
   if(dropDirty&&!window.confirm('Discard unsaved drop settings and sign out?'))return;
   void api('/auth/v1/logout',{method:'POST'},token).catch(()=>{});
   signOut();
  }}>Sign out</button>}</header>{!token&&<p role="status">{message}</p>}
 {!token?<section className="admin-panel"><h2>Admin sign in</h2><form className="store-form" onSubmit={login}><label>Email<input name="email" type="email" required autoComplete="username"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button disabled={busy}>Sign in</button></form><p>Only accounts assigned the store_admin role by the project owner can manage this store. Create your first user in Supabase Authentication, then follow the repository’s ADMIN_SETUP.md.</p></section>:<>
 <div className="studio-toolbar">
  <nav className="studio-nav" aria-label="Admin workspace">{[['rack','Rack & shelves'],['collections','Drops & appearance'],['orders',orderCount===null?'Orders':'Orders ('+orderCount+')'],['restocks','Restocks ('+restocks.length+')']].map(([id,label])=><button key={id} type="button" className="admin-action" aria-pressed={workspace===id} onClick={()=>setWorkspace(id)}>{label}</button>)}</nav>
  {['rack','collections','orders'].includes(workspace)&&<div className="drop-toolbar-row"><label>{workspace==='orders'?'Products from drop':'Editing drop'} <select value={selected?.slug??''} disabled={busy} onChange={e=>{
    if(dropDirty&&!window.confirm('Discard unsaved drop settings?'))return;
    resetSelected(drops.find(d=>d.slug===e.target.value)??null);setEditing('');setRemoveColor('');setOrderProducts([]);setActiveOrder(null);
  }}>{drops.map(d=><option key={d.slug} value={d.slug}>{d.title}{d.is_active?' · Live':''}</option>)}</select></label>{selected&&workspace!=='orders'&&<div className="studio-button-group"><button className="admin-action" form="drop-settings-form" disabled={busy||!dropDirty}>Save changes</button><button className="admin-action" type="button" disabled={busy||!dropHistory.length} onClick={()=>dispatchDrop({type:'undo'})}>Undo last change</button><button className="admin-action" type="button" disabled={busy||!savedDrop} onClick={()=>{
    if(!savedDrop||(dropDirty&&!window.confirm('Discard unsaved drop changes and reload?')))return;
    void action(async()=>{
      const rows=await load();
      const latest=rows.find(row=>row.slug===savedDrop.slug);
      resetSelected(latest??rows.find(row=>row.is_active)??rows[0]??null);
      setMessage(latest?'Saved settings reloaded.':'The previous drop no longer exists.');
    });
  }}>Reload saved drop</button><button className="admin-action" type="button" disabled={busy||dropDirty||!savedDrop?.is_published||savedDrop.is_active} onClick={()=>void action(async()=>{await api('/rest/v1/rpc/activate_drop',{method:'POST',body:JSON.stringify({p_slug:selected.slug})},token);const d=await load();resetSelected(d.find(x=>x.slug===selected.slug)??null);setMessage('Active collection changed.');})}>Make live drop</button></div>}</div>}

  <p className="studio-feedback" role="status">{busy?'Working…':[message,dropDirty?'Unsaved drop settings':''].filter(Boolean).join(' · ')}</p>
  {alertMessage&&<p className="studio-feedback" role="status">{alertMessage}</p>}
 </div>

 <section id="rack" inert={busy} hidden={workspace!=='rack'}>{selected&&<details className="admin-panel rack-constraints"><summary>Constraints</summary>
 <fieldset className="studio-group"><legend>Low-stock limits</legend>
 <label>Apply when stock is below<input form="drop-settings-form" type="number" min="1" max="999" value={selected.theme['low-stock-threshold']??''} onChange={event=>setThemeField('low-stock-threshold',event.target.value)} placeholder="5"/></label>
 <label>Maximum units per variant per order<input form="drop-settings-form" type="number" min="1" max="20" value={selected.theme['low-stock-limit']??''} onChange={event=>setThemeField('low-stock-limit',event.target.value)} placeholder="2"/></label>
 <small>Set both values to enable the rule. A variant limit overrides its product limit, which overrides this drop rule.</small>
 </fieldset></details>
}{selected&&<FeaturedRackEditor key={'picks-'+selected.slug} config={studio.featuredRack} layout={selected.theme.layout}
  products={products.filter(p=>p.drop_slug===selected.slug&&p.status==='published'&&!p.is_sample&&!studio.pictureShelves?.[p.shelf_code]?.enabled)}
  colors={colors} disabled={busy||!dropDirty} save={featuredRack=>updateStudio(s=>({...s,featuredRack}))}/>}
 {selected&&<RackEditor key={selected.slug} drop={selected.slug} shelves={shelves.filter(h=>h.drop_slug===selected.slug).sort((a,b)=>(a.rack_rank??a.display_order)-(b.rack_rank??b.display_order)||a.display_order-b.display_order)} products={products.filter(p=>p.drop_slug===selected.slug) as React.ComponentProps<typeof RackEditor>['products']} colors={colors as React.ComponentProps<typeof RackEditor>['colors']} selected={editing} select={slug=>{setEditing(slug);setVariantSlug('');setRemoveColor('');setTab('Details');}} token={token} reload={load} productEditor={productEditor}
 shelfIcons={studio.shapes} setShelfIcon={(code,icon)=>updateStudio(value=>({...value,shapes:{...value.shapes,[code]:icon}}))}/>}{selected&&<details className="studio-card shelf-settings"><summary>Picture shelves, memes &amp; add-ons</summary>
 <div className="store-form shelf-form">
 <p>Upload a picture to replace the products on one shelf. Switch back anytime.</p>
 <div className="shelf-options">
 {shelves.filter(h=>h.drop_slug===selected.slug).map(h=>{
  const id=h.shelf_code, pic=studio.pictureShelves?.[id];
  const change=(patch:Partial<NonNullable<typeof pic>>)=>updateStudio(v=>({...v,pictureShelves:{...v.pictureShelves,[id]:{image:'',alt:'',enabled:false,...v.pictureShelves?.[id],...patch}}}));
  return <fieldset className="shelf-option" key={id}><legend>{h.title}</legend>
   <div className="shelf-switch" role="group" aria-label={h.title}>
    <button type="button" aria-pressed={!pic?.enabled} onClick={()=>change({enabled:false})}>Products</button>
    <button type="button" aria-pressed={!!pic?.enabled} disabled={!pic?.image} onClick={()=>change({enabled:true})}>Picture only</button>
   </div>
   <label>{pic?.image?"Replace picture":"Upload picture"}<input type="file" accept="image/png,image/webp,image/jpeg,image/gif" disabled={busy} onChange={e=>{
    const file=e.target.files?.[0];e.target.value='';if(file)void action(async()=>change({image:colorImageUrl(await uploadRackPhoto(file,token)),enabled:true}));
   }}/></label>
   {pic?.image&&<><img className="studio-art-preview" src={pic.image} alt={pic.alt||h.title}/>
   <label>Image description<input value={pic.alt} onChange={e=>change({alt:e.target.value})}/></label>
   <button type="button" onClick={()=>change({image:'',alt:'',enabled:false})}>Remove picture</button></>}
  </fieldset>
 })}
 </div>
 <MoreDropSettings key={'meme-'+selected.slug} area="meme" studio={studio} save={setStudio} upload={uploadArtwork}/>
 <fieldset className="shelf-option"><legend>Ikakabit &amp; extras</legend>
 <p>Choose Sticker, Button pin, Ikakabit or Add-on as the product type in the rack editor. Customers can add these anytime. Checkout requires the minimum below.</p>
 <label>Storefront tab name<input maxLength={36} placeholder="Ikakabit" value={selected.theme['addon-title']??''} onChange={e=>setThemeField('addon-title',e.target.value)}/></label>
 <label>Minimum bracelets in this cart<input form="drop-settings-form" type="number" min="1" max="99" step="1" placeholder="1" value={selected.theme['addon-bracelets']??'1'} onChange={e=>setThemeField('addon-bracelets',e.target.value)}/></label>
 <label>Or minimum spend in pesos (optional)<input form="drop-settings-form" type="number" min="1" max="999999999999999" step="1" placeholder="Bracelets required when blank" value={selected.theme['addon-min']??''} onChange={e=>setThemeField('addon-min',e.target.value)}/></label>
 <label><input type="checkbox" checked={selected.theme['addon-anik']==='required'} onChange={e=>setThemeField('addon-anik',e.target.checked?'required':'standalone')}/> Apply the same requirement to Anik-anik products</label>
 <label><input type="checkbox" checked={selected.theme['addon-suggest']!=='off'} onChange={e=>setThemeField('addon-suggest',e.target.checked?'on':'off')}/> Suggest available extras at checkout, lowest price first</label>
 <small>Only qualifying products count toward the minimum. If the cart falls below it, checkout pauses and the extras stay in the cart.</small>
 </fieldset>
 <div className="studio-button-group"><button type="submit" form="drop-settings-form" disabled={busy||!dropDirty}>Save changes</button>
 <button type="button" disabled={busy||!dropHistory.length} onClick={()=>dispatchDrop({type:'undo'})}>Undo last change</button></div></div>
 </details>}</section>

 <section id="orders"  className="admin-panel" hidden={workspace!=='orders'}><h2>Orders</h2><p>Match each reported transfer against your receiving account before marking it verified.</p><nav className="studio-subnav" aria-label="Orders sections">{[['queue','Order queue'],['support','Support inbox'],['settings','Alerts & samples']].map(([id,label])=><button key={id} type="button" aria-pressed={orderPanel===id} onClick={()=>setOrderPanel(id)}>{label}</button>)}</nav>
 <div hidden={orderPanel!=='settings'}><OrderAlerts token={token} onAlert={setAlertMessage}/><CheckoutSampleAdmin token={token}/></div>
 <div hidden={orderPanel!=='support'}><SupportInbox token={token} onLookup={value=>{setQuery(value);setOrderFilter('all');setFulfillmentFilter('');setPaymentFilter('');setOrderProducts([]);setActiveOrder(null);queue.goTo(0);setOrderPanel('queue');}}/></div>
 <div hidden={orderPanel!=='queue'}>
 <nav className="studio-subnav" aria-label="Quick order filters">
  {orderFilters.map(filter=><button key={filter.id} type="button" aria-pressed={orderFilter===filter.id}
   onClick={()=>{setOrderFilter(filter.id);setActiveOrder(null);}}>{filter.label}{queue.counts[filter.id]!=null?' ('+queue.counts[filter.id]+')':''}</button>)}
 </nav>

 <details className="studio-card" open><summary>Search, filter and sort orders</summary>
 <details className="studio-card"><summary>Include products{orderProducts.length>0?' ('+orderProducts.length+')':''}</summary>
  <fieldset className="unavailable-checklist"><legend>Products in {selected?.title??'the selected drop'}</legend>
   <small>Show orders containing any checked product.</small>
   {products.filter(product=>product.drop_slug===selected?.slug).map(product=><label key={product.slug}>
    <input type="checkbox" checked={orderProducts.includes(product.slug)} onChange={event=>{
     const checked=event.target.checked;
     setOrderProducts(current=>checked?[...current,product.slug]:current.filter(slug=>slug!==product.slug));
     setActiveOrder(null);
    }}/><span>{product.name}</span>
   </label>)}
  </fieldset>
 </details>
 <div className="order-status-filters">
  <label>Fulfillment status
   <select value={fulfillmentFilter} onChange={event=>{setFulfillmentFilter(event.target.value);setActiveOrder(null);}}>
    <option value="">All fulfillment statuses</option>
    {fulfillmentStatuses.map(status=><option key={status} value={status}>{status.charAt(0).toUpperCase()+status.slice(1)}</option>)}
   </select>
  </label>
  <label>Payment status
   <select value={paymentFilter} onChange={event=>{setPaymentFilter(event.target.value);setActiveOrder(null);}}>
    <option value="">All payment statuses</option>
    {paymentFilters.map(([value,label])=><option key={value} value={value}>{label}</option>)}
   </select>
  </label>
 </div><div className="checkout-actions"><input aria-label="Find order" placeholder="Code, name, email or transfer reference" maxLength={254} value={query} onChange={e=>{setQuery(e.target.value);setActiveOrder(null);}}/><button disabled={busy} onClick={()=>void action(async()=>{await load();})}>Refresh</button><label>Sort by <select value={sort} onChange={e=>{setSort(e.target.value);setActiveOrder(null);}}><option value="review">Needs review first</option><option value="newest">Newest order</option><option value="oldest">Oldest order</option><option value="high">Price: high first</option><option value="low">Price: low first</option><option value="status">Order status</option><option value="updated">Latest status update</option></select></label></div>
 </details>
 {colors.some(variant=>variant.stock_quantity===0)&&<details className="studio-card" open><summary>Sold-out inventory</summary>
  <p>Flag zero-stock items on Received and Preparing orders that have not deducted stock.</p>
  <button type="button" className="admin-action" disabled={busy} onClick={()=>{
   if(!window.confirm('Flag zero-stock items across Received and Preparing orders? Unpaid orders without a reported transfer will have their QR paused.'))return;
   void action(async()=>{
    const count=await api('/rest/v1/rpc/flag_sold_out_order_items',{method:'POST',body:'{}'},token);
    await load();setMessage(count?count+' order(s) flagged for sold-out items.':'No additional orders needed a sold-out flag.');
   });
  }}>Flag sold-out items across orders</button>
 </details>}
 <details className="studio-card"><summary>Cancelled order cleanup</summary>
 <button className="admin-action danger" type="button" disabled={busy} onClick={()=>{
  if(!window.confirm('Permanently delete all cancelled orders and their history? Their resume links will stop working.'))return;
  void action(async()=>{const removed=await api('/rest/v1/rpc/delete_all_cancelled_store_orders',{method:'POST',body:'{}'},token);await load();setMessage(removed+' cancelled orders deleted.');});
 }}>Delete all cancelled orders</button></details>
 {queue.loading?<p role="status">Loading orders…</p>:queue.error?<p role="alert">{queue.error} Use Refresh to retry.</p>:
   !queue.rows.length?<p>{orderCount===0?'No orders yet.':'No orders match the current filters.'}</p>:null}
 {queue.rows.length>0&&<nav className="studio-button-group order-pagination" aria-label="Order pages">
   <button className="admin-action" type="button" disabled={busy||!queue.page} onClick={()=>{queue.goTo(queue.page-1);setActiveOrder(null);}}>Previous</button>
   <span role="status">{queue.start+1}–{queue.start+queue.rows.length}{queue.total!==null?' of '+queue.total:''}</span>
   <button className="admin-action" type="button" disabled={busy||!queue.hasNext} onClick={()=>{queue.goTo(queue.page+1);setActiveOrder(null);}}>Next</button>
 </nav>}
 {queue.rows.map(o=><article className="admin-order compact-order"  key={o.id}><button type="button" className="compact-order-header" aria-controls={'order-'+o.id} aria-expanded={activeOrder===o.id} onClick={()=>setActiveOrder(activeOrder===o.id?null:o.id)}><span className="order-row-toggle">Details</span><strong title={o.customer_name}>{o.customer_name}</strong><span>₱{o.total_centavos/100} · {o.order_status.charAt(0).toUpperCase()+o.order_status.slice(1)}{o.unavailable_items?" · Items unavailable":""}{o.payment_review?" · Needs review":o.transfer_reference&&o.payment_status==="demo_unpaid"?" · Verify transfer":""}</span><time>{new Date(o.created_at).toLocaleDateString()}</time><code className="order-preview-code">{o.code}</code></button><div id={'order-'+o.id} className="order-disclosure" data-open={activeOrder===o.id} inert={activeOrder!==o.id}><div><div className="studio-button-group">
 <button type="button" className="admin-action" disabled={busy} onClick={()=>void action(async()=>{await navigator.clipboard.writeText(o.code);setMessage('Order code copied.');})}>Copy order code</button>
 <button type="button" className="admin-action" disabled={busy} onClick={()=>void action(async()=>{
   await navigator.clipboard.writeText([
     'Order '+o.code,
     'Total: ₱'+(o.total_centavos/100).toFixed(2),
     'Payment: '+(o.payment_status==='demo_confirmed'?'Payment confirmed':o.payment_status==='demo_unpaid'?'Unpaid':o.payment_status.replaceAll('_',' ')),
     'Fulfillment: '+o.order_status.replaceAll('_',' '),
     ...o.items.map(item=>item.name+' · '+item.color+' × '+item.quantity),
     ...(o.tracking_code?['Tracking: '+o.tracking_code]:[]),
   ].join('\n'));
   setMessage('Order summary copied.');
 })}>Copy order summary</button>
 </div><p>{o.email}</p>{o.shipping_address&&<address>{[o.shipping_address.street,o.shipping_address.barangay,o.shipping_address.city,o.shipping_address.province||o.shipping_address.region,o.shipping_address.zip].filter(Boolean).join(", ")}</address>}{o.contact_handle&&<p>{o.contact_platform==='facebook'?'Facebook':'Instagram'} · {o.contact_handle}</p>}<div className="admin-order-actions"><a className="admin-action admin-link-button" href={orderEmail(o.email,o.code,BRAND)}>Draft order email</a>
 {o.payment_status==='demo_unpaid'&&o.order_status!=='cancelled'&&
  (o.unavailable_items&&!o.payment_ready?<small>Clear the out-of-stock notice before approving payment.</small>:
   <button className="admin-action order-qr-action" type="button" disabled={busy} onClick={()=>void action(()=>
    patch('store_orders',orderVersion(o)+'&payment_status=eq.demo_unpaid',{payment_ready:!o.payment_ready})
   )}>{o.payment_ready?'Pause payment QR':'Approve & show payment QR'}</button>)}</div>
 {['transfer_verified','demo_confirmed'].includes(o.payment_status)&&o.order_status!=='cancelled'&&o.items.some(item=>colors.some(variant=>variant.product_slug===item.slug&&variant.name===item.color&&variant.stock_quantity===0))&&
  <button className="admin-action" type="button" disabled={busy} onClick={()=>{
   if(!window.confirm('Mark matching sold-out variants on later unpaid orders? Their QR will be paused.'))return;
   void action(async()=>{
    const count=await api('/rest/v1/rpc/flag_late_sold_out_orders',{method:'POST',body:JSON.stringify({p_paid_order:o.id})},token);
    await load();setMessage(count?count+' later order(s) updated.':'No later unpaid orders needed an update.');
   });
  }}>Flag sold-out items on later orders</button>}
 {o.unavailable_items&&!o.unavailable_items.startsWith('lines:')&&<p><strong>Unavailable items</strong> {o.unavailable_items}</p>}
 {o.items.length>0&&
  <UnavailableItemsForm key={JSON.stringify([o.id,o.unavailable_items,o.items])}
   items={o.items.map(item=>({...item,stock:colors.find(color=>color.product_slug===item.slug&&color.name===item.color)?.stock_quantity}))}
   notice={o.unavailable_items} busy={busy}
   editable={!o.stock_deducted&&['received','preparing'].includes(o.order_status)&&o.payment_status!=='cancelled'}
   onSave={(lines,operation,amount)=>void action(async()=>{
    const expectedStock=lines.flatMap(index=>{
     const item=o.items[index];
     const variant=colors.find(color=>color.product_slug===item.slug&&color.name===item.color);
     return variant?[{product:item.slug,color:item.color,stock:variant.stock_quantity}]:[];
    });
    const flagged=await api('/rest/v1/rpc/save_order_stock_notice',{method:'POST',body:JSON.stringify({
     p_order:o.id,p_expected_updated_at:o.updated_at,p_lines:lines,p_action:operation,p_amount:amount??null,p_expected_stock:expectedStock,
    })},token);
    await load();
    setMessage(operation==='flag'?'Notice saved. '+flagged+' other order(s) flagged.':operation==='stock'?'Inventory and notice saved.':'Order notice saved.');
   })}/>}
 {o.order_status==='ready'&&o.stock_deducted&&o.stock_deduction_lines!=null&&<button type="button" className="admin-action" disabled={busy} onClick={()=>{
  if(window.confirm('Move this order back to Preparing and restore the inventory deducted by this order?')){
   void action(async()=>{
    await api('/rest/v1/rpc/undo_ready_order',{method:'POST',body:JSON.stringify({p_order:o.id,p_updated_at:o.updated_at})},token);
    setOrderFilter('all');setFulfillmentFilter('');
    await load();setMessage('Order moved to Preparing. Deducted stock restored.');
   });
  }
 }}>Undo Ready · restore stock</button>}
 {o.order_status==='ready'&&o.stock_deducted&&o.stock_deduction_lines==null&&<p>This Ready order has no recorded stock deduction. Review inventory before correcting it.</p>}
 {o.transfer_reference&&<p>Expected ₱{o.total_centavos/100} · Reported {o.transfer_amount_centavos?'₱'+o.transfer_amount_centavos/100:'amount not recorded'} {o.payment_review?'· Needs review':''}
 {o.payment_status==='demo_unpaid'&&<button className="admin-action" type="button" disabled={busy} onClick={()=>void action(()=>patch('store_orders',orderVersion(o)+'&payment_status=eq.demo_unpaid',{payment_review:!o.payment_review}))}>{o.payment_review?'Clear review flag':'Flag for review'}</button>}</p>}
{o.transfer_reference&&<p>Reported via {o.transfer_method==='gcash'?'GCash':'MariBank'} · {o.transfer_reference}</p>}{o.items.map((i,n)=><p key={n}>{i.quantity} × {i.name} / {i.color}</p>)}<form className="store-form" key={o.id+':'+o.updated_at} onSubmit={e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const status=f.get('status');
 const payment=String(f.get('payment'));
 if(payment!==o.payment_status&&['transfer_verified','demo_confirmed'].includes(payment)&&
    !window.confirm('Have you verified receipt of ₱'+(o.total_centavos/100).toFixed(2)+' in the receiving account?'))return;
 if(o.order_status==='ready'&&status==='preparing'&&!window.confirm('Move this order to Preparing and restore its deducted inventory?'))return;
 void action(async()=>{
  await writeOne('store_orders',orderVersion(o),token,{payment_status:payment,order_status:status,...trackingFrom(f)});
  await load();if(o.order_status==='ready'&&status==='preparing'){setOrderFilter('all');setFulfillmentFilter('');}
  setMessage('Order updated.');
 });
}}><label>Payment status<select name="payment" defaultValue={o.payment_status}><option value="demo_unpaid">{o.transfer_reference?"Reported · awaiting verification":"Unpaid"}</option>{(!o.transfer_reference||o.payment_status==='demo_confirmed')&&<option value="demo_confirmed">Payment confirmed</option>}{o.transfer_reference&&<option value="transfer_verified">Transfer verified</option>}<option value="cancelled">Cancelled</option></select></label><label>Order status<select name="status" defaultValue={o.order_status}>{fulfillmentStatuses.map(s=><option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select><small>Ready deducts stock once. Moving back to Preparing restores a recorded Ready deduction.</small></label><TrackingFields code={o.tracking_code} url={o.tracking_url}/><button className="admin-action" disabled={busy}>Save order</button></form>
 {o.order_status==='cancelled'&&<button type="button" className="admin-action danger" disabled={busy} onClick={()=>{
   if(!window.confirm('Permanently delete this cancelled order and its status history? The customer’s resume link will stop working.'))return;
   void action(async()=>{
     const deleted=await api('/rest/v1/rpc/delete_cancelled_store_order',{method:'POST',body:JSON.stringify({p_id:o.id})},token);
     await load();
     setMessage(deleted?'Cancelled order deleted.':'Order is no longer cancelled or was already removed.');
   });
 }}>Delete cancelled order</button>}</div></div></article>)}
 </div></section>
 <section id="collections" inert={busy} className="admin-panel" hidden={workspace!=='collections'}><h2>Drops & appearance</h2>
 <nav className="studio-subnav" aria-label="Drop settings sections">{[['content','Storefront text'],['appearance','Appearance'],['closed','Closed-drop notice'],['sales','Sales & visibility']].map(([id,label])=><button key={id} type="button" aria-pressed={dropPanel===id} onClick={()=>setDropPanel(id)}>{label}</button>)}</nav>
 <details className="studio-card create-drop-card" hidden={dropPanel!=='sales'}><summary>Create drop</summary><form className="store-form" onSubmit={e=>{
 e.preventDefault();
 if(dropDirty&&!window.confirm('Discard unsaved drop settings and create a new drop?'))return;
 const slug=dropTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,50).replace(/^-|-$/g,'');
 void action(async()=>{if(!slug)throw Error('Use at least one letter A–Z or number in the title.');await api('/rest/v1/rpc/create_store_drop_with_theme',{method:'POST',body:JSON.stringify({p_slug:slug,p_title:dropTitle,p_layout:newLayout})},token);const result=await load();resetSelected(result.find(d=>d.slug===slug)??null);setEditing('');setDropTitle('');setNewLayout('aero');setMessage('Draft drop created with its first shelf.');});
 }}><label>Drop title<input required maxLength={100} value={dropTitle} onChange={e=>setDropTitle(e.target.value)}/></label><label>Overall theme<select value={newLayout} onChange={e=>setNewLayout(e.target.value)}><ThemeOptions/></select></label><small>A lowercase drop code is generated from the title. Use a distinct title for each drop.</small><button disabled={busy}>Create draft drop</button></form></details>
 {savedDrop&&!savedDrop.is_active&&!savedDrop.is_published&&dropPanel==='sales'&&
  <details className="studio-card"><summary>Delete draft drop</summary>
   <p>Deletes the draft and its catalog. Drops with orders are protected.</p>
   <button type="button" className="admin-action" disabled={busy||dropDirty} onClick={()=>{
     if(!window.confirm('Permanently delete '+savedDrop.title+' and its catalog?'))return;
     void action(async()=>{
       await api('/rest/v1/rpc/delete_store_draft_drop',{method:'POST',body:JSON.stringify({p_slug:savedDrop.slug})},token);
       const remaining=await load();
       resetSelected(remaining.find(drop=>drop.is_active)??remaining[0]??null);
       setEditing('');setOrderProducts([]);
       setMessage('Draft drop deleted.');
     });
   }}>Delete draft drop</button>
  </details>}
 {selected&&<details className="studio-card" hidden={dropPanel!=='sales'}><summary>QR payment methods</summary>
  <p>Upload the original receiving QR. It appears after you confirm availability.</p>
  <div className="studio-button-group"><a className="admin-action admin-link-button" href="/images/example-qr-gcash.png" download>GCash example QR</a> <a className="admin-action admin-link-button" href="/images/example-qr-maribank.png" download>MariBank example QR</a></div><small>For testing only. These QR codes have no payment destination.</small>
  {(['gcash','maribank'] as const).map(method=><form key={selected.slug+method} className="store-form" onSubmit={e=>{
    e.preventDefault();
    const image=new FormData(e.currentTarget).get('qr');
    const drop=savedDrop;
    if(!drop||!(image instanceof File)||!image.size)return;
    void action(async()=>{
      const path=await uploadRackPhoto(image,token);
      await saveDrop({...drop,theme:{...drop.theme,['qr-'+method]:path}});
    });
  }}>
   <label>{method==='gcash'?'GCash':'MariBank'} receiving QR<input name="qr" type="file" accept="image/png,image/jpeg,image/webp" required/></label>
   {savedDrop?.theme['qr-'+method]&&<img width={110} src={colorImageUrl(savedDrop.theme['qr-'+method])} alt={method+' saved QR'}/>}
   <button disabled={busy||dropDirty}>Save QR</button>
   {savedDrop?.theme['qr-'+method]&&<button type="button" disabled={busy||dropDirty} onClick={()=>{
     const theme={...savedDrop.theme};delete theme['qr-'+method];
     void action(()=>saveDrop({...savedDrop,theme}));
   }}>Disable method</button>}
  </form>)}
 </details>}
 {selected&&<form id="drop-settings-form" className="store-form studio-drop-form" onInvalidCapture={event=>{
   const field=event.target as HTMLInputElement;
   const label=field.labels?.[0]?.firstChild?.textContent?.trim()||'Drop settings';
   setMessage(label+' — '+field.validationMessage);
 }} onSubmit={e=>{e.preventDefault();void action(()=>{for(const {role} of fontSuggestions){const value=selected.theme[role+'-google-font'];if(value&&!parseGoogleFont(value))throw Error('Use a Google Fonts CSS2 URL for one family in '+role+'.');}return saveDrop(selected);});}}><h3>{selected.title} <small>{savedDrop?.is_active?'Live':savedDrop?.is_published?'Published':'Draft'}</small></h3>
 <details className="studio-card" hidden={dropPanel!=='sales'}><summary>Contact & archive</summary><div className="studio-group"><label>Shop Instagram handle<input maxLength={31} pattern="@?[A-Za-z0-9_.]{1,30}" placeholder="@yourshop" value={selected.theme['instagram-handle']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'instagram-handle':e.target.value}})}/></label>
  <label>Order review hours or expected response time<input value={selected.theme['order-review-hours']??''} maxLength={160} placeholder="Example: Transfers are reviewed after 6 PM Philippine time." onChange={e=>setThemeField('order-review-hours',e.target.value)}/></label>
  <label><input type="checkbox" checked={selected.theme['rack-menu-archive']!=='off'} onChange={e=>setThemeField('rack-menu-archive',e.target.checked?'on':'off')}/> Show Taym Machine in this drop’s Rack menu</label>
  <label><input type="checkbox" checked={selected.theme['show-in-archive']!=='off'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'show-in-archive':e.target.checked?'on':'off'}})}/> List in Taym Machine</label>
  <small>Only published, inactive drops appear in the menu. This setting controls listing; published drops can still be opened by link.</small>

 </div></details>
 <OrderArtworkEditor key={selected.slug} theme={selected.theme} onChange={setThemeField} busy={busy} onUpload={(key,file)=>void action(async()=>{
   const path=await uploadRackPhoto(file,token);
   setThemeField(key,colorImageUrl(path));
   setMessage('Artwork uploaded. Save changes to publish it.');
 })} hidden={dropPanel!=='sales'}/>
 <nav className="studio-subnav appearance-nav" hidden={dropPanel!=='appearance'} aria-label="Appearance sections">
  {[['palette','Palette & fonts'],['art','Artwork & effects'],['featured','Featured carousel'],['bato','Bato & community'],['variants','Variant previews'],['loading','Loading screen']].map(([id,label])=>
   <button key={id} type="button" aria-pressed={appearance===id} onClick={()=>setAppearance(id)}>{label}</button>)}
 </nav>
 <details className="studio-card" open hidden={dropPanel!=='appearance'||appearance!=='featured'}><summary>Featured carousel</summary>
  <FeaturedEditor key={selected.slug} theme={selected.theme}
   products={products.filter(item=>item.drop_slug===selected.slug).map(item=>({slug:item.slug,name:item.name}))}
   collections={drops} save={value=>setThemeField('featured',value)} upload={uploadArtwork}/>
 </details>
 <div hidden={dropPanel!=='appearance'||appearance!=='bato'}>
  <MoreDropSettings key={'bato-'+selected.slug} area="bato" studio={studio} save={setStudio} upload={uploadArtwork}/>
 </div>
 <div hidden={dropPanel!=='appearance'||appearance!=='variants'}>
  <MoreDropSettings key={'variants-'+selected.slug} area="variants" studio={studio} save={setStudio} upload={uploadArtwork}
   swatches={colors.flatMap(color=>{const product=products.find(item=>item.slug===color.product_slug&&item.drop_slug===selected.slug);return product?[{id:product.slug+':'+color.slug,hex:color.swatch_hex,label:product.name+' · '+color.name}]:[];})}/>
 </div>
 {(['art','content'] as const).map(area=><details key={area} className="studio-card" hidden={area==='art'?dropPanel!=='appearance'||appearance!=='art':dropPanel!=='content'}>
  <summary>{area==='art'?'Artwork placement':'Signs, labels & shop status'}</summary>
  <DropStudioEditor key={selected.slug} area={area} theme={selected.theme} studio={studio}
   library={[...new Set([...drops,selected].flatMap(drop=>{const config=readStudio(drop.theme);return [...(config.library??[]),...Object.values(config.media??{}).flatMap(item=>item?.image?[item.image]:[])];}))]}
   save={setStudio} upload={uploadArtwork}/>
 </details>)}
 <details className="studio-card" open hidden={dropPanel!=='appearance'||appearance!=='palette'}><summary>Theme</summary><div className="studio-group">
  <label>Storefront style<select value={selected.theme.layout??'aero'} onChange={e=>setSelected({...selected,theme:{...selected.theme,...(e.target.value==='8bit'?eightBitPalette:e.target.value==='lost-found'?lostFoundPalette:{}),layout:e.target.value}})}>
   <ThemeOptions/>
  </select></label>
  {artUpload('cover','Upload cover')}
  <small>Your cover appears above the drop title. Use Artwork placement to position it as an overlay.</small>
  <p>Choose another drop to copy its colors, fonts, cover and decorations into this draft. Products and orders stay put. Review before saving or use Undo.</p>
  <label>Copy custom appearance from<select value="" onChange={event=>{
   const source=drops.find(drop=>drop.slug===event.target.value);
   if(!source)return;
   const appearance=readStudio(source.theme);
   const target=readStudio(selected.theme);
   const decor = Object.fromEntries(Object.entries(appearance).filter(([key])=>
    ['media','library','expressions','mascotFrame','memeShelf','brownout','swatches','swatchShades'].includes(key)));
   const keys=Object.keys(source.theme).filter(key=>key==='layout'||key.startsWith('background-')||key.endsWith('-google-font')||['background','surface','accent','ink','sky','button-tone','rack-tone','shadow-tone','hover-tone','detail-tone','clouds'].includes(key));
   const palette=Object.fromEntries(keys.map(key=>[key,source.theme[key]]));
   setSelected({...selected,theme:{...selected.theme,...palette,'theme-banner':source.theme['theme-banner']??'auto',layout:palette.layout==='last-trip'?'aero':palette.layout??'aero','drop-studio':JSON.stringify({...target,...decor})}});
  }}><option value="">Choose a drop</option>{drops.filter(drop=>drop.slug!==selected.slug).map(drop=><option key={drop.slug} value={drop.slug}>{drop.title}</option>)}</select></label>
  <small>Copies the selected drop’s style, palette, font presets, and custom artwork into this draft. Products, orders, and schedules stay with their own drops. Choose Save changes to apply.</small>
  {selected.theme.layout==='8bit'&&<div className="arcade-theme-preview" style={{background:themeBackground(selected.theme),color:selected.theme.ink,borderColor:selected.theme.accent}}>
   <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oxanium:wght@600;800&display=swap"/>
   <strong>PA-EXTEND PO</strong>
   <span style={{background:selected.theme['button-tone']}}>Browse the rack</span>
  </div>}
  {selected.theme.layout==='profile'&&<label>About brand image URL<input type="text" inputMode="url" pattern="https://.+|/[^/].*" placeholder="/images/profile-brand.webp" value={selected.theme['profile-image']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'profile-image':e.target.value}})}/><small>Use a public HTTPS image URL. Clear it to restore the default photo.</small></label>}

 </div></details>
<details open hidden={dropPanel!=='appearance'||appearance!=='loading'}><summary>Loading screen</summary><div className="studio-group">
 <label><input type="checkbox" checked={selected.theme['loading-progress']!=='off'} onChange={e=>setThemeField('loading-progress',e.target.checked?'on':'off')}/> Show loading indicator</label>
 <label><input type="checkbox" checked={selected.theme['loading-mascot']==='on'} onChange={e=>setThemeField('loading-mascot',e.target.checked?'on':'off')}/> Show Bato on loading screen</label>
 <label>Loading font<select value={selected.theme['loading-font']??''} onChange={e=>setThemeField('loading-font',e.target.value)}>
 <option value="">System default</option>{fontSuggestions.map(font=><option key={font.role} value={font.role}>Theme {font.role} font</option>)}
 </select></label>
 <label>Heading<input value={selected.theme['loading-heading']??''} maxLength={80} placeholder={selected.title} onChange={e=>setThemeField('loading-heading',e.target.value)}/></label>
 <label>Message<input value={selected.theme['loading-message']??''} maxLength={120} placeholder="Opening the rack…" onChange={e=>setThemeField('loading-message',e.target.value)}/></label>
 <label>Faded background image URL<input value={selected.theme['loading-background-image']??''} placeholder="https://… or /images/…" onChange={e=>setThemeField('loading-background-image',e.target.value)}/></label>
 <div className="theme-editor">{[['loading-background','Loading background','background','#ffffff'],['loading-text-color','Text','ink','#203f43'],['loading-star-color','Stars','accent','#397b72']].map(([key,label,fallback,defaultValue])=><div key={key}><label>{label}<input type="color" value={selected.theme[key]||(selected.theme[fallback]||defaultValue)} onChange={e=>setThemeField(key,e.target.value)}/></label>
 {<button type="button" onClick={()=>setThemeField(key,selected.theme[fallback]||defaultValue)}>Use drop color</button>}</div>)}</div>
 <StoreLoading preview theme={selected.theme} brand={selected.title}/>
 </div></details><details hidden={dropPanel!=='sales'}><summary>Preorder schedule</summary><div className="studio-group">{schedule("preorder_opens_at","Opens at")}{schedule("preorder_closes_at","Closes at")}</div></details><details open hidden={dropPanel!=='content'}><summary>Storefront text</summary><div className="studio-group">{field('title','Drop title')}{field('brand_name','Brand')}{field('hero_eyebrow','Eyebrow')}{field('hero_copy','Introduction')}{field('preorder_details','Collection details')}{field('sample_notice','Sample notice')}{field('about_copy','About text')}
 <section className="storefront-copy-preview" aria-label="Storefront text preview"
 style={{'--copy-bg':selected.theme.background,'--copy-surface':selected.theme.surface,'--copy-ink':selected.theme.ink,'--copy-accent':selected.theme.accent} as React.CSSProperties}>
  <small>Preview · Unsaved changes</small>
  <header>
   <p><LinkedCopy text={selected.hero_eyebrow}/></p>
   <h4><LinkedCopy text={selected.title}/></h4>
   <p><LinkedCopy text={selected.preorder_details}/></p>
   <p><LinkedCopy text={selected.hero_copy}/></p><p><LinkedCopy text={selected.sample_notice}/></p>
  </header>
  <article><h5>About <LinkedCopy text={selected.brand_name}/></h5><p><LinkedCopy text={selected.about_copy}/></p></article>
 </section>
 </div></details><details hidden={dropPanel!=='sales'}><summary>Packaging preview</summary><div className="studio-group">
 <label><input type="checkbox" checked={selected.theme['packaging-visible']!=='off'} onChange={event=>setThemeField('packaging-visible',event.target.checked?'on':'off')}/> Show packaging preview in the storefront</label>
 <label>Packaging items (one per line)<textarea value={selected.theme['packaging-items']??'Protective pouch\nCare card\nOuter mailer'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'packaging-items':e.target.value}})}/></label>
 <LinkedTextarea key={selected.slug} label="Additional note" value={selected.theme['packaging-note']??''} onChange={value=>setSelected(current=>current?{...current,theme:{...current.theme,'packaging-note':value}}:null)}/>
 <label><input type="checkbox" checked={selected.theme['packaging-confirmed']==='on'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'packaging-confirmed':e.target.checked?'on':'off'}})}/> Packaging contents are confirmed</label>
 <small>Upload up to four photos, then save the drop settings. Shoppers see the photos as a slideshow.</small>
 <label>Packaging photos<input key={selected.slug} type="file" accept="image/jpeg,image/png,image/webp" multiple
  disabled={busy||packagingPhotos.length>=4} onChange={event=>{
   const files=Array.from(event.currentTarget.files??[]);
   event.currentTarget.value='';
   if(!files.length)return;
   if(files.length>4-packagingPhotos.length){setMessage('Choose up to '+(4-packagingPhotos.length)+' more photos.');return;}
   const slug=selected.slug;
   void action(async()=>{
    const paths=await Promise.all(files.map(file=>uploadRackPhoto(file,token)));
    setSelected(current=>current?.slug===slug?{...current,theme:{...current.theme,'packaging-photos':[...packagingPhotos,...paths].join('\n')}}:current);
    setMessage('Photos uploaded. Save the drop settings to publish them.');
   });
  }}/></label>
 <div className="studio-packaging-preview" data-packaging-theme={selected.theme.layout}
  style={{color:selected.theme.ink,backgroundColor:selected.theme.surface,borderColor:selected.theme.accent}}>
  <PackagingGallery key={selected.slug+packagingPhotos.join('|')} photos={packagingPhotos} captions={captions}/>
 </div>
 {packagingPhotos.map((path,index)=><div key={path} className="studio-packaging-photo">
  <img src={colorImageUrl(path)} alt={'Packaging photo '+(index+1)}/>
  <div>
   <label>{index===0?'Lead photo caption (optional)':'Photo '+(index+1)+' caption (optional)'}
    <input maxLength={160} value={Object.hasOwn(captions,path)?captions[path]:''} onChange={event=>{
     const value=event.target.value;
     setThemeField('packaging-captions',JSON.stringify({...captions,[path]:value}));
    }}/></label>
   <div className="studio-button-group">
    {index>0&&<button type="button" className="admin-action" disabled={busy}
     onClick={()=>setThemeField('packaging-photos',[path,...packagingPhotos.filter(value=>value!==path)].join('\n'))}>Make lead photo</button>}
    {index<packagingPhotos.length-1&&<button type="button" className="admin-action" disabled={busy}
     onClick={()=>{const reordered=[...packagingPhotos];[reordered[index],reordered[index+1]]=[reordered[index+1],reordered[index]];
      setThemeField('packaging-photos',reordered.join('\n'));}}>Move down</button>}
    <button type="button" className="admin-action" disabled={busy} onClick={()=>{
     const remaining={...captions};
     delete remaining[path];
     setThemeField('packaging-photos',packagingPhotos.filter(value=>value!==path).join('\n'));
     setThemeField('packaging-captions',JSON.stringify(remaining));
    }}>Remove photo {index+1}</button>
   </div>
  </div>
 </div>)}
 </div></details><details open hidden={dropPanel!=='appearance'||appearance!=='palette'}><summary>Palette & fonts</summary><div className="studio-group">{field('heading_font_path','Custom title font URL (optional)')}{field('body_font_path','Custom body font URL (optional)')}
 <PaletteMixer key={selected.slug+':'+(selected.theme.layout??'aero')} layout={selected.theme.layout} apply={palette=>setSelected({...selected,theme:{...selected.theme,...palette}})}/>
 <MoreDropSettings key={'palette-'+selected.slug} area="palette" seed={selected.theme.accent} layout={selected.theme.layout} studio={studio} save={setStudio} upload={uploadArtwork}/>
 <div className="theme-editor">{['background','surface','accent','ink','sky','clouds',...Object.keys(secondaryTones)].map(k=><label key={k}>{secondaryTones[k as keyof typeof secondaryTones]??k}<input type="color" value={selected.theme[k]??(k==='clouds'?'#ffffff':undefined)??selected.theme[['shadow-tone','hover-tone','detail-tone'].includes(k)?'accent':'background']??'#ffffff'} onChange={e=>setSelected({...selected,theme:{...selected.theme,[k]:e.target.value}})}/></label>)}</div>
 <fieldset className="font-settings"><legend>Decoration fonts</legend>
 {fontSuggestions.map(({role,name,vibe})=>{
  const key=role+'-google-font';const value=selected.theme[key]??'';
  return <div key={role}><label>{role==='label'?'Labels and tags':role==='button'?'Buttons':role==='heading'?'Headings':'Body text'}
    <input type="url" placeholder="https://fonts.googleapis.com/css2?family=…" value={value}
      onChange={e=>{setSelected({...selected,theme:{...selected.theme,[key]:e.target.value}});}}/></label>
    <button type="button" className="admin-action" onClick={()=>setSelected({...selected,theme:{...selected.theme,[key]:googleFontUrl(name)}})}>Use {name}</button>
    <small> {vibe}</small></div>;
 })}
 </fieldset><label>Title font<select value={selected.heading_font_key} onChange={e=>setSelected({...selected,heading_font_key:e.target.value})}>{['serif','system-sans','monospace'].map(f=><option key={f}>{f}</option>)}</select></label><label>Body font<select value={selected.body_font_key} onChange={e=>setSelected({...selected,body_font_key:e.target.value})}>{['serif','system-sans','monospace'].map(f=><option key={f}>{f}</option>)}</select></label><section className="palette-font-preview" aria-label="Palette and font preview" style={{background:themeBackground(selected.theme),color:selected.theme.ink}}>
 <small>Preview of unsaved settings</small>
 <div style={{background:selected.theme.surface,borderColor:selected.theme.accent}}>
 {fontSuggestions.map(({role,name})=>{
  const font=parseGoogleFont(selected.theme[role+'-google-font']??googleFontUrl(name));
  const path=role==='heading'?selected.heading_font_path:role==='body'?selected.body_font_path:undefined;
  const custom=path&&/^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/u.test(path)?path:undefined;
  const family=font?'"'+font.name+'",sans-serif':(role==='heading'?selected.heading_font_key:selected.body_font_key)==='serif'?'serif':(role==='heading'?selected.heading_font_key:selected.body_font_key)==='monospace'?'monospace':'system-ui';
  return <div key={role} style={{fontFamily:custom?'Preview-'+role+', '+family:family}}>
   {custom&&<style>{`@font-face{font-family:Preview-${role};src:url(${JSON.stringify(custom)});font-display:swap}`}</style>}
   {font&&<link rel="stylesheet" href={font.url}/>}
   {role==='heading'?<h4><LinkedCopy text={selected.title}/></h4>:role==='button'?<span className="preview-shop-button" style={{background:selected.theme['button-tone']??selected.theme.surface,borderColor:selected.theme.accent}}>Browse the rack</span>:role==='body'?<p><LinkedCopy text={selected.hero_copy||'See how your storefront copy will look.'}/></p>:<small><LinkedCopy text={selected.hero_eyebrow||'Collection label'}/></small>}
  </div>;
 })}
 </div></section>

 </div></details><details hidden={dropPanel!=='appearance'||appearance!=='art'}><summary>Background & effects</summary><div className="studio-group"> <fieldset id="decorations" className="font-settings"><legend>Decorations</legend>
  {(['background-pattern','loading-pattern'] as const).map(key=><div key={key}><label>
    {key==='background-pattern'?'Storefront background':'Loading screen background'}
    <select value={selected.theme[key]??''} onChange={e=>setThemeField(key,e.target.value)}>
      {backgroundOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select>
    </label>
    <label>Texture color<input type="color" value={selected.theme[key==='background-pattern'?'background':'loading-background']||selected.theme.background||'#ffffff'} onChange={e=>setThemeField(key==='background-pattern'?'background':'loading-background',e.target.value)}/></label>
    {key==='background-pattern'?artUpload('background','Upload storefront background'):artUpload('loading','Upload loading background')}
    <small>Hide the uploaded image to see the texture.</small>
    <span role="img" aria-label={key==='background-pattern'?'Storefront background preview':'Loading background preview'}
      style={{display:'block',minHeight:92,border:'1px solid currentColor',borderRadius:6,background:themeBackground(selected.theme,key==='background-pattern'?'page':'loading')}}/>
  </div>)}
  <LinkedTextarea label="Rack heading" value={selected.theme['rack-heading']??''} onChange={value=>setThemeField('rack-heading',value)}/>
  <small>Leave blank to use the drop title.</small>
  <label>Faded background image URL<input type="url" pattern="https://.+" placeholder="https://…" value={selected.theme['background-image']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'background-image':e.target.value}})}/></label>
  <small>Use a public HTTPS image URL. Clear this field to remove the image.</small>
  <label>Background image visibility<input type="range" min="5" max="40" value={selected.theme['background-image-opacity']??'18'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'background-image-opacity':e.target.value}})}/></label>
  <label><input type="checkbox" checked={selected.theme['hero-sparkles']!=='off'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'hero-sparkles':e.target.checked?'on':'off'}})}/> Hero sparkles</label>
  <label>Background click effect<select value={selected.theme['click-effect']??'off'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'click-effect':e.target.value}})}><option value="off">Off</option><option value="sparkle">Star burst</option><option value="ripple">Star ripple</option></select></label>
  {(['title','rack','shelf'] as const).map(area=><label key={area}>{area==='title'?'Title':area==='rack'?'Rack':'Shelf'} click effect
   <select value={selected.theme[area+'-click-effect']??'off'} onChange={e=>setSelected({...selected,theme:{...selected.theme,[area+'-click-effect']:e.target.value}})}>
    <option value="off">Off</option><option value="sparkle">Star burst</option><option value="ripple">Star ripple</option><option value="bubbles">Floating stars</option>
   </select></label>)}
  <small>Effects ignore form fields and buttons and respect reduced motion.</small>
 </fieldset>
</div></details>
 <details className="studio-card" open hidden={dropPanel!=='closed'}><summary>Closed-drop notice</summary>
 <div className="studio-group">
  <label>Closed-drop notice image URL<input value={selected.theme['closed-drop-image']==='off'?'':selected.theme['closed-drop-image']??''} inputMode="url" placeholder="https://… or /images/…" onChange={e=>setThemeField('closed-drop-image',e.target.value)}/></label>
  <label>Upload closed-drop image<input type="file" accept="image/*" disabled={busy} onChange={e=>{
    const file=e.currentTarget.files?.[0];
    const slug=selected.slug;
    e.currentTarget.value='';
    if(file)void action(async()=>{
      const path=colorImageUrl(await uploadRackPhoto(file,token));
      setSelected(current=>current?.slug===slug?{...current,theme:{...current.theme,'closed-drop-image':path}}:current);
      setMessage('Image uploaded. Save changes to publish it.');
    });
  }}/></label>
  <div className="checkout-actions">

    <button type="button" onClick={()=>setThemeField('closed-drop-image','off')}>Hide image</button>
  </div>
  {closedArt &&
    <img src={closedArt} alt="Closed-drop notice preview" className="studio-art-preview"/>}

 </div></details><div className="studio-save checkout-actions"><label><input type="checkbox" disabled={selected.is_active&&selected.is_published} checked={selected.is_published} onChange={e=>setSelected({...selected,is_published:e.target.checked})}/> Published</label>{selected.is_active&&<small>Make another drop live before unpublishing this one.</small>}</div>
 </form>}
 </section>
 <section id="restocks" className="admin-panel" hidden={workspace!=='restocks'}><h2>Restock requests</h2>
 {restocks.length ? <ul>{restocks.map(r=><li key={r.product_slug+r.color_slug+r.email}>{r.product_slug} / {r.color_slug} · {r.email}</li>)}</ul> : <p>No requests yet.</p>}
 </section>
 </>}
 </main>;
}

const lostFoundPalette = {
 background:'#eee3c8', surface:'#fff9e9', ink:'#28283a', accent:'#843c4b',
 sky:'#e9dcb6','button-tone':'#f3ddac','rack-tone':'#e4e7cd',
 'shadow-tone':'#74624e','hover-tone':'#e8ca9d','detail-tone':'#843c4b',
};

function ThemeOptions() {
 return <>
  <option value="aero">Frutiger Aero</option>
  <option value="professional">Professional</option>
  <option value="profile">{'GM POH :">'}</option>
  <option value="sari-sari">BAWAL MANGUTANG</option>
  <option value="fiesta">Fiesta sa Kanto</option>
  <option value="8bit">PA-EXTEND PO</option>
  <option value="lost-found">Lost &amp; Found, 2009</option>
 </>;
}

function VariantSymbol({value='star'}:{value?:string}) {
 return <label>Storefront symbol
  <select name="shape" defaultValue={value}>
   <option value="star">★ Star</option>
   <option value="diamond">◆ Diamond</option>
   <option value="crescent">🌙 Crescent</option>
   <option value="triangle">▲ Triangle</option>
   <option value="square">■ Square</option>
   <option value="circle">● Circle</option>
  </select>
 </label>;
}

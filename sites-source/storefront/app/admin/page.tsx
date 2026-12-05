'use client';
import {SupportInbox} from '@/components/support-inbox';
import {OrderAlerts} from '@/components/order-alerts';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import './studio.css';
import { SquarePhoto, squareCrop } from '@/components/square-photo';
import { PaletteMixer } from '@/components/palette-mixer';
import { fontSuggestions,googleFontUrl,parseGoogleFont,secondaryTones } from '@/lib/theme-fonts';
import { colorImageUrl } from '@/lib/colors';
import { RackEditor, uploadRackPhoto } from '@/components/rack-editor';
import {api} from '@/lib/supabase';
import type {Drop} from '@/lib/catalog';
type Order={payment_ready?:boolean;payment_review?:boolean;transfer_amount_centavos?:number;transfer_method?:string;transfer_reference?:string;id:string;code:string;customer_name:string;email:string;contact_platform?:string;contact_handle?:string;total_centavos:number;payment_status:string;order_status:string;created_at:string;updated_at:string;items:{name:string;color:string;quantity:number}[]};
export default function Admin(){
 const [token,setToken]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[orders,setOrders]=useState<Order[]>([]),[drops,setDrops]=useState<Drop[]>([]),[selected,setSelected]=useState<Drop|null>(null),[products,setProducts]=useState<Record<string,any>[]>([]),[colors,setColors]=useState<Record<string,any>[]>([]),[query,setQuery]=useState('');
 const [workspace,setWorkspace]=useState('rack');
 const savedDrop=drops.find(d=>d.slug===selected?.slug);
 const dropDirty=!!selected&&JSON.stringify(selected)!==JSON.stringify(savedDrop);
 const [sort,setSort]=useState('newest');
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
 async function load(t=token){const [o,d,p,c,r,h]=await Promise.all([api('/rest/v1/store_orders?select=*&order=created_at.desc&limit=100',{},t),api('/rest/v1/drops?select=*&order=slug',{},t),api('/rest/v1/products?select=*&order=display_order',{},t),api('/rest/v1/product_colors?select=*&order=display_order',{},t),api('/rest/v1/restock_requests?select=product_slug,color_slug,email&order=requested_at.desc&limit=100',{},t),api('/rest/v1/shelves?select=*',{},t)]);setRestocks(r);setShelves(h);setOrders(o);setDrops(d);setProducts(p);setColors(c);return d as Drop[];}
 async function action(fn:()=>Promise<void>){setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);await action(async()=>{const session=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});if(session.user?.app_metadata?.role!=='store_admin')throw new Error('This account has no store admin role. Ask the project owner to grant access.');const available=await load(session.access_token);setSelected(available.find(d=>d.is_active)??available[0]??null);setToken(session.access_token);});}
 async function patch(table:string,filter:string,values:object){await api('/rest/v1/'+table+'?'+filter,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(values)},token);const fresh=await load();if(table==='drops')setSelected(current=>fresh.find(d=>d.slug===current?.slug)??current);setMessage('Saved. Storefront refreshes within 30 seconds.');}
 function schedule(name:'preorder_opens_at'|'preorder_closes_at',label:string){
  const value=selected?.[name];const local=value?new Date(Date.parse(value)+8*3600000).toISOString().slice(0,16):'';
  return <label>{label}<input type="datetime-local" value={local} onChange={e=>{if(selected)setSelected({...selected,[name]:e.target.value?e.target.value+':00+08:00':undefined});}}/><small>Philippine time. Leave blank for no limit.</small></label>;
 }
 function field(name:keyof Drop,label:string){return <label key={name}>{label}<textarea value={String(selected?.[name]??'')} onChange={e=>setSelected(selected?{...selected,[name]:e.target.value}:null)}/></label>;}
 const productEditor = selected&&editing&&<details id="edit-product" className="admin-panel admin-fold" open><summary>Edit {editedProduct?.name??"product"}</summary><div className="checkout-actions editor-tabs" aria-label="Product settings">{['Details','Colors & Stock','Photos'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setRemoveColor("");}}>{t}</button>)}</div>
 {tab!=="Details"&&(variant?<label className="variant-picker">Editing variation
   <select disabled={busy} value={variant.slug} onChange={e=>{setVariantSlug(e.target.value);setRemoveColor('');}}>
    {productVariants.map(c=><option key={c.slug} value={c.slug}>{c.name} · {c.is_visible?'Visible':'Hidden'} · {c.stock_quantity==null?'Untracked stock':c.stock_quantity+' in stock'}</option>)}
   </select>
   <small>Save changes before switching variations or tabs.</small>
 </label>:<p>No variations yet. Add one under Colors &amp; Stock.</p>)}
 {products.filter(p=>p.drop_slug===selected.slug&&p.slug===editing).map(p=><article key={p.slug} className="admin-product">{tab==="Details"&&<form className="store-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(()=>patch('products','slug=eq.'+p.slug,{name:f.get('name'),description:f.get('description'),materials:f.get('materials'),sizing:f.get('sizing'),featured:f.get('featured')==='on',price_centavos:Math.round(Number(f.get('price'))*100)}));}}><h3>{p.name}</h3><label><input name="featured" type="checkbox" defaultChecked={p.featured}/> Featured on shelf</label><label>Name<input name="name" defaultValue={p.name} required/></label><label>Price in pesos<input name="price" type="number" min="1" step="0.01" defaultValue={p.price_centavos/100} required/></label>{['description','materials','sizing'].map(k=><label key={k}>{k}<textarea name={k} defaultValue={p[k]??''}/></label>)}<button disabled={busy}>Save product</button></form>}
 {tab==='Colors & Stock'&&<details className="variant-create"><summary>Add a variation</summary><form className="store-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const slug=crypto.randomUUID().slice(0,8);void action(async()=>{await api('/rest/v1/product_colors',{method:'POST',body:JSON.stringify({product_slug:p.slug,slug,name:String(f.get('name')).trim(),shape:f.get('shape'),swatch_hex:f.get('hex'),stock_quantity:0,is_visible:false,display_order:Math.max(0,...colors.filter(c=>c.product_slug===p.slug).map(c=>Number(c.display_order)))+1})},token);await load();setVariantSlug(slug);setMessage('Variation added as hidden. Add a photo and enable visibility when ready.');});}}><label>Variation name<input name="name" required pattern=".*\S.*"/></label><label>Swatch<input name="hex" type="color" defaultValue="#a8a0dd"/></label><VariantSymbol/><button disabled={busy}>Create hidden variation</button></form></details>}
 {tab==='Photos'&&productVariants.filter(c=>c.slug===variant?.slug).map(c=><form className="store-form color-editor" key={JSON.stringify([c.slug,c.image_path,c.lifestyle_path,c.mockup_paths])} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(async()=>{const values:Record<string,string|string[]|null>={};for(const field of ['image_path','lifestyle_path']){const file=f.get(field);if(file instanceof File&&file.size)values[field]=await uploadRackPhoto(await squareCrop(file,JSON.parse(String(f.get(field+"_crop")||"null"))??undefined),token);}if(f.get("lifestyle_remove")==="on"&&!values.lifestyle_path)values.lifestyle_path=null;const mockups:string[]=[];for(let i=0;i<Math.max(3,c.mockup_paths?.length??0);i++){const field='mockup_'+i;const file=f.get(field);if(file instanceof File&&file.size){mockups.push(await uploadRackPhoto(await squareCrop(file,JSON.parse(String(f.get(field+"_crop")||"null"))??undefined),token));}else if(f.get(field+'_remove')!=='on'&&c.mockup_paths?.[i])mockups.push(c.mockup_paths[i]);}values.mockup_paths=mockups;if(Object.keys(values).length)await patch('product_colors','product_slug=eq.'+p.slug+'&slug=eq.'+c.slug,values);});}}><h4>{c.name}</h4><div className="variant-fields"><SquarePhoto name="image_path" label="Product photo" current={c.image_path?colorImageUrl(c.image_path):undefined}/><SquarePhoto name="lifestyle_path" label="Mockup 1 · Lifestyle photo" current={c.lifestyle_path?colorImageUrl(c.lifestyle_path):undefined}/>{c.lifestyle_path&&<label><input type="checkbox" name="lifestyle_remove"/> Remove lifestyle photo</label>}</div><details className="variant-advanced"><summary>More gallery mockups</summary><fieldset className="variant-fields"><small className="variant-help">Mockup 1 appears first when extra mockups are set. The primary product photo stays on the rack.</small>{Array.from({length:Math.max(3,c.mockup_paths?.length??0)},(_,i)=><div key={i}><SquarePhoto name={'mockup_'+i} label={'Mockup '+(i+2)} current={c.mockup_paths?.[i]?colorImageUrl(c.mockup_paths[i]):undefined}/>{c.mockup_paths?.[i]&&<label><input type="checkbox" name={'mockup_'+i+'_remove'}/> Remove mockup {i+2}</label>}</div>)}</fieldset></details><button disabled={busy}>Save photos</button></form>)}
 {tab==='Colors & Stock'&&productVariants.filter(c=>c.slug===variant?.slug).map(c=><form className="store-form color-editor" key={c.slug} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(()=>patch('product_colors','product_slug=eq.'+p.slug+'&slug=eq.'+c.slug,{name:f.get('name'),shape:f.get('shape'),is_visible:f.get('visible')==='on',stock_quantity:f.get('stock')===''?null:Number(f.get('stock')),low_stock_threshold:Number(f.get('threshold')),preorder_limit:f.get('limit')?Number(f.get('limit')):null,lifestyle_path:f.get('lifestyle')||null,swatch_hex:f.get('hex'),image_path:f.get('image')||null,image_alt:f.get('alt')||null}));}}><h4>{c.name}</h4>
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
 {p.status==='draft'&&removeColor===c.slug&&<div><p>Remove {c.name} from this draft?</p><button type="button" disabled={busy} onClick={()=>void action(async()=>{await api('/rest/v1/product_colors?product_slug=eq.'+encodeURIComponent(p.slug)+'&slug=eq.'+encodeURIComponent(c.slug),{method:'DELETE'},token);setRemoveColor('');await load();setMessage('Color removed.');})}>Confirm removal</button></div>}
 </form>)}</article>)}</details>;
 return <main className="admin-page"><header><Link href="https://odd-objects-craft-store.workspace-073240.chatgpt.site/">← Storefront</Link><p className="eyebrow">ODD OBJECTS / STUDIO</p><h1>Store control room</h1><p>Drops, colors and orders in one place.</p>{token&&<button className="admin-action" onClick={()=>{void api('/auth/v1/logout',{method:'POST'},token).catch(()=>{});setToken('');setOrders([]);}}>Sign out</button>}</header>{!token&&<p role="status">{message}</p>}
 {!token?<section className="admin-panel"><h2>Admin sign in</h2><form className="store-form" onSubmit={login}><label>Email<input name="email" type="email" required autoComplete="username"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button disabled={busy}>Sign in</button></form><p>Only accounts assigned the store_admin role by the project owner can manage this store. Create your first user in Supabase Authentication, then follow the repository’s ADMIN_SETUP.md.</p></section>:<>
 <div className="studio-toolbar">
  <label>Editing drop <select value={selected?.slug??''} disabled={busy} onChange={e=>{
    if(dropDirty&&!window.confirm('Discard unsaved drop settings?'))return;
    setSelected(drops.find(d=>d.slug===e.target.value)??null);setEditing('');setRemoveColor('');
  }}>{drops.map(d=><option key={d.slug} value={d.slug}>{d.title}{d.is_active?' · Live':''}</option>)}</select></label>
  <nav className="studio-nav" aria-label="Admin workspace">{[['rack','Rack & shelves'],['collections','Drops & appearance'],['orders','Orders ('+orders.length+')'],['restocks','Restocks ('+restocks.length+')']].map(([id,label])=><button key={id} type="button" className="admin-action" aria-pressed={workspace===id} onClick={()=>setWorkspace(id)}>{label}</button>)}</nav>
  <p className="studio-feedback" role="status">{busy?'Working…':message|| (dropDirty?'Unsaved drop settings':'')}</p>
 </div>

 <section id="rack" hidden={workspace!=='rack'}>{selected&&<RackEditor key={selected.slug} drop={selected.slug} shelves={shelves.filter(h=>h.drop_slug===selected.slug).sort((a,b)=>(a.rack_rank??a.display_order)-(b.rack_rank??b.display_order)||a.display_order-b.display_order)} products={products.filter(p=>p.drop_slug===selected.slug) as React.ComponentProps<typeof RackEditor>['products']} colors={colors as React.ComponentProps<typeof RackEditor>['colors']} selected={editing} select={slug=>{setEditing(slug);setVariantSlug('');setRemoveColor('');setTab('Details');}} token={token} reload={load} productEditor={productEditor}/>}</section>

 <section id="orders" className="admin-panel" hidden={workspace!=='orders'}><h2>Orders</h2><p>Match each reported transfer against your receiving account before marking it verified.</p><OrderAlerts token={token}/><SupportInbox token={token} onLookup={setQuery}/><div className="checkout-actions"><input aria-label="Find order" placeholder="Search code, name or email" value={query} onChange={e=>setQuery(e.target.value)}/><button disabled={busy} onClick={()=>void action(async()=>{await load();})}>Refresh</button><label>Sort by <select value={sort} onChange={e=>setSort(e.target.value)}><option value="review">Needs review first</option><option value="newest">Newest order</option><option value="oldest">Oldest order</option><option value="high">Price: high first</option><option value="low">Price: low first</option><option value="status">Order status</option><option value="updated">Latest status update</option></select></label></div>
 {!orders.length&&<p>No orders yet. Create a sample order from the storefront to test the full flow.</p>}
 {orders.filter(o=>(o.code+o.customer_name+o.email+(o.transfer_reference??"")).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='review'?Number(Boolean(b.payment_review))-Number(Boolean(a.payment_review))||b.updated_at.localeCompare(a.updated_at):sort==='high'?b.total_centavos-a.total_centavos:sort==='low'?a.total_centavos-b.total_centavos:sort==='oldest'?a.created_at.localeCompare(b.created_at):sort==='status'?a.order_status.localeCompare(b.order_status):sort==='updated'?b.updated_at.localeCompare(a.updated_at):b.created_at.localeCompare(a.created_at)).map(o=><article className="admin-order compact-order"  key={o.id}><details><summary className="compact-order-header"><span className="order-row-toggle">Details</span><strong title={o.customer_name}>{o.customer_name}</strong><span>₱{o.total_centavos/100} · {o.order_status}</span><time>{new Date(o.created_at).toLocaleDateString()}</time></summary><p>{o.email}</p>{o.contact_handle&&<p>{o.contact_platform==='facebook'?'Facebook':'Instagram'} · {o.contact_handle}</p>}<code>{o.code}</code> <a href={'mailto:'+encodeURIComponent(o.email)+'?subject='+encodeURIComponent('Your ODD OBJECTS order')+'&body='+encodeURIComponent('Your private order code is '+o.code+'.')}>Email order code</a>
 {o.payment_status==='demo_unpaid'&&o.order_status!=='cancelled'&&<p><button type="button" disabled={busy} onClick={()=>void action(()=>patch('store_orders','id=eq.'+o.id+'&payment_status=eq.demo_unpaid',{payment_ready:!o.payment_ready}))}>{o.payment_ready?'Pause QR payment':'Confirm availability and show QR'}</button></p>}
 {o.transfer_reference&&<p>Expected ₱{o.total_centavos/100} · Reported {o.transfer_amount_centavos?'₱'+o.transfer_amount_centavos/100:'amount not recorded'} {o.payment_review?'· Needs review':''}
 {o.payment_status==='demo_unpaid'&&<button type="button" disabled={busy} onClick={()=>void action(()=>patch('store_orders','id=eq.'+o.id+'&payment_status=eq.demo_unpaid',{payment_review:!o.payment_review}))}>{o.payment_review?'Clear review flag':'Flag for review'}</button>}</p>}
{o.transfer_reference&&<p>Reported via {o.transfer_method==='gcash'?'GCash':'MariBank'} · {o.transfer_reference}</p>}{o.items.map((i,n)=><p key={n}>{i.quantity} × {i.name} / {i.color}</p>)}<form className="store-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(()=>patch('store_orders','id=eq.'+o.id,{payment_status:f.get('payment'),order_status:f.get('status')}));}}><label>Payment status<select name="payment" defaultValue={o.payment_status}><option value="demo_unpaid">{o.transfer_reference?"Reported · awaiting verification":"Unpaid"}</option>{!o.transfer_reference&&<option value="demo_confirmed">Demo confirmed</option>}{o.transfer_reference&&<option value="transfer_verified">Transfer verified</option>}<option value="cancelled">Cancelled</option></select></label><label>Order status<select name="status" defaultValue={o.order_status}>{['received','preparing','ready','shipped','completed','cancelled'].map(s=><option key={s}>{s}</option>)}</select></label><button disabled={busy}>Save status</button></form></details></article>)}
 </section>
 <section id="collections" className="admin-panel" hidden={workspace!=='collections'}><h2>Drops & appearance</h2>
 <details><summary className="admin-action">+ Create drop</summary><form className="store-form" onSubmit={e=>{
 e.preventDefault();
 const slug=dropTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,50).replace(/^-|-$/g,'');
 void action(async()=>{if(!slug)throw Error('Use at least one letter A–Z or number in the title.');await api('/rest/v1/rpc/create_store_drop_with_theme',{method:'POST',body:JSON.stringify({p_slug:slug,p_title:dropTitle,p_layout:newLayout})},token);const result=await load();setSelected(result.find(d=>d.slug===slug)??null);setEditing('');setDropTitle('');setNewLayout('aero');setMessage('Draft drop created with its first shelf.');});
 }}><label>Drop title<input required maxLength={100} value={dropTitle} onChange={e=>setDropTitle(e.target.value)}/></label><label>Overall theme<select value={newLayout} onChange={e=>setNewLayout(e.target.value)}><ThemeOptions/></select></label><small>A lowercase drop code is generated from the title. Use a distinct title for each drop.</small><button disabled={busy}>Create draft drop</button></form></details>
 {selected&&<details><summary>QR payment methods</summary>
  <p>Upload the original receiving QR. The whole image is shown at checkout after an order is created.</p>
  {(['gcash','maribank'] as const).map(method=><form key={selected.slug+method} className="store-form" onSubmit={e=>{
    e.preventDefault();
    const image=new FormData(e.currentTarget).get('qr');
    const drop=savedDrop;
    if(!drop||!(image instanceof File)||!image.size)return;
    void action(async()=>{
      const path=await uploadRackPhoto(image,token);
      await patch('drops','slug=eq.'+encodeURIComponent(drop.slug),{theme:{...drop.theme,['qr-'+method]:path}});
    });
  }}>
   <label>{method==='gcash'?'GCash':'MariBank'} receiving QR<input name="qr" type="file" accept="image/png,image/jpeg,image/webp" required/></label>
   {savedDrop?.theme['qr-'+method]&&<img width={110} src={colorImageUrl(savedDrop.theme['qr-'+method])} alt={method+' saved QR'}/>}
   <button disabled={busy||dropDirty}>Save QR</button>
   {savedDrop?.theme['qr-'+method]&&<button type="button" disabled={busy||dropDirty} onClick={()=>{
     const theme={...savedDrop.theme};delete theme['qr-'+method];
     void action(()=>patch('drops','slug=eq.'+encodeURIComponent(savedDrop.slug),{theme}));
   }}>Disable method</button>}
  </form>)}
 </details>}
 {selected&&<form className="store-form studio-drop-form" onSubmit={e=>{e.preventDefault();void action(()=>{for(const {role} of fontSuggestions){const value=selected.theme[role+'-google-font'];if(value&&!parseGoogleFont(value))throw Error('Use a Google Fonts CSS2 URL for one family in '+role+'.');}return patch('drops','slug=eq.'+encodeURIComponent(selected.slug),{...selected,preorder_opens_at:selected.preorder_opens_at||null,preorder_closes_at:selected.preorder_closes_at||null});});}}><h3>{selected.title} <small>{savedDrop?.is_active?'Live':savedDrop?.is_published?'Published':'Draft'}</small></h3>
 <fieldset className="studio-group"><legend>Overall theme</legend><label>Shop Instagram handle<input maxLength={31} pattern="@?[A-Za-z0-9_.]{1,30}" placeholder="@yourshop" value={selected.theme['instagram-handle']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'instagram-handle':e.target.value}})}/></label>
  <label><input type="checkbox" checked={selected.theme['show-in-archive']!=='off'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'show-in-archive':e.target.checked?'on':'off'}})}/> List in View previous drops</label>
  <small>Only published, inactive drops appear in the menu. This setting controls listing; published drops can still be opened by link.</small>

  <label>Storefront style<select value={selected.theme.layout??'aero'} onChange={e=>setSelected({...selected,theme:{...selected.theme,layout:e.target.value}})}>
   <ThemeOptions/>
  </select></label>
  <small>Saved per drop. The active drop sets the storefront style.</small>
  {selected.theme.layout==='profile'&&<label>About brand image URL<input type="text" inputMode="url" pattern="https://.+|/[^/].*" placeholder="/images/profile-brand.webp" value={selected.theme['profile-image']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'profile-image':e.target.value}})}/><small>Use a public HTTPS image URL. Clear it to restore the default photo.</small></label>}

 </fieldset>
<details><summary>Preorder schedule</summary><div className="studio-group">{schedule("preorder_opens_at","Opens at")}{schedule("preorder_closes_at","Closes at")}</div></details><details><summary>Storefront text</summary><div className="studio-group">{field('title','Drop title')}{field('brand_name','Brand')}{field('hero_eyebrow','Eyebrow')}{field('hero_copy','Introduction')}{field('preorder_details','Collection details')}{field('sample_notice','Sample notice')}{field('about_copy','About text')}</div></details><details><summary>Packaging preview</summary><div className="studio-group">
 <label>Packaging items (one per line)<textarea value={selected.theme['packaging-items']??'Protective pouch\nCare card\nOuter mailer'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'packaging-items':e.target.value}})}/></label>
 <label>Additional note<textarea value={selected.theme['packaging-note']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'packaging-note':e.target.value}})}/></label>
 <label><input type="checkbox" checked={selected.theme['packaging-confirmed']==='on'} onChange={e=>setSelected({...selected,theme:{...selected.theme,'packaging-confirmed':e.target.checked?'on':'off'}})}/> Packaging contents are confirmed</label>
 <small>Until confirmed, shoppers see this as a proposed set. The illustration is generic.</small>
 </div></details><details><summary>Palette & fonts</summary><div className="studio-group">{field('heading_font_path','Custom title font URL (optional)')}{field('body_font_path','Custom body font URL (optional)')}
 <PaletteMixer key={selected.slug} apply={palette=>setSelected({...selected,theme:{...selected.theme,...palette}})}/>
 <div className="theme-editor">{['background','surface','accent','ink','sky',...Object.keys(secondaryTones)].map(k=><label key={k}>{secondaryTones[k as keyof typeof secondaryTones]??k}<input type="color" value={selected.theme[k]??selected.theme[['shadow-tone','hover-tone','detail-tone'].includes(k)?'accent':'background']??'#ffffff'} onChange={e=>setSelected({...selected,theme:{...selected.theme,[k]:e.target.value}})}/></label>)}</div>
 <fieldset className="font-settings"><legend>Decoration fonts</legend>
 {fontSuggestions.map(({role,name,vibe})=>{
  const key=role+'-google-font';const value=selected.theme[key]??'';
  return <div key={role}><label>{role==='label'?'Labels and tags':role==='button'?'Buttons':role==='heading'?'Headings':'Body text'}
    <input type="url" placeholder="https://fonts.googleapis.com/css2?family=…" value={value}
      onChange={e=>{setSelected({...selected,theme:{...selected.theme,[key]:e.target.value}});}}/></label>
    <button type="button" className="admin-action" onClick={()=>setSelected({...selected,theme:{...selected.theme,[key]:googleFontUrl(name)}})}>Use {name}</button>
    <small> {vibe}</small></div>;
 })}
 </fieldset><label>Title font<select value={selected.heading_font_key} onChange={e=>setSelected({...selected,heading_font_key:e.target.value})}>{['serif','system-sans','monospace'].map(f=><option key={f}>{f}</option>)}</select></label><label>Body font<select value={selected.body_font_key} onChange={e=>setSelected({...selected,body_font_key:e.target.value})}>{['serif','system-sans','monospace'].map(f=><option key={f}>{f}</option>)}</select></label></div></details><details><summary>Decorations</summary><div className="studio-group"> <fieldset id="decorations" className="font-settings"><legend>Decorations</legend>
  <label>Rack heading<input maxLength={100} placeholder={selected.title} value={selected.theme['rack-heading']??''} onChange={e=>setSelected({...selected,theme:{...selected.theme,'rack-heading':e.target.value}})}/></label>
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
</div></details><div className="studio-save checkout-actions"><label><input type="checkbox" checked={selected.is_published} onChange={e=>setSelected({...selected,is_published:e.target.checked})}/> Published</label><button disabled={busy}>Save collection</button><button type="button" disabled={busy||dropDirty||!savedDrop?.is_published||savedDrop.is_active} onClick={()=>void action(async()=>{await api('/rest/v1/rpc/activate_drop',{method:'POST',body:JSON.stringify({p_slug:selected.slug})},token);const d=await load();setSelected(d.find(x=>x.slug===selected.slug)??null);setMessage('Active collection changed.');})}>Make active drop</button>{dropDirty&&<small>Save changes before switching the live drop.</small>}</div>
 </form>}
 </section>
 <section id="restocks" className="admin-panel" hidden={workspace!=='restocks'}><h2>Restock requests</h2>
 {restocks.length ? <ul>{restocks.map(r=><li key={r.product_slug+r.color_slug+r.email}>{r.product_slug} / {r.color_slug} · {r.email}</li>)}</ul> : <p>No requests yet.</p>}
 </section>
 </>}
 </main>;
}

function ThemeOptions() {
 return <>
  <option value="aero">Frutiger Aero</option>
  <option value="professional">Professional</option>
  <option value="profile">MySpace era / Jejemon profile</option>
  <option value="sari-sari">Sari-Sari Counter</option>
  <option value="fiesta">Fiesta sa Kanto</option>
  <option value="last-trip">Last Trip</option>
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

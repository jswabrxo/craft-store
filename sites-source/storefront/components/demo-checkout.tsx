'use client';
import {BRAND,readStudio} from '@/lib/drop-studio';
import {CheckoutExtras} from './extras';
import { CheckoutIcon } from './checkout-icon';
import { ResumeInfo } from './resume-info';
import { OrderTracking } from './order-tracking';
import { CheckoutSample } from './checkout-sample';
import { PhilippineAddress } from './philippine-address';
import { QrPayment } from './qr-payment';
import { useState, useRef, useEffect, useEffectEvent, type FormEvent, type ReactNode } from 'react';
import {colorImageUrl} from '@/lib/colors';
import { peso } from '@/lib/products';
import { rpc } from '@/lib/supabase';
import { useRackSession } from './rack-session';
function savedOrderCodes():string[]{
 const codes:string[]=[];
 for(const load of [()=>window.localStorage,()=>window.sessionStorage]){
  try{
   const storage=load();
   const last=storage.getItem('odd-last-code');
   const history:unknown=JSON.parse(storage.getItem('odd-order-history')||'[]');
   if(last)codes.push(last);
   if(Array.isArray(history))codes.push(...history.filter((code):code is string=>typeof code==='string'));
  }catch{}
 }
 return [...new Set(codes)].slice(0,10);
}

function rememberOrder(code:string){
 const history=JSON.stringify([code,...savedOrderCodes().filter(value=>value!==code)].slice(0,10));
 for(const load of [()=>window.localStorage,()=>window.sessionStorage]){
  try{const storage=load();storage.setItem('odd-order-history',history);storage.setItem('odd-last-code',code);}catch{}
 }
}
const fulfillment:Record<string,[string,string,string]>={
 received:['We’ve ','received',' your order.'],
 preparing:['We’re ','preparing',' your order.'],
 ready:['Your order is ','ready',' for handoff.'],
 shipped:['Your order has ','shipped','.'],
 completed:['Your order is ','complete','.'],
 cancelled:['Your order was ','cancelled','.'],
};
type Order={payment_image?:string;drop_slug?:string;status_image?:string;status_image_caption?:string;stock_over_capacity?:boolean;unavailable_items?:string;availability_items?:{line_index?:number;name:string;color:string;stock:number|null;image_path?:string}[];qr_configured?:boolean;tracking_code?:string;tracking_url?:string;transfer_method?:string;code:string;total_centavos:number;payment_status:string;order_status:string;created_at:string;updated_at?:string;transfer_reported?:boolean;payment_ready?:boolean;payment_review?:boolean;qr_theme?:Record<string,string>};
export function DemoCheckout({total,children,removeStockChecks,clearPurchasedCart,checkCartCapacity,onSupportNavigate}:{onSupportNavigate?:(navigate:()=>void)=>void;total:number;children:ReactNode;checkCartCapacity:()=>Promise<boolean>;removeStockChecks?:()=>void;clearPurchasedCart:(lines:ReturnType<typeof useRackSession>['cart'])=>void}){
 const {cart,catalog,verifyCart,cartChanges,extras}=useRackSession();const [mode,setMode]=useState<"checkout"|"status"|"stock-warning"|null>(null),[platform,setPlatform]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[code,setCode]=useState(''),[order,setOrder]=useState<Order|null>(null);
 const blocked=!!extras?.blocked;
 const samples=cart.filter(line=>catalog?.products.some(p=>p.slug===line.slug&&p.is_sample));
 const [delivery,setDelivery]=useState('delivery');
 const [correcting,setCorrecting]=useState(false);
 const [savedSelection,setSavedSelection]=useState('');
 const [resumeWarning,setResumeWarning]=useState<{x:number;y:number}>();
 useEffect(()=>{
   if(!resumeWarning)return;
   const timer=setTimeout(()=>setResumeWarning(undefined),3500);
   return ()=>clearTimeout(timer);
 },[resumeWarning]);
 const [copyFeedback,setCopyFeedback]=useState<{kind:'code'|'link'; text:string}>();
 useEffect(()=>{
   if(!copyFeedback)return;
   const timer=setTimeout(()=>setCopyFeedback(undefined),3000);
   return ()=>clearTimeout(timer);
 },[copyFeedback]);
 async function copyCode(value:string){
   try{await navigator.clipboard.writeText(value);setCopyFeedback({kind:'code',text:'Copied!'});}
   catch{setCopyFeedback({kind:'code',text:'Select and copy the code above.'});}
 }
 const [sandbox,setSandbox]=useState(false);
 const qrConfigured=!!(order?.qr_configured??(catalog?.drop.theme['qr-gcash']||catalog?.drop.theme['qr-maribank']));
 const unavailableLines=order?.unavailable_items?.startsWith('lines:')?order.unavailable_items.slice(6).split(',').map(Number):null;
 const statusItems=(order?.availability_items??[]).filter((item,index)=>!unavailableLines||unavailableLines.includes(item.line_index??index));
 const pendingAvailability=!!order&&!order.unavailable_items&&!order.payment_ready&&!order.transfer_reported&&order.payment_status==='demo_unpaid'&&order.order_status==='received'&&(qrConfigured||order.stock_over_capacity||!!order.availability_items?.some(item=>item.stock==null||item.stock<=3));
 const exampleQr=!!order&&!order.unavailable_items&&!pendingAvailability&&!order.transfer_reported&&order.payment_status==='demo_unpaid'&&order.order_status==='received'&&!qrConfigured;
 async function openCheckout(){
   if(busy||blocked||cartChanges.length)return;
   setOrder(null);setMessage('');
   if(mode==='checkout'||mode==='stock-warning'){setMode(null);return;}
   setBusy(true);
   try{setMode(await checkCartCapacity()?'stock-warning':'checkout');}
   catch{setMode('stock-warning');}
   finally{setBusy(false);}
 }
 const statusImage=order?.status_image;
 const paymentImage=order?.payment_image;
 const statusCaption=order?.status_image_caption;
 useEffect(()=>{
   if(mode!=='checkout'&&mode!=='stock-warning')return;
   const target=document.getElementById(mode==='checkout'?'checkout-request':'stock-checkout-confirmation');
   if(!target)return;
   const frame=requestAnimationFrame(()=>{
     target.focus({preventScroll:true});
     target.scrollIntoView({block:'nearest'});
   });
   return ()=>cancelAnimationFrame(frame);
 },[mode]);
 const payPanel=useRef<HTMLDivElement>(null);
 const request=useRef<string|null>(null);
 const startCheckout=useEffectEvent(()=>void openCheckout());
 useEffect(()=>{
   const url=new URL(window.location.href);
   if(!total || blocked || url.searchParams.get('checkout')!=='1')return;
   const frame=requestAnimationFrame(()=>{
     url.searchParams.delete('checkout');
     window.history.replaceState(window.history.state,'',url);
     startCheckout();
     document.getElementById('cart')?.scrollIntoView({
       behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',
     });
   });
   return ()=>cancelAnimationFrame(frame);
 },[total]);

 useEffect(()=>{
   // Consume the resume fragment only once the mounted checkout can use it.
   // A cancelled mount must leave the code available to the next one.
   let active=true;
   const frame=requestAnimationFrame(()=>{
     const url=new URL(location.href);
     if(url.searchParams.get('demo')==='checkout'){setSandbox(true);return;}
     const match=/^#resume=(ODD-[a-f0-9]{32})$/i.exec(url.hash);
     if(!match)return;
     const resumeCode=match[1];
     url.hash='cart';
     history.replaceState(history.state,'',url);
     setCode(resumeCode);
     setMode('status');
     setBusy(true);
     document.getElementById('cart')?.scrollIntoView();
     void rpc('lookup_sample_order',{p_code:resumeCode}).then(result=>{
       if(!active)return;
       setOrder(result);
       if(result)rememberOrder(result.code);else setMessage('Order not found. Check the complete code. If the shop cancelled and removed the order, contact us for help.');
     }).catch(()=>{if(active)setMessage('Could not check status. Please retry.');}).finally(()=>{if(active)setBusy(false);});
   });
   return ()=>{active=false;cancelAnimationFrame(frame);};
 },[]);

 function scrollToSupport(event: Event = new Event('odd-support-open')){
   const navigate=()=>{
     const target=document.getElementById('message-us');
     if(!target)return;
     target.focus({preventScroll:true});
     window.dispatchEvent(event);
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       window.scrollTo({top:document.documentElement.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
     }));
   };
   if(onSupportNavigate)onSupportNavigate(navigate);
   else navigate();
 }

 function requestPaymentHelp(){
   if(order)scrollToSupport(new CustomEvent('odd-payment-help',{detail:order.code}));
 }

 if(sandbox)return <CheckoutSample/>;

 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy||blocked||samples.length)return;setBusy(true);setMessage('');const form=new FormData(e.currentTarget);
 try{await verifyCart();request.current??=crypto.randomUUID();const address=form.get('fulfillment')==='delivery'?{country:'PH',...Object.fromEntries(['region','province','city','barangay','street','zip'].map(key=>[key,String(form.get(key)??'').trim()]))}:null;const result=await rpc('create_store_order_with_address',{p_shipping_address:address,p_name:form.get('name'),p_email:form.get('email'),p_request_id:request.current,p_contact_platform:platform||null,p_contact_handle:platform?String(form.get('social')??'').trim():null,p_items:cart.map(l=>({slug:l.slug,color:l.color.slug,quantity:l.quantity}))});if(!result?.code)throw Error('Order not confirmed. Retry to check the same request.');setOrder(result);clearPurchasedCart(cart);setCode(result.code);rememberOrder(result.code);setMode(null);request.current=null;setMessage('Order saved. Keep your code to check its status.');}catch(err){setMessage(err instanceof Error?err.message:'Could not save order.');}finally{setBusy(false);}}
 async function lookup(value=savedSelection||code){if(busy)return;setCopyFeedback(undefined);setCorrecting(false);setBusy(true);setMessage('');try{const result=await rpc('lookup_sample_order',{p_code:value});setOrder(result);if(result)rememberOrder(result.code);else setMessage('Order not found. Check the complete code. If the shop cancelled and removed the order, contact us for help.');}catch{setMessage('Could not check status. Please retry.');}finally{setBusy(false);}}
 return <div className="db-checkout checkout-icon-buttons">
 <div className="tray checkout-tray">
   <div className="cart-tray-content">{children}</div>
   <div className="cart-checkout-reveal" data-open={total>0}>
     <div className="checkout-actions checkout-tray-action">
       {mode==='stock-warning'&&!!total&&<section id="stock-checkout-confirmation" tabIndex={-1} className="stock-checkout-confirmation" aria-label="Confirm checkout with a stock check">
         <h3>Some items may need a stock check</h3>
         <p>You can still request the order. These items aren’t reserved and some may sell out before the shop confirms availability.</p>
         <div className="checkout-actions">
           <button type="button" onClick={()=>setMode('checkout')}>Continue to checkout</button>
           <button type="button" onClick={()=>{setMode(null);const cart=document.getElementById('cart');cart?.focus({preventScroll:true});cart?.scrollIntoView();}}>Back to cart</button>
         </div>
       </section>}
       {!!total&&removeStockChecks&&<button className="remove-stock-checks" type="button" disabled={busy} onClick={removeStockChecks}>Remove stock-check items</button>}
   <button className="cart-checkout-primary" disabled={!total||busy||blocked||cartChanges.length>0} aria-describedby={blocked?"cart-requirement":undefined} tabIndex={total>0?0:-1} aria-hidden={!total} aria-expanded={mode==='checkout'} onClick={()=>void openCheckout()}>Checkout · {peso(total)}</button>
     </div>
   </div>
 </div>
 <div className="checkout-actions cart-order-links" aria-label="Order actions">
   <button disabled={busy} aria-expanded={mode==='status'} onClick={()=>{setOrder(null);setMessage('');setSavedSelection('');setMode(mode==='status'?null:'status');}}><OrderIcon kind="status"/>Check status</button>
   <button disabled={busy} onClick={event=>{
     setMode(null);setOrder(null);setMessage('');setResumeWarning(undefined);
     const [last]=savedOrderCodes();
     if(last){setCode(last);void lookup(last);return;}
     const bounds=event.currentTarget.getBoundingClientRect();
     const x=event.detail?event.clientX:bounds.left+bounds.width/2;
     const y=event.detail?event.clientY:bounds.bottom;
     setResumeWarning({x:Math.max(8,Math.min(x+12,window.innerWidth-278)),y:y+14>window.innerHeight-80?Math.max(8,y-76):y+14});
   }}><OrderIcon kind="history"/>Resume last order</button>
 </div>
 {resumeWarning&&<p className="resume-warning" role="alert" style={{left:resumeWarning.x,top:resumeWarning.y}}>No saved order on this device.</p>}
 {mode==='checkout'&&total>0&&<form id="checkout-request" tabIndex={-1} className="store-form checkout-panel checkout-request" onSubmit={submit}>
   <h3>Order request</h3>
   {blocked?<p role="status">Check your cart minimum before submitting.</p>:<CheckoutExtras busy={busy} total={total}/>}
   {samples.length>0&&<div className="sample-warning" role="status">
    <strong>Preview only</strong>
    <p>Remove the samples to order your other items.</p>
    <button type="button" className="extra-action" disabled={busy} onClick={()=>clearPurchasedCart(samples)}>Remove samples</button>
   </div>}

   <div className="checkout-contact"><label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
   <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
   <fieldset className="checkout-social">
    <legend>Social contact <small>(optional, choose one)</small></legend>
    {(['facebook','instagram'] as const).map(option=><label key={option}>
     <input type="checkbox" checked={platform===option} onChange={event=>setPlatform(event.target.checked?option:'')}/>
     {option==='facebook'?'Facebook':'Instagram'}
    </label>)}
   </fieldset>
   {platform&&<label>{platform==='instagram'?'Instagram handle':'Facebook profile name or link'}<input name="social" required maxLength={150} pattern=".*\S.*" placeholder={platform==='instagram'?'@yourhandle':'Name or profile link'}/></label>}
   </div>
   <label>Delivery method<select name="fulfillment" value={delivery} onChange={e=>setDelivery(e.target.value)}>
     <option value="delivery">Philippine delivery</option><option value="arrange">Arrange handoff with the shop</option>
   </select></label>
   {delivery==='delivery'&&<PhilippineAddress/>}
   <div className="checkout-actions checkout-action-row"><button disabled={busy||blocked||cartChanges.length>0||samples.length>0}><CheckoutIcon kind="check"/>{busy?'Saving…':'Submit order request'}</button><small>There’s no charge until you send a payment.</small></div>
   {message&&<p role="status">{message}</p>}
 </form>}
 {mode==='status'&&<form className="store-form checkout-panel checkout-lookup" onSubmit={e=>{e.preventDefault();void lookup();}}>
   <h3>Check order status</h3>
   {savedOrderCodes().length>0&&<label>Orders on this device<select value={savedSelection} onChange={e=>setSavedSelection(e.target.value)}><option value="">Enter an order code</option>{savedOrderCodes().map(value=><option key={value} value={value}>{value}</option>)}</select></label>}
   <div className="manual-code-disclosure" data-collapsed={!!savedSelection} inert={!!savedSelection}>
     <div><label>Order code<input value={code} onChange={e=>setCode(e.target.value)} required={!savedSelection} disabled={!!savedSelection} placeholder="Paste your ODD- order code" autoComplete="off"/></label></div>
   </div>
   <div className="checkout-actions checkout-action-row"><button disabled={busy}><CheckoutIcon kind="refresh"/>{busy?'Looking up…':'Look up order'}</button><span role="status">{message}</span></div>
 </form>}
 {order&&<section className="checkout-panel order-next" aria-label="Next step">
   <div className="order-next-copy"><h3>{order.order_status==='cancelled'||order.payment_status==='cancelled'?'Order cancelled':
     order.payment_review&&order.payment_status==='demo_unpaid'?'Payment needs review':
     order.payment_status==='transfer_verified'||order.payment_status==='demo_confirmed'?'Payment confirmed':
     order.unavailable_items?'Sorry, these items are out of stock':order.transfer_reported?'Payment reported':exampleQr?'Payment QR examples':order.payment_ready?'Ready to pay':pendingAvailability?'Waiting for availability':'Order received'}</h3>
   <p>{order.order_status==='cancelled'||order.payment_status==='cancelled'?'Contact the shop if you already sent a transfer.':
     order.payment_status!=='demo_unpaid'?'Follow the fulfillment status below.':
     order.unavailable_items?(unavailableLines?'Those variants are unavailable. Please contact us about your order.':order.unavailable_items):order.transfer_reported?'We’ll check your transfer. Please don’t send it again.':
     exampleQr?'Only example QR codes are available. Please don’t send money.':order.payment_ready?'Use the exact amount and report the transfer reference after paying.':
     pendingAvailability?'We’ll confirm stock before you can pay. Keep your order code or resume link.':'Keep your order code or resume link for payment updates.'}</p>
   {(pendingAvailability||order.unavailable_items)&&<p><a className="storefront-text-link" href="#message-us" onClick={event=>{
     event.preventDefault();
     scrollToSupport();
   }}>Message us for more information</a></p>}
   {(pendingAvailability||unavailableLines)&&!!statusItems.length&&<aside className="availability-notice">
     <strong>{unavailableLines?'Unavailable items':'Why we’re checking stock'}</strong>
     {!unavailableLines&&<p>We check when stock is limited, another order came in recently, or a count needs confirmation. Please wait before paying.</p>}
     <ul>{statusItems.map((item,index)=><li key={index}>{item.image_path&&<img src={colorImageUrl(item.image_path)} alt="" width={48} height={48}/>}<span data-low-stock={item.stock!=null&&item.stock<=3}>{item.name} · {item.color} · {unavailableLines?'Out of stock':item.stock==null?'Count to confirm':item.stock+' in inventory'}</span></li>)}</ul>
   </aside>}
   {order.unavailable_items&&unavailableLines&&statusItems.length>0&&statusItems.length<(order.availability_items?.length??0)&&
    <div className="checkout-actions"><button type="button" disabled={busy} onClick={async()=>{
     if(busy)return;
     setBusy(true);setMessage('');
     try{
       setOrder(await rpc('keep_available_order_items',{p_code:order.code,p_expected_items:order.unavailable_items}));
       setMessage('Order updated. Check the revised total and payment status.');
     }catch(error){setMessage(error instanceof Error?error.message:'Could not update your order.');}
     finally{setBusy(false);}
    }}>Continue with available items</button></div>}
   {catalog?.drop.theme['order-review-hours']&&<p>{catalog.drop.theme['order-review-hours']}</p>}
   </div><div className="checkout-actions order-next-actions">{order.payment_status==='demo_unpaid'&&order.order_status!=='cancelled'&&!order.unavailable_items&&!order.transfer_reported&&
    (exampleQr||order.payment_ready&&order.qr_theme&&Object.keys(order.qr_theme).some(key=>key.startsWith('qr-')&&order.qr_theme?.[key])
     ? <button type="button" onClick={()=>{payPanel.current?.focus({preventScroll:true});payPanel.current?.scrollIntoView();}}><CheckoutIcon kind="pay"/>Go to payment</button>
     : null)}
   <button type="button" onClick={requestPaymentHelp}><CheckoutIcon kind="help"/>Payment help</button></div>
 {(order?.payment_status==='transfer_verified'||order?.payment_status==='demo_confirmed')&&
  <aside className="drop-sign collectible-card">
   <strong>Specimen card · {order.code.slice(-6)}</strong>
   <p>{catalog?.drop.brand_name||BRAND} · {catalog?.drop.title} · Kalat acquired {peso(order.total_centavos/100)}</p>
   <p>{readStudio(catalog?.drop.theme).dialogue?.split('\n').find(Boolean)||'Bato approves this kalat.'}</p>
   <small>Collectible only</small>
  </aside>}
 {paymentImage && /^(https:\/\/|\/images\/)[^\s\\]+$/i.test(paymentImage) &&
  <figure className="order-status-art payment-status-art"><div className="order-artwork-frame"><img src={paymentImage} alt="Payment confirmed artwork" loading="lazy"/></div></figure>}
 </section>}
 {order?.payment_status==='demo_unpaid'&&order.order_status!=='cancelled'&&!order.unavailable_items&&<div ref={payPanel} tabIndex={-1}>
   {order.transfer_reported&&order.payment_ready&&order.qr_theme&&<div className="checkout-actions"><button type="button" onClick={()=>setCorrecting(v=>!v)}>{correcting?'Cancel correction':'Correct payment report'}</button></div>}
   {exampleQr&&<QrPayment example theme={{}} code={order.code} amount={order.total_centavos} onReported={()=>{}}/>}
   {order.payment_ready&&order.qr_theme&&(!order.transfer_reported||correcting)&&<QrPayment key={order.code+String(correcting)} theme={order.qr_theme} code={order.code} amount={order.total_centavos} correcting={correcting} initialMethod={order.transfer_method} onReported={()=>{setCorrecting(false);void lookup(order.code);}}/>}
 </div>}
 {mode===null&&message&&<p className="order-feedback" role="status">{message}</p>}
 {order&&<section key={order.code+order.updated_at} className="order-result checkout-panel"><div className="order-details"><h3>Order details</h3><p className="save-order-reminder"><strong>Save your private order code.</strong> You’ll need it to check this order if you switch devices or clear your browser data.</p><dl><dt>Private order code</dt><dd className="order-code"><button className="order-code-link storefront-text-link" type="button" onClick={()=>void copyCode(order.code)}>{order.code}</button></dd><dt>Amount</dt><dd>{peso(order.total_centavos/100)}</dd><dt>Created</dt><dd>{new Date(order.created_at).toLocaleString()}</dd></dl><div className="checkout-actions checkout-action-row"><button type="button" onClick={()=>void copyCode(order.code)}><CheckoutIcon kind="copy"/>Copy order code</button><span role="status">{copyFeedback?.kind==='code'&&<span className="copied-note">{copyFeedback.text}</span>}</span></div><div className="checkout-actions checkout-action-row resume-row"><div className="resume-tools"><button type="button" onClick={async()=>{
   const url=new URL('/',location.origin);
   if(order.drop_slug)url.searchParams.set('drop',order.drop_slug);
   url.hash='resume='+order.code;
   if(!navigator.share){setCopyFeedback({kind:'link',text:'Sharing is unavailable here. Use Email order code or copy the code above.'});return;}
   try {await navigator.share({title:BRAND+' private order link',url:url.href});}
   catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setCopyFeedback({kind:'link',text:'Could not open sharing. Try Email order code.'});}
 }}><CheckoutIcon kind="link"/>Share private order link</button><ResumeInfo/></div><a className="storefront-text-link email-order-code" href={'mailto:?subject='+encodeURIComponent('My order code')+'&body='+encodeURIComponent('Order code: '+order.code+'\n\nPrivate order link: '+(typeof window==='undefined'?'':new URL('/'+(order.drop_slug?'?drop='+encodeURIComponent(order.drop_slug):'')+'#resume='+order.code,window.location.origin).href))}>Email order code</a><span role="status">{copyFeedback?.kind==='link'?copyFeedback.text:''}</span></div></div><div className="order-progress"><h3>Order progress</h3><div className="checkout-actions"><button type="button" disabled={busy} onClick={()=>void lookup(order.code)}><CheckoutIcon kind="refresh"/>{busy?'Refreshing…':'Refresh order status'}</button></div><p className="order-state">Payment<br/><strong>{order.payment_status==='cancelled'?'Cancelled':order.payment_status==='transfer_verified'?'Transfer verified':order.payment_status==='demo_confirmed'?'Payment confirmed':order.transfer_reported?'Transfer reported · awaiting verification':'Pending'}</strong></p><p className="order-state">Fulfillment<br/>{(fulfillment[order.order_status]??['Order status: ',order.order_status,'']).map((part,index)=>index===1?<strong key={index}>{part}</strong>:part)}</p>
 {statusImage && /^(https:\/\/|\/images\/)[^\s\\]+$/i.test(statusImage) &&
   <figure className="order-status-art"><div className="order-artwork-frame"><img src={statusImage} alt="Order status artwork" loading="lazy"/></div>{statusCaption&&<figcaption>{statusCaption}</figcaption>}</figure>}
 {['shipped','completed'].includes(order.order_status)&&<OrderTracking code={order.tracking_code} url={order.tracking_url}/>}</div></section>}
 <p className="checkout-support-link"><a className="storefront-text-link" href="#message-us" onClick={event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const target=document.getElementById('message-us');
   if(!target)return;
   event.preventDefault();
   history.replaceState(history.state,'','#message-us');
   target.focus({preventScroll:true});
   scrollToSupport();
 }}>Forgot order code or need payment help?</a></p>
 </div>;
}

function OrderIcon({kind}:{kind:'status'|'history'}) {
  return <svg className="order-action-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"
    fill="var(--theme-surface, white)" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'status' ? <>
      <path d="M8 5h14l4 4v17H8zM22 5v5h4"/>
      <path d="m12 17 3 3 6-7" fill="none"/>
    </> : <>
      <circle cx="17" cy="16" r="10"/>
      <path d="M17 10v6l4 3M4 8v6h6" fill="none"/>
    </>}
  </svg>;
}

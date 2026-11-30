'use client';

import {useEffect,useState} from 'react';
import {rpc} from '@/lib/supabase';
import {OrderTracking} from './order-tracking';
import {PhilippineAddress} from './philippine-address';
import {QrPayment} from './qr-payment';

type Sample={tracking_code?:string;tracking_url?:string;code:string;state:string};
const descriptions:Record<string,string>={
 received:'Waiting for the shop to confirm availability.',
 payment_ready:'Ready to pay. Choose a payment method below.',
 transfer_reported:'Transfer reported · Awaiting verification.',
 payment_review:'Payment needs review. Check the amount and correct your report.',
 verified:'Payment verified.',
 preparing:'Your order is being prepared.',
 shipped:'Your order has shipped.',
 completed:'Your order is complete.',
 cancelled:'Your order was cancelled.',
};

export function CheckoutSample(){
 const [sample,setSample]=useState<Sample|null>(null);
 const [busy,setBusy]=useState(false);
 const [note,setNote]=useState('');

 useEffect(()=>{
  const code=new URLSearchParams(location.hash.slice(1)).get('sample');
  if(!code)return;
  void rpc('lookup_checkout_sample',{p_code:code}).then(result=>{
   setSample(result);
   if(!result)setNote('Sample expired. Start a new one.');
  }).catch(()=>setNote('Could not load sample. Try opening the link again.'));
 },[]);

 async function create(){
  if(busy)return;
  setBusy(true);setNote('');
  try{
   const result=await rpc('create_checkout_sample',{});
   setSample(result);
   history.replaceState(history.state,'','#sample='+result.code);
  }catch{setNote('Could not create a sample. Try again shortly.');}
  finally{setBusy(false);}
 }

 async function refresh(code:string){
  try{
   const result=await rpc('lookup_checkout_sample',{p_code:code});
   setSample(result);
   setNote(result?'':'Sample expired. Start a new one.');
  }catch{setNote('Could not refresh sample status.');}
 }

 return <section className="checkout-panel checkout-demo store-form" aria-label="Order checkout">
  <h3>Order checkout</h3>
  <p>Preview order · Example QR codes cannot receive money.</p>
  {!sample?<><details><summary>Try the address fields</summary><p>Entries here stay in this page.</p><PhilippineAddress/></details><button type="button" disabled={busy} onClick={create}>{busy?'Creating…':'Place order'}</button></>:<>
   <p role="status"><strong>{descriptions[sample.state]}</strong></p>
   {['shipped','completed'].includes(sample.state)&&<OrderTracking code={sample.tracking_code} url={sample.tracking_url}/>}
   <p>Sample code <code>{sample.code}</code></p>
   <div className="checkout-actions">
    <button type="button" onClick={()=>void refresh(sample.code)}>Refresh order status</button>
    <button type="button" onClick={async()=>{
     try{await navigator.clipboard.writeText(location.href);setNote('Sample resume link copied.');}
     catch{setNote('Copy the link from your browser address bar.');}
    }}>Copy private resume link</button>
    <button type="button" onClick={()=>{setSample(null);setNote('');history.replaceState(history.state,'','#cart');}}>Start another sample</button>
   </div>
   {['payment_ready','payment_review'].includes(sample.state)&&<QrPayment key={sample.state}
    demo theme={{}} code={sample.code} amount={32000} onReported={()=>void refresh(sample.code)}/>}
  </>}
  {note&&<p role="status">{note}</p>}
 </section>;
}

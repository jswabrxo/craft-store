'use client';
import {useState,type FormEvent} from 'react';
import {CheckoutIcon} from './checkout-icon';
import {colorImageUrl} from '@/lib/colors';
import {peso} from '@/lib/products';
import {rpc} from '@/lib/supabase';

const methods = [{id:'gcash', name:'GCash'}, {id:'maribank', name:'MariBank'}];

export function QrPayment({theme,code,amount,onReported,correcting=false,demo=false,example=false,initialMethod}:{
  theme:Record<string,string>; code:string; amount:number; onReported:()=>void; correcting?:boolean; demo?:boolean; example?:boolean; initialMethod?:string;
}) {
  const options=(demo||example)?methods:methods.filter(method=>theme['qr-'+method.id]);
  const [choice,setChoice]=useState(initialMethod??(example?'gcash':''));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const method=options.find(option=>option.id===choice)??(options.length===1?options[0]:undefined);
  const [feedback,setFeedback]=useState('');
  if(!options.length)return null;
  const image=method?((demo||example)?'/images/example-qr-'+method.id+'.png':colorImageUrl(theme['qr-'+method.id])):'';
  async function saveQr(){
    try {
      const response=await fetch(image);
      if(!response.ok)throw new Error('QR unavailable');
      const blob=await response.blob();
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=(method?.id??'store')+'-payment-qr.'+(blob.type.split('/')[1]||'png');
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    } catch { setFeedback('Use Open QR image, then save it from your browser.'); }
  }
  async function copyAmount(){
    try {
      await navigator.clipboard.writeText((amount/100).toFixed(2));
      setFeedback('Amount copied.');
    } catch { setFeedback('Copy the amount shown above.'); }
  }
  async function report(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy||!method||example)return;
    const data=new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try{
      if(demo) await rpc('report_checkout_sample_reference',{p_code:code,p_method:method.id,p_reference:data.get('reference'),p_amount:Math.round(Number(data.get('amount'))*100)});
      else await rpc('save_store_transfer',{p_code:code,p_method:method.id,p_reference:data.get('reference'),p_amount:Math.round(Number(data.get('amount'))*100)});
      onReported();
    }catch(error){setError(error instanceof Error?error.message:'Could not report transfer.');}
    finally{setBusy(false);}
  }
  return <form className="store-form checkout-panel qr-payment checkout-icon-buttons" onSubmit={report}>
    <h3>{correcting?"Correct payment report":demo?"Pay by QR":"Pay by QR"}</h3>
    {!correcting&&<p>{(demo||example)?"Order amount":"Send exactly"} <strong>{peso(amount/100)}</strong>. {(demo||example)?"Example QR only. Do not send money.":"Check the recipient shown by your payment app before sending."}</p>}
    <fieldset className="qr-methods"><legend>Choose the QR you’ll use</legend>
      {options.map(option=><label key={option.id}><input type="radio" name="qr-method" value={option.id} checked={option.id===method?.id}
        disabled={busy} required onChange={()=>{setChoice(option.id);setFeedback('');setError('');}}/>{option.name}</label>)}
    </fieldset>
    {method&&<div key={method.id} className="qr-transfer-fields">
    {!correcting&&<>
      <img src={image} alt={(demo||example)?'Demo QR with no payment destination':method.name+' receiving QR'}/>
      <a className="storefront-text-link" href={image} target="_blank" rel="noreferrer">Open QR image</a>
      <div className="checkout-actions"><button type="button" onClick={copyAmount}><CheckoutIcon kind="copy"/>Copy exact amount</button><button type="button" onClick={saveQr}>Save QR</button></div>
      <small role="status">{feedback}</small>
    </>}
    {!example&&<><label>Amount actually sent (₱)<input name="amount" type="number" min=".01" step=".01" defaultValue={correcting?undefined:amount/100} required/></label>
    <label>{method.name} transaction reference<input name="reference" required minLength={6} maxLength={64} autoComplete="off" placeholder="Paste the reference from your receipt"/></label>
    <small>Use the reference number from the transfer receipt. Keep any leading zeros.</small>
    <button disabled={busy}><CheckoutIcon kind="check"/>{busy?'Reporting…':demo?'Report transfer':'Report transfer'}</button></>}
    </div>}
    {error&&<p role="alert">{error}</p>}
  </form>;
}

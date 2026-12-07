'use client';

import {useEffect,useState} from 'react';
import {TrackingFields,trackingFrom} from './tracking-fields';
import {api} from '@/lib/supabase';

type Sample={transfer_method?:string;transfer_reference?:string;tracking_code?:string|null;tracking_url?:string|null;code:string;state:string;created_at:string;transfer_amount:number|null};
const choices:Record<string,string>={
 received:'Waiting for availability',payment_ready:'Confirm availability and show sample QR',
 transfer_reported:'Transfer reported',verified:'Verify sample transfer',payment_review:'Request payment correction',
 preparing:'Mark as preparing',shipped:'Mark as shipped',completed:'Complete sample',cancelled:'Cancel sample',
};
export function CheckoutSampleAdmin({token}:{token:string}){
 const [rows,setRows]=useState<Sample[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');

 async function refresh(){
  setBusy(true);setMessage('');
  try{setRows(await api('/rest/v1/store_checkout_samples?select=*&order=created_at.desc&limit=40',{},token));}
  catch{setMessage('Could not load checkout samples.');}
  finally{setBusy(false);}
 }
 useEffect(()=>{void refresh();},[token]);

 async function update(row:Sample,state:string,tracking:ReturnType<typeof trackingFrom>){
  setBusy(true);setMessage('');
  try{
   const entries=await api('/rest/v1/store_checkout_samples?code=eq.'+row.code+'&state=eq.'+row.state,{
    method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({state,...tracking}),
   },token);
   if(!entries.length){await refresh();setMessage('Sample changed. Review its current status and try again.');return;}
   setRows(current=>current.map(item=>item.code===row.code?entries[0]:item));
   setMessage('Sample updated. Refresh the customer sample to see the change.');
  }catch{setMessage('Could not update the sample.');}
  finally{setBusy(false);}
 }

 return <details className="studio-card">
  <summary>Checkout samples</summary>
  <p>Practice stock confirmation, payment review, and fulfillment. Samples expire after seven days.</p>
  <button type="button" disabled={busy} onClick={refresh}>Refresh samples</button>
  {message&&<p role="status">{message}</p>}
  {!rows.length&&<p>No sample orders yet.</p>}
  {rows.map(row=><form className="store-form" key={row.code+row.state} onSubmit={e=>{
   e.preventDefault();const form=new FormData(e.currentTarget);void update(row,String(form.get('state')),trackingFrom(form));
  }}>
   <p><code>{row.code}</code> · {new Date(row.created_at).toLocaleString()}</p>
   {row.transfer_reference&&<p>{row.transfer_method==='gcash'?'GCash':'MariBank'} reference <code>{row.transfer_reference}</code></p>}
   {row.transfer_amount!==null&&<p>Sample amount reported ₱{(row.transfer_amount/100).toFixed(2)}</p>}
   <label>Sample status<select name="state" defaultValue={row.state}>
    {Object.entries(choices).map(([state,label])=><option key={state} value={state}>{label}</option>)}
   </select></label>
   <TrackingFields code={row.tracking_code} url={row.tracking_url}/><button disabled={busy}>Apply sample status</button>
  </form>)}
 </details>;
}

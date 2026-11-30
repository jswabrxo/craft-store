'use client';
import {useState} from 'react';
import {api} from '@/lib/supabase';
type Request={id:number;email:string;category:string;message:string;created_at:string};
export function SupportInbox({token,onLookup}:{token:string;onLookup:(email:string)=>void}) {
 const [rows,setRows]=useState<Request[]>([]);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 async function load(){
   setBusy(true);
   try{const data=await api('/rest/v1/store_support?select=id,email,category,message,created_at&resolved=eq.false&order=created_at.asc&limit=50',{},token);setRows(data);setMessage(data.length?'':'No open messages.');}
   catch{setMessage('Could not load messages.');}
   finally{setBusy(false);}
 }
 async function resolve(id:number){
   setBusy(true);
   try{await api('/rest/v1/store_support?id=eq.'+id,{method:'PATCH',body:JSON.stringify({resolved:true})},token);setRows(list=>list.filter(row=>row.id!==id));}
   catch{setMessage('Could not resolve the message.');}
   finally{setBusy(false);}
 }
 return <details className="studio-card"><summary>Customer messages and code recovery</summary>
   <p>For code recovery, find the matching order and send the private code to the email already saved on that order.</p>
   <button type="button" disabled={busy} onClick={()=>void load()}>Load open messages</button>
   <p role="status">{message}</p>
   {rows.map(row=><article key={row.id} className="admin-order">
    <strong>{row.category} · {row.email}</strong><p>{row.message}</p>
    <button type="button" onClick={()=>onLookup(row.email)}>Find matching orders</button>{' '}
    <button type="button" disabled={busy} onClick={()=>void resolve(row.id)}>Mark resolved</button>
   </article>)}
 </details>;
}

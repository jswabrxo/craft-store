'use client';
import {useEffect,useRef,useState} from 'react';
import {api} from '@/lib/supabase';

const key='odd-order-alerts';
const defaults={enabled:false,newOrders:false,start:'22:00',end:'08:00'};
type AlertOrder={id:string;code:string;transfer_reported_at:string|null;payment_status:string;order_status:string};
async function notify(title:string, body:string) {
 if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
 if('serviceWorker' in navigator){
  const worker=await navigator.serviceWorker.register('/admin-order-notifications.js',{scope:'/admin/'});
  await worker.showNotification(title,{body});
 }else new Notification(title,{body});
}

export function OrderAlerts({token,onAlert}:{token:string;onAlert:(message:string)=>void}) {
 const [prefs,setPrefs]=useState(defaults);
 const [message,setMessage]=useState('');
 const [waiting,setWaiting]=useState(0);
 const seen=useRef(new Set<string>());
 const first=useRef(true);
 useEffect(()=>{try{const saved=localStorage.getItem(key);if(saved)setPrefs({...defaults,...JSON.parse(saved)});}catch{}},[]);
 useEffect(()=>{
  if(!prefs.enabled)return;
  let active=true;
  async function check(){
   try{
    const orders:AlertOrder[]=await api('/rest/v1/store_orders?select=id,code,transfer_reported_at,payment_status,order_status&order=updated_at.desc&limit=100',{},token);
    if(!active)return;
    const pending=orders.filter(o=>o.transfer_reported_at&&o.payment_status==='demo_unpaid'&&o.order_status!=='cancelled');
    setWaiting(pending.length);
    if(first.current){orders.forEach(o=>seen.current.add('order:'+o.id));first.current=false;}
    const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
    const quiet=prefs.start===prefs.end?false:prefs.start<prefs.end?now>=prefs.start&&now<prefs.end:now>=prefs.start||now<prefs.end;
    if(quiet)return;
    for(const [kind,rows] of [['transfer',pending],['order',prefs.newOrders?orders:[]]] as const){
     const unseen=rows.filter(o=>!seen.current.has(kind+':'+o.id));
     if(!unseen.length)continue;
     unseen.forEach(o=>seen.current.add(kind+':'+o.id));
     const title=kind==='transfer'?'Transfer reports to verify':'New orders';
     setMessage(title+': '+unseen.length);
     onAlert(title+': '+unseen.length);
     void notify(title,unseen.length+' · Open Orders in ODD OBJECTS Admin').catch(()=>{if(active)setMessage('Browser alert unavailable. In-app order alerts are active.');});
    }
   }catch{if(active){const error='Order alerts could not refresh. Check your sign-in or connection.';setMessage(error);onAlert(error);}}
  }
  void check();
  const timer=window.setInterval(check,30000);
  return()=>{active=false;clearInterval(timer);};
 },[prefs,token,onAlert]);
 function update(next:typeof prefs){setPrefs(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{}}
 return <details className="studio-card"><summary>Order notifications {waiting>0?'· '+waiting+' to verify':''}</summary>
  <div className="store-form">
   <p>While Admin is open, alert for payment reports. Quiet hours use Philippine time; unresolved reports are picked up afterward.</p>
   <label><input type="checkbox" checked={prefs.enabled} onChange={e=>update({...prefs,enabled:e.target.checked})}/> Enable order alerts on this device</label>
   <label><input type="checkbox" checked={prefs.newOrders} onChange={e=>update({...prefs,newOrders:e.target.checked})}/> Include new order requests</label>
   <label>Quiet hours start<input type="time" value={prefs.start} onChange={e=>{if(e.target.value)update({...prefs,start:e.target.value});}}/></label>
   <label>Quiet hours end<input type="time" value={prefs.end} onChange={e=>{if(e.target.value)update({...prefs,end:e.target.value});}}/></label>
   <button type="button" onClick={async()=>{try{if(typeof Notification==='undefined'){setMessage('Use the alert status in Admin.');return;}const permission=await Notification.requestPermission();setMessage('Browser notifications: '+permission);if(permission==='granted'){update({...prefs,enabled:true});await notify('Order alerts enabled','Admin checks for orders while this tab is open.');}}catch{setMessage('Browser notifications are unavailable here.');}}}>Allow browser notifications</button>
   <p role="status">{message}</p>
  </div>
 </details>;
}

'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CheckoutIcon} from './checkout-icon';
import {rpc} from '@/lib/supabase';

export function StoreSupport({instagram}: {instagram?:string}) {
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const [open,setOpen]=useState(false);
 const sectionRef=useRef<HTMLElement>(null);
 const manual=useRef(false);
 const formRef=useRef<HTMLFormElement>(null);
 useEffect(()=>{
   let previous=window.scrollY;
   function handleScroll(){
     const current=window.scrollY;
     const section=sectionRef.current;
     const movedUp=current<previous-1;
     const movedDown=current>previous+1;
     previous=current;
     if(!section)return;
     const atBottom=document.documentElement.scrollHeight-current-window.innerHeight<=12;
     if(movedDown&&atBottom&&!manual.current)setOpen(true);
     if(movedUp&&!atBottom&&section.getBoundingClientRect().top>window.innerHeight*.8&&
        !section.contains(document.activeElement)){
       manual.current=false;
       setOpen(false);
     }
   }
   window.addEventListener('scroll',handleScroll,{passive:true});
   return ()=>window.removeEventListener('scroll',handleScroll);
 },[]);
 useEffect(()=>{
   function reveal(){manual.current=false;setOpen(true);}
   function prefill(event:Event){
     const code=(event as CustomEvent<string>).detail;
     if(!/^ODD-[a-f0-9]{32}$/i.test(code))return;
     reveal();
     const form=formRef.current;
     const topic=form?.elements.namedItem('category');
     const message=form?.elements.namedItem('message');
     if(topic instanceof HTMLSelectElement)topic.value='payment';
     if(message instanceof HTMLTextAreaElement){
       const context='Order '+code+'\n';
       if(!message.value.includes(context))message.value=context+message.value;
       message.focus({preventScroll:true});
     }
   }
   window.addEventListener('odd-payment-help',prefill);
   window.addEventListener('odd-support-open',reveal);
   if(location.hash==='#message-us')reveal();
   return ()=>{
     window.removeEventListener('odd-payment-help',prefill);
     window.removeEventListener('odd-support-open',reveal);
   };
 },[]);
 const handle=instagram?.trim().replace(/^@/,'');
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const form=e.currentTarget, fields=new FormData(form);
  setBusy(true);setStatus('');
  try{
   await rpc('request_store_support',{p_email:fields.get('email'),p_category:fields.get('category'),p_message:fields.get('message')});
   form.reset();setStatus('Request submitted. If we can match a recovery request, we’ll reply to the email on the order.');
  }catch{setStatus('Could not send your message. Try again.');}
  finally{setBusy(false);}
 }
 return <><section ref={sectionRef} id="message-us" tabIndex={-1} className="about-panel store-contact">
  <div className="support-heading checkout-icon-buttons"><h2>Message us</h2>
  <a className="storefront-text-link" href={'https://www.instagram.com/'+(handle&&/^[\w.]{1,30}$/.test(handle)?handle:'deymkei.charms')+'/'} target="_blank" rel="noreferrer">
   {handle&&/^[\w.]{1,30}$/.test(handle)?'Message us on Instagram':'Example Instagram link'}
  </a><div className="checkout-actions"><button type="button" aria-controls="support-message-fields" aria-expanded={open} onClick={()=>{
   manual.current=open;
   setOpen(!open);
   if(open)sectionRef.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
  }}>{open?'Close form':'Open form'}</button></div></div>
  <div className="support-message-fields" id="support-message-fields" data-open={open} inert={!open}><div><p>Questions or feedback? Send us a note.</p>
  <form ref={formRef} className="store-form" onSubmit={send}>
   <label>Topic<select name="category"><option value="question">Question</option><option value="recovery">Forgot order code</option><option value="payment">Payment concern</option><option value="suggestion">Suggestion</option></select></label>
   <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
   <label>Message<textarea name="message" required minLength={4} maxLength={1000} placeholder="For payment help, include the method, amount, time and transfer reference. Never send a PIN or OTP."/></label>
   <button disabled={busy}><CheckoutIcon kind="send"/>{busy?'Sending…':'Send message'}</button>
   <p role="status">{status}</p>
  </form>
 </div></div></section></>;
}

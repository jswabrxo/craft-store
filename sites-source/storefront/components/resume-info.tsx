'use client';
import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';

export function ResumeInfo({label='About the private resume link',message='Check payment or shipping on any device. Keep this link private.'}: {label?:string;message?:string}={}){
 const [open,setOpen]=useState(false);
 const id=useId();
 const anchor=useRef<HTMLDivElement>(null);
 const bubble=useRef<HTMLParagraphElement>(null);
 useLayoutEffect(()=>{
  const trigger=anchor.current,note=bubble.current;
  if(!open||!trigger||!note)return;
  const place=()=>{
   const bounds=trigger.getBoundingClientRect();
   const width=note.offsetWidth;
   const left=Math.max(10,Math.min(bounds.right-width,document.documentElement.clientWidth-width-10));
   trigger.style.setProperty('--note-offset',left-bounds.left+'px');
   trigger.dataset.noteAbove=String(bounds.bottom+note.offsetHeight+16>window.innerHeight && bounds.top>note.offsetHeight+16);
  };
  place();
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,true);
  return ()=>{
   window.removeEventListener('resize',place);
   window.removeEventListener('scroll',place,true);
  };
 },[message,open]);
 useEffect(()=>{
  if(!open)return;
  const timer=setTimeout(()=>setOpen(false),6500);
  return ()=>clearTimeout(timer);
 },[open]);
 return <div ref={anchor} className="resume-info" onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)}>
  <button type="button" className="resume-info-star" aria-label={label} aria-expanded={open} aria-controls={id}
   onClick={()=>setOpen(true)} onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
   <svg aria-hidden="true" viewBox="0 0 32 32"><path d="M16 2.5 20.3 11l9.4 1.4-6.8 6.6 1.6 9.4-8.5-4.4-8.5 4.4 1.6-9.4-6.8-6.6 9.4-1.4Z"/><circle cx="16" cy="12.7" r="1"/><path d="M16 16v5"/></svg>
  </button>
  <p ref={bubble} id={id} className="resume-bubble" data-open={open} aria-hidden={!open}>{message}</p>
 </div>;
}

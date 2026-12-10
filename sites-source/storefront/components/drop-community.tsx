'use client';

import {useEffect,useState,type CSSProperties} from 'react';
import {safeMedia,type Studio} from '@/lib/drop-studio';
import {hex} from '@/lib/featured';
import {rpc} from '@/lib/supabase';

function browserId() {
 try {
  const saved=localStorage.getItem('ano-ba-browser');
  if(saved&&/^[0-9a-f-]{36}$/i.test(saved))return saved;
  const id=crypto.randomUUID();localStorage.setItem('ano-ba-browser',id);return id;
 } catch { return null; }
}
export function Brownout({config}:{config:NonNullable<Studio['brownout']>}) {
 const [active,setActive]=useState(false);
 useEffect(()=>{try{setActive(localStorage.getItem('brownout')==='on');}catch{}},[]);
 useEffect(()=>{
  const root=document.documentElement;
  if(active)root.dataset.brownout=config.preset??'candle';
  return()=>{delete root.dataset.brownout;};
 },[active,config.preset]);
 const image=safeMedia(config.background);
 const decoration=safeMedia(config.decoration);
 const style={'--brownout-shade':hex(config.shade),'--brownout-art':image?'url('+JSON.stringify(image)+')':undefined} as CSSProperties;
 return <div className="brownout-control" style={style}>
  <button type="button" className="browse" aria-pressed={active} onClick={()=>{
   const next=!active;setActive(next);
   try{localStorage.setItem('brownout',next?'on':'off');}catch{}
  }}>{active?'May kuryente na':'Brownout Mode'}</button>
  {active&&<div className="brownout-background" aria-hidden="true"/>}
  {active&&decoration&&<img className="brownout-decoration" src={decoration} alt=""/>}
 </div>;
}

export function DropCommunity({slug,studio}:{slug:string;studio:Studio}) {
 const [visits,setVisits]=useState<number>();
 const [voter,setVoter]=useState<string|null>(null);
 const [vote,setVote]=useState<{selected?:string;totals?:Record<string,number>}>({});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [adopted,setAdopted]=useState<string[]>([]);
 const poll=studio.poll;
 const pollId=poll?.id;
 useEffect(()=>{
  let live=true;
  const id=browserId();setVoter(id);
  try {const saved:unknown=JSON.parse(localStorage.getItem('ano-ba-adoptions')??'[]');if(Array.isArray(saved))setAdopted(saved);} catch {}
  if(id)void rpc('record_store_visit',{p_drop:slug,p_browser:id}).then(value=>{if(live&&typeof value==='number')setVisits(value);}).catch(()=>{});
  return()=>{live=false;};
 },[slug]);
 useEffect(()=>{
  if(!voter||!pollId)return;
  let live=true;
  void rpc('store_poll_results',{p_drop:slug,p_poll:pollId,p_browser:voter}).then(value=>{if(live)setVote(value);}).catch(()=>{if(live)setError('Poll unavailable.');});
  return()=>{live=false;};
 },[slug,pollId,voter]);
 return <div className="drop-community">
  {visits!==undefined&&<p className="drop-sign">{studio.visitorLabel||'Mga Napadaan'} · {visits.toLocaleString()}</p>}
  {poll&&poll.question.trim()&&poll.options.filter(option=>option.label.trim()).length>=2&&<section className="drop-sign">
   <h2>{poll.question}</h2>
   <div className="community-options">{poll.options.filter(option=>option.label.trim()).map(option=><button type="button" className="browse" key={option.id}
    aria-pressed={vote.selected===option.id} disabled={!voter||busy} onClick={async()=>{
     if(!voter)return;setBusy(true);setError('');
     try{setVote(await rpc('store_poll_results',{p_drop:slug,p_poll:poll.id,p_browser:voter,p_option:option.id}));}
     catch{setError('Could not save your vote.');}finally{setBusy(false);}
    }}>{option.label}{vote.totals&&<> · {vote.totals[option.id]??0}</>}</button>)}</div>
   {error&&<p role="status">{error}</p>}
  </section>}
  {!!studio.rocks?.length&&<details className="drop-sign"><summary>Bato Adoption Center</summary>
   <div className="adoption-cards">{studio.rocks.map(rock=><article key={rock.id}>
    {safeMedia(rock.image)?<img src={safeMedia(rock.image)} alt=""/>:<span className="bato-placeholder" aria-hidden="true">••</span>}
    <h3>{rock.name}</h3><p>{rock.bio}</p>
    <button type="button" className="browse" aria-pressed={adopted.includes(rock.id)} onClick={()=>{
     const next=adopted.includes(rock.id)?adopted.filter(id=>id!==rock.id):[...adopted,rock.id];
     setAdopted(next);try{localStorage.setItem('ano-ba-adoptions',JSON.stringify(next));}catch{}
    }}>{adopted.includes(rock.id)?'Adopted':'Adopt'}</button>
   </article>)}</div>
  </details>}
 </div>;
}

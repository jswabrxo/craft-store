'use client';
import {useEffect,useState,type CSSProperties} from 'react';
import {currentStatus,safeMedia,type Placement,type Studio} from '@/lib/drop-studio';

export function mediaStyle(item:Placement):CSSProperties {
 return {
  '--media-x':(item.x??50)+'%', '--media-y':(item.y??50)+'%',
  '--media-mobile-x':(item.mobileX??item.x??50)+'%', '--media-mobile-y':(item.mobileY??item.y??50)+'%',
  width:(item.size??26)+'%',rotate:(item.rotation??0)+'deg',opacity:(item.opacity??100)/100,zIndex:item.layer??1,
 } as CSSProperties;
}

export function DropMedia({item,label}:{item?:Placement;label:string}) {
 const [revealed,setRevealed]=useState(false);
 const src=safeMedia(item?.image);
 if(!item||item.hidden||!src)return null;
 const link=safeMedia(item.link);
 const art=<img alt={label} src={src}/>;
 return <div className="drop-media" style={mediaStyle(item)}>
  {link?<a href={link}>{art}</a>:item.message?<button type="button" onClick={()=>setRevealed(value=>!value)}>{art}</button>:art}
  {revealed&&item.message&&<small role="status">{item.message}</small>}
 </div>;
}

const faces=['••','◕◕','•ᴗ•','××'];

export function Bato({studio,layout}:{studio:Studio;layout?:string}) {
 const [clicks,setClicks]=useState(0);
 const mascot=studio.media?.mascot;
 if(mascot?.hidden)return null;
 const expressions=studio.expressions?.filter(entry=>entry.image||entry.message)??[];
 const expression=expressions.length?expressions[clicks%expressions.length]:undefined;
 const image=safeMedia(expression?.image||mascot?.image);
 const brownoutImage=safeMedia(studio.brownout?.mascot);
 const dialogue=(studio.dialogue??'').split('\n').filter(Boolean);
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
 const fallback=hour<7?'Bato is on the night shift.':layout==='8bit'?'Pa-extend?':layout==='profile'?'GM poh, add me?':'Bawal mangutang, sabi ni Bato.';
 const line=clicks?(expression?.message||dialogue[(clicks-1)%dialogue.length]||currentStatus(studio)?.message||fallback):'';
 return <div className="drop-mascot about-bato" style={mascot?{opacity:(mascot.opacity??100)/100,rotate:(mascot.rotation??0)+'deg'}:undefined}>
  <button type="button" className="browse" onClick={()=>setClicks(value=>value+1)} aria-label="Talk to Bato">
   {brownoutImage&&<img className="bato-brownout" src={brownoutImage} alt=""/>}
   <span className={brownoutImage?'bato-day':''}>{image?<img src={image} alt=""/>:<span aria-hidden="true" className="bato-placeholder">{faces[clicks%faces.length]}</span>}</span> Bato
  </button>
  {line&&<p aria-live="polite">{line}</p>}
 </div>;
}

export function DropResidents({studio}:{studio:Studio}) {
 const [tick,setTick]=useState(0);
 useEffect(()=>{const timer=setInterval(()=>setTick(value=>value+1),6500);return()=>clearInterval(timer);},[]);
 const status=currentStatus(studio);
 const notices=(studio.notices??'').split('\n').map(line=>line.trim()).filter(Boolean);
 return <div className="drop-residents">
   {status&&<p className="drop-status">{safeMedia(status.image)&&<img src={safeMedia(status.image)} alt=""/>}<strong>{status.state}</strong>{status.message&&<> · {status.message}</>}</p>}
   {notices.length>0&&<p className="drop-sign">{notices[tick%notices.length]}</p>}
   <DropMedia item={studio.media?.sign} label="Drop sign"/>
   <DropMedia item={studio.media?.seasonal} label="Seasonal decoration"/>
   <DropMedia item={studio.media?.sticker} label="Drop sticker"/>
 </div>;
}

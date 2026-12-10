'use client';
import {useEffect,useState,type CSSProperties} from 'react';
import {currentStatus,safeMedia,imageFrame,type Placement,type Studio} from '@/lib/drop-studio';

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

const fallbackLines=['Ano?','May hinahanap ka?','Employee po ako.','Quota na po.'];

export function Bato({studio,layout}:{studio:Studio;layout?:string}) {
 const [clicks,setClicks]=useState(0);
 const mascot=studio.media?.mascot;
 if(mascot?.hidden)return null;
 const expressions=studio.expressions?.filter(entry=>safeMedia(entry.image)||entry.message?.trim())??[];
 const expression=expressions.length?expressions[clicks%expressions.length]:undefined;
 const expressionImage=safeMedia(expression?.image);
 const image=expressionImage??safeMedia(mascot?.image);
 const brownoutImage=safeMedia(studio.brownout?.mascot);
 const dialogue=(studio.dialogue??'').split('\n').map(line=>line.trim()).filter(Boolean);
 const themedLine=layout==='8bit'?'Pa-extend?':layout==='profile'?'GM poh, add me?':layout==='sari-sari'?'Bawal mangutang.':fallbackLines[1];
 const defaultLine=clicks%fallbackLines.length===1?currentStatus(studio)?.message||themedLine:fallbackLines[clicks%fallbackLines.length];
 const portraitStyle={opacity:(mascot?.opacity??100)/100,rotate:(mascot?.rotation??0)+'deg'};
 const line=expression?.message?.trim()||dialogue[clicks%dialogue.length]||defaultLine;
 return <figure className="about-bato">
  <button type="button" className="bato-art" onClick={()=>setClicks(value=>value+1)} aria-label="Talk to Bato">
   {brownoutImage&&<img className="bato-brownout" src={brownoutImage} alt="" style={{...imageFrame(studio.mascotFrame),...portraitStyle}}/>}
   <span className={brownoutImage?'bato-day':'bato-portrait'}>
    {image?<img src={image} alt="" style={{...imageFrame(expressionImage?expression:studio.mascotFrame),...portraitStyle}}/>:<span className="bato-rock" data-expression={clicks%4} aria-hidden="true"><i/><i/><b/></span>}
   </span>
  </button>
  <figcaption aria-live="polite">{line}</figcaption>
 </figure>;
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

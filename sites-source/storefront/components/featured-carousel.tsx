'use client';

import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import Link from 'next/link';
import {safeMedia} from '@/lib/drop-studio';
import {hex,ratio,safeLink,visibleCards,type FeaturedSettings} from '@/lib/featured';

export function FeaturedCarousel({settings,layout,preview=false,productHref,collectionHref}:{
 settings:FeaturedSettings;layout?:string;preview?:boolean;
 productHref?:(slug:string)=>string;collectionHref?:(slug:string)=>string;
}) {
 const heading=useId();
 const [now,setNow]=useState(0);
 const [selected,setSelected]=useState(settings.start??'');
 const [paused,setPaused]=useState(false);
 const [automatic,setAutomatic]=useState(false);
 const [reaction,setReaction]=useState('');
 const [occupied,setOccupied]=useState(false);
 const touch=useRef<[number,number]|null>(null);
 const cards=preview?settings.cards:visibleCards(settings.cards,now);
 const current=Math.max(0,cards.findIndex(card=>card.id===selected));
 const card=cards[current];
 const ids=JSON.stringify(cards.map(item=>item.id));
 useEffect(()=>{
  const refresh=()=>setNow(Date.now());
  refresh();
  const id=setInterval(refresh,15000);
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>setAutomatic(!preference.matches);
  motion();preference.addEventListener('change',motion);
  return()=>{clearInterval(id);preference.removeEventListener('change',motion);};
 },[]);
 useEffect(()=>{
  const options:string[]=JSON.parse(ids);
  if(settings.rotation==='random'&&!settings.start&&options.length>1&&!preview)setSelected(options[Math.floor(Math.random()*options.length)]);
  else setSelected(settings.start??'');
 },[ids,settings.rotation,settings.start,preview]);
 const rotating=automatic&&!preview&&(settings.rotation==='automatic'||settings.rotation==='random')&&cards.length>1;
 useEffect(()=>{
  if(!rotating||paused||occupied)return;
  const options:string[]=JSON.parse(ids);
  const id=setInterval(()=>setSelected(previous=>options[(Math.max(0,options.indexOf(previous))+(settings.rotation==='random'?1+Math.floor(Math.random()*(options.length-1)):1))%options.length]),
   Math.min(60,Math.max(4,settings.interval??7))*1000);
  return()=>clearInterval(id);
 },[ids,paused,occupied,rotating,settings.interval,settings.rotation]);
 if(!card||settings.hidden&&!preview)return null;
 const go=(index:number)=>{
  setSelected(cards[(index+cards.length)%cards.length].id);
  setReaction('');
 };
 const image=safeMedia(card.image);
 const background=safeMedia(card.backgroundImage??settings.backgroundImage);
 const decoration=safeMedia(settings.decoration);
 const href=safeLink(card.href)??(card.product&&productHref?productHref(card.product):card.collection&&collectionHref?collectionHref(card.collection):undefined);
 const style={
  '--featured-dot':hex(settings.dot), '--featured-active-dot':hex(settings.activeDot),
  '--featured-height':Math.max(72,Math.min(280,settings.height??120))+'px',
  '--featured-aspect':ratio(card.ratio??settings.ratio),
  backgroundColor:hex(card.background??settings.background),
  backgroundImage:background?'url('+JSON.stringify(background)+')':undefined,
 } as CSSProperties;
 const overlay:CSSProperties={
  color:hex(card.color),textAlign:card.align,
  fontFamily:card.font||undefined,fontSize:Math.max(12,Math.min(52,card.size??20)),
  WebkitTextStroke:hex(card.outline)?'1px '+hex(card.outline):undefined,
 };
 const controls=cards.length>1;
 return <section className="featured-carousel" aria-roledescription="carousel" aria-labelledby={heading}
  data-layout={layout} data-frame={settings.frame??'panel'} data-texture={card.texture}
  data-transition={settings.transition??'fade'} style={style}
  onMouseEnter={()=>setOccupied(true)} onMouseLeave={()=>setOccupied(false)}
  onFocusCapture={()=>setOccupied(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOccupied(false);}}
  onKeyDown={event=>{
   const direction=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
   if(direction&&controls){event.preventDefault();go(current+direction);}
  }}
  onTouchStart={event=>{const point=event.changedTouches[0];touch.current=[point.clientX,point.clientY];}}
  onTouchEnd={event=>{
   const start=touch.current;touch.current=null;
   const end=event.changedTouches[0];
   if(start&&controls&&Math.abs(end.clientX-start[0])>40&&Math.abs(end.clientX-start[0])>Math.abs(end.clientY-start[1]))go(current+(end.clientX<start[0]?1:-1));
  }}>
  {decoration&&<img className="featured-decoration" src={decoration} alt="" decoding="async"/>}
  <h2 id={heading}>{settings.name||'Featured'}</h2>
  <div className="featured-stage">
   {controls&&<button type="button" onClick={()=>go(current-1)} aria-label="Previous slide">‹</button>}
   <article key={card.id} className="featured-card" aria-label={`${current+1} of ${cards.length}`}>
    <h3>{card.title}</h3>
    {card.subtitle&&<p className="featured-subtitle">{card.subtitle}</p>}
    {(image||card.top||card.bottom||card.id==='feature'||!card.title)&&<div className="featured-art">
     {image?<img src={image} alt={card.alt??''} decoding="async" style={{objectFit:card.fit??'contain',objectPosition:card.position??'center'}}/>:<span className="bato-placeholder" aria-hidden="true">••</span>}
     {card.top&&<div className="featured-overlay featured-overlay-top" style={overlay}>{card.top}</div>}
     {card.bottom&&<div className="featured-overlay featured-overlay-bottom" style={overlay}>{card.bottom}</div>}
    </div>}
    {card.caption&&<p>{card.caption}</p>}
    {href&&(preview?<span>{card.button||'Open link'}</span>:<Link className="browse" href={href}>{card.button||'Open link'}</Link>)}
    {card.reaction&&<button type="button" onClick={()=>setReaction(text=>text?'':card.reaction??'')}>{href?'React':card.button||'React'}</button>}
    {reaction&&<p role="status">{reaction}</p>}
   </article>
   {controls&&<button type="button" onClick={()=>go(current+1)} aria-label="Next slide">›</button>}
  </div>
  {controls&&<div className="featured-pagination">
   {!settings.hideDots&&cards.map((item,index)=><button type="button" key={item.id} aria-label={`Go to slide ${index+1}`} aria-current={index===current?'true':undefined} onClick={()=>go(index)}><i/></button>)}
   {settings.counter&&<span>{current+1} / {cards.length}</span>}
   {rotating&&<button type="button" onClick={()=>setPaused(value=>!value)}>{paused?'Play':'Pause'}</button>}
  </div>}
 </section>;
}

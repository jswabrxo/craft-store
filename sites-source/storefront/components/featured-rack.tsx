'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {productPath} from '@/lib/catalog';
import {visibleCatalog} from '@/lib/cart';
import {rackPicks,rackTitle} from '@/lib/rack-picks';
import {readStudio} from '@/lib/drop-studio';
import {peso} from '@/lib/products';
import {colorImageUrl} from '@/lib/colors';
import {useRackSession} from './rack-session';

export function FeaturedRack({likes}:{likes:string[]}){
 const {catalog,colors,cart}=useRackSession();
 const [album,setAlbum]=useState(false);
 const [paused,pause]=useState(false);
 const strip=useRef<HTMLDivElement>(null);
 const [overflow,showArrows]=useState(false);
 const [list,setList]=useState(false);
 const [drawn,draw]=useState('');
 const [notes,setNotes]=useState(false);
 useEffect(()=>{
  const el=strip.current;
  if(!el)return;
  const observer=new ResizeObserver(()=>showArrows(el.scrollWidth>el.clientWidth+1));
  observer.observe(el);
  for(const card of el.children)observer.observe(card);
  return ()=>observer.disconnect();
 },[catalog,album,list]);
 if(!catalog)return null;
 const {drop,products}=visibleCatalog(catalog,cart);
 const layout=drop.theme.layout;
 const studio=readStudio(drop.theme);
 const config=studio.featuredRack??{};
 const eligible=products.filter(p=>!p.is_sample&&!studio.pictureShelves?.[p.shelf]?.enabled);
 const picks=rackPicks(eligible,config.items);
 if(config.hidden||!picks.length)return null;
 const profile=layout==='profile';
 const items=profile&&album?eligible.filter(p=>likes.includes(p.slug)):picks;
 function shift(direction:number){
  const el=strip.current;
  if(!el)return;
  const step=(el.firstElementChild?.getBoundingClientRect().width??120)+12;
  const end=el.scrollWidth-el.clientWidth;
  const next=direction>0&&el.scrollLeft>=end-1?0:direction<0&&el.scrollLeft<=1?end:el.scrollLeft+step*direction;
  el.scrollTo({left:next,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <section className="pick-rack" aria-labelledby="pick-title" data-paused={paused||config.motion===false}>
  <div className="pick-header">
   <h2 id="pick-title">{config.title?.trim()||rackTitle(layout)}</h2>
   {profile&&<button type="button" aria-pressed={album} onClick={()=>setAlbum(!album)}>{album?'Top friends':'♥ Liked ('+eligible.filter(p=>likes.includes(p.slug)).length+')'}</button>}
   {layout==='sari-sari'&&config.motion!==false&&<button className="motion-switch" type="button" onClick={()=>pause(!paused)}>{paused?'Play':'Pause'}</button>}
   {layout==='professional'&&<button type="button" aria-pressed={list} onClick={()=>setList(!list)}>{list?'Grid':'List'}</button>}
   {layout==='lost-found'&&<button type="button" aria-pressed={notes} onClick={()=>setNotes(!notes)}>{notes?'Photos':'Flip photos'}</button>}
   {layout==='fiesta'&&<button type="button" onClick={()=>{
     const choices=items.filter(p=>p.slug!==drawn);
     const pick=choices[Math.floor(Math.random()*choices.length)]??items[0];
     draw(pick.slug);
     (strip.current?.children[items.indexOf(pick)] as HTMLElement)?.focus();
   }}>Bunot</button>}
   {overflow&&items.length>1&&<div className="pick-arrows"><button type="button" aria-label="Previous picks" onClick={()=>shift(-1)}>‹</button><button type="button" aria-label="Next picks" onClick={()=>shift(1)}>›</button></div>}
  </div>
  <div className="pick-strip" ref={strip} data-list={list} onKeyDown={event=>{
   if(event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return;
   const links=Array.from(event.currentTarget.querySelectorAll('a'));
   if(!links.length)return;
   event.preventDefault();
   links[(links.indexOf(event.target as HTMLAnchorElement)+(event.key==='ArrowRight'?1:-1)+links.length)%links.length].focus();
  }} key={String(album)}>
   {!items.length&&<p>Like a product below to save it here on this device.</p>}
   {items.map((p,i)=>{
    const color=colors?.[p.slug]?.[0];
    return <Link data-drawn={drawn===p.slug} key={p.slug} href={productPath(p.slug,drop)} style={{'--pick':color?.swatch_hex??'var(--theme-accent)',animationDelay:-i*.61+'s'} as CSSProperties}>
     {notes?<span className="pick-note">{p.description?.trim()||p.materials||p.type}</span>:<span className="pick-photo">{color?.image_path?<img loading="lazy" alt="" src={colorImageUrl(color.image_path)}/>:<span aria-hidden="true">★</span>}</span>}
     <strong>{p.name}</strong><small>{peso(p.price)}</small>
    </Link>;
   })}
  </div>
 </section>;
}

export function ProductSocial({name,href,liked,toggle}:{name:string;href:string;liked:boolean;toggle:()=>void}){
 const [message,report]=useState('');
 const [link,fallback]=useState('');
 async function share(){
  const url=new URL(href,location.origin).href;
  report('');fallback('');
  if(navigator.share){
   try{await navigator.share({title:name,url});return;}
   catch(e){if(e instanceof Error&&e.name==='AbortError')return;}
  }
  try{await navigator.clipboard.writeText(url);report('Link copied');}
  catch{fallback(url);}
 }
 return <div className="product-social">
  <button type="button" aria-pressed={liked} aria-label={(liked?'Unlike ':'Like ')+name} onClick={toggle}>{liked?'♥ Liked':'♡ Like'}</button>
  <button type="button" onClick={share} aria-label={'Share '+name}><svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 17Q2 6 11 6V2l7 7-7 6v-4q-6 0-9 6Z" fill="currentColor"/></svg> Share</button>
  {message&&<small role="status">{message}</small>}
  {link&&<input aria-label="Copy product link" readOnly value={link} onFocus={e=>e.target.select()}/>}
 </div>;
}

'use client';

import {useEffect,useState} from 'react';
import {colorImageUrl} from '@/lib/colors';

export function PackagingGallery({photos,captions={}}:{photos:string[];captions?:Record<string,string>}) {
 const [index,setIndex]=useState(0);
 const [paused,setPaused]=useState(false);
 const count=photos.length;
 const current=index%Math.max(count,1);
 const caption=Object.hasOwn(captions,photos[current])?captions[photos[current]].trim():'';
 useEffect(()=>{
  if(count<2||paused||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const timer=setInterval(()=>setIndex(value=>(value+1)%count),4500);
  return ()=>clearInterval(timer);
 },[count,paused]);
 if(!count)return null;
 return <div className="product-gallery packaging-gallery">
  <div className="gallery-rail" aria-label="Packaging photos">
   {photos.map((path,number)=><button key={path} type="button" aria-label={'Packaging photo '+(number+1)} aria-pressed={number===current}
    onClick={()=>{setIndex(number);setPaused(true);}}><img src={colorImageUrl(path)} alt=""/></button>)}
  </div>
  <figure className="packaging-gallery-figure">
  <div className="packaging-gallery-main">
   <img src={colorImageUrl(photos[current])} alt={caption||'Packaging photo '+(current+1)+' of '+count}/>
   {count>1&&<button type="button" onClick={()=>setPaused(value=>!value)}>{paused?'Play slideshow':'Pause slideshow'}</button>}
  </div>
   {caption&&<figcaption className="packaging-caption">{caption}</figcaption>}
  </figure>
 </div>;
}

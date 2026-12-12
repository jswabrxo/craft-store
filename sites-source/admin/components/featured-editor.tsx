'use client';

import {useState} from 'react';
import {FeaturedCarousel} from './featured-carousel';
import {featuredSettings,type FeaturedCard,type FeaturedSettings} from '@/lib/featured';
import {colorImageUrl} from '@/lib/colors';

export function FeaturedEditor({theme,save,upload,products,collections}:{
 theme:Record<string,string>;save:(value:string)=>void;upload:(file:File)=>Promise<string>;
 products:{slug:string;name:string}[];collections:{slug:string;title:string}[];
}) {
 const config=featuredSettings(theme);
 const [selection,setSelection]=useState(config.cards[0]?.id??'');
 const [mobile,setMobile]=useState(true);
 const [uploading,setUploading]=useState(false);
 const [notice,setNotice]=useState('');
 const index=Math.max(0,config.cards.findIndex(card=>card.id===selection));
 const card=config.cards[index];
 const update=(value:Partial<FeaturedSettings>)=>save(JSON.stringify({...config,...value}));
 const edit=(value:Partial<FeaturedCard>)=>update({cards:config.cards.map(item=>item.id===card?.id?{...item,...value}:item)});
 const move=(amount:number)=>{
  const cards=[...config.cards];
  const [item]=cards.splice(index,1);cards.splice(index+amount,0,item);update({cards});
 };
 function file(label:string,apply:(image:string)=>void) {
  return <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={async event=>{
   const asset=event.target.files?.[0];event.currentTarget.value='';if(!asset)return;
   setUploading(true);setNotice('');
   try{apply(colorImageUrl(await upload(asset)));setNotice('Uploaded. Save the drop to publish.');}
   catch(error){setNotice(error instanceof Error?error.message:'Upload failed.');}
   finally{setUploading(false);}
  }}/></label>;
 }
 return <fieldset disabled={uploading} className="studio-group">
  <legend>Featured carousel</legend>
  {!config.cards.length&&<small>No slides yet. The storefront skips this section until you add a card.</small>}
  <div className="studio-button-group"><button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile preview</button><button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop preview</button></div>
  <div className="featured-admin-preview" style={{maxWidth:mobile?380:820,'--theme-ink':theme.ink,'--theme-accent':theme.accent,'--theme-rack-tone':theme['rack-tone']??theme.surface,'--theme-shadow-tone':theme['shadow-tone']} as React.CSSProperties}>
   <FeaturedCarousel key={selection} settings={{...config,start:card?.id}} layout={theme.layout} preview/>
  </div>
  <p role="status">{notice}</p>
  <details><summary>Carousel settings</summary><div className="studio-media-fields">
   {([['name','Heading'],['ratio','Default image ratio (e.g. 1 / 1)'],['background','Background hex'],['dot','Dot hex'],['activeDot','Selected dot hex']] as const).map(([key,label])=><label key={key}>{label}<input value={config[key]??''} onChange={e=>update({[key]:e.target.value})}/></label>)}
   {([['height','Max image height (px)',72,280,120],['interval','Autoplay seconds',4,60,7]] as const).map(([key,label,min,max,initial])=><label key={key}>{label}<input type="number" min={min} max={max} value={config[key]??initial} onChange={e=>update({[key]:Number(e.target.value)})}/></label>)}
   {([['frame','Frame',['panel','bare','sticker']],['placement','Placement',['top','before-shelves']],['rotation','Rotation',['manual','automatic','random']],['transition','Transition',['fade','slide','none']]] as const).map(([key,label,options])=><label key={key}>{label}<select value={config[key]??options[0]} onChange={e=>update({[key]:e.target.value})}>{options.map(option=><option key={option}>{option}</option>)}</select></label>)}
   <label>Starting card<select value={config.start??''} onChange={e=>update({start:e.target.value})}><option value="">First card</option>{config.cards.map(item=><option key={item.id} value={item.id}>{item.title||item.id}</option>)}</select></label>
   {([['hidden','Hide carousel'],['hideDots','Hide dots'],['counter','Show counter']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={config[key]??false} onChange={e=>update({[key]:e.target.checked})}/> {label}</label>)}
   {file('Upload carousel background',image=>update({backgroundImage:image}))}
   {file('Upload frame decoration',image=>update({decoration:image}))}
   {config.backgroundImage&&<button type="button" onClick={()=>update({backgroundImage:''})}>Remove background</button>}
   {config.decoration&&<button type="button" onClick={()=>update({decoration:''})}>Remove decoration</button>}
  </div></details>
  <label>Card<select value={card?.id??''} onChange={e=>setSelection(e.target.value)}>{config.cards.map((item,i)=><option key={item.id} value={item.id}>{i+1}. {item.title||'Untitled'}</option>)}</select></label>
  <div className="studio-button-group">
   <button type="button" onClick={()=>{const id=crypto.randomUUID();update({cards:[...config.cards,{id,title:'New card'}]});setSelection(id);}}>Add card</button>
   <button type="button" disabled={!card||index===0} onClick={()=>move(-1)}>Move earlier</button>
   <button type="button" disabled={!card||index===config.cards.length-1} onClick={()=>move(1)}>Move later</button>
   <button type="button" disabled={!card} onClick={()=>update({cards:config.cards.filter(item=>item.id!==card?.id)})}>Remove card</button>
  </div>
  {card&&<div className="studio-media-fields">
   {([['title','Title'],['subtitle','Subtitle'],['image','Image URL or reusable asset'],['alt','Image description'],['top','Top meme text'],['bottom','Bottom meme text'],['caption','Caption'],['font','Overlay font'],['color','Overlay text hex'],['outline','Overlay outline hex'],['background','Card background hex'],['href','Link'],['button','Button label'],['reaction','Click response'],['ratio','Image ratio (e.g. 16 / 9)'],['position','Crop position (e.g. center top)'],['starts','Show from (ISO date with timezone)'],['ends','Hide after (ISO date with timezone)']] as const).map(([key,label])=>
    <label key={key}>{label}<input value={card[key]??''} onChange={e=>edit({[key]:e.target.value})}/></label>)}
   <label>Overlay size<input type="number" min="12" max="52" value={card.size??20} onChange={e=>edit({size:Number(e.target.value)})}/></label>
   <label>Align<select value={card.align??'center'} onChange={e=>edit({align:e.target.value as FeaturedCard['align']})}><option>center</option><option>left</option><option>right</option></select></label>
   <label>Image fit<select value={card.fit??'contain'} onChange={e=>edit({fit:e.target.value as FeaturedCard['fit']})}><option value="contain">Show whole image</option><option value="cover">Fill and crop</option></select></label>
   <label>Texture<select value={card.texture??''} onChange={e=>edit({texture:e.target.value})}><option value="">None</option><option>dots</option><option>grid</option></select></label>
   <label>Product<select value={card.product??''} onChange={e=>edit({product:e.target.value})}><option value="">None</option>{products.map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
   <label>Collection<select value={card.collection??''} onChange={e=>edit({collection:e.target.value})}><option value="">None</option>{collections.map(item=><option key={item.slug} value={item.slug}>{item.title}</option>)}</select></label>
   {file('Upload image, GIF, or complete meme',image=>edit({image}))}
   {file('Upload card background',backgroundImage=>edit({backgroundImage}))}
   {card.backgroundImage&&<button type="button" onClick={()=>edit({backgroundImage:''})}>Remove card background</button>}
   <label><input type="checkbox" checked={card.hidden??false} onChange={e=>edit({hidden:e.target.checked})}/> Hide card</label>
  </div>}
 </fieldset>;
}

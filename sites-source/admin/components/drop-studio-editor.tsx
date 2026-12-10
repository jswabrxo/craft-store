'use client';
import {useState,type PointerEvent} from 'react';
import {readStudio,safeMedia,shapes,slots,type Slot,type Studio,type Placement} from '@/lib/drop-studio';
import {colorImageUrl} from '@/lib/colors';

export function DropStudioEditor({theme,library,shelves,products,onChange,upload}:{
 theme:Record<string,string>;library:string[];shelves:{shelf_code:string;title:string}[];
 products:{slug:string;name:string}[];onChange:(field:string,value:string)=>void;
 upload:(file:File)=>Promise<string>;
}) {
 const studio=readStudio(theme);
 const [slot,setSlot]=useState<Slot>('mascot');
 const [mobile,setMobile]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const item=studio.media?.[slot]??{};
 const save=(value:Studio)=>onChange('drop-studio',JSON.stringify(value));
 const place=(next:Placement)=>save({...studio,media:{...studio.media,[slot]:next}});
 const move=(event:PointerEvent<HTMLDivElement>)=>{
  const box=event.currentTarget.getBoundingClientRect();
  const x=Math.round(Math.max(0,Math.min(100,100*(event.clientX-box.left)/box.width)));
  const y=Math.round(Math.max(0,Math.min(100,100*(event.clientY-box.top)/box.height)));
  place({...item,...(mobile?{mobileX:x,mobileY:y}:{x,y})});
 };
 const src=safeMedia(item.image);
 const currentStatusList=Array.isArray(studio.statuses)?studio.statuses:[];
 return <div className="studio-group">
  <label>Placement<select disabled={busy} value={slot} onChange={event=>setSlot(event.target.value as Slot)}>{slots.map(name=><option key={name}>{name}</option>)}</select></label>
  <label>Reuse an upload<select value={library.find(path=>colorImageUrl(path)===item.image)??''} onChange={event=>{if(event.target.value)place({...item,image:colorImageUrl(event.target.value)});}}><option value="">Choose from media library</option>{library.map(path=><option key={path} value={path}>{path.split('/').at(-1)}</option>)}</select></label>
  <label>Upload or replace image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async event=>{
   const file=event.target.files?.[0];event.currentTarget.value='';if(!file)return;
   setBusy(true);setNotice('');
   try{const path=colorImageUrl(await upload(file));save({...studio,library:[...new Set([...(studio.library??[]),path])],media:{...studio.media,[slot]:{...item,image:path}}});setNotice('Image ready. Save the drop to publish.');}
   catch(error){setNotice(error instanceof Error?error.message:'Upload failed.');}
   finally{setBusy(false);}
  }}/></label>
  <p role="status">{notice}</p>
  <label>Image URL<input value={item.image??''} onChange={e=>place({...item,image:e.target.value})}/></label>
  <label><input type="checkbox" checked={mobile} onChange={e=>setMobile(e.target.checked)}/> Mobile placement</label>
  <div className="media-placement-preview" style={{background:theme.background,color:theme.ink}}
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e);}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e);}}>
   <span style={{left:(mobile?item.mobileX??item.x??50:item.x??50)+'%',top:(mobile?item.mobileY??item.y??50:item.y??50)+'%',width:(item.size??26)+'%',rotate:(item.rotation??0)+'deg',opacity:(item.opacity??100)/100}}>
    {src?<img src={src} alt="Placement preview" draggable={false}/>:slot}
   </span>
  </div>
  <div className="studio-media-fields">{([
   [mobile?'mobileX':'x','Horizontal',0,100,50],[mobile?'mobileY':'y','Vertical',0,100,50],
   ['size','Size',8,100,26],['rotation','Rotation',-180,180,0],['opacity','Opacity',0,100,100],['layer','Layer',0,8,1],
  ] as const).map(([key,label,min,max,base])=><label key={key}>{label}<input type="range" min={min} max={max} value={item[key]??base} onChange={e=>place({...item,[key]:Number(e.target.value)})}/></label>)}</div>
  <label><input type="checkbox" checked={item.hidden??false} onChange={e=>place({...item,hidden:e.target.checked})}/> Hide placement</label>
  <label>Optional link<input value={item.link??''} onChange={e=>place({...item,link:e.target.value})}/></label>
  <label>Click message<input value={item.message??''} onChange={e=>place({...item,message:e.target.value})}/></label>
  <button type="button" onClick={()=>place({})}>Reset placement</button>
  <details><summary>Shelf icons</summary>{shelves.map(shelf=><label key={shelf.shelf_code}>{shelf.title}
   <select value={studio.shapes?.[shelf.shelf_code]??''} onChange={event=>save({...studio,shapes:{...studio.shapes,[shelf.shelf_code]:event.target.value}})}>
    <option value="">None</option>{Object.entries(shapes).map(([key,icon])=><option key={key} value={key}>{icon} {key}</option>)}
   </select></label>)}</details>
  <label>Rotating signs <small>One announcement per line</small><textarea value={studio.notices??''} onChange={e=>save({...studio,notices:e.target.value})}/></label>
  <label>Bato dialogue <small>One response per click</small><textarea value={studio.dialogue??''} onChange={e=>save({...studio,dialogue:e.target.value})}/></label>
  <details><summary>Storefront wording</summary>{[['browse','Browse button'],['rack-menu','Rack menu'],['cart','Cart'],['empty-cart','Empty cart'],['random','Random product'],['zoom','Zoom'],['loading','Loading message'],['error','Error message']].map(([key,label])=><label key={key}>{label}
   <input value={studio.copy?.[key]??''} onChange={e=>save({...studio,copy:{...studio.copy,[key]:e.target.value}})}/></label>)}</details>
  <details><summary>Shop status schedule</summary>{currentStatusList.map((entry,index)=><fieldset key={index}>
   <legend>Status {index+1}</legend>
   {(['state','start','end','message'] as const).map(key=><label key={key}>{key}
    <input placeholder={key==='start'||key==='end'?'2026-12-15T09:00:00+08:00':undefined} value={entry[key]} onChange={e=>save({...studio,statuses:currentStatusList.map((row,i)=>i===index?{...row,[key]:e.target.value}:row)})}/></label>)}
   <label>Status artwork<select value={entry.image??''} onChange={e=>save({...studio,statuses:currentStatusList.map((row,i)=>i===index?{...row,image:e.target.value}:row)})}><option value="">None</option>{library.map(path=><option key={path} value={path}>{path.split('/').at(-1)}</option>)}</select></label>
   <button type="button" onClick={()=>save({...studio,statuses:currentStatusList.filter((_,i)=>i!==index)})}>Remove status</button>
  </fieldset>)}
   <button type="button" onClick={()=>save({...studio,statuses:[...currentStatusList,{state:'Academic break',start:'',end:'',message:''}]})}>Add status</button>
  </details>
  <details><summary>Product certificates</summary>{products.map(product=><label key={product.slug}>{product.name}
   <textarea placeholder="Specimen number, personality, or backstory" value={studio.certificates?.[product.slug]??''}
    onChange={event=>save({...studio,certificates:{...studio.certificates,[product.slug]:event.target.value}})}/></label>)}</details>
 </div>;
}

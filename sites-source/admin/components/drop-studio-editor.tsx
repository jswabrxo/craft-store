'use client';
import {useState,type PointerEvent} from 'react';
import {safeMedia,slots,type Slot,type Studio,type Placement} from '@/lib/drop-studio';
import {colorImageUrl} from '@/lib/colors';

export function DropStudioEditor({theme,studio,library,save,upload,area}:{
 theme:Record<string,string>;studio:Studio;library:string[];area:'art'|'content';save:(studio:Studio)=>void;
 upload:(file:File)=>Promise<string>;
}) {
 const [slot,setSlot]=useState<Slot>('sign');
 const [mobile,setMobile]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const positioned=['sign','seasonal','sticker','cover'].includes(slot);
 const item=studio.media?.[slot]??{};
 const place=(next:Placement)=>save({...studio,media:{...studio.media,[slot]:next}});
 const move=(event:PointerEvent<HTMLDivElement>)=>{
  const box=event.currentTarget.getBoundingClientRect();
  const x=Math.round(Math.max(0,Math.min(100,100*(event.clientX-box.left)/box.width)));
  const y=Math.round(Math.max(0,Math.min(100,100*(event.clientY-box.top)/box.height)));
  place({...item,...(mobile?{mobileX:x,mobileY:y}:{x,y})});
 };
 const src=safeMedia(item.image);
 const currentStatusList=Array.isArray(studio.statuses)?studio.statuses:[];
 const setStatusImage=(index:number,image:string)=>save({...studio,statuses:currentStatusList.map((row,i)=>i===index?{...row,image}:row)});
 return <div className="studio-group">
  <p className="studio-upload-status" role="status">{busy?'Uploading…':notice}</p>
  {area==='art'&&<fieldset disabled={busy} className="studio-group">
  <p>Choose where the image appears. Cover sits above the title. Signs, stickers and seasonal art sit below the header. Drag those overlays to reposition them. Background, shelf, loading and error images fill their own areas.</p>
  <label>Placement<select disabled={busy} value={slot} onChange={event=>setSlot(event.target.value as Slot)}>{slots.map(name=><option key={name} value={name}>{name==='mascot'?'Default Bato artwork':name}</option>)}</select></label>
  <label>Reuse an upload<select value={library.find(path=>colorImageUrl(path)===item.image)??''} onChange={event=>{if(event.target.value)place({...item,image:colorImageUrl(event.target.value)});}}><option value="">Choose from media library</option>{library.map(path=><option key={path} value={path}>{path.split('/').at(-1)}</option>)}</select></label>
  <label>Upload or replace image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async event=>{
   const file=event.target.files?.[0];event.currentTarget.value='';if(!file)return;
   setBusy(true);setNotice('');
   try{const path=colorImageUrl(await upload(file));save({...studio,library:[...new Set([...(studio.library??[]),path])],media:{...studio.media,[slot]:{...item,image:path}}});setNotice('Image ready. Save the drop to publish.');}
   catch(error){setNotice(error instanceof Error?error.message:'Upload failed.');}
   finally{setBusy(false);}
  }}/></label>
  <label>Image URL<input value={item.image??''} onChange={e=>place({...item,image:e.target.value})}/></label>
  {positioned&&<>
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
  </>}
  <label><input type="checkbox" checked={item.hidden??false} onChange={e=>place({...item,hidden:e.target.checked})}/> Hide placement</label>
  {positioned&&<>
  <label>Optional link<input value={item.link??''} onChange={e=>place({...item,link:e.target.value})}/></label>
  <label>Click message<input value={item.message??''} onChange={e=>place({...item,message:e.target.value})}/></label>
  </>}
  <button type="button" onClick={()=>place({})}>Reset placement</button>
  </fieldset>}
  {area==='content'&&<>
  <label>Rotating signs <small>One announcement per line</small><textarea value={studio.notices??''} onChange={e=>save({...studio,notices:e.target.value})}/></label>
  <details><summary>Storefront wording</summary>{[['browse','Browse button'],['rack-menu','Rack menu'],['cart','Cart'],['empty-cart','Empty cart'],['random','Random product'],['zoom','Zoom'],['loading','Loading message'],['error','Error message']].map(([key,label])=><label key={key}>{label}
   <input value={studio.copy?.[key]??''} onChange={e=>save({...studio,copy:{...studio.copy,[key]:e.target.value}})}/></label>)}</details>
  <details><summary>Shop status schedule</summary><fieldset disabled={busy}>{currentStatusList.map((entry,index)=><fieldset key={index}>
   <legend>Status {index+1}</legend>
   {(['state','start','end','message'] as const).map(key=><label key={key}>{key}
    <input placeholder={key==='start'||key==='end'?'2026-12-15T09:00:00+08:00':undefined} value={entry[key]} onChange={e=>save({...studio,statuses:currentStatusList.map((row,i)=>i===index?{...row,[key]:e.target.value}:row)})}/></label>)}
   {safeMedia(entry.image)&&<img className="studio-art-preview" src={entry.image} alt="Status artwork preview"/>}
   <label>Status artwork<select value={entry.image??''} onChange={e=>setStatusImage(index,e.target.value)}><option value="">None</option>
    {[...new Set([...library.map(colorImageUrl),...(entry.image?[entry.image]:[])])].map(url=><option key={url} value={url}>{url.split('/').at(-1)}</option>)}
   </select></label>
   <label>Upload status artwork<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={async event=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(!file)return;
    setBusy(true);setNotice('');
    try {
     const image=colorImageUrl(await upload(file));
     save({...studio,library:[...new Set([...(studio.library??[]),image])],statuses:currentStatusList.map((row,i)=>i===index?{...row,image}:row)});
     setNotice('Artwork ready. Save changes to publish.');
    } catch(error) {setNotice(error instanceof Error?error.message:'Upload failed.');}
    finally {setBusy(false);}
   }}/></label>
   <button type="button" onClick={()=>save({...studio,statuses:currentStatusList.filter((_,i)=>i!==index)})}>Remove status</button>
  </fieldset>)}
   <button type="button" onClick={()=>save({...studio,statuses:[...currentStatusList,{state:'Academic break',start:'',end:'',message:''}]})}>Add status</button>
  </fieldset></details>
  </>}
 </div>;
}

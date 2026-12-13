'use client';

import {useState} from 'react';
import {colorImageUrl} from '@/lib/colors';
import {brownoutPresets,brownoutPreset,defaultMemeShelf,type Studio} from '@/lib/drop-studio';
import {ImageFraming} from './image-framing';

export function MoreDropSettings({studio,save,upload,swatches,area,layout,seed="#438bad"}:{
 studio:Studio;save:(value:Studio)=>void;upload:(file:File)=>Promise<string>;
 swatches?:{id:string;label:string}[];area:'palette'|'bato'|'variants'|'meme';layout?:string;seed?:string;
}) {
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [variant,setVariant]=useState('');
 const expressions=studio.expressions??[];
 const brownout=studio.brownout??{};
 const shade=brownoutPresets[brownout.preset as keyof typeof brownoutPresets]?.shade??brownoutPresets[brownoutPreset(layout)].shade;
 const mascot=studio.media?.mascot??{};
 const setMascot=(patch:typeof mascot)=>save({...studio,media:{...studio.media,mascot:{...mascot,...patch}}});
 const meme:NonNullable<Studio['memeShelf']>=studio.memeShelf??defaultMemeShelf;
 const setMeme=(patch:typeof meme)=>save({...studio,memeShelf:{...meme,...patch}});
 const poll=studio.poll;
 const changePoll=(value:Partial<NonNullable<Studio['poll']>>)=>{
  if(poll)save({...studio,poll:{...poll,...value}});
 };
 const setBrownout=(value:NonNullable<Studio['brownout']>)=>save({...studio,brownout:value});
 function file(label:string,apply:(url:string)=>void) {
  return <label>{label}<input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp,image/gif" onChange={async event=>{
   const value=event.target.files?.[0];event.target.value='';if(!value)return;
   setBusy(true);setError('');
   try{apply(colorImageUrl(await upload(value)));}
   catch(error){setError(error instanceof Error?error.message:'Upload failed.');}
   finally{setBusy(false);}
  }}/></label>;
 }
 return <fieldset disabled={busy} className="studio-group">
 <p className="studio-upload-status" role="status">{busy?'Uploading…':error}</p>
 {area==='bato'&&<>
 <details open><summary>Bato in About</summary>
  <label><input type="checkbox" checked={!mascot.hidden} onChange={e=>setMascot({hidden:!e.target.checked})}/> Show Bato in About</label>
  {file('Upload default portrait',image=>setMascot({image}))}
  {mascot.image&&<ImageFraming src={mascot.image} frame={studio.mascotFrame??{}} onChange={patch=>save({...studio,mascotFrame:{...studio.mascotFrame,...patch}})}/>}
  <label>Fallback dialogue <small>One response per line</small><textarea value={studio.dialogue??''} onChange={e=>save({...studio,dialogue:e.target.value})}/></label>
 </details>
 <details><summary>Bato expressions</summary>
  {expressions.map((entry,index)=>{
   const set=(patch:typeof entry)=>save({...studio,expressions:expressions.map((item,i)=>i===index?{...item,...patch}:item)});
   return <fieldset key={index}><legend>Expression {index+1}</legend>
    {entry.image&&<ImageFraming src={entry.image} frame={entry} onChange={set}/>}
    {file('Upload expression',image=>set({image}))}
    <label>Dialogue<input value={entry.message??''} onChange={e=>set({message:e.target.value})}/></label>
    <button type="button" className="studio-remove-expression" onClick={()=>save({...studio,expressions:expressions.filter((_,i)=>i!==index)})}>Remove expression</button>
   </fieldset>;
  })}
  <button type="button" onClick={()=>save({...studio,expressions:[...expressions,{}]})}>Add expression</button>
 </details>
 </>}
 {area==='meme'&&<details><summary>Meme shelf</summary>
  <label><input type="checkbox" checked={!meme.hidden} onChange={event=>setMeme({hidden:!event.target.checked})}/> Show meme shelf when it has content</label>
  <label>Shelf name<input value={meme.title??''} placeholder="Mga Ewan" onChange={event=>setMeme({title:event.target.value})}/></label>
  {file('Upload shelf artwork (transparent PNG or WebP supported)',image=>save({...studio,memeShelf:{...meme,image},library:[...new Set([...(studio.library??[]),image])]}))}
  {!!studio.library?.length&&<label>Reuse artwork<select value={studio.library.includes(meme.image??'')?meme.image:''} onChange={event=>{if(event.target.value)setMeme({image:event.target.value});}}>
   <option value="">Choose an upload</option>{studio.library.map(url=><option key={url} value={url}>{url.split('/').at(-1)}</option>)}
  </select></label>}
  {meme.image&&<>
   <ImageFraming src={meme.image} frame={meme} onChange={setMeme} aspect="16 / 9"/>
   <label>Image description<input value={meme.alt??''} onChange={event=>setMeme({alt:event.target.value})}/></label>
   <button type="button" onClick={()=>setMeme({image:''})}>Remove artwork</button>
  </>}
  <label>Caption (optional)<textarea value={meme.caption??''} onChange={event=>setMeme({caption:event.target.value})}/></label>
 </details>}
 {area==='variants'&&<details open><summary>Variant preview images</summary>
  <label>Variant<select value={variant} onChange={e=>setVariant(e.target.value)}><option value="">Choose a variant</option>{swatches?.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
  {variant&&<>{studio.swatches?.[variant]&&<img src={studio.swatches[variant]} alt="Variant preview" className="studio-art-preview studio-swatch-preview"/>}
   <label>Preview background shade<input type="color" value={studio.swatchShades?.[variant]||'#e8dcc2'}
    onChange={e=>save({...studio,swatchShades:{...studio.swatchShades,[variant]:e.target.value}})}/></label>
   {file('Upload preview icon',url=>save({...studio,swatches:{...studio.swatches,[variant]:url}}))}
   <button type="button" onClick={()=>save({...studio,swatches:{...studio.swatches,[variant]:''}})}>Use default icon</button>
  </>}
  <small>The preview keeps the variant color until you pick a background shade here.</small>
 </details>}
 {area==='palette'&&<details open><summary>Brownout Mode · dark palette generator</summary>
  <label><input type="checkbox" checked={brownout.enabled??true} onChange={e=>setBrownout({...brownout,enabled:e.target.checked})}/> Show Brownout toggle</label>
  <label>Dark palette<select value={brownout.preset??''} onChange={e=>setBrownout({...brownout,preset:e.target.value||undefined,shade:undefined,enabled:true})}>
   <option value="">Match storefront theme</option>{Object.entries(brownoutPresets).map(([id,preset])=><option key={id} value={id}>{preset.label}</option>)}
  </select></label>
  <label>Background shade<input type="color" value={brownout.shade||shade} onChange={e=>setBrownout({...brownout,shade:e.target.value})}/></label>
  <div style={{background:brownout.shade||shade,color:'white',padding:16,borderRadius:8}}>Night preview · {brownout.shade||shade}</div>
  <button type="button" onClick={()=>setBrownout({...brownout,enabled:true,shade:'#'+[1,3,5].map(i=>Math.round(parseInt(seed.slice(i,i+2),16)*.2+9).toString(16).padStart(2,'0')).join('')})}>Generate night palette from accent</button>
  {brownout.shade&&<button type="button" onClick={()=>setBrownout({...brownout,shade:undefined})}>Use palette shade</button>}
  {file('Upload alternate background',background=>setBrownout({...brownout,background}))}
  {file('Upload alternate Bato',mascot=>setBrownout({...brownout,mascot}))}
  {file('Upload alternate decoration',decoration=>setBrownout({...brownout,decoration}))}
  <button type="button" onClick={()=>setBrownout({enabled:brownout.enabled,preset:brownout.preset})}>Reset Brownout artwork</button>
 </details>}
 {area==='bato'&&<details><summary>Community poll and visits</summary>
  <label>Visitor counter label<input value={studio.visitorLabel??''} onChange={e=>save({...studio,visitorLabel:e.target.value})} placeholder="Mga Napadaan"/></label>
  {poll&&<>
   <label>Question<input value={poll.question} onChange={e=>changePoll({question:e.target.value})}/></label>
   {poll.options.map((option,index)=><label key={option.id}>Option {index+1}<input value={option.label} onChange={e=>changePoll({options:poll.options.map(item=>item.id===option.id?{...item,label:e.target.value}:item)})}/></label>)}
   <button type="button" onClick={()=>changePoll({options:[...poll.options,{id:crypto.randomUUID(),label:''}]})}>Add option</button>
   <button type="button" onClick={()=>save({...studio,poll:undefined})}>Hide poll</button>
  </>}
  {!poll&&<button type="button" onClick={()=>save({...studio,poll:{id:crypto.randomUUID(),question:'',options:[{id:crypto.randomUUID(),label:''},{id:crypto.randomUUID(),label:''}]}})}>Create poll</button>}
 </details>}
 </fieldset>;
}

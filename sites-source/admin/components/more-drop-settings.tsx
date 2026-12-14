'use client';

import {useState} from 'react';
import {colorImageUrl} from '@/lib/colors';
import {brownoutPresets,defaultMemeShelf,type Studio} from '@/lib/drop-studio';
import {nightLabels,nightPalette,generatedNight} from '@/lib/night';
import {ImageFraming} from './image-framing';

export function MoreDropSettings({studio,save,upload,swatches,area,layout,seed="#438bad"}:{
 studio:Studio;save:(value:Studio)=>void;upload:(file:File)=>Promise<string>;
 swatches?:{id:string;label:string;hex:string}[];area:'palette'|'bato'|'variants'|'meme';layout?:string;seed?:string;
}) {
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [variant,setVariant]=useState('');
 const expressions=studio.expressions??[];
 const brownout=studio.brownout??{};
 const night=nightPalette(brownout,layout);
 const swatch=swatches?.find(item=>item.id===variant)?.hex;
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
 return <fieldset disabled={busy} className="studio-group studio-settings">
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
   <div className="star-sample"><span style={{color:swatch,background:"transparent"}}>★</span> Product color · {swatch}</div>
   {studio.swatches?.[variant]&&<><label>Uploaded icon background<input type="color" value={studio.swatchShades?.[variant]||'#ffffff'}
    onChange={e=>save({...studio,swatchShades:{...studio.swatchShades,[variant]:e.target.value}})}/></label>
   {studio.swatchShades?.[variant]&&<button type="button" onClick={()=>save({...studio,swatchShades:{...studio.swatchShades,[variant]:''}})}>Use theme background</button>}</>}
   {file('Upload preview icon',url=>save({...studio,swatches:{...studio.swatches,[variant]:url}}))}
   <button type="button" onClick={()=>save({...studio,swatches:{...studio.swatches,[variant]:''}})}>Use default icon</button>
  </>}
  <small>Shapes use the product swatch from Colors & Stock. Only uploaded icons have a background setting.</small>
 </details>}
 {area==='palette'&&<details open><summary>Brownout Mode · dark palette generator</summary>
  <label><input type="checkbox" checked={brownout.enabled??true} onChange={e=>setBrownout({...brownout,enabled:e.target.checked})}/> Show Brownout toggle</label>
  <label>Dark palette<select value={brownout.preset??''} onChange={e=>setBrownout({...brownout,preset:e.target.value||undefined,shade:undefined,tones:undefined})}>
   <option value="">Match storefront theme</option>{Object.entries(brownoutPresets).map(([id,preset])=><option key={id} value={id}>{preset.label}</option>)}
  </select></label>
  <div className="night-sample" style={{background:night.background,color:night.ink,borderColor:night['shadow-tone']}}>
   <strong style={{color:night.accent}}>Night preview</strong>
   <svg width="70" height="30" viewBox="0 0 70 30" style={{float:'right',background:night.sky,borderRadius:8}} aria-label="Cloud and sky sample">
    {[24,35,46].map((x,i)=><circle key={x} cx={x} cy={i===1?12:17} r="8" fill="none" stroke={night.clouds} strokeWidth="2"/>)}
   </svg>
   <div style={{background:night.surface,borderColor:night['rack-tone']}}>Shelf
    <span style={{background:night['button-tone'],borderColor:night['detail-tone']}}>Add to cart</span>
   </div>
  </div>
  <div className="theme-editor">{(Object.keys(nightLabels) as Array<keyof typeof nightLabels>).map(key=>
   <label key={key}>{nightLabels[key]}<input type="color" value={night[key]} onChange={event=>{
    const color=event.target.value;
    setBrownout(key==='background'?{...brownout,shade:color}:{...brownout,tones:{...brownout.tones,[key]:color}});
   }}/></label>)}</div>
  <div className="studio-button-group">
   <button type="button" onClick={()=>setBrownout({...brownout,...generatedNight(seed)})}>Generate from accent</button>
   <button type="button" onClick={()=>setBrownout({...brownout,shade:undefined,tones:undefined})}>Reset night colors</button>
  </div>
  {file('Upload alternate background',background=>setBrownout({...brownout,background}))}
  {file('Upload alternate Bato',mascot=>setBrownout({...brownout,mascot}))}
  {file('Upload alternate decoration',decoration=>setBrownout({...brownout,decoration}))}
  <button type="button" onClick={()=>setBrownout({...brownout,mascot:undefined,background:undefined,decoration:undefined})}>Reset Brownout artwork</button>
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

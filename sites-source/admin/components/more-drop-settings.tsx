'use client';

import {useState} from 'react';
import {colorImageUrl} from '@/lib/colors';
import type {Studio} from '@/lib/drop-studio';

export function MoreDropSettings({studio,save,upload,swatches}:{
 studio:Studio;save:(value:Studio)=>void;upload:(file:File)=>Promise<string>;
 swatches:{id:string;label:string}[];
}) {
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [variant,setVariant]=useState('');
 const expressions=studio.expressions??[];
 const brownout=studio.brownout??{};
 const rocks=studio.rocks??[];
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
 <p role="status">{busy?'Uploading…':error}</p>
 <details><summary>Bato expressions</summary>
  {expressions.map((entry,index)=>{
   const set=(patch:typeof entry)=>save({...studio,expressions:expressions.map((item,i)=>i===index?{...item,...patch}:item)});
   return <fieldset key={index}><legend>Expression {index+1}</legend>
    {entry.image&&<img src={entry.image} alt="" width="72"/>}
    {file('Upload expression',image=>set({image}))}
    <label>Dialogue<input value={entry.message??''} onChange={e=>set({message:e.target.value})}/></label>
    <button type="button" onClick={()=>save({...studio,expressions:expressions.filter((_,i)=>i!==index)})}>Remove expression</button>
   </fieldset>;
  })}
  <button type="button" onClick={()=>save({...studio,expressions:[...expressions,{}]})}>Add expression</button>
 </details>
 <details><summary>Variant preview images</summary>
  <label>Variant<select value={variant} onChange={e=>setVariant(e.target.value)}><option value="">Choose a variant</option>{swatches.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
  {variant&&<>{studio.swatches?.[variant]&&<img src={studio.swatches[variant]} alt="Variant preview" width="72"/>}
   <label>Preview background shade<input type="color" value={studio.swatchShades?.[variant]||'#e8dcc2'}
    onChange={e=>save({...studio,swatchShades:{...studio.swatchShades,[variant]:e.target.value}})}/></label>
   {file('Upload preview icon',url=>save({...studio,swatches:{...studio.swatches,[variant]:url}}))}
   <button type="button" onClick={()=>save({...studio,swatches:{...studio.swatches,[variant]:''}})}>Use default icon</button>
  </>}
  <small>The preview keeps the variant color until you pick a background shade here.</small>
 </details>
 <details><summary>Brownout Mode</summary>
  <label><input type="checkbox" checked={brownout.enabled??false} onChange={e=>setBrownout({...brownout,enabled:e.target.checked})}/> Show Brownout toggle</label>
  <label>Preset<select value={brownout.preset??'candle'} onChange={e=>setBrownout({...brownout,preset:e.target.value})}><option value="candle">Kandila</option><option value="arcade">Dark computer shop</option></select></label>
  <label>Background shade<input type="color" value={brownout.shade||'#221b25'} onChange={e=>setBrownout({...brownout,shade:e.target.value})}/></label>
  {file('Upload alternate background',background=>setBrownout({...brownout,background}))}
  {file('Upload alternate Bato',mascot=>setBrownout({...brownout,mascot}))}
  {file('Upload alternate decoration',decoration=>setBrownout({...brownout,decoration}))}
  <button type="button" onClick={()=>setBrownout({enabled:brownout.enabled,preset:brownout.preset})}>Reset Brownout artwork</button>
 </details>
 <details><summary>Mascot adoption cards</summary>
  {rocks.map(rock=>{
   const set=(patch:Partial<typeof rock>)=>save({...studio,rocks:rocks.map(item=>item.id===rock.id?{...item,...patch}:item)});
   return <fieldset key={rock.id}><legend>{rock.name||'Rock'}</legend>
    <label>Name<input value={rock.name} onChange={e=>set({name:e.target.value})}/></label>
    <label>Personality and biography<textarea value={rock.bio} onChange={e=>set({bio:e.target.value})}/></label>
    {file('Upload rock portrait',image=>set({image}))}
    <button type="button" onClick={()=>save({...studio,rocks:rocks.filter(item=>item.id!==rock.id)})}>Remove rock</button>
   </fieldset>;
  })}
  <button type="button" onClick={()=>save({...studio,rocks:[...rocks,{id:crypto.randomUUID(),name:'Bagong Bato',bio:''}]})}>Add rock</button>
 </details>
 <details><summary>Community poll and visits</summary>
  <label>Visitor counter label<input value={studio.visitorLabel??''} onChange={e=>save({...studio,visitorLabel:e.target.value})} placeholder="Mga Napadaan"/></label>
  {poll&&<>
   <label>Question<input value={poll.question} onChange={e=>changePoll({question:e.target.value})}/></label>
   {poll.options.map((option,index)=><label key={option.id}>Option {index+1}<input value={option.label} onChange={e=>changePoll({options:poll.options.map(item=>item.id===option.id?{...item,label:e.target.value}:item)})}/></label>)}
   <button type="button" onClick={()=>changePoll({options:[...poll.options,{id:crypto.randomUUID(),label:''}]})}>Add option</button>
   <button type="button" onClick={()=>save({...studio,poll:undefined})}>Hide poll</button>
  </>}
  {!poll&&<button type="button" onClick={()=>save({...studio,poll:{id:crypto.randomUUID(),question:'',options:[{id:crypto.randomUUID(),label:''},{id:crypto.randomUUID(),label:''}]}})}>Create poll</button>}
 </details>
 </fieldset>;
}

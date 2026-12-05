'use client';
import {useState} from 'react';
import {makePalette,palettesForTheme} from '@/lib/palette';

export function PaletteMixer({apply,layout}:{layout?:string;apply:(palette:Record<string,string>)=>void}){
 const palettePresets=palettesForTheme(layout);
 const flat=layout==='profile'||layout==='professional';
 const [colors,setColors]=useState<[string,string,string]>(palettePresets[0].colors);
 const palette=makePalette(colors);
 return <fieldset className="palette-mixer"><legend>Palette generator</legend>
  <div className="checkout-actions">{palettePresets.map(p=><button key={p.name} type="button" className="admin-action" onClick={()=>setColors(p.colors)}>{p.name}</button>)}</div>
  <div className="palette-seeds">{['Sky','Surface tint','Accent'].map((name,index)=><label key={name}>{name}<input type="color" value={colors[index]} onChange={e=>{const next:[string,string,string]=[...colors];next[index]=e.target.value;setColors(next);}}/></label>)}</div>
  <div className="palette-preview" data-flat={flat} style={{background:palette.background,color:palette.ink,borderColor:palette['rack-tone']}}>
   <strong>Rack preview</strong><span style={{background:flat?palette['button-tone']:'linear-gradient(white,'+palette['button-tone']+')',borderColor:palette['hover-tone'],boxShadow:flat?'none':'0 3px 0 '+palette['shadow-tone']}}>{flat?'Flat button':'Glossy button'}</span>
  </div>
  <button type="button" className="admin-action" onClick={()=>apply(palette)}>Use generated palette</button>
  <small>Save the drop to apply it to the storefront.</small>
 </fieldset>;
}

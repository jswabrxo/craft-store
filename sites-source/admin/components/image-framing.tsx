'use client';

import {imageFrame,type ImageFrame} from '@/lib/drop-studio';

export function ImageFraming({src,frame,onChange,aspect='4 / 3'}:{
 src:string;frame:ImageFrame;onChange:(patch:ImageFrame)=>void;aspect?:string;
}) {
 return <div className="studio-image-framing">
  <img className="studio-art-preview" src={src} alt="Artwork preview" style={{...imageFrame(frame),aspectRatio:aspect}}/>
  <label>Framing<select value={frame.fit??'contain'} onChange={e=>onChange({fit:e.target.value==='cover'?'cover':'contain'})}>
   <option value="contain">Show whole image</option><option value="cover">Fill and crop</option>
  </select></label>
  {frame.fit==='cover'&&<div className="studio-media-fields">
   <label>Crop left to right<input type="range" min="0" max="100" value={frame.focusX??50} onChange={e=>onChange({focusX:Number(e.target.value)})}/></label>
   <label>Crop top to bottom<input type="range" min="0" max="100" value={frame.focusY??50} onChange={e=>onChange({focusY:Number(e.target.value)})}/></label>
  </div>}
 </div>;
}

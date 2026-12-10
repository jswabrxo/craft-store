'use client';
import {readStudio} from '@/lib/drop-studio';
import {useRackSession} from './rack-session';

import { useState, type PointerEvent } from 'react';
import { ColorArt } from './color-controls';
import type { ProductColor } from '@/lib/colors';

export function ProductMagnifier({ type, color, animate, photo, onZoomChange }: { type?: string; color?: ProductColor; animate?: boolean; photo?: {src:string;alt:string}; onZoomChange?: (enabled:boolean)=>void }) {
  const {catalog}=useRackSession();
  const zoomLabel=readStudio(catalog?.drop.theme).copy?.zoom||'Lapit Mo Nga';
  const [enabled, setEnabled] = useState(false);

  function moveLens(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || (event.target as HTMLElement).closest('button')) return;
    const image = event.currentTarget;
    const bounds = image.getBoundingClientRect();
    image.style.setProperty('--lens-x', `${event.clientX - bounds.left - image.clientLeft}px`);
    image.style.setProperty('--lens-y', `${event.clientY - bounds.top - image.clientTop}px`);
  }

  return (
    <div className="image-box magnifier" data-magnifying={enabled || undefined}
      onPointerMove={moveLens} onPointerDown={moveLens}>
      <div key={photo?.src??color?.image_path} className={animate ? "magnifier-art gallery-slide" : "magnifier-art"}>{photo?<img className="magnifier-photo" src={photo.src} alt={photo.alt}/>:<ColorArt type={type??''} color={color} />}</div>
      <div className="magnifier-window" aria-hidden="true">
        <div className="magnifier-art magnifier-zoom">{photo?<img className="magnifier-photo" src={photo.src} alt=""/>:<ColorArt type={type??''} color={color} decorative />}</div>
      </div>
      <div className="magnifier-ring" aria-hidden="true" />
      <button type="button" className="lens-toggle" aria-pressed={enabled}
        onClick={() => { setEnabled(!enabled); onZoomChange?.(!enabled); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" />
        </svg> {zoomLabel}
      </button>
    </div>
  );
}

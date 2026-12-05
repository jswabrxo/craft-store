'use client';

import { useState, type CSSProperties } from 'react';

const statuses = [
  ['received', 'Received'],
  ['preparing', 'Preparing'],
  ['ready', 'Ready'],
  ['shipped', 'Shipped'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
] as const;

const storefront = 'https://odd-objects-craft-store.workspace-073240.chatgpt.site';

export function OrderArtworkEditor({theme, onChange, onUpload, busy, hidden}: {
  theme: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onUpload: (key: string, file: File) => void;
  busy: boolean;
  hidden: boolean;
}) {
  const [status, setStatus] = useState('received');
  const [failedImage, setFailedImage] = useState('');
  const path = theme['order-image-'+status] || theme['order-image'];
  const source = /^(https:\/\/|\/images\/)[^\s\\]+$/i.test(path ?? '')
    ? path.startsWith('/') ? storefront+path : path
    : '';
  const previewStyle = {
    '--art-ink': theme.ink,
    '--art-border': theme['shadow-tone'] || theme.accent,
    '--art-surface': theme.surface,
    '--art-background': theme.background,
  } as CSSProperties;

  function imageFields(key: string, label: string) {
    return <div className="artwork-image-fields" onPaste={event=>{
      const image=Array.from(event.clipboardData.files).find(file=>file.type.startsWith('image/'));
      if(!image)return;
      event.preventDefault();
      if(!busy)onUpload(key,image);
    }} onDragOver={event=>{
      if(!event.dataTransfer.types.includes('Files'))return;
      event.preventDefault();
      event.dataTransfer.dropEffect=busy?'none':'copy';
    }} onDrop={event=>{
      if(!event.dataTransfer.files.length)return;
      event.preventDefault();
      if(!busy)onUpload(key,event.dataTransfer.files[0]);
    }}>
      <label>{label} URL<input disabled={busy} inputMode="url" placeholder="https://… or /images/…" value={theme[key]??''} onChange={event=>onChange(key,event.target.value)}/></label>
      <label>Upload {label.toLowerCase()}<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={event=>{
        const file=event.currentTarget.files?.[0];
        event.currentTarget.value='';
        if(file)onUpload(key,file);
      }}/></label>
    </div>;
  }

  return <details className="studio-card" hidden={hidden}>
    <summary>Order status artwork</summary>
    <div className="studio-group">
      <p>Add a thank-you image or meme below Fulfillment. A status image overrides the default. Choose, paste, or drop a JPG, PNG, or WebP under 5 MB into the matching image field, then save the collection.</p>
      <div className="artwork-grid">
        <div className="studio-group">
          {imageFields('order-image','Default image')}
          <details className="studio-card"><summary>Payment confirmed artwork</summary>{imageFields('payment-confirmed-image','Payment confirmed image')}</details>
          <label>Caption<input maxLength={160} value={theme['order-image-caption']??''} onChange={event=>onChange('order-image-caption',event.target.value)}/></label>
          <details className="studio-card">
            <summary>Images by fulfillment status</summary>
            <div className="studio-group">
              {statuses.map(([id,label])=><div key={id}>{imageFields('order-image-'+id,label+' image')}</div>)}
            </div>
          </details>
        </div>
        <div className="studio-group">
          <label>Preview status<select value={status} onChange={event=>setStatus(event.target.value)}>
            {statuses.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          <div className="artwork-preview" data-flat={['profile','professional'].includes(theme.layout)} style={previewStyle}>
            <p>Fulfillment <strong>{statuses.find(([id])=>id===status)?.[1]}</strong></p>
            {source && failedImage!==source ? <figure key={source}>
              <div className="artwork-frame"><img src={source} alt="Order artwork preview" onError={()=>setFailedImage(source)} /></div>
              {theme['order-image-caption']&&<figcaption>{theme['order-image-caption']}</figcaption>}
            </figure> : <p className="artwork-empty">{source?'Image could not load.':path?'Enter a valid image URL.':'No artwork for this status.'}</p>}
          </div>
        </div>
      </div>
    </div>
  </details>;
}

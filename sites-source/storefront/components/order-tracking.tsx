import { CheckoutIcon } from './checkout-icon';
import { useState } from 'react';

export function OrderTracking({code,url}: {code?:string|null;url?:string|null}) {
  const [message,setMessage]=useState('');
  if(!code&&!url)return null;
  return <div className="order-tracking">
    {code&&<p>Tracking number <code>{code}</code></p>}
    <div className="checkout-actions tracking-actions">
    {code&&<button type="button" onClick={async()=>{
      try {await navigator.clipboard.writeText(code);setMessage('Tracking number copied.');}
      catch {setMessage('Select and copy the tracking number above.');}
    }}><CheckoutIcon kind="copy"/>Copy tracking number</button>}
    {url?.startsWith('https://')&&<a className="tracking-link" href={url} target="_blank" rel="noopener noreferrer"><CheckoutIcon kind="link"/>Open courier tracker</a>}
    </div>
    {message&&<small role="status">{message}</small>}
  </div>;
}

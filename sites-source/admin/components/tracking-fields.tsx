export const jtTrackingUrl='https://www.jtexpress.ph/track-and-trace?flag=1';

export function trackingFrom(form:FormData){
 const tracking_code=String(form.get('tracking_code')??'').trim()||null;
 const tracking_url=String(form.get('tracking_url')??'').trim()||(tracking_code?jtTrackingUrl:null);
 return {tracking_code,tracking_url};
}

export function TrackingFields({code,url}: {code?:string|null;url?:string|null}){
 return <details className="order-tracking-fields" open={!!code||!!url||undefined}>
  <summary>Shipping & tracking</summary>
  <label>Tracking number<input name="tracking_code" maxLength={100} defaultValue={code??''} placeholder="Paste the waybill number"/></label>
  <label>Tracking link<input name="tracking_url" type="url" pattern="https://.+" maxLength={500} defaultValue={url??''} placeholder="https://…"/></label>
  <small>A number without a link opens J&amp;T’s tracker. For another courier, paste its tracking link.</small>
 </details>;
}

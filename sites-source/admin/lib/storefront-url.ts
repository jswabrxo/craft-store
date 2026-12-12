// Customer links must work outside the private preview workspace.
const configured=process.env.NEXT_PUBLIC_STOREFRONT_URL||'https://craft-store.jswabrxo.workers.dev/';
const url=new URL(configured);
if(url.protocol!=='https:'||url.username||url.password)throw Error('Use an HTTPS storefront URL.');
export const storefrontOrigin=url.origin;

export function orderEmail(email:string,code:string,brand:string){
  const link=new URL('/',storefrontOrigin);
  link.hash='resume='+encodeURIComponent(code);
  const subject='Your '+brand+' order';
  const body='Your private order code is '+code+'.\n\nOpen your order here\n'+link.href+'\n\nKeep the link private.';
  return 'mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}

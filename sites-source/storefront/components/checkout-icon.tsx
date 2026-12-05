export function CheckoutIcon({kind}: {kind:'copy'|'link'|'refresh'|'pay'|'help'|'check'|'send'}) {
 const paths={
  copy:'M8 8h12v13H8zM5 17H4V3h12v2',
  link:'M10 15l4-4m-6 6-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2-2 1-1a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0',
  refresh:'M20 9a8 8 0 1 0 .1 6M20 3v6h-6',
  pay:'M3 5h18v14H3zm0 5h18m-14 5h3',
  help:'M5 4h14v12h-8l-5 4v-4H5zm7 4v.2m0 3v1',
  check:'m5 12 4 4L19 6',
  send:'M3 5l18 7-18 7 4-7zm4 7h14',
 };
 return <svg className="checkout-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[kind]}/></svg>;
}

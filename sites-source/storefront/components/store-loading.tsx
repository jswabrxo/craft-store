import {BRAND,readStudio,safeMedia} from '@/lib/drop-studio';
import {themeBackground} from '@/lib/theme-backgrounds';
import {fontSuggestions,googleFontUrl,parseGoogleFont} from '@/lib/theme-fonts';
import {plainStorefrontText} from '@/lib/storefront-link';
import type { CSSProperties } from 'react';

const colors=['loading-background','loading-text-color','loading-star-color'] as const;
const defaults=['#ffffff','#203f43','#397b72'];
const stars=[[-124,-39],[-87,53],[-56,-66],[31,61],[76,-54],[126,35],[0,-76]];

export function StoreLoading({error,theme,brand,onRetry,preview=false}: {
  error?:string; theme?:Record<string,string>; brand?:string; onRetry?:()=>void; preview?:boolean;
}) {
  const style=Object.fromEntries(colors.map((key,index)=>{
    const value=theme?.[key];
    const fallback=index===0?undefined:theme?.[['','ink','accent'][index]];
    return ['--'+key,[value,fallback].find(hex=>hex && /^#[0-9a-f]{6}$/i.test(hex))??defaults[index]];
  })) as CSSProperties;
  const arcade=theme?.layout==='8bit';
  style.background=themeBackground(theme,'loading');
  const role=theme?.['loading-font'];
  const preset=fontSuggestions.find(font=>font.role===role);
  const font=preset?parseGoogleFont(theme?.[role+'-google-font']||googleFontUrl(preset.name)):undefined;
  if(font)style.fontFamily='"'+font.name+'", system-ui, sans-serif';
  const studio=readStudio(theme);
  const media=studio.media?.[error?'error':'loading'];
  const image=media?.hidden?undefined:safeMedia(media?.image)??theme?.['loading-background-image']?.trim();
  const imageSrc=image && /^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/iu.test(image) ? image : undefined;
  return <div className={`store-loading${preview?' store-loading-preview':''}`} data-loading-theme={theme?.layout} data-arcade={arcade||undefined} role={preview?undefined:error?'alert':'status'} style={style}>
    {arcade&&!font&&<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oxanium:wght@600;800&display=swap"/>}
    {font&&<link rel="stylesheet" href={font.url}/>}
    {imageSrc&&<img className="loading-backdrop" src={imageSrc} alt=""/>}
    <div className="loading-title"><strong style={font?{fontFamily:"inherit"}:arcade?{fontFamily:"Oxanium, Arial, sans-serif",fontSize:"clamp(.9rem, 4vw, 1.65rem)",lineHeight:1.65}:undefined}>{theme?.['loading-heading']?.trim()||plainStorefrontText(brand||BRAND)}</strong>
    {!error&&stars.map(([x,y],index)=><span key={index} aria-hidden="true" style={{
      '--star-x':x+'px','--star-y':y+'px','--star-delay':index*115+'ms',
    } as CSSProperties}>{arcade?'▪':'★'}</span>)}</div>
    <p>{(error?studio.copy?.error||error:studio.copy?.loading)||theme?.['loading-message']?.trim()||(arcade?'Loading cartridge…':theme?.layout==='lost-found'?'Checking the lost-property ledger…':'Opening the rack…')}</p>
    {!error&&theme?.['loading-progress']!=='off'&&<div className="drop-loading-progress" role="progressbar" aria-label="Loading storefront"><span/></div>}
    {!error&&theme?.['loading-mascot']==='on'&&<span className="bato-placeholder" aria-label="Bato is getting the shop ready">••</span>}
    {error&&onRetry&&<button type="button" onClick={onRetry}>Try again</button>}
  </div>;
}

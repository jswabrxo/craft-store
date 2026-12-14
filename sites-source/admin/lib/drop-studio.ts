export const BRAND = "ANO BA 'TO?";
export const dropNames: Record<string,string> = {
  'sari-sari':'BAWAL MANGUTANG', profile:'GM POH :">', '8bit':'PA-EXTEND PO',
};
export const slots = ['cover','sign','mascot','background','shelf','loading','error','seasonal','sticker'] as const;
export type Slot = typeof slots[number];
export type Placement = { image?:string; hidden?:boolean; x?:number; y?:number; mobileX?:number; mobileY?:number; size?:number; rotation?:number; opacity?:number; layer?:number; link?:string; message?:string };
export type ImageFrame = {fit?:'contain'|'cover';focusX?:number;focusY?:number};
export function imageFrame(frame?:ImageFrame) {
  return {
    objectFit:frame?.fit==='cover'?'cover' as const:'contain' as const,
    objectPosition:`${frame?.focusX??50}% ${frame?.focusY??50}%`,
  };
}
export const brownoutPresets = {
  candle: {label:'Kandila', shade:'#191621'},
  aero: {label:'Frutiger Aero · after dark', shade:'#102334'},
  professional: {label:'Professional · after hours', shade:'#181d25'},
  profile: {label:'GM POH · offline', shade:'#24172d'},
  'sari-sari': {label:'BAWAL MANGUTANG · lights out', shade:'#251a11'},
  fiesta: {label:'Fiesta sa Kanto · gabi na', shade:'#2d1721'},
  arcade: {label:'PA-EXTEND PO · night shift', shade:'#111521'},
  'lost-found': {label:'Lost & Found · closing time', shade:'#222418'},
} as const;
export function brownoutPreset(layout?:string) {
  if(layout==='8bit')return 'arcade';
  return layout && Object.hasOwn(brownoutPresets,layout) ? layout as keyof typeof brownoutPresets : 'candle';
}
export const defaultMemeShelf = {title:'Mga Ewan',caption:'Hindi binebenta. Employee po.'};
export type Studio = {
  featuredRack?:{hidden?:boolean;title?:string;items?:string[];motion?:boolean};
  memeShelf?:ImageFrame & {title?:string;caption?:string;image?:string;alt?:string;hidden?:boolean};
  mascotFrame?:ImageFrame;
  media?:Partial<Record<Slot,Placement>>;
  library?: string[];
  expressions?: (ImageFrame & {image?:string;message?:string})[];
  swatches?: Record<string,string>;
  swatchShades?: Record<string,string>;
  brownout?: {enabled?:boolean;preset?:string;background?:string;mascot?:string;decoration?:string;tones?:Record<string,string>;shade?:string};
  rocks?: {id:string;name:string;bio:string;image?:string}[];
  poll?: {id:string;question:string;options:{id:string;label:string}[]};
  visitorLabel?: string;
  pictureShelves?:Record<string,{image:string;alt:string;enabled:boolean}>;
  shapes?:Record<string,string>;
  copy?:Record<string,string>;
  notices?:string;
  dialogue?:string;
  statuses?:{state:string;start:string;end:string;message:string;image?:string}[];
  certificates?:Record<string,string>;
};
export function readStudio(theme?:Record<string,string>):Studio {
  try {
    const value=JSON.parse(theme?.['drop-studio']||'{}');
    return value && typeof value==='object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
export function safeMedia(value?:string) {
  return typeof value==='string' && /^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/i.test(value) ? value : undefined;
}
export function currentStatus(studio:Studio, now=Date.now()) {
  return (Array.isArray(studio.statuses)?studio.statuses:[]).find(entry=>
    entry && (!entry.start||Date.parse(entry.start)<=now) && (!entry.end||Date.parse(entry.end)>now));
}
export const shapes:Record<string,string>={circle:'●',square:'■',triangle:'▲',diamond:'◆',star:'★'};

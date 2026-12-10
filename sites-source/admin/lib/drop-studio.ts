export const BRAND = "ANO BA 'TO?";
export const dropNames: Record<string,string> = {
  'sari-sari':'BAWAL MANGUTANG', profile:'GM POH :">', '8bit':'PA-EXTEND PO',
};
export const slots = ['cover','sign','mascot','background','shelf','loading','error','seasonal','sticker'] as const;
export type Slot = typeof slots[number];
export type Placement = { image?:string; hidden?:boolean; x?:number; y?:number; mobileX?:number; mobileY?:number; size?:number; rotation?:number; opacity?:number; layer?:number; link?:string; message?:string };
export type Studio = {
  media?:Partial<Record<Slot,Placement>>;
  library?: string[];
  expressions?: {image?:string;message?:string}[];
  swatches?: Record<string,string>;
  swatchShades?: Record<string,string>;
  brownout?: {enabled?:boolean;preset?:string;background?:string;mascot?:string;decoration?:string;shade?:string};
  rocks?: {id:string;name:string;bio:string;image?:string}[];
  poll?: {id:string;question:string;options:{id:string;label:string}[]};
  visitorLabel?: string;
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

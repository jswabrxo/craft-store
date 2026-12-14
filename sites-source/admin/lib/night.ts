import {brownoutPreset,brownoutPresets,type Studio} from './drop-studio';

export const nightLabels = {
 background:'Canvas', surface:'Panels', ink:'Text', accent:'Accent', sky:'Sky', clouds:'Clouds',
 'button-tone':'Buttons', 'rack-tone':'Shelves', 'shadow-tone':'Borders', 'hover-tone':'Focus', 'detail-tone':'Details',
};
type Role = keyof typeof nightLabels;
type Night = NonNullable<Studio['brownout']>;
const accents:Record<keyof typeof brownoutPresets,string> = {
 candle:'#ffc986',aero:'#8fe3ec',professional:'#b4cef4',profile:'#ffbcea',
 'sari-sari':'#ffd17f',fiesta:'#ffab97',arcade:'#85efb3','lost-found':'#e4da96',
};
const valid=(s?:string)=>s && /^#[\da-f]{6}$/i.test(s)?s:undefined;
function blend(a:string,b:string,t:number){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
export function generatedNight(seed:string){
 const color=valid(seed)??'#438bad';
 return {shade:blend('#080c16',color,.18),tones:{accent:blend(color,'#ffffff',.6)}};
}
export function nightPalette(config:Night,layout?:string):Record<Role,string>{
 const id=brownoutPreset(config.preset && Object.hasOwn(brownoutPresets,config.preset)?config.preset:layout||'aero');
 const background=valid(config.shade)??brownoutPresets[id].shade;
 const accent=valid(config.tones?.accent)??accents[id];
 const mix=(n:number)=>blend(background,accent,n);
 const colors={background,accent,surface:mix(.08),ink:blend(accent,'#ffffff',.82),
  sky:mix(.21),clouds:mix(.48),'button-tone':mix(.22),'rack-tone':mix(.13),
  'shadow-tone':mix(.43),'hover-tone':mix(.76),'detail-tone':mix(.87)};
 for(const key of Object.keys(colors) as Role[]){
  if(key!=='background')colors[key]=valid(config.tones?.[key])??colors[key];
 }
 return colors;
}

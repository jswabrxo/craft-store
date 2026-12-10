export type FeaturedCard = {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  alt?: string;
  top?: string;
  bottom?: string;
  font?: string;
  color?: string;
  outline?: string;
  size?: number;
  align?: 'left'|'center'|'right';
  background?: string;
  texture?: string;
  backgroundImage?: string;
  product?: string;
  collection?: string;
  caption?: string;
  href?: string;
  button?: string;
  reaction?: string;
  fit?: 'contain'|'cover';
  position?: string;
  ratio?: string;
  hidden?: boolean;
  starts?: string;
  ends?: string;
};

export type FeaturedSettings = {
  name?: string;
  frame?: string;
  height?: number;
  ratio?: string;
  background?: string;
  backgroundImage?: string;
  decoration?: string;
  start?: string;
  rotation?: string;
  interval?: number;
  dot?: string;
  activeDot?: string;
  hideDots?: boolean;
  counter?: boolean;
  transition?: string;
  hidden?: boolean;
  placement?: string;
  cards: FeaturedCard[];
};

export const defaultFeatured = (layout?:string): FeaturedSettings => {
  const defaults:Record<string,[string,string,string]> = {
    'sari-sari':['Today’s Ulam','May Tinda','Tanong muna kay Bato.'],
    profile:['Featured sa Profile','GM POH :">','Online si Bato. Offline ang assignment.'],
    '8bit':['Loading Screen Tips','PA-EXTEND PO','Save bago umuwi.'],
  };
  const [name,title,caption]=defaults[layout??'']??['Object of the Day','May Napulot Ako','Hindi ko rin alam bakit.'];
  return {name,cards:[
    {id:'feature',title,caption},
    {id:'meme',title:'Bato Update',top:'AKALA KO REST DAY',bottom:'MAY GAGAWIN PA PALA'},
  ],rotation:'manual',transition:'fade'};
};

export function featuredSettings(theme?:Record<string,string>):FeaturedSettings {
  try {
    const value=JSON.parse(theme?.featured??'null');
    if(value&&Array.isArray(value.cards))return {...value,cards:value.cards.filter((card:FeaturedCard)=>typeof card?.id==='string')};
  } catch {}
  return defaultFeatured(theme?.layout);
}

export function visibleCards(cards:FeaturedCard[],now:number) {
  return cards.filter(card=>!card.hidden&&(!card.starts||Date.parse(card.starts)<=now)&&(!card.ends||now<Date.parse(card.ends)));
}

export const safeLink=(value?:string)=>typeof value==='string'&&/^(https:\/\/|\/(?![\/\\])|#[\w-])[^^\s\\]*$/i.test(value)?value:undefined;
export const hex=(value?:string)=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value:undefined;
export const ratio=(value?:string)=>typeof value==='string'&&/^\d+(?:\.\d+)?\s*\/\s*[1-9]\d*(?:\.\d+)?$/.test(value)?value:undefined;

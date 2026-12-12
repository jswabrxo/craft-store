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

export function featuredSettings(theme?:Record<string,string>):FeaturedSettings {
  try {
    const value=JSON.parse(theme?.featured??'null');
    if(value&&Array.isArray(value.cards))return {...value,cards:value.cards.filter((card:FeaturedCard)=>typeof card?.id==='string')};
  } catch {}
  // Let the themed cover lead until the owner adds slides.
  return {cards:[],rotation:'manual',transition:'fade'};
}

export function visibleCards(cards:FeaturedCard[],now:number) {
  return cards.filter(card=>!card.hidden&&(!card.starts||Date.parse(card.starts)<=now)&&(!card.ends||now<Date.parse(card.ends)));
}

export const safeLink=(value?:string)=>typeof value==='string'&&/^(https:\/\/|\/(?![\/\\])|#[\w-])[^^\s\\]*$/i.test(value)?value:undefined;
export const hex=(value?:string)=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value:undefined;
export const ratio=(value?:string)=>typeof value==='string'&&/^\d+(?:\.\d+)?\s*\/\s*[1-9]\d*(?:\.\d+)?$/.test(value)?value:undefined;

export function rackPicks<T extends {slug:string;featured?:boolean}>(products:T[],items?:string[]){
 if(!Array.isArray(items)){
  const starred=products.filter(p=>p.featured);
  return (starred.length?starred:products.slice(0,4)).slice(0,8);
 }
 return [...new Set(items)].slice(0,8).flatMap(id=>products.filter(p=>p.slug===id));
}
export function rackTitle(layout?:string){
 return ({profile:'Top friends','sari-sari':'Tingi-tingi','8bit':'Player select',fiesta:'Perya picks','lost-found':'Photo booth',professional:'Selected works',aero:'Featured rack'} as Record<string,string>)[layout||'aero']||'Featured rack';
}

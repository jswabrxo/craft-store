type Preset={name:string;colors:[string,string,string]};

const aero:Preset[] = [
  {name:'Lagoon Desktop',colors:['#77c7ed','#76d6af','#18766c']},
  {name:'Peach Screensaver',colors:['#ffc7ab','#f4dca6','#963e38']},
  {name:'Icy Lavender',colors:['#bdc6f8','#dbbaea','#604e95']},
];

const themePresets:Record<string,Preset[]> = {
 aero,
 '8bit':[
  {name:'Arcade Violet',colors:['#bbabf0','#bde98c','#4d2a83']},
  {name:'Pocket Cartridge',colors:['#bed589','#dbe8ad','#34451e']},
  {name:'Midnight Cabinet',colors:['#9aa9f0','#ffbc8a','#353575']},
 ],
 professional:[
  {name:'Porcelain Studio',colors:['#c8d3df','#dce1e6','#36485c']},
  {name:'Quiet Linen',colors:['#d9cbbb','#eee4d4','#63513c']},
  {name:'Sage Ledger',colors:['#b7cec4','#d7e5d9','#3c5d51']},
 ],
 profile:[
  {name:'Profile Blue',colors:['#7899ce','#dce6f5','#304d83']},
  {name:'Glitter Guestbook',colors:['#ebacd0','#e3cef7','#893467']},
  {name:'Dial-up Mint',colors:['#a7caff','#b6e2db','#315976']},
 ],
 'sari-sari':[
  {name:'Wafer Counter',colors:['#eec680','#ffe5ac','#9f3f2a']},
  {name:'Bottle Green',colors:['#a5c3a4','#e9d5a8','#42664d']},
  {name:'Mango Sachet',colors:['#f9c86f','#ffe0a1','#a34d26']},
 ],
 fiesta:[
  {name:'Banderitas',colors:['#f2c565','#fce1a4','#9e3147']},
  {name:'Kanto Teal',colors:['#81cfc8','#f7deaa','#206769']},
  {name:'Paper Lantern',colors:['#ef9f80','#fad9a5','#8c4838']},
 ],
 'lost-found':[
  {name:'Pad Paper',colors:['#e9dcb6','#c4dacb','#843c4b']},
  {name:'Blue Ballpen',colors:['#9ab5da','#fff5d8','#28467a']},
  {name:'Sticker Book',colors:['#eda5b6','#b9dcc9','#714469']},
 ],
 'last-trip':[
  {name:'Midnight Route',colors:['#6a6d9f','#afacd4','#423970']},
  {name:'Amber Signboard',colors:['#938eae','#efca83','#7b4e2b']},
  {name:'Dusk Terminal',colors:['#8f83ab','#c8bada','#59486e']},
 ],
};

export function palettesForTheme(layout?:string) {
 return themePresets[layout??'aero']??aero;
}


function mix(a:string,b:string,t:number){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
export function makePalette([sky,mint,accent]:[string,string,string]){
 return {sky:mix(sky,'#ffffff',.50),background:mix(mix(sky,mint,.65),'#ffffff',.76),
  surface:mix(mint,'#ffffff',.92),ink:mix(accent,'#08171a',.76),accent:mix(accent,'#101c20',.24),
  'button-tone':mix(mint,sky,.3),'rack-tone':mix(mint,'#ffffff',.6),
  'shadow-tone':mix(accent,'#ffffff',.34),'hover-tone':mix(sky,accent,.55),'detail-tone':mix(accent,'#101c20',.24)};
}

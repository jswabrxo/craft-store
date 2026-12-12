// Keep this resolver and public/themes in sync between standalone exports.
export const scenes = ['aero','profile','sari-sari','8bit','fiesta','lost-found','professional'] as const;

export function sceneFor(layout?:string) {
  return scenes.find(scene=>scene===layout)??'aero';
}

export function bannerArt(theme:Record<string,string>,hasCover:boolean) {
  const mode=theme['theme-banner'];
  if(mode==='off'||(hasCover&&mode!=='on'))return undefined;
  return '/themes/'+sceneFor(theme.layout)+'.svg';
}

export function closedDropArt(value?:string,layout?:string) {
  const path=value?.trim();
  if(path==='off')return undefined;
  return path&&/^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/u.test(path)?path:'/themes/'+sceneFor(layout)+'.svg';
}

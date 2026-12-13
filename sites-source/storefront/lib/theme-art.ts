export const scenes = ['aero','profile','sari-sari','8bit','fiesta','lost-found','professional'] as const;
export function sceneFor(layout?:string) { return scenes.find(scene=>scene===layout)??'aero'; }
export function closedDropArt(value?:string) {
 const path=value?.trim();
 return path && /^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/u.test(path) && !path.startsWith('/themes/') ? path : undefined;
}

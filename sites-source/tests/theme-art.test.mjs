import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenes,bannerArt,closedDropArt} from '../storefront/lib/theme-art.ts';
import {featuredSettings} from '../storefront/lib/featured.ts';
import {palettesForTheme} from '../admin/lib/palette.ts';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('both independent exports use the same art, layout names and defaults',()=>{
  for(const file of ['lib/theme-art.ts','lib/featured.ts']){
    assert.equal(source('storefront/'+file),source('admin/'+file));
  }
  const artwork=new Set();
  for(const layout of scenes){
    const path=bannerArt({layout},false);
    assert.equal(path,'/themes/'+layout+'.svg');
    assert.equal(closedDropArt('',layout),path);
    const svg=source('storefront/public'+path);
    assert.equal(svg,source('admin/public'+path));
    assert.match(svg,/viewBox="0 0 640 160"/);
    assert.doesNotMatch(svg,/<(?:script|text|image)\b|href="(?!#)/i);
    const ids=new Set(Array.from(svg.matchAll(/\bid="([^"]+)"/g),match=>match[1]));
    for(const [,id] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g))assert.ok(ids.has(id),path+' #'+id);
    artwork.add(svg);
    if(layout!=='aero')assert.notDeepEqual(palettesForTheme(layout),palettesForTheme('aero'));
  }
  assert.equal(artwork.size,7);
});

test('automatic banners defer to custom covers, and explicit choices win',()=>{
  assert.equal(bannerArt({},false),'/themes/aero.svg');
  assert.equal(bannerArt({layout:'last-trip'},false),'/themes/aero.svg');
  assert.equal(bannerArt({layout:'../images/other'},false),'/themes/aero.svg');
  assert.equal(bannerArt({layout:'fiesta'},true),undefined);
  assert.equal(bannerArt({layout:'fiesta','theme-banner':'on'},true),'/themes/fiesta.svg');
  assert.equal(bannerArt({layout:'fiesta','theme-banner':'off'},false),undefined);
  assert.equal(closedDropArt('off','fiesta'),undefined);
  for(const url of ['/images/art.webp','https://example.org/photo.jpg']){
    assert.equal(closedDropArt(url,'fiesta'),url);
  }
  assert.equal(closedDropArt('//example.org','fiesta'),'/themes/fiesta.svg');
});

test('empty drops do not invent slides and saved carousel layouts are preserved',()=>{
  for(const featured of [undefined,'{','{}','null','{"cards":[]}']){
    assert.deepEqual(featuredSettings({featured}).cards,[]);
  }
  const custom={placement:'before-shelves',cards:[{id:'memory',title:'',image:'/images/test.png'}]};
  assert.deepEqual(featuredSettings({layout:'fiesta',featured:JSON.stringify(custom)}),custom);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenes,sceneFor,closedDropArt} from '../storefront/lib/theme-art.ts';
import {featuredSettings} from '../storefront/lib/featured.ts';
import {palettesForTheme} from '../admin/lib/palette.ts';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('both independent exports use the same art, layout names and defaults',()=>{
  for(const file of ['lib/theme-art.ts','lib/featured.ts']){
    assert.equal(source('storefront/'+file),source('admin/'+file));
  }
  for(const layout of scenes){
    assert.equal(sceneFor(layout),layout);
    assert.equal(closedDropArt(''),undefined);
    if(layout!=='aero')assert.notDeepEqual(palettesForTheme(layout),palettesForTheme('aero'));
  }
});

test('no generated cover fallback, custom art and off still work',()=>{
  assert.equal(sceneFor('last-trip'),'aero');
  assert.equal(closedDropArt('/themes/aero.svg'),undefined);
  assert.equal(closedDropArt('off','fiesta'),undefined);
  for(const url of ['/images/art.webp','https://example.org/photo.jpg']){
    assert.equal(closedDropArt(url,'fiesta'),url);
  }
  assert.equal(closedDropArt('//example.org', 'fiesta'),undefined);
});

test('empty drops do not invent slides and saved carousel layouts are preserved',()=>{
  for(const featured of [undefined,'{','{}','null','{"cards":[]}']){
    assert.deepEqual(featuredSettings({featured}).cards,[]);
  }
  const custom={placement:'before-shelves',cards:[{id:'memory',title:'',image:'/images/test.png'}]};
  assert.deepEqual(featuredSettings({layout:'fiesta',featured:JSON.stringify(custom)}),custom);
});

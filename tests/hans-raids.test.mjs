import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

import {addRaidSources,isLibraryRaidSource} from '../src/raids.ts';

const read = path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const {raids,extraItems,libraryGear}=read('../src/data/hans-raids.json');
const catalog=read('../public/data/catalog.json');

test('all raid rewards resolve to the wiki equipment and raid-card catalogs',()=>{
 const items=new Set(catalog.items.map(item=>item.id));
 const variantCards=new Set(catalog.cards.filter(card=>card.raid).map(card=>card.id));
 assert.deepEqual(raids.map(raid=>raid.gear.length),[57,63,97,53,53,77,52,52]);
 assert.deepEqual(raids.map(raid=>raid.gs),[900,1400,2250,3600,3700,3900,4250,4550]);
 assert.deepEqual(raids.map(raid=>raid.tier),[5,6,7,8,8,9,10,10]);
 assert.equal(Object.keys(extraItems).length,45);
 for(const [id,item] of Object.entries(extraItems)){
  assert(items.has(item.baseId));
  assert(!items.has(+id));
  assert.match(item.name,/^聖誕版/);
  assert.match(item.icon,/^items\/[\w-]+\.png$/);
  items.add(+id);
 }
 for(const raid of raids){
  assert.equal(new Set(raid.gear).size,raid.gear.length);
  assert.match(raid.map,/^raid_[a-z]+$/);
  for(const id of raid.gear)assert(items.has(id),'missing equipment '+id);
  for(const id of raid.cards)assert(variantCards.delete(id),'unexpected or duplicate raid card '+id);
  assert(raid.materials.length>0);
  assert.match(raid.firstClear,/3 倍/);
  assert.match(raid.firstClear,/^傳說品質/);
  assert.equal(raid.gearPer10,raid.id==='r8'?7.5:6);
 }
 assert.equal(variantCards.size,0);
});

test('toy factory gear beyond the 80-entry preview comes from the in-game library list',()=>{
 assert.deepEqual(libraryGear,{r3:[5024,1471,13005,1720,2358,2521,2743,5025,5074,39002,39011,39007,39045,5384,1164,1468,2111]});
 const toyFactory=raids.find(raid=>raid.id==='r3');
 assert.deepEqual(toyFactory.gear.slice(80),libraryGear.r3);
});

test('library-only gear carries its own evidence, preview gear keeps the preview evidence',()=>{
 const {main}=read('../docs/HANS_V0340_SOURCE.json');
 const items=new Map(addRaidSources(catalog).items.map(item=>[item.id,item]));
 const extra=new Set(libraryGear.r3);
 for(const raid of raids)for(const id of raid.gear){
  const [source,...others]=items.get(id).sources.filter(entry=>entry.raidId===raid.id);
  assert.equal(others.length,0);
  const fromLibrary=raid.id==='r3'&&extra.has(id);
  assert.equal(isLibraryRaidSource(source),fromLibrary,raid.id+':'+id);
  assert.equal(source.evidence.kind,fromLibrary?'hans-raid-library':'hans-raid-preview');
  assert.equal(source.evidence.hash===main.sha256,fromLibrary);
  assert.equal(source.sourceTier,raid.tier);
 }
});

test('current raid preview has no hard healer thresholds and keeps suggested roles',()=>{
 assert.deepEqual(raids.filter(raid=>'baseHealers' in raid||'healerRequirements' in raid),[]);
 assert(!raids.find(raid=>raid.id==='r6').recommendedRoles.some(role=>role.label==='補師'));
});

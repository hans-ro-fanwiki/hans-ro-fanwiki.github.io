import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSameNameBadges,sameNameGear} from '../src/same-name-gear.ts';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const stages=new Map(catalog.stages.map(s=>[s.id,s]));

test('buildSameNameBadges distinguishes Crescent Blades by drop place and skips unique names',()=>{
 const badges=buildSameNameBadges(catalog.items,stages);
 const b1104=badges.get(1104);
 const b1105=badges.get(1105);
 assert.ok(b1104,'item 1104 should get a diff badge');
 assert.ok(b1105,'item 1105 should get a diff badge');
 assert.equal(b1104.kind,'place');
 assert.equal(b1105.kind,'place');
 assert.notEqual(b1104.label,b1105.label,'two same-name Crescent Blades should have distinct badges');
 // Every badged item must belong to a distinguishable sameNameGear group.
 for(const id of badges.keys()){
  const item=catalog.items.find(x=>x.id===id);
  assert.ok(item,`item ${id} exists`);
  assert.ok(sameNameGear(item,catalog.items,stages).length>=2,`item ${id} is in a distinguishable same-name group`);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {buildCompareModel,compareLevelOptions,formatCompareDiff,parseCompareParam,writeCompareParam} from '../src/card-compare.ts';
import {loadRecentAttrs,orderedHotAttrs,recordRecentAttr} from '../src/card-quick-filters.ts';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules;
const cards=new Map(catalogCardVariants(catalog.cards,rules).map(c=>[c.id,c]));

test('parseCompareParam deduplicates, validates ids, clamps plus, and caps at 4',()=>{
 const parsed=parseCompareParam('4662:1:0,4265:6:2,4662:6:0,9999999:1,4188:6:99,4205:6,4044:6',cards,rules);
 assert.equal(parsed.length,4);
 assert.deepEqual(parsed.map(x=>x.id),[4662,4265,4188,4205]);
 assert.equal(parsed[2].plus,3,'小王卡最高 +3');
 assert.equal(writeCompareParam(parsed),'4662:1,4265:6:2,4188:6:3,4205:6');
});

test('buildCompareModel computes real GS, separates stats, and marks winners cleanly',()=>{
 const items=parseCompareParam('4662:1,4265:6:2',cards,rules);
 const model=buildCompareModel(items,cards,rules,'swordsman');
 assert.equal(model.resolved.length,2);
 assert.equal(model.resolved[0].gs,198);
 assert.equal(model.resolved[1].gs,141);
 assert.equal(model.gsBest,198);
 const pickup=model.stats.find(s=>s.stat==='pickupRadius');
 assert.ok(pickup);
 assert.equal(pickup.shared,true);
 assert.equal(pickup.bestValue,pickup.values[0]);
 const diff=formatCompareDiff(pickup.values[1],pickup.values[0],pickup.unit);
 assert.ok(diff&&diff.sign===-1);
 const heroOpts=compareLevelOptions(cards.get(4662),rules);
 assert.ok(heroOpts.every(o=>!/周目/.test(o.label)));
 const osirisModel=buildCompareModel(parseCompareParam('4144:6:3,4662:1',cards,rules),cards,rules,'swordsman');
 assert.equal(osirisModel.resolved[0].gsPending,true,'俄塞里斯 +3 標記試算');
 assert.equal(osirisModel.resolved[1].gsPending,false);
});

test('recent attributes persist with whitelist validation and float to top on load',()=>{
 const store=new Map();
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
 try{
  const allowed=new Set(['boss','critChance','pickupRadius','maxHpPct','casthaste']);
  recordRecentAttr('invalid_key',allowed);
  assert.deepEqual(loadRecentAttrs(allowed),[]);
  recordRecentAttr('pickupRadius',allowed);
  recordRecentAttr('casthaste',allowed);
  assert.deepEqual(loadRecentAttrs(allowed),['casthaste','pickupRadius']);
  const ordered=orderedHotAttrs([['boss','頭目傷'],['pickupRadius','拾取範圍']],loadRecentAttrs(allowed),id=>id==='casthaste'?'施法急速':undefined);
  assert.deepEqual(ordered.map(x=>x[0]),['casthaste','pickupRadius','boss']);
 }finally{delete globalThis.localStorage;}
});

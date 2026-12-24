import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {boostLevel,boostPeaks,parseBoost} from '../src/boost-values.ts';

const {releases}=JSON.parse(readFileSync(new URL('../public/data/balance.json',import.meta.url),'utf8'));

test('倍率拆成首領與小怪，範圍取上限',()=>{
 assert.deepEqual(parseBoost('首領 ×1.33～2.67、小怪不加成'),[{target:'首領',text:'×1.33～2.67',max:2.67},{target:'小怪',text:'不加成',max:1}]);
 assert.deepEqual(parseBoost('×1.02'),[{target:'',text:'×1.02',max:1.02}]);
 assert.deepEqual([1,1.49,1.5,2.5].map(boostLevel),['none','low','mid','high']);
});

test('拆開後能完整拼回原本的倍率文字',()=>{
 let count=0;
 for(const release of releases)for(const family of release.families??[])for(const job of family.jobs)for(const row of job.boost?.rows??[])for(const key of ['field','boundless','raid','worldBoss']){
  if(!row[key])continue;
  count++;
  const parts=parseBoost(row[key]);
  assert.equal(parts.map(part=>part.target+(part.target&&part.text.startsWith('×')?' ':'')+part.text).join('、'),row[key]);
  for(const part of parts)assert.match(part.text,/^(不加成|×[\d.]+(～[\d.]+)?)$/);
 }
 assert.ok(count>300);
});

test('沒寫無際的倍率沿用第一～五章',()=>{
 assert.deepEqual(boostPeaks([{field:'×1.45',raid:'×1.58',worldBoss:'不加成'}]).map(mode=>mode.max),[1.45,1.45,1.58,1]);
});

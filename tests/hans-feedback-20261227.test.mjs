import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import descriptions from '../src/data/hans-mvp-descriptions.json' with {type:'json'};
import {cardAbilityText} from '../src/card-abilities.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardEffects,cardScore} from '../src/laps.ts';
import {addRaidSources} from '../src/raids.ts';
import {gearPlacesText,sameNameGear} from '../src/same-name-gear.ts';

const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=id=>catalog.items.find(i=>i.id===id);
const rules=catalog.lapRules;
const jobs=['swordsman','mage','archer'];

test('同名的緊身便衣以固定詞綴與取得地點區分',()=>{
 for(const id of [2330,2331])assert.deepEqual(sameNameGear(item(id),catalog.items,stages).map(g=>[g.item.id,g.affixes,g.places]),[
  [2330,['閃避'],['夢羅克金字塔']],
  [2331,['DEX'],['吉芬地下迷宮']],
 ]);
 const unique=catalog.items.find(i=>catalog.items.filter(o=>o.name===i.name).length===1);
 assert.deepEqual(sameNameGear(unique,catalog.items,stages),[]);
 assert.deepEqual(sameNameGear(item(1250),catalog.items,stages),[],'分不出差別就不列');
});

test('列出的同名裝備，畫面文字每件都不同',()=>{
 const full=addRaidSources(structuredClone(catalog));
 for(const i of full.items){
  const rows=sameNameGear(i,full.items,stages).map(g=>g.affixes.join()+'|'+gearPlacesText(g.places));
  assert.equal(new Set(rows).size,rows.length,i.name);
 }
 assert.equal(gearPlacesText(['甲','乙','丙','丁']),'甲、乙、丙 等 4 處');
});

test('死神 安庫卡片 22 階收割倍率與官方說明一致',()=>{
 const rows=descriptions.descriptions[4985];
 assert.equal(rows.length,22);
 rows.forEach((row,i)=>{
  const [,mult,boss]=row.match(/傷害 ×([\d.]+)、頭目 ×([\d.]+)/);
  assert.ok(cardAbilityText(4985,i+1).includes(`對非頭目傷害為 ${mult} 倍，對頭目為 ${boss} 倍`),`${i+1}: ${row}`);
 });
});

test('死神地獄Ⅳ與祈願墮天使改⁵的素質、GS',()=>{
 const reaper=catalogCardVariants(catalog.cards,rules).find(c=>c.id===34004985);
 assert.deepEqual(cardEffects(reaper,rules,6),['暴擊率 +74.2%','暴擊傷害 +187.6%','傷害 +112%']);
 assert.deepEqual(jobs.map(j=>cardScore(reaper,rules,6,j)),[672,672,672]);
 const angel=catalog.cards.find(c=>c.id===300272);
 assert.deepEqual(cardEffects(angel,rules,6),['傷害 +95.63%','最大 HP +104.33%','詠唱速度 +86.94']);
 assert.deepEqual(jobs.map(j=>cardScore(angel,rules,6,j)),[486,607,486]);
});

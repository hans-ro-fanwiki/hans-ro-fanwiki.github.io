import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import releases from '../docs/HANS_BALANCE_RELEASES.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import source from '../docs/HANS_V0360_SOURCE.json' with {type:'json'};
import abilities from '../src/data/hans-card-abilities.json' with {type:'json'};
import descriptions from '../src/data/hans-mvp-descriptions.json' with {type:'json'};
import scores from '../src/data/hans-card-model.json' with {type:'json'};
import {cardAbilityText,cardAbilityCapNote} from '../src/card-abilities.ts';
import {cardAbilityLevel} from '../src/raid-difficulties.ts';
import {cardEffects,cardPlusMultiplier,cardScore,cardStatValue} from '../src/laps.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {matchesMerc,parseMerc,writeMerc,resetMerc} from '../src/card-merc.ts';

const rules=catalog.lapRules;
const raids=catalogCardVariants(catalog.cards,rules).filter(c=>c.raidVariant);
const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');

test('V0.36.0 副本卡完整詞條與普通、地獄Ⅴ魔法 GS',()=>{
 const expected={
  4145:[{castHaste:.06,haste:.08,damageMult:.054},191,750],
  4533:[{speedMult:.05,flee:.033},84,336],
  4601:[{bossUndeadMult:.134,damageMult:.08,maxHpPct:.036},159,629],
  4603:[{damageReduction:.053},84,336],
  4980:[{areaMult:.13,damageMult:.08,critChance:.012},161,634],
  4981:[{damageMult:.053},84,336],
  4982:[{regen:1,maxHpPct:.007},84,336],
  4983:[{flee:.08,damageReduction:.075},159,632],
  4984:[{pierceChance:.05,damageMult:.041},84,336],
  4985:[{critChance:.053,critMult:.134,damageMult:.08},202,806],
  4986:[{maxHpPct:.05,damageReduction:.017},84,336],
  4987:[{speedMult:.04,flee:.038},84,336],
 };
 assert.deepEqual(source.cardIds,Object.keys(expected).map(Number));
 for(const id of source.cardIds){
  const [stats,normal,hell]=expected[id];
  const card=catalog.cards.find(c=>c.id===id);
  assert.deepEqual(card.effects,Object.entries(stats).map(([stat,value])=>({stat,value})));
  assert.equal(card.bonuses.length,card.effects.length);
  const versions=raids.filter(c=>c.id%1000000===id);
  assert.deepEqual([0,6].map(d=>cardScore(versions.find(c=>c.raidDifficulty===d),rules,1,'mage')),[normal,hell]);
 }
 assert.deepEqual(catalog.cards.find(c=>c.id===4601).bonuses,['對頭目與不死系傷害 +13.4%','傷害 +8%','最大 HP +3.6%']);
 for(const key of ['MX','MV2'])assert.ok(scores[key][4145][21]>scores[key][4145][6]);
});

test('八張王卡地獄Ⅴ與副本合成＋5 特技參數、官方說明及卡片顯示',()=>{
 const limits={
  4143:['red',.467,.6,'46.7%','60%','60%'],
  4145:['cut',.5838,.75,'58.38%','75%','75%'],
  4456:['dmg',.4267,1.0189,'42.67%','101.89%','101.89%'],
  4534:['mult',10.6667,25.472,'10.67 倍','25.47 倍','25.472 倍'],
  4601:['per',.1067,.2547,'10.67%','25.47%','25.47%'],
  4980:['mult',1.3312,2,'133.12%','200%','200%'],
  4983:['heal',.0533,.1,'5.33%','10%','10%'],
  4985:['mult',6.3333,13.736,'6.33','13.74','13.74'],
 };
 assert.deepEqual(source.abilityIds,Object.keys(limits).map(Number));
 const high=cardAbilityLevel(7,6,0,true),plus=cardAbilityLevel(7,0,5,true);
 assert.deepEqual([high,plus],[17,22]);
 for(const id of source.abilityIds){
  const [key,a,b,first,last,shown]=limits[id];
  const rows=abilities[id].levels,text=descriptions.descriptions[id];
  assert.deepEqual([rows[high-1][key],rows[plus-1][key]],[a,b],String(id));
  assert.ok(text[high-1].includes(first)&&text[plus-1].includes(last),String(id));
  assert.ok(cardAbilityText(id,plus).includes(shown),String(id));
 }
});

test('V0.36.0 來源、公告標題與 11 行正文',()=>{
 const at = balance.releases.findIndex(r => r.version === '0.36.0');
 assert.ok(at >= 0);
 let cur = audit.mechanicsLatest;
 while (cur && cur.version !== '0.36.0') cur = cur.previous;
 assert.deepEqual([cur.version,cur.date,cur.directory,cur.previous.version],['0.36.0','2026-12-25','hans-20261225','0.35.0']);
 for(const key of ['main','soul','manifest','version','directory','date'])assert.deepEqual(cur[key],source[key]);
 assert.deepEqual([descriptions.version,descriptions.reviewedAt,descriptions.soulSha256],[cur.version,cur.date,cur.soul.sha256]);
 assert.deepEqual(balance.releases[at],releases.releases[at]);
 for(const doc of [balance,releases]){
  const r=doc.releases[at];
  assert.deepEqual([r.version,r.date,r.notes.length,r.notes[0]],[cur.version,cur.date,12,'更新內容']);
  assert.equal(doc.releases.filter(x=>x.version===cur.version).length,1);
  assert.match(r.notes.join(' '),/傭兵身上的副本卡維持原本數值/);
 }
 assert.match(read('game-notes.tsx'),/id="v0360"[^>]*\]}>/);
 assert.ok(read('main.tsx').includes("'#v0360'"));
});

test('傭兵篩選依原卡分組，保留主人承擔代價的卡片',()=>{
 const ids=catalog.cards.map(c=>c.id);
 assert.deepEqual(['all','usable','unusable'].map(f=>ids.filter(id=>matchesMerc(id,f)).length),[492,465,27]);
 for(const card of raids.filter(c=>c.id%1000000===4145)){
  assert.ok(matchesMerc(card.id,'unusable'));
  assert.ok(!matchesMerc(card.id,'usable'));
 }
 assert.ok(matchesMerc(4683,'usable'));
 assert.match(cardAbilityText(4683,1),/插在傭兵身上時，代價由主人承擔/);
 assert.equal(ids.filter(id=>cardAbilityText(id,1)?.includes('代價由主人承擔')).length,7);
});

test('merc 網址往返與重置保留快速篩選',()=>{
 const q=new URLSearchParams('cv=raid&rm=6&cr=mvp');
 assert.equal(parseMerc(q.get('merc')),'all');
 assert.equal(parseMerc('invalid'),'all');
 for(const f of ['usable','unusable']){
  writeMerc(q,f);
  assert.equal(parseMerc(q.get('merc')),f);
 }
 writeMerc(q,resetMerc.merc);
 assert.equal(q.toString(),'cv=raid&rm=6&cr=mvp');
 assert.match(read('main.tsx'),/const clearSearchFilters=.*navigate\(\{\.\.\.resetMerc/);
});

test('V0.36.0 獸人英雄（4143）副本系列最大 HP 詞條 ×1.5，一般周目維持原值',()=>{
 assert.deepEqual(scores.raidStatFactors,{4143:{maxHpPct:1.5}});
 const base=catalog.cards.find(c=>c.id===4143);
 assert.deepEqual(cardEffects(base,rules,1),['護甲 +3','HP +40','最大 HP +5%']);
 assert.deepEqual(cardEffects(base,rules,6),['護甲 +10.5','HP +140','最大 HP +17.5%']);
 assert.equal(cardEffects(base,rules,6,cardPlusMultiplier(base,rules,5))[2],'最大 HP +139.3%');
 assert.ok(Math.abs(cardStatValue(base,rules,6,0,['maxHpPct'])-0.175)<1e-9);
 const expectedHp={0:'+31.5%',1:'+47.25%',2:'+63%',3:'+78.75%',4:'+94.5%',5:'+105%',6:'+126%'};
 const versions=raids.filter(c=>c.id%1000000===4143);
 for(const [diffKey,hpText] of Object.entries(expectedHp)){
  const diff=Number(diffKey);
  const card=versions.find(c=>c.raidDifficulty===diff);
  const effects=cardEffects(card,rules,1);
  assert.equal(effects[2],'最大 HP '+hpText,'diff '+diff);
 }
 const hell4=versions.find(c=>c.raidDifficulty===5);
 assert.deepEqual(cardEffects(hell4,rules,1),['護甲 +42','HP +560','最大 HP +105%']);
 assert.equal(cardScore(hell4,rules,1,'knight'),840);
 assert.ok(Math.abs(cardStatValue(hell4,rules,1,0,['maxHpPct'])-1.05)<1e-9);
 const normalRaid=versions.find(c=>c.raidDifficulty===0);
 const plus5Mult=cardPlusMultiplier(normalRaid,rules,5);
 assert.equal(cardEffects(normalRaid,rules,1,plus5Mult)[2],'最大 HP +250.74%');
});

test('V0.36.0 副本王卡特技已達上限提示與官方 main 同步',()=>{
 assert.equal(cardAbilityCapNote(4143,cardAbilityLevel(7,5,0,true)),'（部分數值已達上限）');
 assert.equal(cardAbilityCapNote(4143,cardAbilityLevel(7,0,5,true)),'（已達上限：6 秒受傷 -60%、每秒回 12%）');
 assert.equal(cardAbilityCapNote(4145,cardAbilityLevel(7,6,0,true)),'（已達上限：下一個施放的技能冷卻 -58.38%）');
 assert.equal(cardAbilityCapNote(4980,cardAbilityLevel(7,0,5,true)),'（已達上限：200% 傷害）');
 assert.equal(cardAbilityCapNote(4983,cardAbilityLevel(7,0,5,true)),'（已達上限：閃避時回復 10% 最大 HP）');
 assert.equal(cardAbilityCapNote(4601,cardAbilityLevel(7,6,0,true)),undefined);
});

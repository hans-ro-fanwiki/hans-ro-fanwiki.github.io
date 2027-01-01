import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import docs from '../docs/HANS_BALANCE_RELEASES.json' with {type:'json'};
import abilities from '../src/data/hans-card-abilities.json' with {type:'json'};
import model from '../src/data/hans-card-model.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import source from '../docs/HANS_V0350_SOURCE.json' with {type:'json'};
import {abilityTags,abilityTriggers,cardAbilityDetails,cardAbilityText} from '../src/card-abilities.ts';
import {fusionTier,plusMax} from '../src/card-fusion.ts';
import {cardScore} from '../src/laps.ts';
import {entryMatches} from '../src/search.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const SLOTS={4693:'armor',4694:'weapon',4695:'garment',4696:'shoes',4697:'accessory',4699:'headgear',4700:'armor',4701:'shoes',4702:'accessory',4703:'garment',4704:'shield',4705:'weapon',4706:'headgear',4707:'weapon',4708:'shield'};
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const cards=new Map(catalog.cards.map(c=>[c.id,c]));
const newIds=Object.keys(source.aberrantCards).map(Number),oldIds=Object.keys(source.quarterCards).map(Number);
const boosted=balance.releases.find(r=>r.version==='0.34.0');
const bulletin=balance.releases.find(r=>r.version==='2026-12-24').notes.join('\n');
const jobs=new Map(boosted.families.flatMap(f=>f.jobs).map(j=>[j.id,j]));
const rowOf=(job,skill)=>jobs.get(job).boost.rows.find(r=>r.skills.some(s=>s.id===skill));

test('V0.35.0 來源鏈與公告',()=>{
 const at = balance.releases.findIndex(r => r.version === '0.35.0');
 assert.ok(at >= 0);
 let cur = audit.mechanicsLatest;
 while (cur && cur.version !== '0.35.0') cur = cur.previous;
 assert.deepEqual([cur.version,cur.directory,cur.previous.version],['0.35.0','hans-20261224b','0.34.0']);
 for(const key of ['main','soul','manifest'])assert.deepEqual(cur[key],source[key]);
 for(const doc of [balance,docs])assert.deepEqual(doc.releases.slice(at,at+3).map(r=>[r.version,r.title,r.notes.length]),source.releases.map(r=>[r.version,r.title,r.notes]));
 assert.deepEqual(balance.releases.slice(at,at+3),docs.releases.slice(at,at+3));
 assert.ok(balance.releases.slice(at,at+3).every(r=>r.notes.every(n=>!n.startsWith('#'))));
});

test('15 張異●卡片：對應一般怪、部位、合成分級與未公開機率',()=>{
 assert.equal(newIds.length,15);
 for(const id of newIds){
  const card=cards.get(id),monster=catalog.monsters.find(m=>m.id===source.aberrantCards[id]);
  assert.equal(card.name,'異●'+monster.name+'卡片');
  assert.equal(monster.boss,false);
  assert.deepEqual([card.equipSlot,card.monsterId,card.sources[0].monsterId],[SLOTS[id],monster.id,monster.id],String(id));
  const stages=monster.stages.filter(s=>!s.boss&&!catalog.stages.find(x=>x.id===s.id)?.story).map(s=>s.id);
  assert.deepEqual(card.sources[0].stageRefs.map(r=>r.stageId),stages,String(id));
  assert.doesNotMatch(JSON.stringify(card.sources),/rawRate|\d%/);
  assert.equal(card.effects.length,card.bonuses.length);
  assert.match(card.sources[0].detail,/機率未公開/);
  assert.equal(fusionTier(card),'mini');
  assert.equal(card.gsFloorRank,'normal');
  assert.equal(plusMax('mini'),3);
  assert.match(cardAbilityText(id,1),/不適用傭兵/);
 }
 assert.equal(cardScore(cards.get(4699),catalog.lapRules,6,'swordsman'),40);
 assert.deepEqual(cards.get(4703).bonuses,['閃避 +8%','傷害減免 -4%']);
 assert.deepEqual(cards.get(4704).bonuses,['急速 +5','INT +3']);
});

test('30 張卡 22 階說明與戰力完整，沒有重複段落',()=>{
 for(const id of [...newIds,...oldIds]){
  assert.equal(abilities[id].levels.length,22);
  for(const key of ['MX','MV2'])assert.ok(model[key][id].length===22&&model[key][id].every(Number.isFinite),key+id);
  assert.ok(abilityTriggers[cardAbilityDetails[id].trigger],String(id));
  for(let level=1;level<=22;level++){
   const text=cardAbilityText(id,level);
   assert.doesNotMatch(text,/undefined|NaN|[{}]|。。/);
   assert.equal(text.match(/【/g).length,1,String(id));
  }
 }
 for(const id of oldIds)assert.match(cardAbilityText(id,1),/每張 25%，可跟原卡（.+卡片）相加/);
 for(const [id,base] of Object.entries(source.quarterCards))assert.ok(cardAbilityText(+id,1).includes('原卡（'+cards.get(base).name+'）'),id);
 for(const [id,name] of [[4019,'蟻后'],[4106,'古埃及王'],[4438,'死神 安庫']])assert.ok(cardAbilityText(id,1).includes('原卡（'+name+'卡片）'),name);
 for(const [query,ids] of [['護盾',[4072,4697]],['條件增傷',[4122,4136,4438,4700,4705]]])for(const id of ids){assert.ok(entryMatches(cards.get(id),'',query),query+id);assert.ok(cardAbilityDetails[id].tags.some(tag=>abilityTags[tag]===query),query+id);}
 for(const id of newIds)assert.doesNotMatch(cardAbilityText(id,1),/每張 25%/);
 assert.match(cardAbilityText(4696,1),/世界王 80 秒/);
 assert.match(cardAbilityText(4230,1),/閃避加成越高，分身越久/);
 assert.match(cardAbilityText(4693,1),/50%（每多插 1 張 \+10%/);
});

test('前面章節 15 張卡的戰力依新效果提高，異●卡片有戰力',()=>{
 const gs=(id,lap,job)=>cardScore(cards.get(id),catalog.lapRules,lap,job);
 assert.deepEqual([1,2,3,4,5,6].map(lap=>gs(4019,lap,'swordsman')),[14,20,27,32,39,45]);
 assert.deepEqual([1,2,3,4,5,6].map(lap=>gs(4438,lap,'swordsman')),[17,25,33,40,47,55]);
 // 30 張 × 6 週 × 3 系的戰力，與 22 階能力參數。
 const all=[...oldIds,...newIds];
 assert.equal(sha(all.map(id=>['swordsman','archer','mage'].flatMap(job=>[1,2,3,4,5,6].map(lap=>gs(id,lap,job))))),'1bbadce840d5f084e5ab45bd20a1aa27f086f1421dc950ac10b84b0652fe25ae');
 assert.equal(sha(all.map(id=>abilities[id].levels)),'cb404b1a15cc4e324a8c4e9508fcccfe105be73bacc9c7e661fe423b3684049c');
});

test('職業平衡公告的基礎傷害換算後與頁面倍率相符',()=>{
 const near=(text,label,expected,name)=>{
  const part=label?text.split('、').find(t=>t.startsWith(label)):text;
  const n=Number(part.match(/×([\d.]+)/)[1]);
  assert.ok(Math.abs(n-expected)<=0.035,name+' '+part+' vs '+expected.toFixed(3));
 };
 // [職業, 技能, 原, 現（一般怪）, 現（首領與菁英）]
 const rows=[
  ['knight','bowling_bash',77,94,94],['knight','pierce',68,69,69],
  ['crusader','grand_cross',98,499,131],['crusader','holy_cross',66,353,93],
  ['rune_knight','hundred_spear',76,null,261],
  ['hunter','claymore_trap',69,100,100],['hunter','blitz_beat',33,38,38],
  ['bard','dissonance',36,39,39],
  ['ranger','warg_strike',168,210,252],['ranger','arrow_storm',23,46,37],['ranger','aimed_bolt',184,230,276],
  ['rogue','back_stab',525,null,630],['shadow_chaser','back_stab',525,693,630],
  ['merchant','mammonite',186,195,195],['blacksmith','axe_boomerang',51,55,56],['alchemist','demonstration',17,26,26],
  ['mechanic','vulcan_arm',19,23,null],['mechanic','arms_cannon',81,97,null],
  ['genetic','acid_terror',85,103,103],['genetic','mammonite',186,195,195],
  ['monk','chain_combo',33,36,36],['arch_bishop','judex',75,null,81],['sura','tiger_cannon',740,836,null],
  ['taekwon','heel_drop',180,null,218],['soul_reaper','esma',197,null,296],
  ['kagerou_rank3','swirling_petal',50,null,90],['kagerou_rank3','kunai_splash',88,106,132],
  ['rebellion_rank3','round_trip',57,null,70],['rebellion_rank3','fire_dance',54,null,89],['sage','heavens_drive',74,108,108],
 ];
 for(const [job,skill,from,mob,boss] of rows){
  const row=jobs.get(job)&&rowOf(job,skill);
  assert.ok(row,job+' '+skill);
  const split=row.field.includes('首領');
  if(mob)near(row.field,split?'小怪':'',mob/from,job+' '+skill);
  if(boss)near(row.field,split?'首領':'',boss/from,job+' '+skill);
  // 比對用的數字確實出自公告的同一條。
  assert.ok(bulletin.split('\n').some(line=>[from,mob,boss].filter(Boolean).every(n=>new RegExp('(?<!\\d)'+n+'(?!\\d)').test(line))),job+' '+skill);
 }
});

test('公告寫明的次數、冷卻與上限都列在技能說明',()=>{
 const text=(job,skill)=>rowOf(job,skill).effects.join('；');
 for(const [job,skill,pattern,official] of [
  ['archer','arrow_rain',/箭數 12 → 16（1 級時）/,/驟雨箭：攻擊次數 12 → 16/],
  ['archer','arrow_shower',/段數 2 → 3/,/波數 2 → 3/],
  ['star_emperor','flash_kick',/附近多標記 2 → 6 個敵人/,/星之印記 \+4 顆/],
  ['star_emperor','warmth_sun',/換天體時傷害 \+25%/,/換天體：傷害 \+25%/],
  ['star_gladiator','falling_star',/\+60%，3 秒最多一次/,/傷害 \+60%（每 3 秒最多 1 次）/],
  ['arch_bishop','judex',/合計等於 7 道/,/3 → 7 道/],
  ['warlock','comet',/詠唱時間 −50%/,/彗星術詠唱時間 −50%/],
  ['sage','volcano',/冷卻 −25%/,/兩個領域冷卻 −25%/],
  ['royal_guard','cannon_spear',/每秒最多一次/,/盾壓冷卻歸零（每秒最多 1 次）/],
  ['rune_knight','charge_attack',/75% 傷害/,/自動招 75%/],
  ['monk','chain_combo',/冷卻 −0\.1 秒/,/冷卻 −0\.1 秒/],
  ['genetic','acid_demonstration',/最多 14 層，持續 10 秒/,/最多 14 層，10 秒/],
  ['bard','dissonance',/最多 4 層，2 秒/,/最多 4 層，2 秒/],
  ['soul_linker','esma',/目標 1 → 2 個（副本 1、世界王 1）；每個目標的連數 ×1\.25（四捨五入）/,/悟靈士：.*艾斯麻：目標 1 → 2 個；連數 ×1\.25（四捨五入）/],
  ['soul_reaper','estin',/波數 1 → 3/,/獵靈士：.*艾斯提：1 → 3 波/],
  ['blacksmith','axe_boomerang',/一次丟 1 → 2 把/,/迴旋斧：一次 1 → 2 把/],
  ['mechanic','vulcan_arm',/發數 5 → 9/,/每次 5 → 9 發/],
  ['genetic','acid_demonstration',/瓶數 5 → 7/,/5 → 7 瓶/],
  ['rebellion_rank3','round_trip',/發數 12 → 15/,/12 → 15 發/],
  ['super_novice','bash',/同一秒已命中 30 次時不會放/,/疊滿 6 層/],
  ['super_novice','bash',/6 秒沒換掉 1 層；三轉階段再 ×1\.1/,/三轉階段：技能傷害另外 \+10%/],
 ]){assert.match(text(job,skill),pattern,job);assert.match(bulletin,official,job);}
 assert.match(text('star_gladiator','new_moon_kick'),/身邊有首領時，換天體不加傷害/);
 assert.doesNotMatch(jobs.get('super_novice').boost.summary,/六家|必定/);
 for(const job of jobs.values())for(const row of job.boost.rows)assert.equal(new Set(row.effects).size,row.effects.length,job.id);
});

test('新內容入口：主題卡、錨點與搜尋',()=>{
 assert.match(read('game-notes.tsx'),/id="v0350"[^>]*\]}>/);
 assert.equal(read('game-notes.tsx').match(/<Topic id="v0[^>]* open>/g).length,1);
 assert.match(read('main.tsx'),/const EVENT_ANCHORS=\[[^\]]*'#v0350'/);
 const hrefs=query=>findLookupResults([],query,'route').map(r=>r.href);
 for(const q of ['坐騎外觀','鍛造發光','背飾','異●卡片'])assert.ok(hrefs(q).includes('?page=events#v0350'),q);
 assert.ok(hrefs('修煉場').includes('?page=events#v0340'));
 const notes=read('game-notes.tsx');
 for(const id of oldIds)assert.ok(notes.includes(`card(${id},'${cards.get(id).name.replace(/卡片$/,'')}')`),String(id));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import sets from '../src/data/hans-gear-sets.json' with {type:'json'};
import raids from '../src/data/hans-raids.json' with {type:'json'};
import rules from '../src/data/hans-equipment-rules.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import source from '../docs/HANS_V0340_SOURCE.json' with {type:'json'};
import {gearSetPieceEligible,gearVersionKey,gearVersionLabel,gearVersionSuffix} from '../src/equipment-difficulty.ts';
import {equipmentMatchesVersion,equipmentVersionOptions} from '../src/tier.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const byId=new Map(catalog.items.map(i=>[i.id,i]));
const latest=balance.releases[0];
const jobs=new Map(latest.families.flatMap(f=>f.jobs).map(j=>[j.id,j]));
const rowOf=(job,skill)=>jobs.get(job).boost.rows.find(r=>r.skills.some(s=>s.id===skill));

test('V0.34.0 來源鏈與公告',()=>{
 const cur=audit.mechanicsLatest;
 assert.deepEqual([cur.version,cur.date,cur.directory,cur.previous.version],['0.34.0','2026-12-24','hans-20261224','0.33.2']);
 for(const key of ['main','soul','manifest'])assert.deepEqual(cur[key],source[key]);
 assert.deepEqual(balance.releases.slice(0,3).map(r=>[r.version,r.date,r.notes.length]),[['0.34.0','2026-12-24',19],['2026-12-23','2026-12-23',10],['0.33.2','2026-12-23',7]]);
 assert.ok(latest.notes.every(n=>!n.startsWith('#')));
});

test('地獄套裝 18 件：全職業、8 個副本來源、只有地獄Ⅴ版本',()=>{
 for(const id of source.itemIds){
  const item=byId.get(id);
  assert.ok(/[\u4e00-\u9fff]/.test(item.name)&&item.jobs.length===0,String(id));
  assert.deepEqual(item.sources.map(s=>s.raidId),raids.raids.map(r=>r.id));
  assert.ok(item.sources.every(s=>s.hell5&&s.sourceTier===10&&s.verificationState==='official'));
  assert.equal(item.image.officialPath,'items/'+id+'_art.png');
  assert.equal(rules.records[id].slot,item.slot);
  const options=equipmentVersionOptions(item,stages);
  assert.deepEqual(options,[{tier:10,raid:true,difficulty:5,hell5:true}]);
  assert.deepEqual([gearVersionKey(options[0]),gearVersionLabel(options[0]),gearVersionSuffix(options[0])],['raid:10:6','副本 T10・地獄Ⅴ','・副本T10・地獄Ⅴ']);
  assert.ok(equipmentMatchesVersion(item,stages,'10','6'));
  assert.ok(!equipmentMatchesVersion(item,stages,'10','5'));
 }
 for(const set of sets.sets.filter(s=>s.needH5)){
  const id=set.pieces[0][0].id;
  assert.ok(gearSetPieceEligible(set,id,{tier:10,raid:true,difficulty:5,hell5:true}));
  assert.ok(!gearSetPieceEligible(set,id,{tier:10,raid:true,difficulty:5}));
  assert.ok(!gearSetPieceEligible(set,id,{tier:10,raid:false}));
 }
 assert.deepEqual(sets.hellCap,['傷害 +18%','對頭目與菁英的傷害 +30%','最大 HP +10%','減傷 +5%','STR +5','DEX +5','INT +5','VIT +5']);
});

test('職業增幅：37 職業、刺客系沒有，副本與世界王套用折減和上限',()=>{
 assert.equal(jobs.size,37);
 for(const id of source.jobsWithoutBoost)assert.ok(!jobs.has(id));
 for(const job of jobs.values()){
  assert.ok(job.name&&job.boost.summary,job.id);
  for(const row of job.boost.rows){
   assert.ok(row.skills.length&&row.skills.every(s=>s.name));
   for(const text of [row.field,row.boundless,row.raid,row.worldBoss,...row.effects])if(text!==undefined)assert.doesNotMatch(text,/undefined|NaN|null/,job.id);
   for(const text of [row.field,row.boundless??'',row.raid])for(const [,n] of text.matchAll(/[×～]([\d.]+)/g))assert.ok(Number(n)<=6,job.id+' '+text);
  }
 }
 // 盧恩騎士百槍刺：副本 1+(6−1)×0.836 超過上限 3.04；世界王 3.439×1.36，最高 8.16。
 assert.deepEqual([rowOf('rune_knight','hundred_spear').raid,rowOf('rune_knight','hundred_spear').worldBoss],['首領 ×3.04、小怪不加成','×4.68～8.16']);
 // 鍊金術師火煙瓶：副本首領 1+(1.55−1)×0.65；世界王封頂 2.945。
 assert.deepEqual([rowOf('alchemist','demonstration').field,rowOf('alchemist','demonstration').raid,rowOf('alchemist','demonstration').worldBoss],['×1.55～6','首領 ×1.36～4.25、小怪 ×1.55～6','×2.94']);
 assert.equal(rowOf('sorcerer','firebolt').raid,'首領不加成、小怪 ×1～1.5');
 assert.equal(rowOf('gunslinger','triple_action'),undefined);
 assert.match(rowOf('mechanic','axe_boomerang').effects.join(),/段數 1 → 2（副本 1）,回程也會打/);
});

test('說明文字：轉換器取較痛的、魔法鍛造、地獄Ⅴ不再寫沿用地獄Ⅳ',()=>{
 const boundless=read('BoundlessSummary.tsx');
 assert.match(boundless,/自動用「轉換器」和「鍛造」中比較痛的屬性/);
 assert.doesNotMatch(boundless,/就沒有鍛造加成；第一/);
 assert.match(boundless,/最多 ×1\.75/);
 for(const file of ['main.tsx','data/hans-raids.json'])assert.doesNotMatch(read(file),/沿用Ⅳ裝|沿用地獄Ⅳ/);
 assert.match(raids.difficultyRules.hell5,/建議戰力 15,000 以上/);
 assert.match(read('game-notes.tsx'),/id="v0340"/);
});

test('站內搜尋找得到新內容',()=>{
 const hrefs=query=>findLookupResults([],query).map(r=>r.href);
 assert.ok(hrefs('修煉場').includes('?page=events#v0340'));
 for(const [name,id] of [['赤焰煉獄','hell_crimson'],['墮天深淵','hell_abyss'],['黑龍冥騎','hell_dragon']])assert.equal(hrefs(name)[0],'?page=sets&set='+id);
 assert.ok(hrefs('移除鍛造').includes('?page=stages&ch=60#element-forge'));
 assert.ok(hrefs('技能增幅').includes('?page=balance'));
});

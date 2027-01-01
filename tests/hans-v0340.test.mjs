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
import {gearPreviewParam,gearSetPieceEligible,parseGearPreview,gearVersionKey,gearVersionLabel,gearVersionSuffix} from '../src/equipment-difficulty.ts';
import {equipmentMatchesVersion,equipmentVersionOptions} from '../src/tier.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const byId=new Map(catalog.items.map(i=>[i.id,i]));
const latest=balance.releases.find(r=>r.version==='0.34.0');
const jobs=new Map(latest.families.flatMap(f=>f.jobs).map(j=>[j.id,j]));
const rowOf=(job,skill)=>jobs.get(job).boost.rows.find(r=>r.skills.some(s=>s.id===skill));

test('V0.34.0 來源鏈與公告',()=>{
 const at = balance.releases.findIndex(r => r.version === '0.34.0');
 assert.ok(at >= 0);
 let cur = audit.mechanicsLatest;
 while (cur && cur.version !== '0.34.0') cur = cur.previous;
 assert.deepEqual([cur.version,cur.date,cur.directory,cur.previous.version],['0.34.0','2026-12-24','hans-20261224','0.33.2']);
 for(const key of ['main','soul'])assert.deepEqual(cur[key],source[key]);
 // 同日稍後只有圖檔清單再更新，核對紀錄以後來的為準。
 assert.deepEqual(cur.manifest,{file:source.manifest.file,sha256:source.manifestFollowUp.sha256});
 for(const id of source.manifestFollowUp.renamedIcons)assert.deepEqual([byId.get(id).icon.officialPath,byId.get(id).image.officialPath],['items/'+id+'_v2.png','items/'+id+'_v2_art.png']);
 assert.deepEqual(balance.releases.slice(at,at+4).map(r=>[r.version,r.date,r.notes.length]),[['0.34.0','2026-12-24',22],['2026-12-24','2026-12-24',30],['2026-12-23','2026-12-23',10],['0.33.2','2026-12-23',7]]);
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
   // 追加傷害另計的兩招除外，其餘倍率在一般、無際、副本不超過 6。
   if(!row.skills.some(s=>['jupitel_thunder','cart_cannon'].includes(s.id)))for(const text of [row.field,row.boundless??'',row.raid])for(const [,n] of text.matchAll(/[×～]([\d.]+)/g))assert.ok(Number(n)<=6,job.id+' '+text);
  }
 }
 // 盧恩騎士百槍刺：副本 1+(6−1)×0.836 超過上限 3.04；世界王 3.439×1.36×1.7446，封頂 8.16。
 assert.deepEqual([rowOf('rune_knight','hundred_spear').raid,rowOf('rune_knight','hundred_spear').worldBoss],['首領 ×3.04、小怪不加成','×8.16']);
 // 鍊金術師火煙瓶：副本首領 1+(6−1)×0.65，副本內 ×3.87 一直有效；世界王封頂 2.945。
 assert.deepEqual([rowOf('alchemist','demonstration').field,rowOf('alchemist','demonstration').raid,rowOf('alchemist','demonstration').worldBoss],['×1.55','首領 ×4.25、小怪 ×6','×2.94']);
 assert.equal(rowOf('sorcerer','firebolt').raid,'首領不加成、小怪 ×1.5');
 assert.match(rowOf('mechanic','axe_boomerang').effects.join(),/一次丟 1 → 2 把（副本 1）,回程也會打/);
});

test('職業增幅：動態倍率只在實際觸發的模式出現',()=>{
 const row=(job,skill)=>{const r=rowOf(job,skill);return [r.field,r.boundless,r.raid,r.worldBoss];};
 assert.deepEqual(row('rune_knight','ignition_break'),['首領 ×1.19、小怪不加成','首領 ×2.37、小怪 ×2.5','首領 ×1.03、小怪不加成','×1.61']);
 assert.deepEqual(row('sorcerer','firebolt'),['×1～1.03','首領不加成、小怪 ×1.2','首領不加成、小怪 ×1.5','不加成']);
 assert.deepEqual(row('mechanic','arms_cannon'),['首領不加成、小怪 ×1.2',undefined,'首領不加成、小怪 ×1.06','×1.8～3.6']);
 assert.deepEqual(row('ranger','aimed_bolt'),['首領 ×1.5、小怪 ×1.25',undefined,'首領 ×1.43、小怪 ×1.1','×3.44']);
 assert.deepEqual(row('mage','firebolt'),['不加成','首領 ×1.08、小怪 ×1.37','不加成','×1.2']);
 // 雷鳴術：世界王是固定倍率，其他模式追加 5 倍傷害（副本首領 0.73）。
 assert.deepEqual(row('wizard','jupitel_thunder'),['×6','首領 ×8.04、小怪 ×6','首領 ×4.65、小怪 ×6','×6']);
 for(const [job,skill,text] of [['warlock','tetra_vortex',/最多追加 25% 傷害/],['gunslinger','triple_action',/多打一發/],['gunslinger','desperado',/打中的目標裡最近 8 個/],['taekwon','tornado_kick',/自動踢/],['star_gladiator','heel_drop',/自動踢/],['star_emperor','roundhouse',/自動踢/],['soul_reaper','estin',/附近 3 隻怪/]])assert.match(rowOf(job,skill).effects.join(),text);
 // 追加攻擊的折減逐機制不同，說明只寫第一～五章，不概括各模式百分比。
 const plain=/^(段數|目標 1|每個目標的連數|波數|一次丟|發數|瓶數|箭數|範圍|冷卻 −|持續|暈眩機率|凍結機率|光束數量|回程也會打|自身扣血|副本最多|每次施放多)/;
 for(const job of jobs.values()){
  const noted=job.boost.rows.some(r=>r.effects.some(e=>!plain.test(e)));
  assert.equal(Boolean(job.boost.extra),noted,job.id);
  if(noted)assert.match(job.boost.extra,/以第一～五章為準/,job.id);
 }
 const text=(job,skill)=>rowOf(job,skill).effects.join('；');
 assert.match(text('star_emperor','roundhouse'),/連踢 4 次後，第 5 次改放/);
 assert.match(text('star_gladiator','roundhouse'),/滿 5 次再接一次/);
 assert.match(text('soul_reaper','espa'),/滿 5 層後再打中首領/);
 assert.match(text('super_novice','bash'),/會再放一次（移動技能除外；同一秒已命中 30 次時不會放）/);
 assert.match(text('knight','charge_attack'),/已學會的/);
 // 已反映在倍率範圍內的加成要標明，避免玩家重複相乘。
 for(const [job,skill] of [['super_novice','bash'],['crusader','grand_cross'],['royal_guard','grand_cross'],['arch_bishop','judex'],['sage','heavens_drive'],['genetic','cart_cannon'],['genetic','mammonite'],['merchant','mammonite'],['mechanic','arms_cannon'],['ranger','aimed_bolt'],['soul_linker','esma'],['soul_reaper','espa']])assert.match(text(job,skill),/已算進倍率/,job);
 assert.doesNotMatch(read('BalanceHistory.tsx'),/額外效果，不算進倍率/);
 assert.doesNotMatch(JSON.stringify([...jobs.values()].map(j=>j.boost.rows.map(r=>r.effects))),/（副本[^）]*沒有|副本威力/);
 for(const job of jobs.values())assert.ok(job.boost.rows.length,job.id);
});

test('地獄Ⅴ舊連結開地獄Ⅴ，刻意選的地獄Ⅳ保留',()=>{
 assert.equal(parseGearPreview('raid:10:5','6'),'raid:10:6');
 assert.equal(parseGearPreview('raid:10:5','5'),'raid:10:5');
 assert.equal(parseGearPreview('raid:10:5','all'),'raid:10:5');
 for(const rd of ['all','5','6'])for(const key of ['raid:10:5','raid:10:6','raid:9:4','normal:10',''])assert.equal(parseGearPreview(gearPreviewParam(key,rd),rd),key);
 assert.match(read('GearSetGuide.tsx'),/穿著中、上鎖、綁定、放倉庫或傭兵穿著的都不行/);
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

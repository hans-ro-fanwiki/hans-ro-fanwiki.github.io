import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentBaseStats,fixedEquipmentEffects,equipmentAffixPools,equipmentSearchEffects,gearRecord} from '../src/equipment-stats.ts';
import {equipmentTier,equipmentTierOptions,equipmentMatchesTier,parseTierFilter,dropTierFilter,t11GradeVersions} from '../src/tier.ts';
import {attributeMatches} from '../src/search.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const projection=JSON.parse(readFileSync(new URL('../src/data/hans-equipment-rules.json',import.meta.url),'utf8'));
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=id=>catalog.items.find(x=>x.id===id);
const normal=tier=>({tier,raid:false});
test('all 878 catalog gear records and 45 extra raid entries are represented',()=>{
 assert.equal(Object.keys(projection.records).length,923);
 assert.equal(Object.values(projection.records).filter(r=>r.fixed.length).length,839);
 for(const x of catalog.items){const r=gearRecord(x);assert.equal(r.slot,x.slot);assert.ok(r.fixed.every(k=>Number.isFinite(projection.fixedValues[k])));}
});
test('Shadow Walk gets true DEF and its separate innate DR at T6/T7/T8',()=>{
 const shoe=item(2426);
 assert.equal(shoe.bonuses.length,0);
 for(const tier of [6,7,8]){
  assert.deepEqual(equipmentBaseStats(shoe,normal(tier),4),['DEF +'+tier*2]);
  assert.deepEqual(fixedEquipmentEffects(shoe,normal(tier)),['傷害減免 +'+tier+'%']);
 }
 assert.equal(attributeMatches(shoe,'reduction'),true);
 assert.equal(attributeMatches(shoe,'int'),false,'Random possible affixes must not become innate search matches');
 assert.deepEqual(equipmentTierOptions(shoe,stages),[normal(6),normal(7),normal(8)]);
 assert.deepEqual(equipmentTierOptions(shoe,stages,1),[normal(6)]);
 assert.deepEqual(equipmentTierOptions(shoe,stages,6),[normal(8)]);
 assert.equal(equipmentTier(shoe,stages).text,'T6–T8');
 for(const t of ['6','7','8'])assert.ok(equipmentMatchesTier(shoe,stages,t));
 assert.equal(equipmentMatchesTier(shoe,stages,'5'),false);
 assert.equal(equipmentMatchesTier(shoe,stages,'8',()=>true,1),false);
});
test('tiers follow source, not item id; preserve separate raid grade',()=>{
 const x={...item(2426),sources:[...item(2426).sources,{sourceType:'raid',sourceTier:9,verificationState:'official',stageRefs:[],raidId:'r6'}]};
 assert.deepEqual(equipmentTierOptions(x,stages),[normal(6),normal(7),normal(8),{tier:9,raid:true}]);
 assert.ok(equipmentMatchesTier(x,stages,'9',s=>s.sourceType==='raid'));
 assert.equal(equipmentMatchesTier(x,stages,'9',s=>s.sourceType==='monsterDrop'),false);
 assert.equal(equipmentMatchesTier(x,stages,'8',s=>s.sourceType==='raid'),false);
 assert.deepEqual(equipmentBaseStats(x,{tier:9,raid:true},4),['DEF +20']);
 assert.deepEqual(fixedEquipmentEffects(x,{tier:9,raid:true}),['傷害減免 +10%']);
 assert.equal(parseTierFilter('11'),'11');
 assert.equal(parseTierFilter('12'),'all');
 assert.equal(dropTierFilter('11'),'all','T11 只有轉蛋，關卡與副本篩選不套用');
 assert.equal(dropTierFilter('t11eq'),'all');
 assert.equal(dropTierFilter('10'),'10');
 assert.equal(parseTierFilter('8'),'8');
});
test('equipment stats use real HANS formulas rather than manifest flavor numbers',()=>{
 const dagger=item(1202),starter=item(1101);
 assert.deepEqual(equipmentBaseStats(dagger,normal(1),0),['ATK +25']);
 assert.deepEqual(equipmentBaseStats(dagger,normal(8),4),['ATK +58']);
 assert.deepEqual(fixedEquipmentEffects(dagger,normal(8)),['急速 +8']);
 assert.deepEqual(fixedEquipmentEffects(item(2617),normal(8)),['詠唱速度 +8']);
 assert.deepEqual(equipmentBaseStats(starter,normal(1),4),[]);
 assert.equal(equipmentAffixPools(starter,normal(1)),null);
 assert.equal(equipmentSearchEffects(starter).length,0);
});
test('ordinary random affixes reflect tier and eligible equipment category only',()=>{
 const shoe=item(2426);
 const pool=equipmentAffixPools(shoe,normal(8));
 assert.equal(pool.attributes.length,6);
 assert.ok(pool.attributes.includes('INT +8'));
 assert.deepEqual(pool.offensive,['暴擊率 +8%','急速 +8','範圍 +8%']);
 assert.deepEqual(pool.defensive,['HP +40','護甲 +3.2','移動速度 +8%','閃避 +8%']);
 assert.ok(equipmentAffixPools(catalog.items.find(x=>x.slot==='armor'&&!gearRecord(x).starter),normal(8)).offensive.includes('穿透率 +8%'));
 assert.deepEqual(equipmentAffixPools(shoe,{tier:8,raid:true}).offensive,['暴擊率 +9%','急速 +9','範圍 +9%']);
});
test('monster-drop equipment clears legacy bonuses and uses only HANS fixed affixes',()=>{
 const manteau=item(2511);
 assert.deepEqual(manteau.bonuses,[]);
 assert.deepEqual(fixedEquipmentEffects(manteau,normal(8)),['傷害減免 +8%']);
 assert.equal(attributeMatches(manteau,'bossUndeadMult'),false);
 assert.equal(attributeMatches(manteau,'flee'),false);
 assert.equal(attributeMatches(manteau,'reduction'),true);
 for(const gear of catalog.items){
  if(gear.sources.some(s=>s.sourceType==='monsterDrop')){
   assert.deepEqual(gear.bonuses,[],'Monster-drop gear must not keep legacy bonuses: '+gear.id);
   assert.ok(gearRecord(gear),'Monster-drop gear must have an equipment rule record: '+gear.id);
  }
 }
});
test('T11 級只列第五章與無際精良品；初始與活動裝備不再叫等級未確認',()=>{
 const base=item(2426),drop=stageId=>({...base,sources:[{sourceType:'monsterDrop',verificationState:'official',stageRefs:[{stageId,verified:true}]}]});
 const boundless=[...stages.keys()].find(id=>id.startsWith('bd1_')),ch5=[...stages.keys()].find(id=>/^c5_/.test(id)),ch4=[...stages.keys()].find(id=>/^c4_/.test(id));
 assert.deepEqual(t11GradeVersions(drop(ch5)).map(v=>v.enhancedChapter),[5]);
 assert.deepEqual(t11GradeVersions(drop(boundless)).map(v=>v.enhancedChapter),[60]);
 assert.deepEqual(t11GradeVersions(drop(ch4)),[]);
 assert.ok(equipmentMatchesTier(drop(ch5),stages,'t11eq'));
 assert.equal(equipmentMatchesTier(drop(ch5),stages,'11'),false);
 const starter=item(1101);
 assert.equal(equipmentTier(starter,stages).text,'初始裝備');
 assert.ok(equipmentMatchesTier(starter,stages,'starter'));
 assert.equal(equipmentMatchesTier({...base,sources:[]},stages,'starter'),false);
 // 舊網址 tier=unknown 的範圍不變：所有查不到等級的裝備。
 assert.equal(parseTierFilter('unknown'),'unknown');
 assert.ok(equipmentMatchesTier(starter,stages,'unknown'));
 assert.ok(equipmentMatchesTier({...base,sources:[]},stages,'unknown'));
 assert.ok(equipmentMatchesTier(item(1107),stages,'unknown'));
});

import type {Equipment,Source,Stage} from './types.ts';
import {BOUNDLESS_ENHANCED_PREVIEW,CHAPTER5_ENHANCED_PREVIEW,CHAPTER5_LOOT,expandGearVersions,gearVersionLabel,isBoundlessStage,isChapter5Festival,stageEquipmentTiers} from './equipment-difficulty.ts';

export type TierStatus='verified'|'candidate'|'unknown';
export interface EquipmentTier {text:string;status:TierStatus;levels:number[]}
export interface GearTierOption {tier:number;raid:boolean;difficulty?:number;hell5?:true;enhanced?:boolean;enhancedChapter?:4|5|60}
/** 關卡、副本會掉的等級；T11 只有轉蛋，不在這裡。 */
export const DROP_TIER_OPTIONS:ReadonlyArray<readonly [string,string]>=[
 ['all','全部等級'],...Array.from({length:10},(_,i)=>[String(i+1),'T'+(i+1)] as const)
];
export const GACHA_T11='11',T11_GRADE='t11eq',STARTER_GEAR='starter',UNKNOWN_TIER='unknown';
export const TIER_FILTER_OPTIONS:ReadonlyArray<readonly [string,string]>=[
 ...DROP_TIER_OPTIONS,[T11_GRADE,'T11 級（精良品）'],[GACHA_T11,'T11（轉蛋／神話）'],[STARTER_GEAR,'初始／活動裝備']
];
/** 舊網址 tier=unknown 仍要列出所有等級未確認的裝備；選單只在網址帶入時顯示這一項。 */
const UNKNOWN_OPTION=[UNKNOWN_TIER,'等級未確認'] as const;
export const tierFilterOptions=(value:string)=>value===UNKNOWN_TIER?[...TIER_FILTER_OPTIONS,UNKNOWN_OPTION]:TIER_FILTER_OPTIONS;
export const dropTierFilter=(v:string)=>DROP_TIER_OPTIONS.some(([key])=>key===v)?v:'all';
export function parseTierFilter(v:string|null):string{
 return v===UNKNOWN_TIER||TIER_FILTER_OPTIONS.some(([key])=>key===v)?v!:'all';
}
export function sourceTierOptions(source:Source,stages:Map<string,Stage>,lap?:number,verifiedOnly=true):GearTierOption[]{
 if(verifiedOnly&&source.verificationState!=='official')return [];
 const result:GearTierOption[]=[];
 if(Number.isInteger(source.sourceTier)&&source.sourceTier!>=1)result.push({tier:source.sourceTier!,raid:source.sourceType==='raid',...(source.hell5?{hell5:true as const}:{})});
 if(source.sourceType==='monsterDrop')for(const ref of source.stageRefs){
  if(verifiedOnly&&!ref.verified)continue;
  const stage=stages.get(ref.stageId);
  if(!stage)continue;
  const tiers=stageEquipmentTiers(stage,lap);
  for(const tier of tiers)if(typeof tier==='number'&&Number.isInteger(tier)&&tier>=1)result.push({tier,raid:false});
 }
 return uniqueOptions(result);
}
function uniqueOptions(values:GearTierOption[]):GearTierOption[]{
 return [...new Map(values.map(x=>[String(x.raid)+':'+x.tier+(x.hell5?':h5':''),x])).values()].sort((a,b)=>Number(a.raid)-Number(b.raid)||a.tier-b.tier);
}
export function equipmentTierOptions(item:Equipment,stages:Map<string,Stage>,lap?:number,sourceFilter:(s:Source)=>boolean=()=>true):GearTierOption[]{
 return uniqueOptions(item.sources.filter(sourceFilter).flatMap(s=>sourceTierOptions(s,stages,lap)));
}
export function equipmentMatchesTier(item:Equipment,stages:Map<string,Stage>,filter:string,sourceFilter:(s:Source)=>boolean=()=>true,lap?:number):boolean{
 if(filter==='all')return true;
 if(filter===GACHA_T11)return false; // 獎池要登入才看得到，尚無裝備清單
 if(filter===T11_GRADE)return t11GradeVersions(item,sourceFilter).length>0;
 const options=equipmentTierOptions(item,stages,lap,sourceFilter);
 if(filter===UNKNOWN_TIER)return options.length===0;
 return filter===STARTER_GEAR?options.length===0&&item.sources.some(s=>sourceFilter(s)&&(s.sourceType==='starter'||s.sourceType==='event')):options.some(x=>x.tier===Number(filter));
}
export const isT11GradeStage=(id:string)=>CHAPTER5_LOOT.stages.includes(id)||isChapter5Festival(id)||isBoundlessStage(id);
/** 撿到後可能升級成「T11 級」的精良品（名稱仍是 T10）；第四章強化版實際取得待確認，不列入。 */
export function t11GradeVersions(item:Equipment,sourceFilter:(s:Source)=>boolean=()=>true):GearTierOption[]{
 const drops=(match:(stageId:string)=>boolean)=>item.sources.some(s=>s.sourceType==='monsterDrop'&&s.verificationState==='official'&&sourceFilter(s)&&s.stageRefs.some(r=>r.verified&&match(r.stageId)));
 return [...(drops(id=>CHAPTER5_LOOT.stages.includes(id)||isChapter5Festival(id))?[CHAPTER5_ENHANCED_PREVIEW]:[]),...(drops(isBoundlessStage)?[BOUNDLESS_ENHANCED_PREVIEW]:[])];
}
export const formatT11Grade=(versions:GearTierOption[])=>versions.map(v=>gearVersionLabel(v).replace('（精良品）','')).join('／');
/** Difficulty describes an equipment instance, not a new base ID. */
export function equipmentVersionOptions(item:Equipment,stages:Map<string,Stage>,lap?:number,sourceFilter:(s:Source)=>boolean=()=>true,difficulty='all'):GearTierOption[]{
 return expandGearVersions(equipmentTierOptions(item,stages,lap,sourceFilter),difficulty);
}
/** 無篩選或網址指定時，優先選不含副本的最高階一般版本；若只有副本版，選最高階副本版。 */
export function defaultEquipmentVersion(options:readonly GearTierOption[]):GearTierOption|undefined{
 const normals=options.filter(x=>!x.raid);
 if(normals.length)return normals.reduce((best,x)=>x.tier>best.tier?x:best,normals[0]);
 if(!options.length)return undefined;
 const maxTier=Math.max(...options.map(x=>x.tier));
 return options.find(x=>x.tier===maxTier);
}
export function equipmentMatchesVersion(item:Equipment,stages:Map<string,Stage>,tier:string,difficulty:string,sourceFilter:(s:Source)=>boolean=()=>true,lap?:number):boolean{
 if(difficulty==='all')return equipmentMatchesTier(item,stages,tier,sourceFilter,lap);
 const versions=equipmentVersionOptions(item,stages,lap,sourceFilter,difficulty);
 return versions.some(v=>tier==='all'||String(v.tier)===tier);
}
export function formatEquipmentTiers(options:GearTierOption[]):string{
 return [false,true].flatMap(raid=>{
  const levels=[...new Set(options.filter(x=>x.raid===raid).map(x=>x.tier))].sort((a,b)=>a-b);
  if(!levels.length)return [];
  const prefix=raid?'副本 ':'';
  const groups:string[]=[];
  for(let i=0;i<levels.length;i++){const start=levels[i];let end=start;while(i+1<levels.length&&levels[i+1]===end+1)end=levels[++i];groups.push('T'+start+(end>start?'–T'+end:''));}
  return [prefix+groups.join('／')];
 }).join(' · ');
}
/** Tiers are source/loot-instance properties. Never infer a tier from a base item ID. */
export function equipmentTier(item:Equipment,stages:Map<string,Stage>):EquipmentTier{
 const confirmed=equipmentTierOptions(item,stages);
 if(confirmed.length)return {text:formatEquipmentTiers(confirmed),levels:[...new Set(confirmed.map(x=>x.tier))].sort((a,b)=>a-b),status:'verified'};
 const possible=uniqueOptions(item.sources.flatMap(s=>sourceTierOptions(s,stages,undefined,false)));
 if(possible.length)return {text:'可能 '+formatEquipmentTiers(possible),levels:[...new Set(possible.map(x=>x.tier))].sort((a,b)=>a-b),status:'candidate'};
 const text=item.sources.some(s=>s.sourceType==='starter')?'初始裝備':item.sources.some(s=>s.sourceType==='event')?'活動裝備':'等級未確認';
 return {text,levels:[],status:'unknown'};
}

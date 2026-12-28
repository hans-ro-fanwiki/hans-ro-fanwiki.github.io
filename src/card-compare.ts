import type {Card,LapRules} from './types';
import {HERO_LAP_LABELS,cardMultiplier,cardPlusLimit,cardPlusMultiplier,cardScore,clampLap,hpPenaltyOverflow,plusCardScore,raidEffectFactor} from './laps.ts';
import {osirisPlusEstimated} from './card-gs-rules.ts';
import {isHeroCard} from './card-quick-filters.ts';
import {canFuse,formatFee,fusionTier,lapFusionCost,levelCost} from './card-fusion.ts';
import {cardAbilityText} from './card-abilities.ts';
import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};

export const MAX_COMPARE_CARDS=4;
export interface CompareItem{id:number;lap:number;plus:number}
export interface CompareLevelOption{key:string;label:string;lap:number;plus:number}

const labels=statLabels as Record<string,{label:string}>;
const pointStats=new Set(['haste','castHaste']);
const roundedStats=new Set(['str','agi','vit','int','dex','luk','extraProjectiles','revives']);

export function compareLevelKey(lap:number,plus:number):string{
 return plus>0?'p'+plus:'l'+lap;
}

export function parseCompareLevelKey(key:string,rules:LapRules,card:Card):{lap:number;plus:number}{
 const maxP=cardPlusLimit(card,rules);
 if(key.startsWith('p')){
  const p=Math.min(maxP,Math.max(1,Number(key.slice(1))||1));
  return {lap:rules.max,plus:maxP>0?p:0};
 }
 return {lap:card.raidVariant?rules.max:clampLap(Number(key.slice(1))||rules.max,rules.max),plus:0};
}

export function compareLevelOptions(card:Card,rules:LapRules):CompareLevelOption[]{
 const maxP=cardPlusLimit(card,rules);
 const out:CompareLevelOption[]=[];
 if(card.raidVariant){
  const diffName=RAID_DIFFICULTIES.find(d=>d.id===card.raidDifficulty)?.name??'副本';
  out.push({key:'l'+rules.max,label:diffName,lap:rules.max,plus:0});
  for(let p=1;p<=maxP;p++)out.push({key:'p'+p,label:`${diffName}＋${p}`,lap:rules.max,plus:p});
  return out;
 }
 const hero=isHeroCard(card.id);
 for(let lap=1;lap<=rules.max;lap++){
  out.push({key:'l'+lap,label:hero?(lap===1?'改0':HERO_LAP_LABELS[lap-1]):HERO_LAP_LABELS[lap-1],lap,plus:0});
 }
 for(let p=1;p<=maxP;p++)out.push({key:'p'+p,label:`改⁵＋${p}`,lap:rules.max,plus:p});
 return out;
}

export function normalizeCompareItem(item:CompareItem,cards:Map<number,Card>,rules:LapRules):CompareItem|null{
 const card=cards.get(item.id);
 if(!card)return null;
 const maxP=cardPlusLimit(card,rules);
 const plus=Number.isInteger(item.plus)&&item.plus>0?Math.min(item.plus,maxP):0;
 const lap=card.raidVariant||plus>0?rules.max:clampLap(item.lap,rules.max);
 return {id:card.id,lap,plus};
}

/** Parse `?cmp=4662:1:0,4265:6:2` (or shorthand `4662:1`). Deduplicates by card id and caps at 4. */
export function parseCompareParam(raw:string|null,cards:Map<number,Card>,rules:LapRules):CompareItem[]{
 if(!raw)return [];
 const out:CompareItem[]=[];
 const seen=new Set<number>();
 for(const part of raw.split(',')){
  const [idRaw,lapRaw,plusRaw]=part.trim().split(':');
  const id=Number(idRaw);
  if(!Number.isInteger(id)||seen.has(id))continue;
  const normalized=normalizeCompareItem({id,lap:Number(lapRaw)||rules.max,plus:Number(plusRaw)||0},cards,rules);
  if(!normalized)continue;
  seen.add(id);
  out.push(normalized);
  if(out.length>=MAX_COMPARE_CARDS)break;
 }
 return out;
}

export function writeCompareParam(items:readonly CompareItem[]):string{
 return items.slice(0,MAX_COMPARE_CARDS).map(i=>i.plus>0?`${i.id}:${i.lap}:${i.plus}`:`${i.id}:${i.lap}`).join(',');
}

export interface CompareResolvedCard{
 item:CompareItem;
 card:Card;
 isHero:boolean;
 mult:number;
 gs:number|null;
 gsPending:boolean;
 effectPending:boolean;
 ability:string|null;
 costText:string;
}

export interface CompareStatRow{
 stat:string;
 label:string;
 unit:string;
 shared:boolean;
 values:(number|null)[];
 maxAbs:number;
 bestValue:number|null;
}

function round(value:number):number{
 return Math.round((value+Number.EPSILON)*100)/100;
}

function effectDisplayValue(card:Card,rules:LapRules,stat:string,mult:number):{value:number;unit:string}|null{
 const idx=card.effects.findIndex(e=>e.stat===stat);
 if(idx<0)return null;
 const isPoint=pointStats.has(stat);
 const percent=!isPoint&&(card.bonuses[idx]?.trim().endsWith('%')??true);
 const factor=raidEffectFactor(card,rules,stat);
 const raw=card.effects[idx].value*mult*factor*(percent||isPoint?100:1);
 const value=round(roundedStats.has(stat)?Math.round(raw):raw);
 return {value,unit:percent?'%':''};
}

function fusionSummary(card:Card,item:CompareItem):string{
 if(card.raidVariant)return item.plus>0?`副本＋${item.plus}（費用見遊戲內）`:'免合成（副本原卡）';
 if(!canFuse(card))return '不可合成';
 const tier=fusionTier(card);
 if(item.plus>0){
  const c=levelCost(item.plus,tier,card.id);
  return `需 ${c.cards.toLocaleString('zh-TW')} 張改⁵ · 手續費 ${formatFee(c.fee)}`;
 }
 if(item.lap>1){
  const c=lapFusionCost(item.lap,tier);
  return `需 ${c.cards.toLocaleString('zh-TW')} 張改0 · 手續費 ${formatFee(c.fee)}`;
 }
 return '免合成（原卡）';
}

export function buildCompareModel(items:readonly CompareItem[],cards:Map<number,Card>,rules:LapRules,gsJob:string){
 const resolved:CompareResolvedCard[]=[];
 for(const item of items){
  const card=cards.get(item.id);
  if(!card)continue;
  const mult=item.plus>0?cardPlusMultiplier(card,rules,item.plus):cardMultiplier(card,rules,item.lap);
  const gs=item.plus>0?plusCardScore(card,rules,item.plus,gsJob):cardScore(card,rules,item.lap,gsJob);
  const baseId=card.id%rules.cardStep;
  const abLv=cardAbilityLevel(card.raidVariant?7:item.lap,card.raidDifficulty,item.plus,!!card.raidVariant);
  const ability=cardAbilityText(baseId,abLv)??null;
  const overflow=hpPenaltyOverflow(card,mult,rules);
  const effectPending=overflow||(!!card.raidVariant&&item.plus>0);
  const gsPending=gs===null||baseId===4988||overflow||(baseId===4144&&!card.raidVariant&&osirisPlusEstimated(item.plus))||(!!card.raidVariant&&item.plus>0);
  resolved.push({
   item,card,isHero:isHeroCard(card.id),mult,gs,gsPending,effectPending,ability,costText:fusionSummary(card,item),
  });
 }
 // Gather distinct effect stats; keep bossEliteMult & bossUndeadMult separate (never merge).
 const statCounts=new Map<string,number>();
 for(const r of resolved){
  for(const e of r.card.effects)statCounts.set(e.stat,(statCounts.get(e.stat)??0)+1);
 }
 const statOrder=[...statCounts.keys()].sort((a,b)=>(statCounts.get(b)!-statCounts.get(a)!));
 const stats:CompareStatRow[]=statOrder.map(stat=>{
  let unit='';
  const values=resolved.map(r=>{
   const res=effectDisplayValue(r.card,rules,stat,r.mult);
   if(res&&!unit)unit=res.unit;
   return res?res.value:null;
  });
  const numeric=values.filter((v):v is number=>v!==null);
  const maxAbs=numeric.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  const maxVal=numeric.length>1?Math.max(...numeric):null;
  const bestValue=maxVal!==null&&maxVal>0&&numeric.some(v=>v!==maxVal)?maxVal:null;
  return {
   stat,
   label:labels[stat]?.label??stat,
   unit,
   shared:(statCounts.get(stat)??0)>1,
   values,
   maxAbs,
   bestValue,
  };
 });
 const gsNumeric=resolved.map(r=>r.gs).filter((v):v is number=>v!==null);
 const gsMax=gsNumeric.reduce((m,v)=>Math.max(m,v),0);
 const gsBest=gsNumeric.length>1&&gsNumeric.some(v=>v!==gsMax)?gsMax:null;
 const hasWeaponOrShield=resolved.some(r=>r.card.equipSlot==='weapon'||r.card.equipSlot==='shield');
 const hasDiffSlots=new Set(resolved.map(r=>r.card.equipSlot)).size>1;
 return {resolved,stats,gsMax,gsBest,hasWeaponOrShield,hasDiffSlots};
}

export function formatCompareValue(value:number|null,unit:string):string{
 if(value===null)return '—';
 return (value>0?'+':'')+value+unit;
}

export function formatCompareDiff(value:number|null,base:number|null,unit:string):{text:string;sign:1|-1|0}|null{
 if(value===null&&base===null)return null;
 const d=round((value??0)-(base??0));
 if(d===0)return null;
 return {text:(d>0?'+':'')+d+unit,sign:d>0?1:-1};
}

import type {Equipment,Stage} from './types';
import {fixedAffixes} from './equipment-stats.ts';
import {raids} from './raids.ts';

export interface SameNameGear {item:Equipment;affixes:string[];places:string[]}

function gearPlaces(item:Equipment,stages:Map<string,Stage>):string[]{
 const refs=item.sources.filter(s=>s.sourceType==='monsterDrop'&&s.verificationState==='official').flatMap(s=>s.stageRefs.filter(r=>r.verified));
 return [...new Set([
  ...refs.map(r=>stages.get(r.stageId)?.name||r.stageId),
  ...item.sources.flatMap(s=>raids.filter(raid=>raid.id===s.raidId).map(raid=>raid.name)),
 ])];
}

/** 地點過多時列前 3 個並標總數。 */
export const gearPlacesText=(places:readonly string[]):string=>places.length?places.slice(0,3).join('、')+(places.length>3?` 等 ${places.length} 處`:''):'取得方式待確認';

/** 名稱完全相同的裝備（含自己），依 ID 排序；只有一件，或固定詞綴與取得地點都分不出差別時，回傳空陣列。 */
export function sameNameGear(item:Equipment,items:readonly Equipment[],stages:Map<string,Stage>):SameNameGear[]{
 const rows=items.filter(other=>other.name===item.name).sort((a,b)=>a.id-b.id)
  .map(other=>({item:other,affixes:fixedAffixes(other).map(affix=>affix.name),places:gearPlaces(other,stages)}));
 return new Set(rows.map(row=>JSON.stringify([[...row.affixes].sort(),[...row.places].sort()]))).size>1?rows:[];
}

export interface SameNameBadge {label:string;kind:'affix'|'place'|'id'}

/** 列表用同名裝備差異標籤：僅為可區分的同名組產生簡短徽章（優先顯示獨有地點，其次詞綴差異）。 */
export function buildSameNameBadges(items:readonly Equipment[],stages:Map<string,Stage>):Map<number,SameNameBadge>{
 const groups=new Map<string,Equipment[]>();
 for(const item of items){
  const list=groups.get(item.name);
  if(list)list.push(item);else groups.set(item.name,[item]);
 }
 const badges=new Map<number,SameNameBadge>();
 for(const group of groups.values()){
  if(group.length<2)continue;
  const rows=[...group].sort((a,b)=>a.id-b.id)
   .map(item=>({item,affixes:fixedAffixes(item).map(affix=>affix.name),places:gearPlaces(item,stages)}));
  if(new Set(rows.map(row=>JSON.stringify([[...row.affixes].sort(),[...row.places].sort()]))).size<=1)continue;
  const affixesDiffer=new Set(rows.map(row=>JSON.stringify([...row.affixes].sort()))).size>1;
  for(const row of rows){
   const uniquePlace=row.places.find(place=>rows.some(other=>other!==row&&!other.places.includes(place)));
   if(uniquePlace)badges.set(row.item.id,{label:uniquePlace,kind:'place'});
   else if(affixesDiffer)badges.set(row.item.id,{label:row.affixes.length?'★ '+row.affixes[0]:'無固定詞綴',kind:'affix'});
   else if(row.places[0])badges.set(row.item.id,{label:row.places[0],kind:'place'});
   else badges.set(row.item.id,{label:'#'+row.item.id,kind:'id'});
  }
 }
 return badges;
}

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

/** 名稱完全相同的裝備（含自己），依 ID 排序；只有一件，或固定詞綴與掉落地點都分不出差別時，回傳空陣列。 */
export function sameNameGear(item:Equipment,items:readonly Equipment[],stages:Map<string,Stage>):SameNameGear[]{
 const rows=items.filter(other=>other.name===item.name).sort((a,b)=>a.id-b.id)
  .map(other=>({item:other,affixes:fixedAffixes(other).map(affix=>affix.name),places:gearPlaces(other,stages)}));
 return new Set(rows.map(row=>JSON.stringify([row.affixes,row.places]))).size>1?rows:[];
}

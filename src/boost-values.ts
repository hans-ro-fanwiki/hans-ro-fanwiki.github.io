/** 把「首領 ×1.4、小怪不加成」拆成一格一格的倍率，讓畫面能依大小上色。 */
export interface BoostValue {target:''|'首領'|'小怪';text:string;/** 範圍取上限；不加成是 1 */max:number}

export function parseBoost(value:string):BoostValue[] {
 return value.split('、').map(part=>{
  const target=part.startsWith('首領')?'首領':part.startsWith('小怪')?'小怪':'';
  const text=part.slice(target.length).trim();
  const numbers=(text.match(/\d+(?:\.\d+)?/g)??[]).map(Number);
  return {target,text,max:numbers.length?Math.max(...numbers):1};
 });
}

export type BoostLevel='none'|'low'|'mid'|'high';
export function boostLevel(max:number):BoostLevel {return max<=1?'none':max<1.5?'low':max<2.5?'mid':'high';}

export const BOOST_MODES=[['field','第一～五章'],['boundless','無際'],['raid','副本'],['worldBoss','世界王']] as const;
interface BoostModes {field:string;boundless?:string;raid:string;worldBoss:string}

/** 各模式裡，單一技能能拿到的最高倍率；沒寫無際的，倍率和第一～五章相同。 */
export function boostPeaks(rows:readonly BoostModes[]):{label:string;max:number}[] {
 return BOOST_MODES.map(([key,label])=>({label:key==='field'?'1～5 章':label,max:Math.max(1,...rows.flatMap(row=>parseBoost(row[key]??row.field).map(value=>value.max)))}));
}

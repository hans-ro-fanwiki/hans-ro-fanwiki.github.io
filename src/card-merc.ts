import data from './data/hans-v02840.json' with {type:'json'};

export const mercOptions=[['all','全部卡片'],['usable','適用傭兵'],['unusable','不適用傭兵']] as const;
export type MercFilter=typeof mercOptions[number][0];
export const resetMerc={merc:'all'} as const;
export function parseMerc(value:string|null):MercFilter{
 return value==='usable'||value==='unusable'?value:'all';
}
export function writeMerc(q:URLSearchParams,value:MercFilter){
 if(value==='all')q.delete('merc');
 else q.set('merc',value);
}
export function matchesMerc(id:number,value:MercFilter){
 if(value==='all')return true;
 const note=(data.mercCardNotes as Record<number,string>)[id%1000000];
 return (note==='不適用傭兵')===(value==='unusable');
}

import {raidGearDifficulty,CHAPTER4_ENHANCED} from './equipment-difficulty.ts';

export interface EquipmentInstance {
 itemId:number;
 tier?:number;
 ilvl?:number;
 src?:string;
 rg?:number;
 wbs?:boolean|number;
 chapter4?:boolean;
 srvsrc?:string;
 dg?:number;
}

/** High-level equipment names depend on the instance, including legacy drops. */
export function equipmentChapterSuffix(item:EquipmentInstance,thirdChapterId:boolean,thirdChapterSource:boolean):string {
 const tier=item.tier??0;
 if(item.dg===6&&item.rg===1&&/:d6$/.test(item.srvsrc??''))return CHAPTER4_ENHANCED.suffix;
 // 副本 dg5 是地獄Ⅴ裝（含 V0.34.0 前的地獄Ⅳ、Ⅴ裝），dg9 是之後新掉的地獄Ⅳ裝。
 if(item.rg===1&&item.dg===5)return '・副本T'+tier+'・地獄Ⅴ';
 if(item.rg===1&&item.dg===9)return '・副本T'+tier+'・地獄Ⅳ';
 if(item.rg===1)return '・副本T'+tier+(raidGearDifficulty(item.dg)?.suffix??'');
 if(item.chapter4||/^c4(?::|$)/.test(item.srvsrc??''))return '・四章T'+(tier||9);
 if(tier>8)return (item.wbs?'・世界王T':'・T')+tier;
 if((item.ilvl??0)>70)return (thirdChapterId||thirdChapterSource?'・三章T':'・二章T')+(tier||8);
 return '';
}

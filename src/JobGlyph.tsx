import {Coins,Crosshair,Cross,Footprints,Sprout,Sword,Target,VenetianMask,WandSparkles,Wind,type LucideIcon} from 'lucide-react';

const GLYPHS:Record<string,LucideIcon>={劍士:Sword,魔法師:WandSparkles,弓箭手:Target,服事:Cross,盜賊:VenetianMask,商人:Coins,跆拳少年:Footprints,忍者:Wind,神槍手:Crosshair,超級初心者:Sprout};
/** 一轉職業與職業系共用的小圖示，只幫助辨認，名稱仍要寫出來。 */
export function JobGlyph({name,size=20}:{name:string;size?:number}){
 const Icon=GLYPHS[name.replace(/系$/,'')];
 return Icon?<Icon size={size} strokeWidth={1.8} aria-hidden="true"/>:null;
}

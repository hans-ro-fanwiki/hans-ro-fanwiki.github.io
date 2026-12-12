import type {Card,LapRules} from './types';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {chapter4CardClass} from './chapter4-live.ts';
import fusionData from './data/hans-card-fusion.json' with {type:'json'};
export const CARD_VERSIONS=['normal','raid','hard'] as const;
export type CardVersion=(typeof CARD_VERSIONS)[number];
export type CardRank='all'|'normal'|'mini'|'mvp';
export type CardQuickMode='list'|'gs';
export interface CardQuickFilters {cardVersions:readonly CardVersion[];cardRank:CardRank;cardUnique:boolean;cardNoHero:boolean;raidDifficulty:string}
export const DEFAULT_GS_VERSIONS:readonly CardVersion[]=['normal','raid'];
export const defaultCardQuick=(mode:CardQuickMode):CardQuickFilters=>({cardVersions:mode==='gs'?DEFAULT_GS_VERSIONS:CARD_VERSIONS,cardRank:'all',cardUnique:false,cardNoHero:mode==='gs',raidDifficulty:'all'});
export function parseVersions(raw:string|null,fallback:readonly CardVersion[]):readonly CardVersion[]{
 if(raw==='all')return CARD_VERSIONS;
 if(raw==='none')return [];
 if(raw===null)return fallback;
 const valid=CARD_VERSIONS.filter(v=>raw.split(',').includes(v));
 return valid.length?valid:fallback;
}
export function writeVersions(versions:readonly CardVersion[]):string{
 const valid=CARD_VERSIONS.filter(v=>versions.includes(v));
 return valid.length===CARD_VERSIONS.length?'all':valid.join(',')||'none';
}
export function parseCardRank(raw:string|null):CardRank{
 return raw==='normal'||raw==='mini'||raw==='mvp'?raw:'all';
}
const highDifficulty=(raw:string|null):string=>RAID_DIFFICULTIES.some(d=>d.id>0&&String(d.id)===raw)?raw!:'all';
export function readCardQuick(q:URLSearchParams,mode:CardQuickMode,saved?:CardQuickFilters):CardQuickFilters{
 const defaults=defaultCardQuick(mode),fallback=saved??defaults,rd=q.get('rd');
 // Legacy exact difficulty links must remain reachable. Explicit URL settings outrank local preferences.
 const explicit=['cv','cr','cu','nh','hc','rd'].some(k=>q.has(k));
 const base=explicit?defaults:fallback;
 // Preserve legacy mixed-source links as well as raid-only links.
 const legacySources=q.get('sources');
 const mixed=legacySources==='all'||['monsterDrop','bossDrop','event'].some(s=>(legacySources??q.get('source')??'').split(',').includes(s));
 const legacyVersions:readonly CardVersion[]=rd==='0'?(mixed?['normal','raid']:['raid']):(mixed?['normal','hard']:['hard']);
 const versions=q.has('cv')?parseVersions(q.get('cv'),base.cardVersions):
  rd==='0'||highDifficulty(rd)!=='all'?legacyVersions:base.cardVersions;
 return {cardVersions:versions,cardRank:q.has('cr')?parseCardRank(q.get('cr')):base.cardRank,
  cardUnique:q.has('cu')?q.get('cu')==='1':base.cardUnique,
  // hc＝英雄卡獨立開關（1 顯示、0 隱藏）。舊網址的 nh 時期英雄卡還算「一般卡片」，沒勾一般卡片就不會出現。
  cardNoHero:q.has('hc')?q.get('hc')!=='1':q.has('nh')?q.get('nh')==='1'||!versions.includes('normal'):base.cardNoHero??false,
  raidDifficulty:q.has('rd')?highDifficulty(rd):base.raidDifficulty};
}
export function cardVersion(card:Card):CardVersion{
 return !card.raidVariant?'normal':(card.raidDifficulty??0)>0?'hard':'raid';
}
/** 小怪／小王／MVP 依用戶端卡片等級表（合成也用同一份）；隱藏王算 MVP。不在表內的沿用怪物分類。 */
const RANK_MVP=new Set<number>([...fusionData.tiers.mvp,...fusionData.tiers.hidden]),RANK_MINI=new Set<number>(fusionData.tiers.mini);
export function cardRankOf(card:Card):Exclude<CardRank,'all'>{
 const id=card.id%1000000;
 return RANK_MVP.has(id)?'mvp':RANK_MINI.has(id)?'mini':card.bossRank==='mini'||card.bossRank==='mvp'?card.bossRank:'normal';
}
export const isHeroCard=(id:number):boolean=>/^c[45]h_/.test(chapter4CardClass(id)??'');
/** 英雄卡自成一個開關：開著就顯示（不受「一般卡片」影響），關著就整批藏起來。 */
export function matchesCardQuick(card:Card,filters:CardQuickFilters):boolean{
 const version=cardVersion(card),hero=isHeroCard(card.id);
 if(hero&&filters.cardNoHero)return false;
 const versionOk=hero&&version==='normal'?true:filters.cardVersions.includes(version);
 return versionOk&&(filters.cardRank==='all'||cardRankOf(card)===filters.cardRank)&&
  (version!=='hard'||filters.raidDifficulty==='all'||String(card.raidDifficulty)===filters.raidDifficulty);
}
export const baseCardId=(card:Card,rules:LapRules)=>card.raidVariant?card.id%rules.cardStep:card.id;
/** Apply after filtering and descending score sort, never before. IDs, not translated names. */
export function highestCardVersions<T extends {card:Card}>(rows:readonly T[],rules:LapRules):T[]{
 const seen=new Set<number>();
 return rows.filter(row=>{const id=baseCardId(row.card,rules);if(seen.has(id))return false;seen.add(id);return true});
}
const storageKey=(mode:CardQuickMode,version=2)=>'hans-card-quick-v'+version+':'+mode;
export function loadCardQuick(mode:CardQuickMode):CardQuickFilters{
 try{
  const value=localStorage.getItem(storageKey(mode));if(value)return readCardQuick(new URLSearchParams(value),mode);
  // v1 一律存了 nh=0；英雄卡改為獨立開關且 GS 排行預設隱藏，舊設定只沿用其他欄位。
  const legacy=localStorage.getItem(storageKey(mode,1));
  if(legacy)return {...readCardQuick(new URLSearchParams(legacy),mode),cardNoHero:defaultCardQuick(mode).cardNoHero};
 }catch{}
 return defaultCardQuick(mode);
}
export function writeCardQuick(q:URLSearchParams,filters:CardQuickFilters){
 q.set('cv',writeVersions(filters.cardVersions));q.set('cr',filters.cardRank);q.set('cu',filters.cardUnique?'1':'0');q.set('hc',filters.cardNoHero?'0':'1');
 if(filters.raidDifficulty!=='all')q.set('rd',filters.raidDifficulty);
}
export function saveCardQuick(mode:CardQuickMode,filters:CardQuickFilters){
 try{const q=new URLSearchParams();writeCardQuick(q,filters);localStorage.setItem(storageKey(mode),q.toString())}catch{}
}

/** 卡片頁快速分類：全部／一般卡／副本卡（含高難度）。其餘組合（例如 GS 預設的一般＋普通副本）視為自訂。 */
export type CardKind='all'|'normal'|'raid'|'custom';
export const NORMAL_KIND_VERSIONS:readonly CardVersion[]=['normal'];
export const RAID_KIND_VERSIONS:readonly CardVersion[]=['raid','hard'];
export function cardKind(filters:Pick<CardQuickFilters,'cardVersions'>):CardKind{
 const has=(v:CardVersion)=>filters.cardVersions.includes(v);
 if(CARD_VERSIONS.every(has))return 'all';
 if(has('normal'))return filters.cardVersions.length===1?'normal':'custom';
 return has('raid')||has('hard')?'raid':'custom';
}
/** 副本卡的難度選單目前值：all＝全部難度，0＝普通，hard＝高難度全部，其餘為難度 id。 */
export function raidChoice(filters:Pick<CardQuickFilters,'cardVersions'|'raidDifficulty'>):string{
 const raid=filters.cardVersions.includes('raid'),hard=filters.cardVersions.includes('hard');
 if(raid&&!hard)return '0';
 if(hard&&!raid)return filters.raidDifficulty==='all'?'hard':filters.raidDifficulty;
 return 'all';
}
export function raidChoicePatch(choice:string):Pick<CardQuickFilters,'cardVersions'|'raidDifficulty'>{
 if(choice==='0')return {cardVersions:['raid'],raidDifficulty:'all'};
 if(choice==='hard')return {cardVersions:['hard'],raidDifficulty:'all'};
 if(choice==='all')return {cardVersions:RAID_KIND_VERSIONS,raidDifficulty:'all'};
 return {cardVersions:['hard'],raidDifficulty:choice};
}

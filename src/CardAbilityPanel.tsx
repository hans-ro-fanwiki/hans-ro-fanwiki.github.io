import type {Card} from './types';
import {chapterSets,abilityTriggers,cardAbilityDetails,cardAbilityText,cardAbilityCapNote,isRaidCardSet,resolveSetMemberCard} from './card-abilities';
import {cardAbilities} from './card-combat-score';
import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT} from './v0220';

export const levelLabel=(level:number)=>level===1?'未改造':level===7?'副本版':level>=18?'副本 +'+(level-17):level>=13?RAID_DIFFICULTIES[level-12].name:level>=8?'改⁵＋'+(level-7):'改 '+(level-1);

export function CardAbilityPanel({card,lap,baseId,plus=0,embedded=false}:{card:Card;lap:number;baseId:number;plus?:number;embedded?:boolean}){
 const wrapClass=embedded?'card-ability-embedded':'card-gs-section';
 if(baseId===OPENING_SKILL.cardId)return <div className={wrapClass}>
  <div className="card-ability-head"><h3>特殊能力 · {OPENING_SKILL.title}</h3><span className="card-ability-trigger">觸發：進場</span></div>
  <p className="card-ability-text">{PORING_ABILITY_TEXT}</p>
  <p className="card-ability-text">{OPENING_SKILL_LIMIT_TEXT}</p>
  <details className="combat-details"><summary>固定能力說明</summary><p className="card-gs-note">固定特殊能力，未納入額外 GS 加分；不提供王卡尋寶率。<a href="?page=combat#abilities">查看開場技能選擇機制</a></p></details>
 </div>;
 const ability=cardAbilities[baseId];
 const details=cardAbilityDetails[baseId];
 if(!ability||!details)return null;
 const level=cardAbilityLevel(card.raidVariant?7:lap,card.raidDifficulty,plus,!!card.raidVariant);
 const effects=cardAbilityText(baseId,level)?.match(/[^。]+。?/g)??[];
 const capNote=cardAbilityCapNote(baseId,level);
 return <div className={wrapClass}>
  <div className="card-ability-head">
   <h3>特殊能力 · {card.raidDifficulty===6?'地獄Ⅴ（同地獄Ⅳ）':levelLabel(level)}</h3>
   <span className="card-ability-trigger">觸發：{abilityTriggers[details.trigger]}</span>
  </div>
  <ul className="combat-key-points">{effects.map(effect=><li key={effect}>{effect}</li>)}</ul>
  {capNote&&<p className="card-gs-note">{capNote}</p>}
  {baseId===4144&&<details className="combat-details" aria-label="俄塞里斯卡疊加規則">
   <summary>多張卡片如何疊加？</summary>
   <ul className="combat-key-points">
    <li><strong>滿 HP 復活次數：可累加。</strong> 未改造至改 5 分別提供 1–6 次。</li>
    <li><strong>重生之怒：</strong>每局首次復活僅觸發一次，插多張也不增加觸發次數。</li>
    <li><strong>尋寶率：</strong>王卡不疊加，只取最高值。</li>
   </ul>
   <p>例：改 1（2 次）＋改 5（6 次）＝每局 8 次滿 HP 復活。</p>
   <small className="combat-note">依 11/25 遊戲規則與裝備面板整理；實際以遊戲內為準。</small>
  </details>}
  {ability.discovery>0&&<p className="card-ability-discovery"><strong>尋寶率 +{Math.round(ability.discovery*100)} 個百分點</strong> · <a href="?page=combat#discovery">王卡取最高值</a></p>}
 </div>;
}

export function ChapterSet({set,cards,open,current}:{set:typeof chapterSets[number];cards:Map<number,Card>;open:(id:number)=>void;current?:number}){
 const preferRaid=isRaidCardSet(set.id);
 const member=(id:number)=>{
  const resolved=resolveSetMemberCard(cards,id,preferRaid);
  const label=resolved?.name||'#'+id;
  return id===current?<strong key={id}>{label}</strong>:
   <button type="button" key={id} className="search-more" onClick={()=>open(resolved?.id??id)}>{label}</button>;
 };
 return <>
  <p>{set.text}</p>
  <p className="combat-note">相同卡片只計一次。{set.alias&&'變異版與同職業原卡合計一件。'}</p>
  {set.pairs?set.pairs.map(pair=><div key={pair[0]} className="chips">{pair.map(member)}</div>):
   <div className="chips">{set.members.map(member)}</div>}
 </>;
}

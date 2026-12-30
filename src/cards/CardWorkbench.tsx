import {cardEffects,cardName,cardPlusMultiplier,cardStatValue} from '../laps';
import {matchedEffect,sortStatsFor} from '../search';
import type {CardSort} from '../card-sort';
import type {Card,LapRules} from '../types';
import {cardSlot} from './controls';
import {cardSetsOf} from '../card-abilities';
import type {ReactNode,Ref} from 'react';
import './cards.css';

export type CardRow={card:Card;lap:number;plus:number;score:number|null};
export const cardRowKey=(row:CardRow)=>[row.card.id,row.lap,row.plus].join(':');

function hitEffectIndex(card:Card,effects:string[],attr?:string):number{
 if(!attr||attr==='all')return -1;
 const stats=sortStatsFor(attr);
 if(stats){
  const idx=card.effects.findIndex(e=>stats.includes(e.stat));
  if(idx>=0&&idx<effects.length)return idx;
 }
 const hit=matchedEffect(card,'',attr);
 if(!hit)return -1;
 const prefix=hit.split(/\s+[+\-]/)[0];
 return effects.findIndex(line=>line.startsWith(prefix));
}

function formatAttrBadge(card:Card,effects:string[],hitIdx:number,value:number|null):string|null{
 if(value===null)return null;
 if(hitIdx>=0){
  const m=effects[hitIdx].match(/([+\-]\d+(?:\.\d+)?%?)/);
  if(m)return m[1];
 }
 const stat=hitIdx>=0?card.effects[hitIdx]?.stat:'';
 const pct=hitIdx>=0?effects[hitIdx].trim().endsWith('%'):false;
 const num=Number((value*(pct||stat==='haste'||stat==='castHaste'?100:1)).toFixed(2));
 return (num>=0?'+':'')+num+(pct?'%':'');
}

export function CardList({rows,count,total,rules,ranked,attr,sortMode,active,compareIds,compareFull,onToggleCompare,onOpen,artwork,onMore,empty}:{
 rows:CardRow[];count:number;total:number;rules:LapRules;ranked:boolean;attr?:string;sortMode?:Exclude<CardSort,'auto'>;active?:{id:number;lap:number;plus:number};
 compareIds?:ReadonlySet<number>;compareFull?:boolean;onToggleCompare?:(row:CardRow)=>void;
 onOpen:(row:CardRow,trigger:HTMLButtonElement,keyboard:boolean)=>void;artwork:(card:Card)=>ReactNode;onMore:()=>void;empty:ReactNode;
}){
 const attrSort=(sortMode==='attr'||sortMode==='attr-asc')&&!!attr&&attr!=='all';
 const sortStats=attrSort?sortStatsFor(attr!):null;
 const attrValues=sortStats?rows.map(row=>cardStatValue(row.card,rules,row.lap,row.plus,sortStats)):null;
 const scale=attrValues
  ?attrValues.reduce<number>((max,v)=>Math.max(max,Math.abs(v??0)),0.0001)
  :rows.reduce((max,row)=>Math.max(max,row.score??0),1);
 return <div className="cards-list card-results">
  {rows.slice(0,count).map((row,index)=>{
   const {card,lap,plus,score}=row;
   const key=cardRowKey(row);
   const effects=cardEffects(card,rules,lap,plus?cardPlusMultiplier(card,rules,plus):undefined);
   const hitIdx=hitEffectIndex(card,effects,attr);
   const extraHit=hitIdx<0&&attr&&attr!=='all'?matchedEffect(card,'',attr,plus):null;
   const ordered=hitIdx>=0?[effects[hitIdx],...effects.filter((_,i)=>i!==hitIdx)]:extraHit?[extraHit,...effects]:effects;
   const hasHit=hitIdx>=0||!!extraHit;
   const visibleEffects=ordered.slice(0,3);
   const attrVal=attrValues?attrValues[index]:null;
   const attrBadge=attrSort?formatAttrBadge(card,effects,hitIdx,attrVal):null;
   const isCurrent=active?.id===card.id&&active.lap===lap&&active.plus===plus;
   const inCompare=!!compareIds?.has(card.id);
   return <div key={key} className={'result-card loot-result card-with-gs card-result'+(isCurrent?' is-current':'')}>
    <button type="button" id={'card-row-'+key} className="card-result-open"
     data-card-row={key} aria-current={isCurrent||undefined} onClick={event=>onOpen(row,event.currentTarget,event.detail===0)}>
     {ranked&&<span className="card-result-rank"><span aria-hidden="true">{index+1}</span><span className="card-sr-only">第 {index+1} 名</span></span>}
     {artwork(card)}
     <span className="result-main">
      <strong>{cardName(card,rules,lap)}{plus>0&&'+'+plus}{plus>0&&<small className="plus-tag"> 試算</small>}</strong>
      <span className="card-result-slot">{cardSlot(card)}{cardSetsOf(card.id%1000000,!!card.raidVariant).map(set=><span key={set.id} className="card-set-tag" title={'卡片套裝【'+set.name+'】'}>套裝・{set.name}</span>)}</span>
      <span className="card-result-effects" title={ordered.join(' · ')}>{visibleEffects.map((line,i)=><span key={i}>{i>0?' · ':''}{i===0&&hasHit?<mark className="card-effect-hit">{line}</mark>:line}</span>)}</span>
     </span>
     <span className="ranking-score">{attrSort?<><span className="ranking-attr-val">{attrBadge??'—'}</span><small className="ranking-gs-sub">{score===null?'—':'+'+score} GS</small>
      {attrBadge!==null&&<span className="card-score-track" aria-hidden="true"><span style={{width:(Math.min(1,Math.abs(attrVal??0)/scale)*100)+'%'}}/></span>}</>
      :<>{score===null?<><span aria-hidden="true">—</span><span className="card-sr-only">GS 尚未確認</span></>:'+'+score}<small aria-hidden={score===null||undefined}>GS</small>
      {score!==null&&<span className="card-score-track" aria-hidden="true"><span style={{width:(Math.max(0,score)/scale*100)+'%'}}/></span>}</>}
     </span>
    </button>
    {onToggleCompare&&<button type="button" className={'card-cmp-btn'+(inCompare?' is-on':'')} aria-pressed={inCompare}
     disabled={!inCompare&&!!compareFull} title={!inCompare&&compareFull?'最多同時對比 4 張卡片':inCompare?'從對比移除':'加入對比'}
     aria-label={(inCompare?'從對比移除 ':'加入對比 ')+card.name} onClick={()=>onToggleCompare(row)}>{inCompare?'✓':'+比'}</button>}
   </div>;
  })}
  {total>count&&<button type="button" className="load-more" onClick={onMore}>顯示更多（還有 {total-count} 件）</button>}
  {!total&&empty}
 </div>;
}

export function CardWorkbench({list,detail,listRef,detailRef,footer}:{
 list:ReactNode;detail:ReactNode;listRef:Ref<HTMLDivElement>;detailRef:Ref<HTMLElement>;footer?:ReactNode;
}){
 return <div className={'card-workbench'+(detail?' has-inspector':'')}>
  <div className="card-workbench-list" ref={listRef}>{list}{footer}</div>
  {detail&&<aside className="card-workbench-detail" aria-label="卡片詳情" tabIndex={-1} ref={detailRef}>{detail}</aside>}
 </div>;
}

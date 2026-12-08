import {useMemo,useRef} from 'react';
import type {ReactNode} from 'react';
import type {Card,LapRules} from '../types';
import {cardEffects,cardId,cardMultiplier,cardName,cardPlusLimit,cardPlusMultiplier,gsRepresentativeJob,gsScalingForJob,GS_SCALING_LABELS,hpPenaltyOverflow,plusCardScore} from '../laps';
import {cardGsContribution,rankCardsByGs} from '../card-ranking';
import {baseCardId,highestCardVersions} from '../card-quick-filters';
import {canFuse,formatFee,fusionTier,levelCost,plusMax,TIER_LABELS} from '../card-fusion';
import {cardSets,cardSetEffect} from '../card-abilities';
import {RAID_DIFFICULTIES,cardAbilityLevel} from '../raid-difficulties';
import {RAID_GS_RULES} from '../card-gs-rules';
import {RaidDifficultyFusion} from '../RaidDifficultyFusion';
import {useFusionPrices} from '../fusion-prices';
import {CardAbilityPanel} from '../CardAbilityPanel';
import {Curve} from '../components/visual/Curve';
import {cardSlot,Chip} from './controls';

const versionLabel=(card:Card)=>card.raidVariant?(RAID_DIFFICULTIES.find(d=>d.id===card.raidDifficulty)?.name??'普通')+'團本':'一般卡片';
const scoreText=(score:number|null)=>score===null?'—':'+'+score+' GS';
const scoreSpeech=(score:number|null)=>score===null?'尚未確認':'+'+score+' GS';
const scoreFor=(card:Card,rules:LapRules,lap:number,plus:number,job:string)=>plus?plusCardScore(card,rules,plus,job):cardGsContribution(card,rules,lap,job);
const plusLevels=(max:number)=>Array.from({length:max},(_,index)=>index+1);

export function CardDetail({card,allCards,rules,lap,plus:selectedPlus,gsJob,setPlus,setLap,setGsJob,setVersion,artwork,routes,onRelated}:{
 card:Card;allCards:Card[];rules:LapRules;lap:number;plus:number;gsJob:string;
 setPlus:(plus:number)=>void;setLap:(lap:number)=>void;setGsJob:(job:string)=>void;setVersion:(card:Card)=>void;
 artwork:ReactNode;routes:ReactNode;onRelated:(id:number)=>void;
}){
 const raid=!!card.raidVariant;
 const maxPlus=cardPlusLimit(card,rules);
 const plus=selectedPlus<=maxPlus?selectedPlus:0;
 const baseId=baseCardId(card,rules);
 const versions=allCards.filter(c=>baseCardId(c,rules)===baseId);
 const mult=plus?cardPlusMultiplier(card,rules,plus):cardMultiplier(card,rules,lap);
 const score=scoreFor(card,rules,lap,plus,gsJob);
 const classes=[GS_SCALING_LABELS[0],GS_SCALING_LABELS[2],GS_SCALING_LABELS[1]].flatMap(({id,label})=>{
  const job=gsRepresentativeJob(rules,id);
  return job?[{id,label,job,score:scoreFor(card,rules,lap,plus,job)}]:[];
 });
 const group=gsScalingForJob(rules,gsJob);
 const maxClass=Math.max(1,...classes.map(row=>row.score??0));
 const peers=useMemo(()=>{
  if(!card.equipSlot)return [];
  const sameSlot=allCards.filter(candidate=>candidate.equipSlot===card.equipSlot);
  const rows=plus?sameSlot.flatMap(candidate=>{
   const value=plusCardScore(candidate,rules,plus,gsJob);
   return value===null?[]:[{card:candidate,score:value}];
  }).sort((a,b)=>b.score-a.score||a.card.id-b.card.id):rankCardsByGs(sameSlot,rules,lap,gsJob);
  return highestCardVersions(rows,rules);
 },[allCards,card.equipSlot,rules,lap,plus,gsJob]);
 const exactPeer=peers.findIndex(row=>row.card.id===card.id);
 const place=score===null||!peers.length?0:exactPeer>=0?exactPeer+1:
  1+peers.filter(row=>baseCardId(row.card,rules)!==baseId&&row.score>score).length;
 const rankLabel=classes.find(row=>row.id===group)?.label;
 const stageLabel=raid?versionLabel(card)+(plus?'＋'+plus:''):plus?'改⁵＋'+plus:rules.labels[lap-1];
 const overflow=hpPenaltyOverflow(card,mult);
 const notes=useRef<HTMLDetailsElement>(null);
 const showNotes=()=>{
  if(!notes.current)return;
  notes.current.open=true;
  notes.current.querySelector('summary')?.focus();
 };
 const notesId='card-notes-'+card.id;
 const pending=()=> <button type="button" className="card-pending" aria-controls={notesId} aria-label="待確認：展開資料來源與待確認說明" onClick={showNotes}>待確認</button>;
 const raidRank=RAID_GS_RULES[baseId]?.rank;
 const tier=raid&&raidRank?raidRank:fusionTier(card);
 const sets=cardSets.filter(set=>set.sealed===baseId||set.partner===baseId);
 const upgradeLevels=[0,...plusLevels(maxPlus)];
 const costs=canFuse(card);
 const hasUpgradeTable=costs||maxPlus>0;
 const title=cardName(card,rules,lap)+(plus?'+'+plus:'');
 return <article className="card-inspector">
  <div className="detail-hero">{artwork}<div className="hero-info"><h2>{title}</h2><p>鑲嵌部位：{cardSlot(card)} · {TIER_LABELS[tier]}</p></div></div>
  {versions.length>1&&<div className="card-detail-controls" role="group" aria-label="卡片版本">{versions.map(version=><Chip key={version.id} active={version.id===card.id} onClick={()=>setVersion(version)}>{versionLabel(version)}</Chip>)}</div>}
  {(!raid||maxPlus>0)&&<div className="card-detail-controls" role="group" aria-label={raid?'副本合成等級':'選擇週目與合成等級'}>
   {raid?<Chip active={!plus} onClick={()=>setPlus(0)}>未合成</Chip>:rules.labels.map((label,index)=><Chip key={label} active={!plus&&index+1===lap} onClick={()=>setLap(index+1)}>{label}{index+1===rules.max?' · 改⁵':''}</Chip>)}
   {plusLevels(maxPlus).map(level=><Chip key={level} active={plus===level} onClick={()=>setPlus(level)}>＋{level}</Chip>)}
  </div>}
  <div className="lap-meta">卡片 ID：{!raid&&plus?baseId+(6+plus)*rules.cardStep:cardId(card,rules,lap)} · 效果倍率 ×{mult}</div>
  <h3 className="sheet-section">{raid?'副本卡片效果（×'+Math.round(mult*100)/100+'）':plus?'改⁵＋'+plus+' 卡片效果':'此週目卡片效果'}</h3>
  <div className="bonus-list">{cardEffects(card,rules,lap,mult).map((value,index)=><span key={index}>{value}</span>)}{(overflow||raid&&plus>0)&&pending()}</div>
  <section className="card-gs-section card-score-overview">
   <div className="card-gs-title"><h3>卡片 GS 貢獻</h3><strong>{score===null?'尚未確認':scoreText(score)}</strong>{(score===null||baseId===4988||overflow)&&pending()}</div>
   <div className="card-class-bars" role="group" aria-label="GS 計算類型">
    {classes.map(row=><button key={row.id} type="button" aria-label={row.label+' '+scoreSpeech(row.score)} aria-pressed={row.id===group} onClick={()=>setGsJob(row.job)}>
     <span>{row.label}</span>
     <span className="card-score-track" aria-hidden="true">{row.score!==null&&<span style={{width:(Math.max(0,row.score)/maxClass*100)+'%'}}/>}</span>
     <strong>{scoreText(row.score)}</strong>
    </button>)}
   </div>
   {!group&&<p className="gs-unknown">請重新選擇計算類型。</p>}
   {place>0&&<div className="card-slot-rank"><strong>同部位第 {place}／{peers.length}</strong> <small>（{stageLabel}{rankLabel?'・'+rankLabel:''}）</small>
    <span className="card-rank-track" aria-hidden="true"><i style={{left:(peers.length===1?0:(place-1)/(peers.length-1)*100)+'%'}}/></span>
   </div>}
   {raid?<div className="card-raid-score" role="group" aria-label="副本難度 GS 對照">
    {versions.filter(v=>v.raidVariant).map(version=><button key={version.id} type="button" className="chip" aria-pressed={version.id===card.id} onClick={()=>setVersion(version)}>
     <span>{versionLabel(version)}</span><strong>{scoreText(scoreFor(version,rules,lap,plus,gsJob))}</strong>
    </button>)}
   </div>:<CardGrowth card={card} rules={rules} lap={lap} plus={plus} maxPlus={maxPlus} gsJob={gsJob} setLap={setLap} setPlus={setPlus}/>}
  </section>
  <CardAbilityPanel card={card} lap={lap} baseId={baseId} plus={plus}/>
  {sets.length>0&&<section className="card-gs-section">
   <h3>王卡套裝</h3>
   {sets.map(set=><details className="combat-details" key={set.sealed}>
    <summary>{set.name}</summary>
    <p>{cardSetEffect(set.sealed,set.sealed===baseId?cardAbilityLevel(raid?7:lap,card.raidDifficulty,plus,raid):lap)}</p>
    <p className="combat-note">同時裝備兩張卡即生效。搭檔卡不限改造等級。</p>
    <button type="button" className="search-more" onClick={()=>onRelated(set.sealed===baseId?set.partner:set.sealed)}>{allCards.find(c=>c.id===(set.sealed===baseId?set.partner:set.sealed))?.name??'查看搭配卡片'}</button>
   </details>)}
  </section>}
  <h3 className="sheet-section">取得方式</h3>
  {routes}
  {hasUpgradeTable&&<CardUpgradeTable key={card.id} card={card} rules={rules} gsJob={gsJob} plus={plus} levels={upgradeLevels} onLevel={setPlus} pending={pending}/>}
  {raid&&raidRank&&<details className="combat-details card-raid-fusion">
   <summary>副本難度升階</summary>
   <RaidDifficultyFusion kind={raidRank}/>
  </details>}
  <details className="combat-details card-source-notes" id={notesId} ref={notes}>
   <summary>資料來源與待確認說明</summary>
   <p>GS 依 HANS 客戶端與已核對的遊戲樣本試算，尚未與遊戲面板逐張比對。</p>
   {card.fieldProvenance.name==='candidate'&&<p>卡名暫依 HANS 的怪物譯名顯示。卡片原圖待核對。</p>}
   {baseId===4988&&<p>闇●神射手的庇護卡片的倍率與 GS 係數尚未證實，上面的 GS 只是試算；玩家截圖的 GS 是近戰職業的顯示值，遠程職業可能不同。取得方式為玩家回報掉在第四章最後一關，尚未經官方或實測確認。</p>}
   {card.id===4144&&<><p>此卡的復活次數隨週目增加；GS 依官方特殊公式，每提升一週目增加基礎 GS 的 30%。</p><p>改⁵＋1 遊戲內實測為 240 GS；＋2～＋5 還沒有實測，不套用週目的 30% 公式。</p></>}
   {raid&&<p>副本卡片的 GS 為效果換算分數與該卡專屬保底兩者較高值，不受一般週目選擇影響。</p>}
   {raid&&maxPlus>0&&<p>副本卡＋N 的倍率取自公開客戶端的副本合成預設值；高難度卡能否合成＋N、倍率是否直接相乘，都沒有遊戲內佐證。GS 沒有公式，這裡不顯示。</p>}
   {(overflow||upgradeLevels.some(level=>level>0&&hpPenaltyOverflow(card,cardPlusMultiplier(card,rules,level))))&&<p>負面效果和正面一樣會被放大（遊戲實測：闇●騎士領主 賽依連卡片 改⁵＋1 的最大 HP −34.6%）。放大後最大 HP 減幅超過 100%，遊戲怎麼顯示、怎麼算 GS 沒有實測，這裡的數字與 GS 僅供參考。</p>}
   {maxPlus>0&&<p>哪一級的數字和遊戲對不上、或你有實測？歡迎回報，感謝。</p>}
  </details>
 </article>;
}

function CardGrowth({card,rules,lap,plus,maxPlus,gsJob,setLap,setPlus}:{
 card:Card;rules:LapRules;lap:number;plus:number;maxPlus:number;gsJob:string;setLap:(lap:number)=>void;setPlus:(plus:number)=>void;
}){
 const points=[
  ...rules.labels.map((label,index)=>({x:index+1,label,score:cardGsContribution(card,rules,index+1,gsJob),current:!plus&&lap===index+1,onSelect:()=>setLap(index+1)})),
  ...plusLevels(maxPlus).map(level=>({x:rules.max+level,label:'＋'+level,score:plusCardScore(card,rules,level,gsJob),current:plus===level,onSelect:()=>setPlus(level)})),
 ];
 const min=Math.min(0,...points.map(point=>point.score??0));
 const max=Math.max(1,...points.map(point=>point.score??0));
 const step=Math.max(1,Math.ceil((max-min)/2));
 const series=points.slice(1).flatMap((point,index)=>{
  const previous=points[index];
  return point.score===null||previous.score===null?[]:[{points:[{x:previous.x,y:previous.score},{x:point.x,y:point.score}],estimated:point.x>rules.max}];
 });
 return <div className="card-growth" tabIndex={0} role="region" aria-label="週目成長曲線">
  <Curve label="週目成長曲線" summary="卡片各週目和合成等級的 GS，空心點表示尚未確認"
   xTicks={points.map(point=>({value:point.x,label:point.x>rules.max?point.label:point.x===rules.max?'改⁵':String(point.x)}))}
   yTicks={[min,min+step,min+step*2].map(value=>({value,label:String(value)}))}
   series={series} markers={points.map(point=>({x:point.x,y:point.score??min,tone:point.current?'current':'official',guide:point.current,hollow:point.score===null,
    control:{label:point.label+' '+scoreSpeech(point.score),selected:point.current,onSelect:point.onSelect}}))}>
   <div className="card-growth-values">{points.map(point=><span key={point.x}><span>{point.label}</span><strong>{scoreText(point.score)}</strong></span>)}</div>
  </Curve>
 </div>;
}

function CardUpgradeTable({card,rules,gsJob,plus,levels,onLevel,pending}:{
 card:Card;rules:LapRules;gsJob:string;plus:number;levels:number[];onLevel:(plus:number)=>void;pending:()=>ReactNode;
}){
 const {prices,setPrice}=useFusionPrices();
 const raid=!!card.raidVariant;
 const tier=fusionTier(card);
 const costs=canFuse(card);
 const price=prices[card.id];
 const rows=costs?Array.from({length:Math.max(levels.length,plusMax(tier)+1)},(_,index)=>index):levels;
 return <section className="card-upgrades">
  <h3 className="sheet-section">{raid?'副本合成':'合成'}</h3>
  {raid&&<a href="?page=fusion#raid-fusion">副本倍率與難度升階試算</a>}
  {costs&&<label className="combat-field">單張改⁵價格（卡普拉點數）
   <input inputMode="numeric" placeholder="選填" value={price?String(price):''} onChange={event=>setPrice(card.id,event.target.value)}/>
  </label>}
  <div className="card-upgrade-scroll" role="region" aria-label="各級效果與費用" tabIndex={0}>
   <table className="card-upgrade-table">
    <thead><tr><th>等級</th><th>效果</th><th>GS</th>{costs&&<><th>改⁵ 張數</th><th>手續費</th>{price>0&&<th>總成本</th>}</>}</tr></thead>
    <tbody>{rows.map(level=>{
     const preview=levels.includes(level);
     const mult=level?cardPlusMultiplier(card,rules,level):raid?card.raid!.mult:cardMultiplier(card,rules,rules.max);
     const gs=preview?scoreFor(card,rules,rules.max,level,gsJob):null;
     const cost=costs&&level<=plusMax(tier)?levelCost(level,tier):null;
     const label=level?'＋'+level:raid?'副本':'改⁵';
     return <tr key={level} className={'plus-row'+(plus===level?' is-active':'')}>
      <th scope="row">{preview?<button type="button" className="chip" aria-pressed={plus===level} onClick={()=>onLevel(level)}>{label}</button>:label}</th>
      <td>{preview?cardEffects(card,rules,rules.max,mult).join(' · '):'—'}{preview&&(hpPenaltyOverflow(card,mult)||gs===null)&&pending()}</td><td>{scoreText(gs)}</td>
      {costs&&<><td>{cost?.cards??'—'}</td><td>{cost?formatFee(cost.fee):'—'}</td>{price>0&&<td>{cost?formatFee(cost.cards*price+cost.fee):'—'}</td>}</>}
     </tr>;
    })}</tbody>
   </table>
  </div>
 </section>;
}

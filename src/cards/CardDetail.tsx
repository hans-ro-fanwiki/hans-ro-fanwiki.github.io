import {chapter4CardClass} from '../chapter4-live';
import {stack} from '../card-stack';
import {useLayoutEffect,useMemo,useRef} from 'react';
import type {ReactNode} from 'react';
import type {Card,LapRules} from '../types';
import {HERO_LAP_LABELS,cardEffects,cardId,cardLapLabel,cardMultiplier,cardName,cardPlusLimit,cardPlusMultiplier,gsRepresentativeJob,gsScalingForJob,GS_SCALING_LABELS,hpPenaltyOverflow,plusCardScore} from '../laps';
import {cardGsContribution,rankCardsByGs} from '../card-ranking';
import {baseCardId,highestCardVersions} from '../card-quick-filters';
import {matchesMerc} from '../card-merc';
import {FUSION_RULES,canFuse,feeMultiplier,feeMultiplierPending,formatFee,fusionTier,lapFusionCost,levelCost,plusMax,TIER_LABELS} from '../card-fusion';
import {PendingBadge} from '../PendingBadge';
import {chapterSets,cardSets,cardSetEffect,isRaidCardSet} from '../card-abilities';
import {RAID_DIFFICULTIES,cardAbilityLevel} from '../raid-difficulties';
import {RAID_GS_RULES,osirisPlusEstimated} from '../card-gs-rules';
import {RaidDifficultyFusion} from '../RaidDifficultyFusion';
import {useFusionPrices} from '../fusion-prices';
import {CardAbilityPanel,ChapterSet} from '../CardAbilityPanel';
import {cardSlot,Chip} from './controls';
import shieldRules from '../data/hans-shield-onehand.json';

const CARD_UPGRADE_LABELS=['原卡','改¹','改²','改³','改⁴','改⁵'] as const;
const GS_SHORT_LABELS:Record<string,string>={melee:'近戰',ranged:'遠程',magic:'魔法'};
const versionLabel=(card:Card)=>card.raidVariant?(RAID_DIFFICULTIES.find(d=>d.id===card.raidDifficulty)?.name??'普通')+'團本':'一般卡片';
const scoreText=(score:number|null)=>score===null?'—':'+'+score+' GS';
const scoreCompact=(score:number|null)=>score===null?'—':'+'+score;
const scoreSpeech=(score:number|null)=>score===null?'尚未確認':'+'+score+' GS';
const scoreFor=(card:Card,rules:LapRules,lap:number,plus:number,job:string)=>plus?plusCardScore(card,rules,plus,job):cardGsContribution(card,rules,lap,job);
const plusLevels=(max:number)=>Array.from({length:max},(_,index)=>index+1);
// The detail remounts per card id, so a version switch carries its focus target across the remount.
let versionFocus:{group:string;id:number}|null=null;

export function CardDetail({card,allCards,rules,lap,plus:selectedPlus,gsJob,setPlus,setLap,setGsJob,setVersion,artwork,routes,onRelated,inCompare,compareFull,onToggleCompare}:{
 card:Card;allCards:Card[];rules:LapRules;lap:number;plus:number;gsJob:string;
 setPlus:(plus:number)=>void;setLap:(lap:number)=>void;setGsJob:(job:string)=>void;setVersion:(card:Card)=>void;
 artwork:ReactNode;routes:ReactNode;onRelated:(id:number)=>void;
 inCompare?:boolean;compareFull?:boolean;onToggleCompare?:()=>void;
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
 const heroClass=chapter4CardClass(baseId);
 const heroMeta=heroClass?.startsWith('c4h_')||heroClass?.startsWith('c5h_')?{
  chapter:heroClass.startsWith('c4h_')?'第四章':'第五章',
  kind:heroClass.endsWith('_mvp')?'英雄 MVP 卡':heroClass.endsWith('_elite')?'英雄精英卡':'英雄小王卡',
  isMvp:heroClass.endsWith('_mvp'),
 }:null;
 const rankLabel=classes.find(row=>row.id===group)?.label;
 const rankShort=group?GS_SHORT_LABELS[group]??rankLabel:rankLabel;
 const stageLabel=raid?versionLabel(card)+(plus?'+'+plus:''):plus?'改⁵+'+plus:CARD_UPGRADE_LABELS[lap-1]??cardLapLabel(!!heroMeta,rules,lap);
 const overflow=hpPenaltyOverflow(card,mult,rules);
 const root=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const target=versionFocus;
  versionFocus=null;
  if(target?.id!==card.id)return;
  const active=(group:string)=>root.current?.querySelector<HTMLButtonElement>('[data-focus-group="'+group+'"] [aria-pressed="true"]');
  const btn=active(target.group)??active('versions');
  btn?.scrollIntoView({block:'nearest',inline:'nearest'});
  btn?.focus({preventScroll:true});
 },[card.id]);
 const pickVersion=(group:string,version:Card)=>{
  if(version.id!==card.id)versionFocus={group,id:version.id};
  setVersion(version);
 };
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
 const displayCardId=!raid&&plus?baseId+(6+plus)*rules.cardStep:cardId(card,rules,lap);
 const multLabel='×'+mult;
 return <article className="card-inspector" ref={root}>
  <div className="detail-hero card-dossier-head">
   {artwork}
   <div className="hero-info">
    <div className="card-dossier-title-row">
     <h2>{title}</h2>
     {onToggleCompare&&<button type="button" className={'chip detail-cmp-btn'+(inCompare?' selected':'')} aria-pressed={!!inCompare} disabled={!inCompare&&!!compareFull} onClick={onToggleCompare}>{inCompare?'✓ 已對比':'+ 對比'}</button>}
    </div>
    <p className="card-dossier-meta">
     <span className="card-slot-pill">{cardSlot(card)}</span>
     <span>{heroMeta?`${heroMeta.chapter}${heroMeta.kind}`:TIER_LABELS[tier]}</span>
     <span aria-hidden="true">·</span>
     <span className="card-meta-id">#{displayCardId}</span>
     <span aria-hidden="true">·</span>
     <span className="card-meta-mult">{multLabel}</span>
    </p>
   </div>
  </div>
  {versions.length>1&&<div className="card-detail-controls card-version-strip" role="group" aria-label="卡片版本" data-focus-group="versions">{versions.map(version=><Chip key={version.id} active={version.id===card.id} onClick={()=>pickVersion('versions',version)}>{versionLabel(version)}</Chip>)}</div>}
  {(!raid||maxPlus>0)&&<div className="card-stepper" role="group" aria-label={raid?'副本合成等級':'選擇改造與合成等級'}>
   <div className="card-stepper-group">
    {raid?<button type="button" className={'card-step-btn'+(!plus?' is-on':'')} aria-pressed={!plus} onClick={()=>setPlus(0)}>未合成</button>
    :CARD_UPGRADE_LABELS.map((label,index)=><button key={label} type="button" className={'card-step-btn'+(!plus&&index+1===lap?' is-on':'')} aria-pressed={!plus&&index+1===lap} onClick={()=>setLap(index+1)}>{label}</button>)}
   </div>
   {maxPlus>0&&<div className="card-stepper-group is-plus">
    {plusLevels(maxPlus).map(level=><button key={level} type="button" className={'card-step-btn'+(plus===level?' is-on':'')} aria-pressed={plus===level} onClick={()=>setPlus(level)}>+{level}</button>)}
   </div>}
  </div>}
  <section className="card-gs-section card-score-overview">
   <div className="card-gs-title">
    <h3>卡片 GS</h3>
    <div className="card-gs-title-val">
     <strong>{score===null?'尚未確認':scoreText(score)}</strong>
     {(score===null||baseId===4988||overflow||baseId===4144&&!raid&&osirisPlusEstimated(plus))&&pending()}
    </div>
   </div>
   <div className="card-class-bars" role="group" aria-label="GS 計算類型">
    {classes.map(row=><button key={row.id} type="button" aria-label={row.label+' '+scoreSpeech(row.score)} aria-pressed={row.id===group} onClick={()=>setGsJob(row.job)}>
     <span className="card-class-lbl">{GS_SHORT_LABELS[row.id]??row.label} GS</span>
     <strong className="card-class-val">{scoreCompact(row.score)}</strong>
    </button>)}
   </div>
   {!group&&<p className="gs-unknown">請重新選擇計算類型。</p>}
   {place>0&&<div className="card-slot-rank">
    <span>同部位 <strong>第 {place}／{peers.length}</strong><small>（{stageLabel}{rankShort?'・'+rankShort:''}）</small></span>
    <span className="card-rank-track" aria-hidden="true"><i style={{left:(peers.length===1?0:(place-1)/(peers.length-1)*100)+'%'}}/></span>
   </div>}
   {raid?<div className="card-raid-score" role="group" aria-label="副本難度 GS 對照" data-focus-group="raid">
    {versions.filter(v=>v.raidVariant).map(version=><button key={version.id} type="button" className="chip" aria-pressed={version.id===card.id} onClick={()=>pickVersion('raid',version)}>
     <span>{versionLabel(version)}</span><strong>{scoreText(scoreFor(version,rules,lap,plus,gsJob))}</strong>
    </button>)}
   </div>:null}
  </section>
  <section className="card-dossier-body">
   <div className="card-dossier-effects">
    <h3 className="card-effects-label">{raid?'副本效果':'效果'}</h3>
    <div className="bonus-list">{cardEffects(card,rules,lap,mult).map((value,index)=><span key={index}>{value}</span>)}{(overflow||raid&&plus>0)&&pending()}</div>
   </div>
   <CardAbilityPanel card={card} lap={lap} baseId={baseId} plus={plus} embedded/>
  </section>
  {raid&&<p className="card-gs-note">{matchesMerc(baseId,'unusable')?'此卡不適用傭兵。':'傭兵身上的副本卡維持 V0.36.0 強化前舊數值。'}</p>}
  {stack.six.includes(baseId)&&<p className="card-gs-note"><a href="?page=events#card-stack">同卡 2 張起可額外加分，查看疊加表與鬼牌爆擊率試算</a></p>}
  {(card.equipSlot==='weapon'||card.equipSlot==='shield')&&<p className="card-gs-note">V0.28.0／V0.28.1：{card.equipSlot==='shield'?`鑲在盾牌上（且不是拿雙手武器）時卡片效果 ×${shieldRules.shield.cardMultiplier}（V0.28.1 由 ×${shieldRules.shieldCardMultiplierBefore} 調整），盾牌戰力 ×${shieldRules.shield.gsMultiplier}`:`鑲在單手武器上時卡片效果 ×${shieldRules.oneHandWithShield.cardMultiplier}（拿不拿盾牌都算），拿盾牌時武器戰力另 ×${shieldRules.oneHandWithShield.gsMultiplier}；雙手武器與左手武器（雙刀）不加成`}。上方 GS 是卡片本身的分數，未含這項加成。</p>}
  {heroMeta&&<div className="card-gs-note card-hero-note">
   <p>{heroMeta.isMvp?'與原卡同時裝備只算較強的那張；主戰場、世界王、PVP 以原卡參數計算。':''}由伺服器擲骰寄到信箱，掉落改造等級以伺服器實發為準；一般卡片回收員不收。</p>
   <p>合成每升 1 階需 {FUSION_RULES.need[tier]} 張同卡同階，最高改⁵＋{plusMax(tier,baseId)}。下方合成數值僅供預覽，若合成師將這張卡列為不可合成，請以遊戲內清單為準。<a href="?page=events#hero-cards">英雄卡規則與倍率</a></p>
  </div>}
  {chapterSets.filter(set=>set.members.includes(baseId)&&(!isRaidCardSet(set.id)||raid)).map(set=>
   <details key={set.id} className="combat-details">
    <summary>套裝【{set.name}】 · {set.tiers.join('／')}{set.pairs?' 對':' 件'}</summary>
    <ChapterSet set={set} cards={new Map(allCards.map(c=>[c.id,c]))} open={onRelated} current={baseId}/>
   </details>)}
  {sets.length>0&&<section className="card-gs-section">
   <h3>王卡套裝</h3>
   {sets.map(set=><details className="combat-details" key={set.sealed}>
    <summary>{set.name}</summary>
    <p>{cardSetEffect(set.sealed,set.sealed===baseId?cardAbilityLevel(raid?7:lap,card.raidDifficulty,plus,raid):lap)}</p>
    <p className="combat-note">同時裝備兩張卡即生效。搭檔卡不限改造等級。</p>
    <button type="button" className="search-more" onClick={()=>onRelated(set.sealed===baseId?set.partner:set.sealed)}>{allCards.find(c=>c.id===(set.sealed===baseId?set.partner:set.sealed))?.name??'查看搭配卡片'}</button>
   </details>)}
  </section>}
  <h3 className="sheet-section card-routes-heading">取得方式</h3>
  {routes}
  {hasUpgradeTable&&<CardUpgradeTable key={card.id} card={card} rules={rules} gsJob={gsJob} lap={lap} plus={plus} isHero={!!heroMeta} levels={upgradeLevels} onLap={setLap} onLevel={setPlus} pending={pending}/>}
  {raid&&raidRank&&<details className="combat-details card-raid-fusion">
   <summary>副本難度升階</summary>
   <RaidDifficultyFusion kind={raidRank}/>
  </details>}
  <details className="combat-details card-source-notes" id={notesId} ref={notes}>
   <summary>資料來源與待確認說明</summary>
   <p>GS 依 HANS 遊戲規則與已核對的樣本試算，尚未與遊戲面板逐張比對。</p>
   {card.fieldProvenance.name==='candidate'&&<p>卡名暫依 HANS 的怪物譯名顯示。卡片原圖待核對。</p>}
   {baseId===4988&&<p>闇●神射手的庇護卡片的倍率與 GS 係數尚未證實，上面的 GS 只是試算；玩家截圖的 GS 是近戰職業的顯示值，遠程職業可能不同。取得方式為玩家回報掉在第四章最後一關，尚未經官方或實測確認。</p>}
   {card.id===4144&&<><p>此卡的復活次數隨週目增加；GS 依官方特殊公式，每提升一週目增加基礎 GS 的 30%。</p><p>玩家實測：改⁵＋1 為 240 GS、＋2 為 330 GS（三系相同）。＋3～＋5 依實測每級＋90 GS 推算為 420／510／600（試算），遊戲內數字不同請回報。</p></>}
   {raid&&<p>副本卡片的 GS 為效果換算分數與該卡專屬保底兩者較高值，不受一般週目選擇影響。</p>}
   {raid&&maxPlus>0&&<p>副本卡＋N 的倍率依副本合成參考規則試算。V0.36.0 強化後的普通副本卡合成 GS 為試算，待遊戲內核對。高難度卡能否合成＋N、倍率是否直接相乘皆尚未確認，不顯示 GS。</p>}
   {(overflow||upgradeLevels.some(level=>level>0&&hpPenaltyOverflow(card,cardPlusMultiplier(card,rules,level),rules)))&&<p>負面效果和正面一樣會被放大（遊戲實測：闇●騎士領主 賽依連卡片 改⁵＋1 的最大 HP −34.6%）。放大後最大 HP 減幅超過 100%，遊戲怎麼顯示、怎麼算 GS 沒有實測，這裡的數字與 GS 僅供參考。</p>}
   {maxPlus>0&&<p>哪一級的數字和遊戲對不上、或你有實測？歡迎回報，感謝。</p>}
  </details>
 </article>;
}

function CardUpgradeTable({card,rules,gsJob,lap,plus,isHero,levels,onLap,onLevel,pending}:{
 card:Card;rules:LapRules;gsJob:string;lap:number;plus:number;isHero:boolean;levels:number[];onLap:(lap:number)=>void;onLevel:(plus:number)=>void;pending:()=>ReactNode;
}){
 const {prices,setPrice}=useFusionPrices();
 const raid=!!card.raidVariant;
 const tier=fusionTier(card);
 const costs=canFuse(card);
 const price=prices[card.id];
 const baseId=card.raidVariant?card.id%rules.cardStep:card.id;
 const cardMaxPlus=plusMax(tier,baseId);
 const rows=costs?Array.from({length:Math.max(levels.length,cardMaxPlus+1)},(_,index)=>index):levels;
 return <section className="card-upgrades">
  <h3 className="sheet-section">{raid?'副本合成':'合成'}</h3>
  {isHero&&costs&&<details className="combat-details card-hero-lap-fusion" open>
   <summary>從改 0 合成到改⁵（每階 {FUSION_RULES.need[tier]} 張）</summary>
   <div className="card-upgrade-scroll" role="region" aria-label="英雄卡改 0 到改 5 合成費用" tabIndex={0}>
    <table className="card-upgrade-table">
     <thead><tr><th>等級</th><th>效果</th><th>GS</th><th>累計改 0 張數</th><th>累計手續費</th></tr></thead>
     <tbody>{HERO_LAP_LABELS.map((label,index)=>{
      const targetLap=index+1;
      const mult=cardMultiplier(card,rules,targetLap);
      const gs=scoreFor(card,rules,targetLap,0,gsJob);
      const cost=lapFusionCost(targetLap,tier);
      const active=!plus&&lap===targetLap;
      return <tr key={targetLap} className={'plus-row'+(active?' is-active':'')}>
       <th scope="row"><button type="button" className="chip" aria-pressed={active} onClick={()=>onLap(targetLap)}>{label}</button></th>
       <td>{cardEffects(card,rules,targetLap,mult).join(' · ')}{(hpPenaltyOverflow(card,mult,rules)||gs===null)&&pending()}</td>
       <td>{scoreText(gs)}</td>
       <td>{cost.cards.toLocaleString('zh-TW')}</td>
       <td>{cost.fee?formatFee(cost.fee):'—'}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>
  </details>}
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
     const cost=costs&&level<=cardMaxPlus?levelCost(level,tier,baseId):null;
     const label=level?'＋'+level:raid?'副本':'改⁵';
     const rowActive=level===0&&!raid?plus===0&&lap===rules.max:plus===level;
     return <tr key={level} className={'plus-row'+(rowActive?' is-active':'')}>
      <th scope="row">{preview?<button type="button" className="chip" aria-pressed={rowActive} onClick={()=>onLevel(level)}>{label}</button>:label}</th>
      <td>{preview?cardEffects(card,rules,rules.max,mult).join(' · '):'—'}{preview&&(hpPenaltyOverflow(card,mult,rules)||gs===null)&&pending()}</td><td>{scoreText(gs)}{card.id===4144&&preview&&osirisPlusEstimated(level)&&<PendingBadge/>}</td>
      {costs&&<><td>{cost?.cards??'—'}</td><td>{cost?formatFee(cost.fee):'—'}</td>{price>0&&<td>{cost?formatFee(cost.cards*price+cost.fee):'—'}</td>}</>}
     </tr>;
    })}</tbody>
   </table>
  </div>
  {costs&&feeMultiplier(tier)!==1&&<p className="card-upgrade-note">手續費已套用卡片合成師的{TIER_LABELS[tier]}卡倍率 ×{feeMultiplier(tier)}（原價見<a href="?page=combat&fusion=1#newsys">遊戲機制「卡片合成師」</a>）。{feeMultiplierPending(tier)&&<><PendingBadge/> 此為參考倍率，尚未在遊戲內實測核對。</>}</p>}
 </section>;
}

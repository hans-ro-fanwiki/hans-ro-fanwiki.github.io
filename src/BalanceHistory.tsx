import {useEffect,useState} from 'react';
import {RANK_LABELS} from './skills';
import {Pills} from './TopicCards';
import {JobGlyph} from './JobGlyph';
import {BOOST_MODES,boostLevel,boostPeaks,parseBoost} from './boost-values';
import './balance.css';

interface SkillChange {
 id:string;
 name:string;
 values:{cooldown?:[number,number];baseDamage?:[number,number]};
 reviewed?:boolean;
}
interface AdvancedSignature {
 transcendentName:string;
 rebirthRequired:number;
 skills:{id:string;name:string;raid:number;expedition:number}[];
}
interface SuperNoviceGrowth {
 hpByStage:number[];
 stageThresholds:number[];
 extraSlotAtStage3:number;
 firstJobActiveUpgradeDmg:number;
 growthMultipliers:number[];
 growthBlendLevels:[number,number][];
 soulBonusPerFirstJob:number;
 soulMaxJobs:number;
 breakthroughBonusPerFirstJob:number;
 jobCap:number;
}
interface BoostRow {
 skills:{id:string|null;name:string}[];
 field:string;
 boundless?:string;
 raid:string;
 worldBoss:string;
 effects:string[];
}
interface BalanceJob {
 id:string;
 name:string;
 rank:number;
 skillIds:string[];
 damage?:[number,number];
 bossSkills?:{id:string;name:string;multiplier:number}[];
 layers?:JobLayers;
 expeditionBalance?:{expedition:[number,number];raid:number};
 advancedSignature?:AdvancedSignature;
 superNoviceGrowth?:SuperNoviceGrowth;
 boost?:{summary:string;extra?:string;rows:BoostRow[]};
}
interface LayerSource {id:string;name:string;raid:number;solo:number;basic:boolean}
interface JobLayers {
 raid:[number,number];
 solo:[number,number];
 sources:LayerSource[];
 gunBasic?:number;
 pending?:string;
}
interface Family {
 id:string;
 name:string;
 jobs:BalanceJob[];
}
export interface Release {
 version:string;
 date:string;
 title:string;
 notes:string[];
 snapshots?:[string,string];
 pending?:string[];
 balancePending?:string;
 changes:SkillChange[];
 families:Family[];
}
export interface History {checkedAt:string;releases:Release[]}

function change(values:[number,number]|undefined,unit='') {
 return values ? values.join(' → ')+unit : '—';
}

function JobLabel({job}:{job:BalanceJob}) {
 return <span className="balance-job-label">
  <b>{job.name}</b>
  <small>{RANK_LABELS[job.rank]}</small>
  {job.damage&&<span className="balance-multiplier">整體傷害 ×{job.damage[0]} → ×{job.damage[1]}</span>}
 </span>;
}


const fixed=(value:number)=>'×'+Number(value.toFixed(2));
function Pair({label,values}:{label:string;values:[number,number]}) {
 const same=values[0]===values[1];
 return <span className={'balance-pair'+(same?' is-same':'')}>
  {label} {fixed(values[0])} → <em>{fixed(values[1])}</em>{same&&'（不變）'}
 </span>;
}

function LayerList({jobs}:{jobs:BalanceJob[]}) {
 const rows=jobs.filter(job=>job.layers);
 if(!rows.length)return null;
 return <>
  <p className="balance-layers-help">全域倍數為更新前 → 更新後，另有逐來源倍數與首領／菁英倍率相乘；點開職業看各來源。客戶端資料，非公告數字。</p>
  <div className="balance-layers" role="list" aria-label="職業倍率（客戶端資料）">
   {rows.map(job=>{
    const layers=job.layers!;
    return <details className="balance-layer" key={job.id} role="listitem">
     <summary>
      <span><b>{job.name}</b><small>{RANK_LABELS[job.rank]}</small>{layers.pending&&<> <span className="pending-badge">待驗證</span></>}</span>
      <Pair label="副本" values={layers.raid}/>
      <Pair label="單人" values={layers.solo}/>
     </summary>
     <div className="balance-layer-body">
      {layers.pending&&<p className="pending-note"><strong>待驗證</strong>{layers.pending}</p>}
      {layers.gunBasic&&<p className="balance-source">槍械普攻另乘 {fixed(layers.gunBasic)}（副本與單人皆適用）。</p>}
      {!!layers.sources.length&&<table className="balance-sources" aria-label={job.name+'逐來源倍率'}>
       <thead><tr><th scope="col">來源</th><th scope="col">副本</th><th scope="col">單人</th></tr></thead>
       <tbody>{layers.sources.map(source=><tr key={source.id}>
        <th scope="row">{source.basic?source.name:<a href={'?'+new URLSearchParams({page:'skills',sj:job.id,sk:source.id})}>{source.name}</a>}</th>
        <td>{fixed(source.raid)}</td><td>{fixed(source.solo)}</td>
       </tr>)}</tbody>
      </table>}
      {!layers.sources.length&&!layers.gunBasic&&<p className="balance-source">只有全域倍數變動，沒有逐來源倍率。</p>}
     </div>
    </details>;
   })}
  </div>
 </>;
}

const MANY_SKILLS=8;
function BoostSkills({skills}:{skills:BoostRow['skills']}) {
 const list=skills.map((skill,index)=><span key={skill.id??skill.name}>{index>0&&'、'}{skill.id?<a href={'?'+new URLSearchParams({page:'skills',sk:skill.id})}>{skill.name}</a>:skill.name}</span>);
 if(skills.length<=MANY_SKILLS)return <h4>{list}</h4>;
 return <details className="boost-skills"><summary><h4>{skills.slice(0,3).map(skill=>skill.name).join('、')} 等 {skills.length} 招</h4></summary><p>{list}</p></details>;
}

/** 短效果用膠囊，長句維持條列，避免膠囊裡塞整段文字。 */
function BoostEffects({effects}:{effects:string[]}) {
 const short=effects.filter(text=>text.length<=16),long=effects.filter(text=>text.length>16);
 return <>
  {short.length>0&&<Pills items={short}/>}
  {long.length>0&&<ul className="boost-effects">{long.map(text=><li key={text}>{text}</li>)}</ul>}
 </>;
}

function BoostList({jobs}:{jobs:BalanceJob[]}) {
 const rows=jobs.filter(job=>job.boost);
 if(!rows.length)return null;
 return <>
  <details className="boost-help">
   <summary><span>倍率怎麼看</span><span className="boost-legend" aria-hidden="true"><i className="boost-low">1.5 倍以下</i><i className="boost-mid">1.5 倍起</i><i className="boost-high">2.5 倍起</i></span></summary>
   <ul>
    <li>職業卡片上的數字，是該模式裡單一技能最高能拿到的倍率，不是全部技能都有。</li>
    <li>只有一個倍率的，一直都有效。「×1.5～2」表示平時 ×1.5，達成該職業的條件時最高 ×2。</li>
    <li>標「已算進倍率」的效果不用再乘一次。「首領」包含菁英怪。</li>
   </ul>
  </details>
  <div className="balance-layers" role="list" aria-label="職業技能增幅">
   {rows.map(job=><div role="listitem" key={job.id}><details className="balance-layer balance-boost">
    <summary>
     <span><b>{job.name}</b><small>{RANK_LABELS[job.rank]}</small></span>
     <span className="balance-boost-summary">{job.boost!.summary}</span>
     {job.boost!.rows.length>0&&<span className="boost-peaks">{boostPeaks(job.boost!.rows).map(({label,max})=><span className={'boost-'+boostLevel(max)} key={label}><small>{label}</small> <b>{max>1?'最高 ×'+max:'不加成'}</b></span>)}</span>}
    </summary>
    <div className="balance-layer-body">
     {job.boost!.extra&&<p className="balance-source">{job.boost!.extra}。</p>}
     {job.boost!.rows.map((row,i)=><section className="balance-boost-row" key={i}>
      <BoostSkills skills={row.skills}/>
      <dl>{BOOST_MODES.map(([key,label])=>row[key]&&<div key={key}><dt>{label}</dt><dd>{parseBoost(row[key]!).map(value=><span className={'boost-'+boostLevel(value.max)} key={value.target}>{value.target&&<small>{value.target} </small>}{value.text}</span>)}</dd></div>)}</dl>
      <BoostEffects effects={row.effects}/>
     </section>)}
     {!job.boost!.rows.length&&<p className="balance-source">沒有固定倍率，增幅就是上面這個效果。</p>}
    </div>
   </details></div>)}
  </div>
  <p className="balance-source">英雄關與每日個人王同第一～五章；沒列「無際」表示倍率和第一～五章相同。試煉洞窟、無限之塔、公會王、對戰、公會戰與主戰場不加成。刺客系（盜賊、刺客、十字斬首者）沒有增幅。</p>
  <p className="balance-source">數值取自用戶端，伺服器可調整；已有進階三轉招牌增幅的技能，會扣掉重疊的部分。</p>
 </>;
}

function ExpeditionBalance({family}:{family:Family}) {
 const rows=family.jobs.filter(job=>job.expeditionBalance);
 if(!rows.length)return null;
 return <>
  <p className="balance-layers-help">相對增幅 =（新版倍率 ÷ 舊版倍率 − 1）× 100%。</p>
  <table className="balance-table balance-expedition-table" aria-label={family.name+'遠征與團本倍率'}>
   <thead><tr><th scope="col">職業</th><th scope="col">一般遠征</th><th scope="col">相對增幅</th><th scope="col">團本</th></tr></thead>
   <tbody>{rows.map(job=>{
    const {expedition:[before,after],raid}=job.expeditionBalance!;
    return <tr key={job.id}>
     <th scope="row">{job.name}<small>{RANK_LABELS[job.rank]}</small></th>
     <td>{fixed(before)} → {fixed(after)}</td>
     <td>+{((after/before-1)*100).toFixed(1)}%</td>
     <td>{fixed(raid)}<small>沿用原值</small></td>
    </tr>;
   })}</tbody>
  </table>
 </>;
}

export function formatReleaseLabel(version:string):string {
 return /^\d{4}-\d{2}-\d{2}/.test(version) ? `${version} 更新` : `V${version}`;
}

function AdvancedSignatureSection({family}:{family:Family}) {
 const advJobs=family.jobs.filter(job=>job.advancedSignature);
 const snJob=family.jobs.find(job=>job.superNoviceGrowth);
 if(!advJobs.length&&!snJob)return null;
 return <>
  {!!advJobs.length&&<>
   <p className="balance-layers-help">進階三轉招牌技能增幅：三轉角色轉生 {advJobs[0].advancedSignature!.rebirthRequired} 次以上生效，非 PvP 模式適用（十字斬首者無招牌增幅項目）。</p>
   <table className="balance-table balance-expedition-table" aria-label={family.name+'進階三轉招牌技能增幅'}>
    <thead><tr><th scope="col">三轉職業</th><th scope="col">招牌技能</th><th scope="col">一般遠征</th><th scope="col">團本</th></tr></thead>
    <tbody>{advJobs.flatMap(job=>job.advancedSignature!.skills.map((skill,index)=><tr key={job.id+'-'+skill.id}>
     {index===0&&<th scope={job.advancedSignature!.skills.length>1?'rowgroup':'row'} rowSpan={job.advancedSignature!.skills.length}>{job.name}<small>{job.advancedSignature!.transcendentName}</small></th>}
     <td><a href={'?'+new URLSearchParams({page:'skills',sj:job.id,sk:skill.id})}>{skill.name}</a></td>
     <td>{fixed(skill.expedition)}</td>
     <td>{fixed(skill.raid)}</td>
    </tr>))}</tbody>
   </table>
  </>}
  {snJob&&(()=>{
   const sn=snJob.superNoviceGrowth!;
   return <section className="balance-boss-job">
    <h3>超級初心者階段成長倍率</h3>
    <p className="balance-layers-help">依 Base Lv 分段成長（轉生 ≥ 1 視同 Lv 99），區間內採對數平滑插值；另依身上攜帶的不同一轉職業技能種類數疊加全傷。</p>
    <table className="balance-table" aria-label="超級初心者成長規則">
     <thead><tr><th scope="col">項目</th><th scope="col">數值</th></tr></thead>
     <tbody>
      <tr><th scope="row">Base Lv ≤ {sn.growthBlendLevels[0][0]}</th><td>×{sn.growthMultipliers[0]}</td></tr>
      <tr><th scope="row">Base Lv {sn.growthBlendLevels[0][1]}～{sn.growthBlendLevels[1][0]}</th><td>×{sn.growthMultipliers[1]}（{sn.growthBlendLevels[0][0]}–{sn.growthBlendLevels[0][1]} 對數插值）</td></tr>
      <tr><th scope="row">Base Lv ≥ {sn.growthBlendLevels[1][1]}</th><td>×{sn.growthMultipliers[2]}（{sn.growthBlendLevels[1][0]}–{sn.growthBlendLevels[1][1]} 對數插值）</td></tr>
      <tr><th scope="row">多職業技能加成</th><td>每多 1 種不同一轉職業技能全傷害 +{Math.round(sn.soulBonusPerFirstJob*100)}%（最多 {sn.soulMaxJobs} 種 +{Math.round(sn.soulBonusPerFirstJob*sn.soulMaxJobs*100)}%）；破格一擊每種 +{Math.round(sn.breakthroughBonusPerFirstJob*100)}%</td></tr>
      <tr><th scope="row">基礎 HP／技能格</th><td>階段一（Lv &lt;{sn.stageThresholds[0]}）HP {sn.hpByStage[0]}、階段二（Lv {sn.stageThresholds[0]}–{sn.stageThresholds[1]-1}）HP {sn.hpByStage[1]}、階段三（Lv ≥{sn.stageThresholds[1]}）HP {sn.hpByStage[2]} 且非 PvP 多 +{sn.extraSlotAtStage3} 技能格</td></tr>
      <tr><th scope="row">一轉技能升級限制</th><td>一轉主動升級固定 +{Math.round(sn.firstJobActiveUpgradeDmg*100)}% 傷害；一轉被動鎖定不升級；Job 上限 {sn.jobCap}</td></tr>
     </tbody>
    </table>
   </section>;
  })()}
 </>;
}

function FamilyChanges({family,skills}:{family:Family;skills:SkillChange[]}) {
 const modifiers=family.jobs.filter(job=>job.damage);
 const owners=new Map<string,BalanceJob[]>();
 for(const job of family.jobs)for(const id of job.skillIds){
  const current=owners.get(id)??[];
  owners.set(id,[...current,job]);
 }
 return <>
  <BoostList jobs={family.jobs}/>
  <AdvancedSignatureSection family={family}/>
  <ExpeditionBalance family={family}/>
  <LayerList jobs={family.jobs}/>
  {!!modifiers.length&&<ul className="balance-modifiers" aria-label={family.name+"職業傷害"}>
   {modifiers.map(job=><li key={job.id}><JobLabel job={job}/></li>)}
  </ul>}
  {family.jobs.filter(job=>job.bossSkills?.length).map(job=><section key={job.id} className="balance-boss-job">
   <h3>{job.name} · 首領／菁英</h3>
   <table className="balance-table balance-boss-table" aria-label={job.name+'首領及菁英倍率'}>
    <thead><tr><th scope="col">技能</th><th scope="col">更新前</th><th scope="col">更新後</th></tr></thead>
    <tbody>{job.bossSkills!.map(skill=><tr key={skill.id}><th scope="row"><a href={'?'+new URLSearchParams({page:'skills',sj:job.id,sk:skill.id})}>{skill.name}</a></th><td>×1</td><td>×{skill.multiplier}</td></tr>)}</tbody>
   </table>
  </section>)}
  {!!owners.size&&<table className="balance-table" aria-label={family.name+"技能變動"}>
   <thead><tr><th scope="col">技能</th><th scope="col">基礎冷卻</th><th scope="col">基礎傷害</th></tr></thead>
   <tbody>{skills.filter(skill=>owners.has(skill.id)).map(skill=>{
    const jobs=owners.get(skill.id)!;
    const href="?"+new URLSearchParams({page:"skills",sj:jobs[0].id,sk:skill.id});
    return <tr key={skill.id}>
     <th scope="row"><a href={href}>{skill.name}</a><small>{jobs.map(job=>job.name).join("、")}</small></th>
     <td>{change(skill.values.cooldown," 秒")}</td>
     <td>{change(skill.values.baseDamage)}{skill.reviewed&&<small>客戶端靜態解析</small>}</td>
    </tr>;
   })}</tbody>
  </table>}
 </>;
}

export function useBalanceHistory() {
 const [history,setHistory]=useState<History|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(import.meta.env.BASE_URL+'data/balance.json?view=families',{cache:'no-cache',signal:controller.signal})
   .then(response=>{
    if(!response.ok)throw Error('Balance history HTTP '+response.status);
    return response.json() as Promise<History>;
   })
   .then(setHistory)
   .catch(()=>{if(!controller.signal.aborted)setError(true)});
  return ()=>controller.abort();
 },[]);
 return {history,error};
}

export function BalanceHistory() {
 const {history,error}=useBalanceHistory();
 const [version,setVersion]=useState(()=>new URLSearchParams(location.search).get('v')||'');
 useEffect(()=>{
  const sync=()=>setVersion(new URLSearchParams(location.search).get('v')||'');
  window.addEventListener('popstate',sync);
  return ()=>window.removeEventListener('popstate',sync);
 },[]);
 const [familyId,setFamilyId]=useState('');
 if(error)return <p className="empty-state">平衡紀錄載入失敗，請重新整理。</p>;
 if(!history)return <p role="status">載入平衡紀錄…</p>;
 const releases=history.releases.filter(entry=>(entry.families?.length??0)>0||entry.changes.length>0||!!entry.balancePending);
 const release=releases.find(entry=>entry.version===version)??releases[0];
 if(!release)return <p className="empty-state">目前沒有平衡紀錄。</p>;
 const families=release.families??[];
 const family=families.find(entry=>entry.id===familyId)??families[0];
 return <div className="balance-history">
  <label className="balance-version">
   <span>更新版本</span>
   <select value={release.version} onChange={event=>{
    const next=event.target.value;
    setVersion(next);
    const url=new URL(location.href);
    url.searchParams.set('v',next);
    window.history.replaceState(window.history.state,'',url);
   }}>
    {releases.map(entry=><option key={entry.version} value={entry.version}>
     {entry.date.slice(5).replace('-','/')} · {formatReleaseLabel(entry.version)} {entry.title}
    </option>)}
   </select>
  </label>
  {!!release.pending?.length&&<aside className="pending-note balance-pending" aria-label="待驗證項目">
   <strong>待驗證</strong>
   <ul>{release.pending.map(item=><li key={item}>{item}</li>)}</ul>
  </aside>}
  {release.balancePending&&!families.length&&(()=>{const last=releases.find(entry=>(entry.families?.length??0)>0&&entry.date<=release.date&&entry.version!==release.version);return <aside className="pending-note balance-pending" aria-label="本版職業倍率">
   <strong>本版職業倍率待驗證</strong>
   <p>{release.balancePending}</p>
   {last&&<p>這版還沒有各職業數值；最近一次有數值的是 <a href={'?page=balance&v='+encodeURIComponent(last.version)} onClick={event=>{event.preventDefault();setVersion(last.version);const url=new URL(location.href);url.searchParams.set('v',last.version);window.history.replaceState(window.history.state,'',url);}}>{formatReleaseLabel(last.version)} {last.title}</a>（這次調整前）。</p>}
  </aside>;})()}
  {family&&<section className="balance-family-panel" aria-label="職業系變動">
   <div className="balance-picker" role="group" aria-label="選擇職業系">
    {families.map(entry=><button key={entry.id} type="button" aria-pressed={family.id===entry.id}
     onClick={()=>setFamilyId(entry.id)}><JobGlyph name={entry.name}/><span>{entry.name}</span></button>)}
   </div>
   <FamilyChanges family={family} skills={release.changes}/>
   {family.jobs.some(job=>job.bossSkills?.length)&&<p className="balance-source">此倍率只套用該職業對首領或菁英怪造成的指定技能來源傷害；一般怪不變，並非治療量或最終 DPS 倍率。</p>}
   {family.jobs.some(job=>job.skillIds.length>0)&&
    <p className="balance-source">數值為更新前 → 更新後。實戰傷害另受角色屬性、天賦與整體傷害倍率影響。</p>}
  </section>}
  <p className="balance-source">這裡只放職業倍率與技能數值的變動。各版本的完整遊戲公告在 <a href="?page=notes">頂部「公告」</a>。</p>
 </div>;
}

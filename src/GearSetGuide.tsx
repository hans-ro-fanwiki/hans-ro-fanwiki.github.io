import {Fragment,useEffect,useMemo,useRef,useState} from 'react';
import {Shield} from 'lucide-react';
import type {Equipment,ImageEvidence} from './types';
import {Pills,type Pill} from './TopicCards';
import {filterSets,hellSetCap,isHellSet,setBonusLines,slotLabels,summarizeSetBonuses,tierLabel,tiers,type GearSet} from './gear-sets';

const boundlessSets=filterSets().filter(set=>'boundless' in set&&set.boundless);
const sandRule='每件皆須為「T10・第五章」精良品或第五章英雄模式的「T10・英雄」裝備';

const HELL_USE:Record<string,string>={hell_crimson:'物理',hell_abyss:'魔法',hell_dragon:'生存'};

function HellAcquisition({set}:{set:GearSet}){
 return <>
  <ul className="gear-set-get" aria-label={set.name+'取得方式'}>
   {set.get.map(line=>{const at=line.indexOf('：');return <li key={line}><strong>{line.slice(0,at)}</strong>：{line.slice(at+1)}</li>;})}
  </ul>
  <p className="gear-hint">適合{HELL_USE[set.id]}，全職業可穿。拿去兌換的部件要放在自己的背包：穿著中、上鎖、綁定、放倉庫或傭兵穿著的都不行，也不能精煉、升星、鍛造、插卡、刻印、打孔或洗鍊過。換到的品質以交出的 3 件中最低的為準。</p>
 </>;
}

function Acquisition({set}:{set:GearSet}){
 if(isHellSet(set))return <HellAcquisition set={set}/>;
 const lines=set.get.length?set.get.filter(line=>!line.startsWith('機率：')):set.source.split('；');
 return <>
  <ul className="gear-set-get" aria-label={set.name+'取得方式'}>
   {set.needT11&&!('boundless' in set&&set.boundless)?<>
    <li><strong>{sandRule}</strong>，依公告，英雄模式每日保底也算（計件方式待遊戲內核對）。</li>
    <li>第五章首領掉落，可於拍賣所或擺攤交易。
     <ul>
      <li>人面獅身像（法老王、安畢斯）掉人面獅身帽、中東衣</li>
      <li>螞蟻地獄（蟻后、狂暴蟻后）掉沙巴赫披風、國王戒指</li>
      <li>索格拉特沙漠（傘蜥王）掉強化長靴</li>
     </ul>
    </li>
   </>:lines.map(line=>{
    if(line.startsWith('兌換：'))return <li key={line}>遠征副本管理員兌換 T{set.tier} 自選箱（刻印數見下方規則）</li>;
    const text=line.replace('擲骰','擲骰（每件 6%，2 套隨機）');
    return <li key={line}>{text.split(/(只有[^、；）]+會掉|舊格拉斯特海姆掉的是 T9，不算|3 周目以上)/).map((part,i)=>i%2?<strong key={i}>{part}</strong>:part)}</li>;
   })}
  </ul>
  {'boundless' in set&&set.boundless&&<p className="gear-hint">每件皆須為「・T10・無際」精良品（一般 T10 與「T10・第五章」不計件）。<a href="?page=stages&ch=60#boundless-summary">無際篇章五區速查</a></p>}
  {set.tier===8&&<p className="gear-hint">其他 T8 關卡、試煉洞窟、副本擲骰與節慶抽獎也有機會取得，詳見下方規則。</p>}
 </>;
}

function SetRules(){
 return <details className="combat-details">
  <summary>套裝規則與兌換</summary>
  <p><strong>高階向下相容</strong>　T9 可計入 T8 套裝，T10 可計入 T9 套裝。<strong>T9（含地獄難度）不可計入 T10 套裝。</strong></p>
  <p><strong>沙之王朝</strong>　{sandRule}（英雄裝計件方式待遊戲內核對）。</p>
  <p><strong>無際篇章</strong>　{boundlessSets.map(set=>set.name).join('、')}（{boundlessSets.length} 套）每件皆須為「・T10・無際」精良品。</p>
  <p><strong>地獄套裝</strong>　只有地獄Ⅴ首領掉落或兌換來的部件才算，外觀相同的其他裝備不算。三套可以混穿，各自計件，但合計最多到：{hellSetCap.join('、')}。在對戰、公會戰、主戰場與世界王，百分比加成減半（能力值不減）。</p>
  <p><strong>計件與難度</strong>　同一格的替代裝備只計 1 件。副本難度不影響計件，也不會乘算套裝加成。各階效果累加，摘要中的「頭目」包含菁英。</p>
  <p><strong>遠征刻印兌換與 T8 隨機取得</strong>　遠征副本管理員的自選箱所需刻印為 T8 90 枚、T9 120 枚、T10 180 枚（待遊戲內核對）。</p>
  <table className="gear-rates">
   <caption>每件 T8 裝備轉為套裝部件的機率</caption>
   <thead><tr><th>來源</th><th>一般</th><th>首領</th></tr></thead>
   <tbody>
    <tr><td>第一章 6 週目（含聖誕節、龍之城）</td><td>0.4%</td><td>3%</td></tr>
    <tr><td>第二章指定關卡 3 週目以上</td><td>1%</td><td>5%</td></tr>
    <tr><td>試煉洞窟 T8 場次</td><td>1%</td><td>5%</td></tr>
    <tr><td>尼德霍格之巢／驚駭森靈之巢擲骰</td><td colSpan={2}>6%</td></tr>
    <tr><td>節慶抽獎</td><td colSpan={2}>3%</td></tr>
   </tbody>
  </table>
  <p>首領限定部位只從首領掉落轉出。第二章每關隨機 2 套，尼芙菲姆為冥府／月詠，格拉斯海姆為魔宴／夜之貴族，深淵湖為炎魔／獵魔人。其餘來源隨機 7 套。</p>
 </details>;
}

function PieceIcon({src}:{src?:string|null}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 return <span className="gear-piece-icon" aria-hidden="true">{src&&!failed?<img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<Shield size={16}/>}</span>;
}
const bonusPills=(set:GearSet):Pill[]=>summarizeSetBonuses(set.bonuses).split('・').map(text=>/^(傷害|頭目) /.test(text)?['good',text] as const:text);

const VALID_SET_TIERS=new Set<string>(tiers.map(([value])=>value));
function readSetUrl(){
 if(typeof location==='undefined')return {q:'',tier:'all'};
 const p=new URLSearchParams(location.search);
 const t=p.get('st')||'all';
 return {q:p.get('sq')||'',tier:VALID_SET_TIERS.has(t)?t:'all'};
}

export function GearSetGuide({target,items,imageUrl,openDetail}:{target?:string|null;items?:readonly Equipment[];imageUrl:(icon:ImageEvidence|null|undefined)=>string|null;openDetail?:(kind:'item'|'card'|'monster'|'stage',id:string|number)=>void}){
 const icons=useMemo(()=>new Map((items??[]).map(item=>[item.id,imageUrl(item.icon)])),[items,imageUrl]);
 const [query,setQuery]=useState(()=>readSetUrl().q);
 const [tier,setTier]=useState(()=>readSetUrl().tier);
 const syncUrl=(nextQ:string,nextTier:string)=>{
  if(typeof location==='undefined')return;
  const u=new URL(location.href);
  if(nextQ.trim())u.searchParams.set('sq',nextQ.trim());else u.searchParams.delete('sq');
  if(nextTier!=='all')u.searchParams.set('st',nextTier);else u.searchParams.delete('st');
  const nextHref=u.pathname+(u.searchParams.size?'?'+u.searchParams.toString():'')+u.hash;
  if(nextHref!==location.pathname+location.search+location.hash)history.replaceState(history.state,'',nextHref);
 };
 useEffect(()=>{
  const onPop=()=>{const s=readSetUrl();setQuery(s.q);setTier(s.tier);};
  window.addEventListener('popstate',onPop);
  return ()=>window.removeEventListener('popstate',onPop);
 },[]);
 const shown=filterSets(query,tier);
 const selected=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const card=selected.current;
  if(!card)return;
  card.open=true;
  const frame=requestAnimationFrame(()=>card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
  return ()=>cancelAnimationFrame(frame);
 },[target]);
 return <div className="combat-guide gear-guide">
  <div className="gear-set-tools">
   <input type="search" aria-label="搜尋套裝或裝備名稱" placeholder="套裝或裝備名稱" value={query} onChange={event=>{const v=event.target.value;setQuery(v);syncUrl(v,tier);}}/>
   <div className="gear-filters" role="group" aria-label="套裝 Tier">
    {tiers.map(([value,label])=><button type="button" key={value} className={'chip'+(tier===value?' selected':'')} aria-pressed={tier===value} onClick={()=>{setTier(value);syncUrl(query,value);}}>{label}</button>)}
    <span className="gear-set-count" role="status">共 {shown.length} 套</span>
   </div>
  </div>
  {!shown.length&&<div className="empty-inline"><p>沒有符合的套裝。</p><button type="button" className="search-more" onClick={()=>{setQuery('');setTier('all');syncUrl('','all');}}>清除搜尋與篩選</button></div>}
  <div className="gear-set-list">
   {shown.map(set=><details className="combat-details gear-set" key={set.id} id={'gear-set-'+set.id} ref={target===set.id?selected:null}>
    <summary>
     <span className="gear-title">{set.name}<span className="gear-pill">{tierLabel(set)}</span><span>{set.pieces.length} 件</span></span>
     <span className="gear-pieces-row">{set.pieces.map(options=><PieceIcon key={options[0].id} src={icons.get(options[0].id)}/>)}</span>
     <span className="gear-total"><span className="gear-total-label">滿件</span> <Pills items={bonusPills(set)}/></span>
    </summary>
    <h3>套裝效果</h3>
    <dl className="gear-set-bonuses">
     {setBonusLines(set).map((row,i)=><div key={row.pieces+'-'+i}><dt className="gear-pill">{row.pieces} 件</dt><dd>{row.text}</dd></div>)}
    </dl>
    <h3>套裝部件</h3>
    <ul className="gear-set-pieces" aria-label={set.name+'成員'}>
     {set.pieces.map(options=><li key={options[0].id}>
      <PieceIcon src={icons.get(options[0].id)}/>
      <span className="gear-pill">{slotLabels[options[0].slot]}</span>
      <div>{options.map((item,i)=><Fragment key={item.id}>{i>0&&'／'}<a href={'?page=items&detail=item:'+item.id} onClick={event=>{if(!openDetail||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;event.preventDefault();openDetail('item',item.id);}}>{item.name}</a></Fragment>)}
       {options.length>1&&<strong className="gear-hint">同部位任選一件即可，不重複計件</strong>}
      </div>
     </li>)}
    </ul>
    <h3>取得方式</h3>
    <Acquisition set={set}/>
   </details>)}
  </div>
  <a className="gear-hint" href="?page=combat&codex=1#newsys">淬鍊登錄可獲全帳號永久加成 → 套裝圖鑑</a>
  <SetRules/>
 </div>;
}

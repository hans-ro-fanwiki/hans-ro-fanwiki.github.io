import {useState} from 'react';
import {Check,Search,SlidersHorizontal,X} from 'lucide-react';
import {ATTRIBUTE_GROUPS} from '../search';
import {abilityTags,abilityTriggers} from '../card-abilities';
import {CARD_SOURCES} from '../card-sources';
import type {CardSource} from '../card-sources';
import {CARD_VERSIONS,NORMAL_KIND_VERSIONS,RAID_KIND_VERSIONS,cardKind,raidChoice,raidChoicePatch,defaultCardQuick,writeVersions} from '../card-quick-filters';
import type {CardQuickFilters,CardRank,CardVersion} from '../card-quick-filters';
import {RAID_DIFFICULTIES} from '../raid-difficulties';
import type {LapRules} from '../types';
import {CARD_SLOTS,CatalogSelect,Chip,GsClassPicker} from './controls';

function CardKindFilter({filters,onChange}:{filters:CardQuickFilters;onChange:(patch:Partial<CardQuickFilters>)=>void}){
 const kind=cardKind(filters);
 const kinds:ReadonlyArray<readonly [string,string,Partial<CardQuickFilters>]>=[['all','全部',{cardVersions:CARD_VERSIONS,raidDifficulty:'all'}],['normal','一般卡',{cardVersions:NORMAL_KIND_VERSIONS,raidDifficulty:'all'}],['raid','副本卡',{cardVersions:RAID_KIND_VERSIONS,raidDifficulty:'all'}]];
 return <div className="card-kind-filter">
  <div className="segment card-kind-tabs" role="group" aria-label="卡片種類">{kinds.map(([id,label,patch])=><button key={id} type="button" className={kind===id?'on':''} aria-pressed={kind===id} onClick={()=>onChange(patch)}>{label}</button>)}</div>
  {kind==='raid'&&<CatalogSelect label="副本難度" value={raidChoice(filters)} options={[['all','全部難度'],['0',RAID_DIFFICULTIES[0].name],['hard','高難度（全部）'],...RAID_DIFFICULTIES.filter(d=>d.id>0).map(d=>[String(d.id),d.name] as const)]} onChange={choice=>onChange(raidChoicePatch(choice))}/>}
 </div>;
}
export function MissingDataPanel({reportHref}:{reportHref:string}){
 const gaps:ReadonlyArray<readonly [string,string]>=[
  ['俄塞里斯卡片 改⁵＋3～＋5 的 GS','只有改⁵＋1（240 GS）與＋2（330 GS）有玩家實測。'],
  ['副本卡＋1～＋5 的遊戲實測','普通副本卡的 GS 為試算，只核對過一例；惡夢以上能否合成＋N 未證實。'],
  ['扣血卡高等級（如闇●騎士領主 賽依連卡片 改⁵＋5）','最大 HP 減幅放大後超過 100%，遊戲怎麼顯示、怎麼算 GS 還不清楚。'],
  ['卡片 GS 換算','屬試算，尚未和遊戲面板逐張比對。'],
 ];
 return <details className="missing-panel">
  <summary><span className="missing-title">資料缺口，歡迎補充</span><span className="missing-count">{gaps.length} 項</span></summary>
  <ul className="missing-items">{gaps.map(([title,note])=><li key={title}><strong>{title}</strong><span>{note}</span></li>)}</ul>
  <p className="missing-help">手上有遊戲內截圖（卡片詳情的 GS 那一行最有用）或實測數字嗎？按「回報資料」告訴我們，也可以到社群或 Discord 找「大M」。感謝大家一起把資料補齊。</p>
  <a className="missing-report" href={reportHref} target="_blank" rel="noopener noreferrer">回報資料</a>
 </details>;
}
function CardQuickPanel({filters,gs,onChange}:{filters:CardQuickFilters;gs:boolean;onChange:(patch:Partial<CardQuickFilters>)=>void}){
 const labels:Record<CardVersion,string>={normal:'一般卡片',raid:'普通團本',hard:'惡夢以上'};
 const ranks:ReadonlyArray<readonly [CardRank,string]>=[['all','全部'],['normal','小怪'],['mini','小王'],['mvp','MVP']];
 const all=CARD_VERSIONS.every(v=>filters.cardVersions.includes(v));
 const versions=all?'全部版本':filters.cardVersions.map(v=>labels[v]).join('、')||'未選版本';
 const rank=ranks.find(([id])=>id===filters.cardRank)?.[1];
 const difficulty=RAID_DIFFICULTIES.find(d=>String(d.id)===filters.raidDifficulty)?.name;
 return <section className="card-quick-panel" aria-label="卡片快速篩選">
  <details className="card-quick-disclosure" open>
   <summary><strong>卡片版本與類型</strong><small>{versions} · {rank}{difficulty?' · '+difficulty:''}{gs&&filters.cardUnique?' · 僅最高 GS':''}{filters.cardNoHero?' · 不含英雄卡':''}</small></summary>
   <div className="card-quick-options">
    <div className="card-source-heading"><span className="filter-label">卡片版本</span><button className="search-more" type="button" onClick={()=>onChange({cardVersions:all?[]:CARD_VERSIONS,raidDifficulty:'all'})}>{all?'取消版本全選':'版本全選'}</button></div>
    <div className="card-quick-versions" role="group" aria-label="卡片版本篩選">{CARD_VERSIONS.map(v=><label key={v} className={'card-quick-choice'+(filters.cardVersions.includes(v)?' selected':'')}>
     <input type="checkbox" checked={filters.cardVersions.includes(v)} onChange={e=>onChange({cardVersions:CARD_VERSIONS.filter(k=>k===v?e.target.checked:filters.cardVersions.includes(k)),...(v==='hard'?{raidDifficulty:'all'}:{})})}/><span>{labels[v]}</span>
    </label>)}</div>
    <div className="segment card-quick-ranks" role="group" aria-label="卡片類型">{ranks.map(([id,label])=><button key={id} type="button" className={filters.cardRank===id?'on':''} aria-pressed={filters.cardRank===id} onClick={()=>onChange({cardRank:id})}>{label}</button>)}</div>
    {filters.cardVersions.includes('hard')&&<CatalogSelect label="團本卡難度" value={filters.raidDifficulty} options={[['all','所有高難度'],...RAID_DIFFICULTIES.filter(d=>d.id>0).map(d=>[String(d.id),d.name] as const)]} onChange={raidDifficulty=>onChange({raidDifficulty})}/>}
    <label className="gs-all-laps card-quick-unique"><input type="checkbox" checked={filters.cardNoHero} onChange={e=>onChange({cardNoHero:e.target.checked})}/>隱藏英雄卡</label>
    {gs&&<label className="gs-all-laps card-quick-unique"><input type="checkbox" checked={filters.cardUnique} onChange={e=>onChange({cardUnique:e.target.checked})}/>同卡片僅顯示最高 GS 版本</label>}
   </div>
  </details>
 </section>;
}

type CardMode='list'|'gs'|'stages';
type ToolbarState=CardQuickFilters&{
 query:string;mode:CardMode;slot:string;lap:number;gsJob:string;attr:string;source:string;
 cardSources:readonly CardSource[];plus:number;minGs:string;allLaps:boolean;includePlus:boolean;stage:string|null;
};
const MODES:ReadonlyArray<readonly [CardMode,string]>=[['list','查卡片'],['gs','GS 排行'],['stages','依關卡看']];

export function CardToolbar({view,rules,count,sources,onChange,onClear,onFusion}:{
 view:ToolbarState;rules:LapRules;count:number;sources:Record<string,string>;
 onChange:(patch:Partial<ToolbarState>,replace?:boolean)=>void;onClear:()=>void;onFusion:()=>void;
}){
 const [expanded,setExpanded]=useState(false);
 const gs=view.mode==='gs', locations=view.mode==='stages';
 const defaults=defaultCardQuick(gs?'gs':'list');
 const difficulty=RAID_DIFFICULTIES.find(d=>String(d.id)===view.raidDifficulty)?.name;
 const attributeName=ATTRIBUTE_GROUPS.flatMap<readonly [string,string]>(group=>group.options).find(([id])=>id===view.attr)?.[1]
  ??(view.attr==='special'?'有特殊能力':Object.entries(abilityTriggers).find(([id])=>view.attr==='trigger:'+id)?.[1]??view.attr);
 const applied:{label:string;patch:Partial<ToolbarState>}[]=[
  ...(view.slot!=='all'?[{label:CARD_SLOTS[view.slot]??view.slot,patch:{slot:'all'}}]:[]),
  ...(view.attr!=='all'?[{label:attributeName,patch:{attr:'all'}}]:[]),
  ...(view.source!=='all'?[{label:sources[view.source]??view.source,patch:{source:'all'}}]:[]),
  ...(!locations&&view.cardSources.length!==CARD_SOURCES.length?[{label:'取得方式：'+(view.cardSources.map(s=>sources[s]).join('、')||'未選取'),patch:{cardSources:CARD_SOURCES}}]:[]),
  ...(!locations&&writeVersions(view.cardVersions)!==writeVersions(defaults.cardVersions)?[{label:'卡片版本',patch:{cardVersions:defaults.cardVersions,raidDifficulty:'all'}}]:[]),
  ...(view.cardRank!=='all'?[{label:({normal:'小怪',mini:'小王',mvp:'MVP'})[view.cardRank],patch:{cardRank:'all' as const}}]:[]),
  ...(difficulty?[{label:difficulty,patch:{raidDifficulty:'all'}}]:[]),
  ...(!locations&&view.plus&&!view.allLaps?[{label:'合成＋'+view.plus,patch:{plus:0}}]:[]),
  ...(gs&&view.minGs?[{label:'最低 '+view.minGs+' GS',patch:{minGs:''}}]:[]),
  ...(gs&&view.allLaps?[{label:'全週目',patch:{allLaps:false,includePlus:false}}]:[]),
  ...(gs&&view.allLaps&&view.includePlus?[{label:'加列合成',patch:{includePlus:false}}]:[]),
  ...(gs&&view.cardUnique?[{label:'同卡僅最高 GS',patch:{cardUnique:false}}]:[]),
  ...(!locations&&view.cardNoHero?[{label:'不含英雄卡',patch:{cardNoHero:false}}]:[]),
 ];
 return <section className="card-toolbar" aria-label="本頁搜尋與篩選">
  <div className="card-toolbar-primary">
   <div className="search-field">
    <Search size={20} aria-hidden="true"/>
    <input aria-label="搜尋卡片或屬性" placeholder="搜尋卡名、原名、別名或屬性" value={view.query} onChange={e=>onChange({query:e.target.value,stage:null},true)}/>
    {view.query&&<button type="button" className="search-clear" aria-label="清除搜尋" onClick={()=>onChange({query:'',stage:null},true)}><X size={18}/></button>}
   </div>
   <div className="segment card-view-tabs" role="group" aria-label="瀏覽方式">{MODES.map(([mode,label])=>
    <button type="button" key={mode} aria-pressed={view.mode===mode} className={view.mode===mode?'on':''} onClick={()=>onChange({mode,...(mode==='stages'?{}:{source:'all'})})}>{label}</button>)}</div>
   {!locations&&<CardKindFilter filters={view} onChange={onChange}/>}
   <button type="button" className="search-more card-fusion-entry" onClick={onFusion}>合成計算</button>
   <button type="button" className="search-more filter-trigger" aria-expanded={expanded} aria-controls="card-advanced-filters" onClick={()=>setExpanded(!expanded)}><SlidersHorizontal size={16} aria-hidden="true"/>篩選</button>
  </div>
  <div className="card-toolbar-secondary">
   <div className="card-slot-strip" role="group" aria-label="鑲嵌部位">
    {[['all','全部部位'],...Object.entries(CARD_SLOTS)].map(([slot,label])=><Chip key={slot} active={view.slot===slot} onClick={()=>onChange({slot})}>{label}</Chip>)}
   </div>
   <div className="card-toolbar-score">
    <CatalogSelect label="週目" value={String(view.lap)} options={rules.labels.map((label,i)=>[String(i+1),label])} onChange={lap=>onChange({lap:Number(lap),plus:0})}/>
    <GsClassPicker rules={rules} gsJob={view.gsJob} onChange={gsJob=>onChange({gsJob})}/>
   </div>
  </div>
  <div className="card-toolbar-status">
   <div className="card-quick-status" role="status"><strong>{count.toLocaleString('zh-TW')} 筆結果</strong></div>
   {applied.length>0&&<ul className="applied-chips" aria-label="已套用篩選">{applied.map(({label,patch},index)=><li key={index}><button type="button" className="chip selected applied-chip" onClick={()=>onChange(patch)} aria-label={'移除篩選：'+label}>{label}<X size={14} aria-hidden="true"/></button></li>)}</ul>}
  </div>
  <div className="filter-panel card-advanced-filters" id="card-advanced-filters" hidden={!expanded}>
   {ATTRIBUTE_GROUPS.map(group=><div key={group.label} className="filter-block"><div className="filter-label">{group.label}</div><div className="chips">{group.options.map(([attr,label])=><Chip key={attr} active={view.attr===attr} onClick={()=>onChange({attr:view.attr===attr?'all':attr})}>{label}</Chip>)}</div></div>)}
   <div className="filter-block"><div className="filter-label">卡片特殊效果</div><div className="chips">{Object.values(abilityTags).map(attr=><Chip key={attr} active={view.attr===attr} onClick={()=>onChange({attr:view.attr===attr?'all':attr})}>{attr}</Chip>)}</div></div>
   {!locations&&<>
    <CatalogSelect label="特殊能力" value={view.attr==='special'||view.attr.startsWith('trigger:')?view.attr:'all'} options={[['all','全部卡片'],['special','有特殊能力'],...Object.entries(abilityTriggers).map(([id,label]):[string,string]=>['trigger:'+id,label])]} onChange={attr=>onChange({attr})}/>
    <CardQuickPanel key={view.mode} filters={view} gs={gs} onChange={onChange}/>
    <div className="card-source-filters filter-block" role="group" aria-labelledby="card-source-label">
     <div className="card-source-heading"><span id="card-source-label" className="filter-label">取得方式</span>
      <button className="search-more" type="button" onClick={()=>onChange({cardSources:view.cardSources.length===CARD_SOURCES.length?[]:CARD_SOURCES})}>{view.cardSources.length===CARD_SOURCES.length?'取消全選':'全選'}</button>
     </div>
     <div className="chips">{CARD_SOURCES.map(source=>{
      const selected=view.cardSources.includes(source);
      return <Chip key={source} active={selected} onClick={()=>onChange({cardSources:selected?view.cardSources.filter(value=>value!==source):[...view.cardSources,source]})}>
       <span className="card-source-check" aria-hidden="true">{selected&&<Check size={15}/>}</span>{sources[source]}
      </Chip>;
     })}</div>
    </div>
    {!(gs&&view.allLaps)&&<div className="plus-view"><CatalogSelect label="合成等級" value={String(view.plus)} options={[['0','依週目'],...[1,2,3,4,5].map(n=>[String(n),'改⁵＋'+n] as const)]} onChange={value=>{const plus=Number(value);onChange(plus?{plus,lap:rules.max}:{plus:0})}}/>
     {view.plus>0&&<p className="card-gs-note">列表每張卡顯示改⁵＋{view.plus}的效果。一般卡、小王卡最高＋3，不能合成到這級的卡維持原樣；副本卡依副本合成倍率試算（首領最高＋5、精英最高＋3；GS 僅普通難度），GS 還未確認的卡不顯示分數，排序時放在最後。</p>}
    </div>}
    {gs&&<div className="gs-filter-row">
     <label className="combat-field">最低 GS<input type="number" inputMode="numeric" min="0" value={view.minGs} placeholder="不限" onChange={e=>onChange({minGs:e.target.value},true)}/></label>
     <label className="gs-all-laps"><input type="checkbox" checked={view.allLaps} onChange={e=>onChange({allLaps:e.target.checked,includePlus:e.target.checked&&view.includePlus})}/> 同時列出所有週目（一般～改5）</label>
     {view.allLaps&&<label className="gs-all-laps"><input type="checkbox" checked={view.includePlus} onChange={e=>onChange({includePlus:e.target.checked})}/> 加列合成＋1～＋5（試算）</label>}
     {view.allLaps&&view.includePlus&&<p className="card-gs-note">依 V0.19.2 客戶端試算。一般卡、小王卡最高 ＋3（卡崙卡片 ＋5），MVP、隱藏王最高 ＋5；普通副本卡首領最高 ＋5、精英最高 ＋3。點卡片可看該級效果，遊戲面板分數仍待逐張驗證。</p>}
    </div>}
   </>}
   {locations&&<>
    <CatalogSelect label="團本卡難度" value={view.raidDifficulty} options={[['all','不限難度'],...RAID_DIFFICULTIES.map(d=>[String(d.id),d.name] as const)]} onChange={raidDifficulty=>onChange({raidDifficulty})}/>
    <div className="filter-block"><div className="filter-label">取得方式</div><div className="chips">{['all','monsterDrop','bossDrop','event','raid'].map(source=><Chip key={source} active={view.source===source} onClick={()=>onChange({source})}>{sources[source]??'全部'}</Chip>)}</div></div>
   </>}
   <button className="search-more" type="button" onClick={()=>{onClear();setExpanded(false)}}>清除所有篩選</button>
  </div>
 </section>;
}

import {mercOptions,parseMerc,resetMerc,type MercFilter} from '../card-merc';
import {useEffect,useState} from 'react';
import {Check,Search,SlidersHorizontal,X} from 'lucide-react';
import {FilterSheet} from '../FilterSheet';
import {ATTRIBUTE_GROUPS,toggleAttribute} from '../search';
import {abilityTags,abilityTriggers} from '../card-abilities';
import {CARD_SOURCES} from '../card-sources';
import type {CardSource} from '../card-sources';
import {CARD_PRESETS,RAID_MAX_VALUES,activeCardPreset,cardPresetPatch,loadRecentAttrs,orderedHotAttrs,quickFilterChips,recordRecentAttr} from '../card-quick-filters';
import type {CardQuickFilters,CardRaidMax,CardRank} from '../card-quick-filters';
import {effectiveCardSort} from '../card-sort';
import type {CardSort} from '../card-sort';
import {sortStatsFor} from '../search';
import {RAID_DIFFICULTIES} from '../raid-difficulties';
import type {LapRules} from '../types';
import {GS_SCALING_LABELS,gsRepresentativeJob,gsScalingForJob} from '../laps';
import {CARD_SLOTS,CatalogSelect,Chip,GsClassPicker} from './controls';

const raidMaxLabel=(value:CardRaidMax)=>value==='none'?'不顯示':value==='0'?'普通':RAID_DIFFICULTIES[Number(value)].name+'以下';
const HOT_CARD_ATTRS:ReadonlyArray<readonly [string,string]>=[
 ['boss','頭目傷'],
 ['critChance','暴擊率'],
 ['critMult','暴傷'],
 ['damageMult','傷害%'],
 ['pierceChance','穿透'],
 ['maxHpPct','最大 HP%'],
 ['pickupRadius','拾取範圍'],
 ['cooldown','急速'],
 ['special','有特殊能力'],
];
/** 常用的卡片版本、英雄卡與類型：直接放在列表上方，不收進「篩選」面板。副本卡選「某難度以下」時列出普通到該難度的每個版本。 */
function CardQuickBar({filters,onChange}:{filters:CardQuickFilters;onChange:(patch:Partial<CardQuickFilters>,replace?:boolean)=>void}){
 const ranks:ReadonlyArray<readonly [CardRank,string]>=[['all','全部'],['normal','小怪'],['mini','小王'],['mvp','MVP']];
 const choice=(key:string,label:string,checked:boolean,change:(checked:boolean)=>void)=><label key={key} className={'card-quick-choice'+(checked?' selected':'')}>
  <input type="checkbox" checked={checked} onChange={e=>change(e.target.checked)}/><span>{label}</span>
 </label>;
 return <section className="card-quick-bar" aria-label="卡片快速篩選">
  <div className="card-quick-versions" role="group" aria-label="卡片版本篩選">
   {choice('normal','一般卡片',filters.cardNormal,checked=>onChange({cardNormal:checked},true))}
   {choice('hero','英雄卡',!filters.cardNoHero,checked=>onChange({cardNoHero:!checked},true))}
   <div className="card-quick-raid"><CatalogSelect label="副本卡" value={filters.cardRaidMax} options={RAID_MAX_VALUES.map(value=>[value,raidMaxLabel(value)] as const)} onChange={value=>onChange({cardRaidMax:value as CardRaidMax},true)}/></div>
  </div>
  <div className="segment card-quick-ranks" role="group" aria-label="卡片類型">{ranks.map(([id,label])=><button key={id} type="button" className={filters.cardRank===id?'on':''} aria-pressed={filters.cardRank===id} onClick={()=>onChange({cardRank:id},true)}>{label}</button>)}</div>
 </section>;
}

/** 手機與平板（≤1023px）：首屏只留搜尋、瀏覽方式、部位與一排精簡膠囊。 */
const COMPACT_QUERY='(max-width: 1023px)';
function useCompact(){
 const [compact,setCompact]=useState(()=>typeof matchMedia==='function'&&matchMedia(COMPACT_QUERY).matches);
 useEffect(()=>{const media=matchMedia(COMPACT_QUERY),sync=()=>setCompact(media.matches);sync();media.addEventListener('change',sync);return ()=>media.removeEventListener('change',sync);},[]);
 return compact;
}

type CardMode='list'|'gs'|'stages'|'sets';
type ToolbarState=CardQuickFilters&{
 merc:MercFilter;query:string;mode:CardMode;sort:CardSort;raidDifficulty:string;slot:string;lap:number;gsJob:string;attr:string;source:string;
 cardSources:readonly CardSource[];plus:number;minGs:string;allLaps:boolean;includePlus:boolean;stage:string|null;
};
const MODES:ReadonlyArray<readonly [CardMode,string]>=[['gs','卡片列表'],['sets','卡片套裝']];

export function CardToolbar({view,rules,count,sources,onChange,onClear}:{
 view:ToolbarState;rules:LapRules;count:number;sources:Record<string,string>;
 onChange:(patch:Partial<ToolbarState>,replace?:boolean)=>void;onClear:()=>void;
}){
 const [expanded,setExpanded]=useState(false);
 const compact=useCompact();
 const locations=view.mode==='stages', sets=view.mode==='sets', gs=view.mode==='gs';
 const sortable=sortStatsFor(view.attr)!==null;
 const difficultyName=RAID_DIFFICULTIES.find(d=>String(d.id)===view.raidDifficulty)?.name;
 const allAttrLabels=new Map<string,string>([
  ...HOT_CARD_ATTRS,
  ...ATTRIBUTE_GROUPS.flatMap<readonly [string,string]>(group=>group.options),
  ['special','有特殊能力'],
 ]);
 const [hotAttrs]=useState(()=>orderedHotAttrs(HOT_CARD_ATTRS,loadRecentAttrs(new Set(allAttrLabels.keys())),id=>allAttrLabels.get(id)));
 const pickAttr=(next:string,replace=true)=>{
  if(next!=='all')recordRecentAttr(next,new Set(allAttrLabels.keys()));
  onChange({attr:next},replace);
 };
 const attributeName=allAttrLabels.get(view.attr)
  ??(Object.entries(abilityTriggers).find(([id])=>view.attr==='trigger:'+id)?.[1]??view.attr);
 const isHotAttr=hotAttrs.some(([id])=>id===view.attr);
 const preset=activeCardPreset(view);
 const applied:{label:string;patch:Partial<ToolbarState>}[]=[
  ...(view.slot!=='all'?[{label:CARD_SLOTS[view.slot]??view.slot,patch:{slot:'all'}}]:[]),
  ...(view.attr!=='all'&&!(gs&&isHotAttr)?[{label:attributeName,patch:{attr:'all'}}]:[]),
  ...(view.source!=='all'?[{label:sources[view.source]??view.source,patch:{source:'all'}}]:[]),
  ...(!locations&&view.cardSources.length!==CARD_SOURCES.length?[{label:'取得方式：'+(view.cardSources.map(s=>sources[s]).join('、')||'未選取'),patch:{cardSources:CARD_SOURCES}}]:[]),
  ...(locations&&difficultyName?[{label:difficultyName,patch:{raidDifficulty:'all'}}]:[]),
  ...(gs&&view.minGs?[{label:'最低 '+view.minGs+' GS',patch:{minGs:''}}]:[]),
  ...(gs&&view.allLaps?[{label:'全週目',patch:{allLaps:false,includePlus:false}}]:[]),
  ...(gs&&view.allLaps&&view.includePlus?[{label:'加列合成',patch:{includePlus:false}}]:[]),
 ];
 // 手機版快篩收進篩選面板；已由首屏來源四快切表達的預設組合不再重複列出。
 if(!locations&&view.merc!=='all')applied.push({label:mercOptions.find(([key])=>key===view.merc)![1],patch:resetMerc});
 if(compact&&!locations)applied.push(...quickFilterChips(view,raidMaxLabel,true).map(({label,patch})=>({label,patch})));
 const lapSelect=<CatalogSelect label="週目" showLabel={!compact} value={view.plus&&!locations&&!(gs&&view.allLaps)?'p'+view.plus:String(view.lap)} options={[...rules.labels.map((label,i)=>[String(i+1),label] as const),...(locations||gs&&view.allLaps?[]:[1,2,3,4,5].map(n=>['p'+n,'改⁵＋'+n+' 以下'] as const))]} onChange={value=>onChange(value.startsWith('p')?{plus:Number(value.slice(1)),lap:rules.max}:{lap:Number(value),plus:0})}/>;
 const sortSelect=gs&&<CatalogSelect label="排序" showLabel={!compact} value={effectiveCardSort(view.sort,view.attr)} options={[['gs','GS 高→低'],['gs-asc','GS 低→高'],...(sortable?[['attr',attributeName+' 高→低'],['attr-asc',attributeName+' 低→高']] as const:[])]} onChange={value=>onChange({sort:value as CardSort})}/>;
 const uniqueToggle=gs&&<label className="card-quick-unique"><input type="checkbox" checked={view.cardUnique} onChange={e=>onChange({cardUnique:e.target.checked})}/><span className="unique-long">同卡片僅顯示最高 GS 版本</span><span className="unique-short">同卡只留最高 GS</span></label>;
 const gsScaling=gsScalingForJob(rules,view.gsJob)??'';
 const filterButton=<button type="button" id="card-filter-trigger" className={'search-more filter-trigger card-filter-trigger'+(applied.length?' has-active':'')} aria-haspopup="dialog" aria-expanded={expanded} aria-controls={expanded?"card-advanced-filters":undefined} aria-describedby={applied.length?"card-filter-applied":undefined} onClick={()=>setExpanded(true)}><SlidersHorizontal size={16} aria-hidden="true"/>篩選{applied.length>0&&<span className="filter-count" aria-hidden="true">{applied.length}</span>}</button>;
 const appliedList=applied.length>0&&<ul className="applied-chips" aria-label="已套用篩選">{applied.map(({label,patch},index)=><li key={index}><button type="button" className="chip selected applied-chip" onClick={()=>onChange(patch)} aria-label={'移除篩選：'+label}>{label}<X size={14} aria-hidden="true"/></button></li>)}</ul>;
 return <section className={'card-toolbar'+(compact?' is-compact':'')} aria-label="本頁搜尋與篩選">
  <div className="card-toolbar-primary">
   <div className="search-field">
    <Search size={20} aria-hidden="true"/>
    <input aria-label={sets?'搜尋卡片套裝':'搜尋卡片或屬性'} placeholder={sets?'搜尋套裝名、卡名或效果':'搜尋卡名、原名、別名或屬性'} value={view.query} onChange={e=>onChange({query:e.target.value,stage:null},true)}/>
    {view.query&&<button type="button" className="search-clear" aria-label="清除搜尋" onClick={()=>onChange({query:'',stage:null},true)}><X size={18}/></button>}
   </div>
   <div className="segment card-view-tabs" role="group" aria-label="瀏覽方式">{MODES.map(([mode,label])=>
    <button type="button" key={mode} aria-pressed={view.mode===mode} className={view.mode===mode?'on':''} onClick={()=>onChange({mode,...(mode==='stages'?{}:{source:'all'})})}>{label}</button>)}</div>
  </div>
  {sets?<div className="card-toolbar-secondary card-sets-toolbar">
   <div className="card-toolbar-score"><CatalogSelect label="週目" value={String(view.lap)} options={rules.labels.map((label,i)=>[String(i+1),label] as const)} onChange={value=>onChange({lap:Number(value),plus:0})}/></div>
  </div>:<>
  <div className="card-toolbar-secondary">
   <div className="segment card-slot-strip" role="group" aria-label="鑲嵌部位">
    {[['all','全部'],...Object.entries(CARD_SLOTS)].map(([slot,label])=><button key={slot} type="button" className={view.slot===slot?'on':''} aria-pressed={view.slot===slot} onClick={()=>onChange({slot})}>{label}</button>)}
   </div>
   {!compact&&<div className="card-toolbar-score">
    {lapSelect}
    <GsClassPicker rules={rules} gsJob={view.gsJob} onChange={gsJob=>onChange({gsJob})}/>
   </div>}
  </div>
  {compact&&<div className="card-pill-row" role="group" aria-label="週目、GS 類型與排序">
   {lapSelect}
   <CatalogSelect label="GS 計算類型" showLabel={false} value={gsScaling} options={[...(gsScaling?[]:[['','請選擇'] as const]),...GS_SCALING_LABELS.map(({id,label})=>[id,label] as const)]} onChange={id=>{const job=gsRepresentativeJob(rules,id);if(job)onChange({gsJob:job});}}/>
   {sortSelect}
   {filterButton}
  </div>}
  {compact&&!locations&&<div className="card-preset-row" role="group" aria-label="卡片來源快切">
   {CARD_PRESETS.map(([id,label])=><button key={id} type="button" className={'chip'+(preset===id?' selected':'')} aria-pressed={preset===id} onClick={()=>onChange(cardPresetPatch(id),true)}>{label}</button>)}
  </div>}
  {!locations&&!compact&&<div className="card-desktop-presets">
   <div className="card-preset-row" role="group" aria-label="卡片來源快切">
    {CARD_PRESETS.map(([id,label])=><button key={id} type="button" className={'chip'+(preset===id?' selected':'')} aria-pressed={preset===id} onClick={()=>onChange(cardPresetPatch(id),true)}>{label}</button>)}
   </div>
   <CardQuickBar filters={view} onChange={onChange}/>
  </div>}
  {gs&&<div className="card-hot-attrs" role="group" aria-label="熱門屬性快篩">
   {hotAttrs.map(([key,label])=><button key={key} type="button" className={'chip'+(view.attr===key?' selected':'')} aria-pressed={view.attr===key} onClick={()=>pickAttr(toggleAttribute(view.attr,key),true)}>{label}</button>)}
  </div>}
  {!locations&&view.plus>0&&!(gs&&view.allLaps)&&<p className="card-gs-note card-plus-note">每張卡取能合到的最高等級，最多改⁵＋{view.plus}：一般卡、小王卡最高＋3（卡崙卡片＋5），王卡、隱藏王最高＋5，普通副本卡首領＋5、精英＋3；惡夢以上能否合成＋N 未證實，GS 維持原分數。卡片列會標出實際採用的等級。</p>}
  <div className="card-toolbar-status">
   <div className="card-quick-status" role="status"><strong>{count.toLocaleString('zh-TW')} 筆結果</strong></div>
   {!compact&&sortSelect&&<div className="card-sort">{sortSelect}</div>}
   {!compact&&<div className="card-status-actions">
    {uniqueToggle}
    {filterButton}
   </div>}
   {applied.length>0&&<span id="card-filter-applied" className="card-sr-only">已套用 {applied.length} 項篩選</span>}
   {appliedList}
  </div>
  <FilterSheet id="card-advanced-filters" triggerId="card-filter-trigger" open={expanded} count={count} onClose={()=>setExpanded(false)} onClear={onClear}>
   {compact&&!locations&&<div className="filter-block card-sheet-quick"><div className="filter-label">卡片版本與類型</div><CardQuickBar filters={view} onChange={onChange}/>{uniqueToggle}</div>}
   {ATTRIBUTE_GROUPS.map(group=><div key={group.label} className="filter-block"><div className="filter-label">{group.label}</div><div className="chips">{group.options.map(([attr,label])=><Chip key={attr} active={view.attr===attr} onClick={()=>pickAttr(toggleAttribute(view.attr,attr),false)}>{label}</Chip>)}</div></div>)}
   <div className="filter-block"><div className="filter-label">卡片特殊效果</div><div className="chips">{Object.values(abilityTags).map(attr=><Chip key={attr} active={view.attr===attr} onClick={()=>onChange({attr:view.attr===attr?'all':attr})}>{attr}</Chip>)}</div></div>
   {!locations&&<>
    <CatalogSelect label="特殊能力" value={view.attr==='special'||view.attr.startsWith('trigger:')?view.attr:'all'} options={[['all','全部卡片'],['special','有特殊能力'],...Object.entries(abilityTriggers).map(([id,label]):[string,string]=>['trigger:'+id,label])]} onChange={attr=>onChange({attr})}/>
    <CatalogSelect label="傭兵適用" value={view.merc} options={mercOptions} onChange={value=>onChange({merc:parseMerc(value)})}/>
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
    {gs&&<div className="gs-filter-row">
     <label className="combat-field">最低 GS<input type="number" inputMode="numeric" min="0" value={view.minGs} placeholder="不限" onChange={e=>onChange({minGs:e.target.value},true)}/></label>
     <label className="gs-all-laps"><input type="checkbox" checked={view.allLaps} onChange={e=>onChange({allLaps:e.target.checked,includePlus:e.target.checked&&view.includePlus})}/> 同時列出所有週目（一般～改5）</label>
     {view.allLaps&&<label className="gs-all-laps"><input type="checkbox" checked={view.includePlus} onChange={e=>onChange({includePlus:e.target.checked})}/> 加列合成＋1～＋5（試算）</label>}
     {view.allLaps&&view.includePlus&&<p className="card-gs-note">依 V0.19.2 遊戲規則試算。一般卡、小王卡最高 ＋3（卡崙卡片 ＋5），MVP、隱藏王最高 ＋5；普通副本卡首領最高 ＋5、精英最高 ＋3。點卡片可看該級效果，遊戲面板分數仍待逐張驗證。</p>}
    </div>}
   </>}
   {locations&&<>
    <CatalogSelect label="團本卡難度" value={view.raidDifficulty} options={[['all','不限難度'],...RAID_DIFFICULTIES.map(d=>[String(d.id),d.name] as const)]} onChange={raidDifficulty=>onChange({raidDifficulty})}/>
    <div className="filter-block"><div className="filter-label">取得方式</div><div className="chips">{['all','monsterDrop','bossDrop','event','raid'].map(source=><Chip key={source} active={view.source===source} onClick={()=>onChange({source})}>{sources[source]??'全部'}</Chip>)}</div></div>
   </>}
  </FilterSheet>
  </>}
 </section>;
}

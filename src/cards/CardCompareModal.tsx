import {useEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {Check,Columns3,Link2,X} from 'lucide-react';
import {lockPageScroll} from '../FilterSheet';
import type {Card,LapRules} from '../types';
import {GS_SCALING_LABELS,gsRepresentativeJob,gsScalingForJob} from '../laps';
import {
 MAX_COMPARE_CARDS,buildCompareModel,compareLevelKey,compareLevelOptions,
 formatCompareDiff,formatCompareValue,parseCompareLevelKey,
} from '../card-compare';
import type {CompareItem} from '../card-compare';
import {cardSlot} from './controls';

export function CardCompareBar({items,cards,onOpen,onRemove,onClear}:{
 items:readonly CompareItem[];cards:Map<number,Card>;
 onOpen:()=>void;onRemove:(id:number)=>void;onClear:()=>void;
}){
 if(!items.length)return null;
 return <div className="compare-dock" role="region" aria-label="卡片對比清單">
  <div className="compare-dock-chips">
   {items.map(item=>{
    const card=cards.get(item.id);
    if(!card)return null;
    const shortName=card.name.replace(/卡片$/,'');
    return <span key={item.id} className="compare-dock-chip">
     <span>{shortName}</span>
     <button type="button" aria-label={'從對比移除 '+card.name} onClick={()=>onRemove(item.id)}><X size={14} aria-hidden="true"/></button>
    </span>;
   })}
  </div>
  <div className="compare-dock-actions">
   <button type="button" className="compare-dock-go" disabled={items.length<2} onClick={onOpen}>
    <Columns3 size={15} aria-hidden="true"/>對比（{items.length}/{MAX_COMPARE_CARDS}）
   </button>
   <button type="button" className="compare-dock-clear" onClick={onClear}>清空</button>
  </div>
 </div>;
}

export function CardCompareModal({open,items,cards,rules,gsJob,artwork,onChangeGsJob,onUpdateItem,onRemove,onClear,onClose,onCopyLink}:{
 open:boolean;items:readonly CompareItem[];cards:Map<number,Card>;rules:LapRules;gsJob:string;
 artwork:(card:Card)=>ReactNode;
 onChangeGsJob:(job:string)=>void;
 onUpdateItem:(index:number,next:CompareItem)=>void;
 onRemove:(id:number)=>void;
 onClear:()=>void;
 onClose:()=>void;
 onCopyLink:()=>Promise<boolean>;
}){
 const [baseId,setBaseId]=useState<number|null>(null);
 const [showDiff,setShowDiff]=useState(true);
 const [copyState,setCopyState]=useState<'idle'|'ok'|'fail'>('idle');
 const dialogRef=useRef<HTMLElement>(null);
 const closeBtnRef=useRef<HTMLButtonElement>(null);
 const onCloseRef=useRef(onClose);
 useEffect(()=>{onCloseRef.current=onClose;},[onClose]);

 useEffect(()=>{
  if(!open)return;
  const prev=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const unlock=lockPageScroll();
  const raf=requestAnimationFrame(()=>closeBtnRef.current?.focus({preventScroll:true}));
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){
    if(e.defaultPrevented||document.querySelector('#wiki-lookup[open]'))return;
    e.preventDefault();
    onCloseRef.current();
    return;
   }
   if(e.key!=='Tab'||!dialogRef.current)return;
   const focusable=[...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),select:not([disabled]),input:not([disabled]),summary,a[href],[tabindex]:not([tabindex="-1"])')];
   if(!focusable.length)return;
   const first=focusable[0],last=focusable[focusable.length-1],current=document.activeElement;
   if(e.shiftKey&&(current===first||!dialogRef.current.contains(current))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(current===last||!dialogRef.current.contains(current))){e.preventDefault();first.focus();}
  };
  document.addEventListener('keydown',onKey);
  return ()=>{
   cancelAnimationFrame(raf);
   document.removeEventListener('keydown',onKey);
   unlock();
   if(prev?.isConnected)prev.focus({preventScroll:true});
  };
 },[open]);

 useEffect(()=>{
  if(!open||!dialogRef.current)return;
  if(!dialogRef.current.contains(document.activeElement)){
   closeBtnRef.current?.focus({preventScroll:true});
  }
 },[open,items.length]);

 const model=useMemo(()=>buildCompareModel(items,cards,rules,gsJob),[items,cards,rules,gsJob]);
 const foundBase=baseId===null?-1:model.resolved.findIndex(r=>r.card.id===baseId);
 const safeBase=foundBase>=0?foundBase:0;
 const base=model.resolved[safeBase];
 const scaling=gsScalingForJob(rules,gsJob);

 if(!open||model.resolved.length<2)return null;

 const copy=()=>{
  onCopyLink().then(ok=>{
   setCopyState(ok?'ok':'fail');
   setTimeout(()=>setCopyState('idle'),1800);
  });
 };

 const sharedStats=model.stats.filter(s=>s.shared);
 const uniqueStats=model.stats.filter(s=>!s.shared);
 const sheetSize=model.resolved.length===2?' is-2':model.resolved.length===3?' is-3':'';

 return <div className="sheet-backdrop compare-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section ref={dialogRef} className={'sheet compare-sheet'+sheetSize} role="dialog" aria-modal="true" aria-label="卡片對比">
   <div className="compare-head">
    <div className="compare-head-top">
     <div className="compare-title">
      <h2>卡片對比</h2>
      <span className="compare-count">{model.resolved.length}/{MAX_COMPARE_CARDS}</span>
     </div>
     <div className="compare-head-actions">
      <button type="button" className="search-more compare-copy" onClick={copy}>{copyState==='ok'?<><Check size={14} aria-hidden="true"/>已複製</>:copyState==='fail'?'複製失敗':<><Link2 size={14} aria-hidden="true"/>分享</>}</button>
      <button ref={closeBtnRef} type="button" className="icon-button compare-close" aria-label="關閉對比" onClick={onClose}><X size={18}/></button>
     </div>
    </div>
    <div className="compare-controls">
     <div className="segment compare-job-seg" role="group" aria-label="GS 計算類型">
      {GS_SCALING_LABELS.map(({id,label})=>{
       const job=gsRepresentativeJob(rules,id);
       return job?<button key={id} type="button" className={scaling===id?'on':''} aria-pressed={scaling===id} onClick={()=>onChangeGsJob(job)}>{label.replace(/系$/,'')}</button>:null;
      })}
     </div>
     <label className="compare-diff-toggle"><input type="checkbox" checked={showDiff} onChange={e=>setShowDiff(e.target.checked)}/>差值</label>
    </div>
   </div>

   <div className="compare-body">
    <div className="compare-mobile-wrap" role="region" aria-label="卡片數值對比">
     <div className={'compare-m-grid'+(model.resolved.length>2?' is-scroll':'')} style={{'--cmp-cols':model.resolved.length} as Record<string,number>}>
      <div className="compare-m-cards">
       {model.resolved.map((r,idx)=>{
        const opts=compareLevelOptions(r.card,rules);
        const lvKey=compareLevelKey(r.item.lap,r.item.plus);
        const isBase=idx===safeBase;
        return <div key={r.card.id} className={'compare-m-card'+(isBase?' is-base':'')}>
         <div className="compare-card-top">
          <div className="compare-card-art">{artwork(r.card)}</div>
          <div className="compare-card-meta">
           <strong title={r.card.name}>{r.card.name.replace(/卡片$/,'')}</strong>
           <span>{cardSlot(r.card)}{r.isHero?' · 英雄':''}</span>
          </div>
          {model.resolved.length>2&&<button type="button" className="compare-rm" aria-label={'移除 '+r.card.name} onClick={()=>onRemove(r.card.id)}><X size={14}/></button>}
         </div>
         <div className="compare-card-bar">
          <select aria-label={r.card.name+' 等級'} value={lvKey} onChange={e=>{
           const next=parseCompareLevelKey(e.target.value,rules,r.card);
           onUpdateItem(idx,{id:r.card.id,lap:next.lap,plus:next.plus});
          }}>{opts.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select>
          <button type="button" className={'compare-base-btn'+(isBase?' is-on':'')} aria-pressed={isBase} onClick={()=>setBaseId(r.card.id)}>{isBase?'基準':'設基準'}</button>
         </div>
        </div>;
       })}
      </div>

      <div className="compare-m-row">
       <div className="compare-m-label">GS</div>
       <div className="compare-m-vals">
        {model.resolved.map((r,idx)=>{
         const win=model.gsBest!==null&&r.gs===model.gsBest;
         const pct=r.gs!==null&&model.gsMax>0?Math.max(0,r.gs)/model.gsMax*100:0;
         const diff=showDiff&&idx!==safeBase&&r.gs!==null&&base?.gs!==null?formatCompareDiff(r.gs,base.gs,''):null;
         return <div key={r.card.id} className={'compare-cell'+(win?' is-win':'')}>
          <div className="compare-val-row">
           <strong>{r.gs===null?'—':'+'+r.gs}{r.gsPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
           {diff&&<span className={'compare-diff '+(diff.sign>0?'is-pos':'is-neg')}>{diff.text}</span>}
          </div>
          {r.gs!==null&&<div className="compare-bar" aria-hidden="true"><i style={{width:pct+'%'}}/></div>}
         </div>;
        })}
       </div>
      </div>

      {sharedStats.map(row=>{
       const baseVal=row.values[safeBase]??null;
       return <div key={row.stat} className="compare-m-row">
        <div className="compare-m-label">{row.label}</div>
        <div className="compare-m-vals">
         {row.values.map((val,idx)=>{
          const win=row.bestValue!==null&&val===row.bestValue;
          const pct=val!==null&&row.maxAbs>0?Math.min(100,Math.abs(val)/row.maxAbs*100):0;
          const diff=showDiff&&idx!==safeBase&&val!==null&&baseVal!==null?formatCompareDiff(val,baseVal,row.unit):null;
          return <div key={model.resolved[idx].card.id} className={'compare-cell'+(win?' is-win':'')+(val===null?' is-empty':'')}>
           <div className="compare-val-row">
            <strong>{formatCompareValue(val,row.unit)}{val!==null&&model.resolved[idx].effectPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
            {diff&&<span className={'compare-diff '+(diff.sign>0?'is-pos':'is-neg')}>{diff.text}</span>}
           </div>
           {val!==null&&row.maxAbs>0&&<div className={'compare-bar'+(val<0?' is-neg':'')} aria-hidden="true"><i style={{width:pct+'%'}}/></div>}
          </div>;
         })}
        </div>
       </div>;
      })}
      {uniqueStats.length>0&&<div className="compare-m-divider">各自獨有屬性</div>}
      {uniqueStats.map(row=><div key={row.stat} className="compare-m-row is-unique">
       <div className="compare-m-label">{row.label}</div>
       <div className="compare-m-vals">
        {row.values.map((val,idx)=><div key={model.resolved[idx].card.id} className={'compare-cell'+(val===null?' is-empty':'')}>
         <div className="compare-val-row">
          <strong>{formatCompareValue(val,row.unit)}{val!==null&&model.resolved[idx].effectPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
         </div>
        </div>)}
       </div>
      </div>)}
     </div>
    </div>

    <div className="compare-table-wrap" role="region" aria-label="卡片數值對比表" tabIndex={0}>
     <table className="compare-table">
      <thead>
       <tr>
        <th scope="col" className="compare-sticky-col">項目</th>
        {model.resolved.map((r,idx)=>{
         const opts=compareLevelOptions(r.card,rules);
         const lvKey=compareLevelKey(r.item.lap,r.item.plus);
         const isBase=idx===safeBase;
         return <th scope="col" key={r.card.id} className={'compare-card-th'+(isBase?' is-base':'')}>
          <div className="compare-card-top">
           <div className="compare-card-art">{artwork(r.card)}</div>
           <div className="compare-card-meta">
            <strong title={r.card.name}>{r.card.name.replace(/卡片$/,'')}</strong>
            <span>{cardSlot(r.card)}{r.isHero?' · 英雄':''}</span>
           </div>
           {model.resolved.length>2&&<button type="button" className="compare-rm" aria-label={'移除 '+r.card.name} onClick={()=>onRemove(r.card.id)}><X size={14}/></button>}
          </div>
          <div className="compare-card-bar">
           <select aria-label={r.card.name+' 等級'} value={lvKey} onChange={e=>{
            const next=parseCompareLevelKey(e.target.value,rules,r.card);
            onUpdateItem(idx,{id:r.card.id,lap:next.lap,plus:next.plus});
           }}>{opts.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select>
           <button type="button" className={'compare-base-btn'+(isBase?' is-on':'')} aria-pressed={isBase} onClick={()=>setBaseId(r.card.id)}>{isBase?'基準':'設基準'}</button>
          </div>
         </th>;
        })}
       </tr>
      </thead>
      <tbody>
       <tr className="compare-gs-row">
        <th scope="row" className="compare-sticky-col">GS</th>
        {model.resolved.map((r,idx)=>{
         const win=model.gsBest!==null&&r.gs===model.gsBest;
         const pct=r.gs!==null&&model.gsMax>0?Math.max(0,r.gs)/model.gsMax*100:0;
         const diff=showDiff&&idx!==safeBase&&r.gs!==null&&base?.gs!==null?formatCompareDiff(r.gs,base.gs,''):null;
         return <td key={r.card.id} className={'compare-cell'+(win?' is-win':'')}>
          <div className="compare-val-row">
           <strong>{r.gs===null?'—':'+'+r.gs}{r.gsPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
           {diff&&<span className={'compare-diff '+(diff.sign>0?'is-pos':'is-neg')}>{diff.text}</span>}
          </div>
          {r.gs!==null&&<div className="compare-bar" aria-hidden="true"><i style={{width:pct+'%'}}/></div>}
         </td>;
        })}
       </tr>
       {sharedStats.map(row=>{
        const baseVal=row.values[safeBase]??null;
        return <tr key={row.stat}>
         <th scope="row" className="compare-sticky-col">
          <span>{row.label}</span>
         </th>
         {row.values.map((val,idx)=>{
          const win=row.bestValue!==null&&val===row.bestValue;
          const pct=val!==null&&row.maxAbs>0?Math.min(100,Math.abs(val)/row.maxAbs*100):0;
          const diff=showDiff&&idx!==safeBase&&val!==null&&baseVal!==null?formatCompareDiff(val,baseVal,row.unit):null;
          return <td key={model.resolved[idx].card.id} className={'compare-cell'+(win?' is-win':'')+(val===null?' is-empty':'')}>
           <div className="compare-val-row">
            <strong>{formatCompareValue(val,row.unit)}{val!==null&&model.resolved[idx].effectPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
            {diff&&<span className={'compare-diff '+(diff.sign>0?'is-pos':'is-neg')}>{diff.text}</span>}
           </div>
           {val!==null&&row.maxAbs>0&&<div className={'compare-bar'+(val<0?' is-neg':'')} aria-hidden="true"><i style={{width:pct+'%'}}/></div>}
          </td>;
         })}
        </tr>;
       })}
       {uniqueStats.length>0&&<tr className="compare-section-row"><th colSpan={model.resolved.length+1}>各自獨有屬性</th></tr>}
       {uniqueStats.map(row=><tr key={row.stat} className="compare-unique-row">
        <th scope="row" className="compare-sticky-col"><span>{row.label}</span></th>
        {row.values.map((val,idx)=><td key={model.resolved[idx].card.id} className={'compare-cell'+(val===null?' is-empty':'')}>
         <div className="compare-val-row">
          <strong>{formatCompareValue(val,row.unit)}{val!==null&&model.resolved[idx].effectPending&&<span className="compare-est" title="試算或待確認">試算</span>}</strong>
         </div>
        </td>)}
       </tr>)}
      </tbody>
     </table>
    </div>

    {(model.hasWeaponOrShield||model.hasDiffSlots)&&<p className="compare-footnote">
     {model.hasDiffSlots?'含不同部位卡片，GS 僅供參考。':''}{model.hasWeaponOrShield?'武器／盾牌 GS 未含單手或盾牌加成。':''}
    </p>}

    <div className="compare-extras">
     {model.resolved.some(r=>r.ability)&&<details className="combat-details">
      <summary>特殊能力</summary>
      <dl className="compare-dl">
       {model.resolved.map(r=><div key={r.card.id}><dt>{r.card.name.replace(/卡片$/,'')}</dt><dd>{r.ability??'無'}</dd></div>)}
      </dl>
     </details>}
     <details className="combat-details">
      <summary>合成成本</summary>
      <dl className="compare-dl">
       {model.resolved.map(r=><div key={r.card.id}><dt>{r.card.name.replace(/卡片$/,'')}</dt><dd>{r.costText}</dd></div>)}
      </dl>
     </details>
    </div>

    <div className="compare-footer">
     <button type="button" className="search-more" onClick={()=>{onClear();onClose();}}>清空對比</button>
     <button type="button" className="search-more" onClick={onClose}>關閉</button>
    </div>
   </div>
  </section>
 </div>;
}

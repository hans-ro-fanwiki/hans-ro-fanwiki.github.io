import {useEffect,useRef} from 'react';
import type {ReactNode} from 'react';
import {X} from 'lucide-react';

let scrollLocks=0;
/** 多個彈出層共用的捲動鎖：全部關閉後才恢復頁面捲動。 */
export function lockPageScroll():()=>void{
 scrollLocks++;document.body.style.overflow='hidden';
 let released=false;
 return ()=>{if(released)return;released=true;scrollLocks=Math.max(0,scrollLocks-1);if(!scrollLocks)document.body.style.overflow='';};
}

const focusable='button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

/** 篩選彈出視窗：電腦置中、手機從下方滑出；點 X、點外面或按 Esc 關閉，關閉後焦點回到觸發按鈕。 */
export function FilterSheet({id,open,title='篩選',count,onClose,onClear,children}:{
 id:string;open:boolean;title?:string;count?:number;onClose:()=>void;onClear:()=>void;children:ReactNode;
}){
 const panelRef=useRef<HTMLElement>(null);
 const closeRef=useRef(onClose);
 closeRef.current=onClose;
 useEffect(()=>{
  if(!open)return;
  const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const release=lockPageScroll();
  panelRef.current?.querySelector<HTMLElement>('.filter-sheet-close')?.focus();
  const onKey=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeRef.current();return;}
   if(event.key!=='Tab'||!panelRef.current)return;
   const items=[...panelRef.current.querySelectorAll<HTMLElement>(focusable)].filter(el=>el.offsetParent!==null);
   if(!items.length)return;
   const first=items[0],last=items[items.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>{window.removeEventListener('keydown',onKey,true);release();if(trigger?.isConnected)trigger.focus({preventScroll:true});};
 },[open]);
 if(!open)return null;
 return <div className="filter-sheet-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
  <section ref={panelRef} id={id} className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby={id+'-title'}>
   <header className="filter-sheet-head">
    <h2 id={id+'-title'}>{title}</h2>
    <button type="button" className="filter-sheet-close" aria-label="關閉篩選" onClick={onClose}><X size={20} aria-hidden="true"/></button>
   </header>
   <div className="filter-sheet-body">{children}</div>
   <footer className="filter-sheet-foot">
    <button type="button" className="search-more" onClick={onClear}>清除所有篩選</button>
    <button type="button" className="filter-sheet-apply" onClick={onClose}>{count===undefined?'完成':'顯示 '+count.toLocaleString('zh-TW')+' 筆'}</button>
   </footer>
  </section>
 </div>;
}

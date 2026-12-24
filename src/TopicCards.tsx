import {Fragment,useEffect,useRef,type ReactNode} from 'react';
import {ChevronDown,type LucideIcon} from 'lucide-react';
import './topic-cards.css';

/** 膠囊語氣：time 時間、need 條件、good 好處、warn 注意；沒寫就是一般重點。 */
export type Tone='time'|'need'|'good'|'warn';
export type Pill=string|readonly [Tone,string];

export function Pills({items}:{items:readonly Pill[]}){
 return <span className="topic-pills">{items.map(item=>{
  const [tone,text]=typeof item==='string'?['plain',item]:item;
  // 空格讓朗讀和搜尋時不會把膠囊文字黏在一起。
  return <Fragment key={text}><span className={'topic-pill topic-pill-'+tone}>{text}</span>{' '}</Fragment>;
 })}</span>;
}

export function Topic({id,icon:Icon,title,pills,open,children}:{id:string;icon:LucideIcon;title:string;pills:readonly Pill[];open?:boolean;children:ReactNode}){
 return <details className="topic" id={id} open={open}>
  <summary>
   <span className="topic-icon" aria-hidden="true"><Icon size={22} strokeWidth={1.8}/></span>
   <span className="topic-copy"><strong>{title}</strong><Pills items={pills}/></span>
   <ChevronDown className="topic-arrow" size={20} aria-hidden="true"/>
  </summary>
  <div className="topic-body">{children}</div>
 </details>;
}

/** 一行一個重點；有補充說明才可以點開。連結放在外面，不必展開就能用。 */
export function Point({title,pills=[],link,children}:{title:string;pills?:readonly Pill[];link?:ReactNode;children?:ReactNode}){
 const head=<span className="topic-copy"><strong>{title}</strong>{pills.length>0&&<Pills items={pills}/>}</span>;
 return <li className="topic-point">
  {children?<details><summary>{head}<ChevronDown className="topic-arrow" size={18} aria-hidden="true"/></summary><div className="topic-more">{children}</div></details>:<div className="topic-line">{head}</div>}
  {link&&<div className="topic-links">{link}</div>}
 </li>;
}
export const Points=({children}:{children:ReactNode})=><ul className="topic-points">{children}</ul>;

export function TopicGroup({id,title,children}:{id:string;title:string;children:ReactNode}){
 return <section className="topic-group" aria-labelledby={id}><h2 id={id} tabIndex={-1}>{title}</h2>{children}</section>;
}

/** 舊連結的 #錨點可能指向收合的內容：先展開目標與外層，再捲過去。 */
function reveal(hash:string,root:HTMLElement|null){
 const target=hash.length>1?document.getElementById(hash.slice(1)):null;
 if(!target||!root?.contains(target))return;
 for(let el:HTMLElement|null=target;el&&el!==root;el=el.parentElement)if(el instanceof HTMLDetailsElement)el.open=true;
 target.scrollIntoView({block:'start'});
}
export function TopicPage({groups,children}:{groups:readonly (readonly [string,string])[];children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const sync=()=>reveal(location.hash,ref.current);
  sync();
  // 網址已經是同一個 # 時不會有 hashchange，收合後再點連結仍要展開；全站搜尋在這頁外面，所以聽整份文件。
  const onClick=(event:MouseEvent)=>{
   if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!(event.target instanceof Element))return;
   const link=event.target.closest<HTMLAnchorElement>('a[href^="#"],a[href^="?page=events#"]');
   const hash=link&&new URL(link.href).hash;
   if(hash&&hash===location.hash)requestAnimationFrame(()=>reveal(hash,ref.current));
  };
  addEventListener('hashchange',sync);
  document.addEventListener('click',onClick);
  return ()=>{removeEventListener('hashchange',sync);document.removeEventListener('click',onClick)};
 },[]);
 const jump=(id:string)=>{
  const heading=document.getElementById(id);
  heading?.scrollIntoView({block:'start'});
  heading?.focus({preventScroll:true});
 };
 return <div className="topic-page" ref={ref}>
  <nav className="topic-jump" aria-label="本頁分類">{groups.map(([id,label])=><button type="button" className="chip" key={id} onClick={()=>jump(id)}>{label}</button>)}</nav>
  {children}
 </div>;
}

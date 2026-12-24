import {useState} from 'react';
import {ChevronDown,Search} from 'lucide-react';
import {formatReleaseLabel,useBalanceHistory,type Release} from './BalanceHistory';
import {Pills,type Pill,type Tone} from './TopicCards';
import {countKinds,groupNotes,matchesRelease,noteHit,type NoteKind,type ReleaseNote} from './release-notes';
import './announcements.css';

const RECENT=10;
/** 內文短的直接顯示，長的才收合，避免每一項都要點。 */
const SHORT_TEXT=42;
const TONES:Record<NoteKind,Tone|undefined>={新增:'good',調整:'time',改善:'need',修正:'warn',說明:undefined};
const kindPill=(kind:NoteKind,label:string=kind):Pill=>{const tone=TONES[kind];return tone?[tone,label]:label;};

function NoteItem({note,showKind,query}:{note:ReleaseNote;showKind:boolean;query:string}){
 const hit=noteHit(note,query);
 const kind=showKind&&note.kind&&<Pills items={[kindPill(note.kind)]}/>;
 if(note.heading)return <li className="topic-point notes-heading" data-hit={hit||undefined}>{note.text}</li>;
 if(!note.title)return <li className="topic-point notes-plain" data-hit={hit||undefined}>{kind}{note.text}</li>;
 if(note.text.length<=SHORT_TEXT)return <li className="topic-point notes-short" data-hit={hit||undefined}><strong>{note.title}</strong>{kind}<p>{note.text}</p></li>;
 return <li className="topic-point" data-hit={hit||undefined}><details open={hit}>
  <summary><span className="topic-copy"><strong>{note.title}</strong>{kind}<span className="notes-preview" aria-hidden="true">{note.text}</span></span><ChevronDown className="topic-arrow" size={18} aria-hidden="true"/></summary>
  <div className="topic-more">{note.text}</div>
 </details></li>;
}

function ReleaseCard({release,open,query}:{release:Release;open:boolean;query:string}){
 const kinds=countKinds(release.notes);
 const pills:Pill[]=kinds.length?kinds.map(([kind,count])=>kindPill(kind,kind+' '+count)):[release.notes.length+' 項'];
 const groups=groupNotes(release.notes);
 const hasBalance=(release.families?.length??0)>0||release.changes.length>0||!!release.balancePending;
 return <details className="topic notes-release" open={open}>
  <summary>
   <span className="topic-copy"><strong>{formatReleaseLabel(release.version)} {release.title}</strong><Pills items={pills}/></span>
   <time className="notes-date" dateTime={release.date}>{release.date.slice(5).replace('-','/')}</time>
   <ChevronDown className="topic-arrow" size={20} aria-hidden="true"/>
  </summary>
  <div className="topic-body">
   {groups.map(group=><section className="notes-group" key={group.kind??'plain'}>
    {group.kind&&<h3><Pills items={[kindPill(group.kind)]}/></h3>}
    <ul className="topic-points">{group.notes.map((note,index)=><NoteItem key={index} note={note} showKind={!group.kind} query={query}/>)}</ul>
   </section>)}
   {!!release.pending?.length&&<aside className="pending-note" aria-label="待驗證項目"><strong>待驗證</strong><ul>{release.pending.map(item=><li key={item}>{item}</li>)}</ul></aside>}
   {release.snapshots&&<p className="balance-source">客戶端快照 {release.snapshots.join(' → ')}</p>}
   {hasBalance&&<p className="balance-source"><a className="topic-link" href={'?page=balance&v='+encodeURIComponent(release.version)}>看這版的職業平衡</a></p>}
  </div>
 </details>;
}

export function GameAnnouncements() {
 const {history,error}=useBalanceHistory();
 const [input,setInput]=useState('');
 const [all,setAll]=useState(false);
 if(error)return <p className="empty-state">遊戲公告載入失敗，請重新整理。</p>;
 if(!history)return <p role="status">載入遊戲公告…</p>;
 const query=input.trim();
 const found=query?history.releases.filter(release=>matchesRelease(release,query)):history.releases;
 const shown=query||all?found:found.slice(0,RECENT);
 return <div className="topic-page notes-page">
  <div className="notes-tools">
   <label className="notes-search"><Search size={18} aria-hidden="true"/><input type="search" value={input} onChange={event=>setInput(event.target.value)} placeholder="搜尋公告，例如：轉蛋、V0.33" aria-label="搜尋公告"/></label>
   <p role="status">{query?(found.length?`找到 ${found.length} 則`:'找不到符合的公告，換個詞試試'):`共 ${found.length} 則，新的在前`}</p>
   <p><a className="topic-link" href="https://ro.hans-webgametw.com/" target="_blank" rel="noreferrer">HANS 原站「最新消息」</a></p>
  </div>
  <div className="notes-list">
   {shown.map((release,index)=><ReleaseCard key={release.version+'|'+query} release={release} query={query} open={index===0||(!!query&&found.length<=3)}/>)}
  </div>
  {shown.length<found.length&&<button type="button" className="notes-more" onClick={()=>setAll(true)}>顯示更早的公告（{found.length-shown.length} 則）</button>}
 </div>;
}

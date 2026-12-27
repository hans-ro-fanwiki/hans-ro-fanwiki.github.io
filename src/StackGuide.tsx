import {useState} from 'react';
import {stack,stackCards,stackPartners,stackExtra} from './card-stack';
import './stack-guide.css';

const counts=Array.from({length:11},(_,i)=>i+2);
const rates=Array.from({length:10},(_,i)=>(i+1)*10);
const fixed=[4694,4700,4705,4706,4708] as const;
const link=(id:number,name:string)=><a key={id} href={'?page=cards&detail=card:'+id}>{name}</a>;

function Grid({joker=false}:{joker?:boolean}){
 const columns:readonly number[]=joker?rates:fixed;
 const title=joker?'鬼牌依爆擊率增加的 GS':'同卡疊加的額外 GS';
 return <div className="stack-scroll" role="region" aria-label={title} tabIndex={0}>
  <table aria-label={title}><thead><tr><th scope="col">張數</th>{columns.map(x=>
   <th scope="col" key={x}>{joker?x+'%':link(x,stackCards[x]+(x===4708?' *':''))}</th>)}</tr></thead>
   <tbody>{counts.map(n=><tr key={n}><th scope="row">{n}</th>{columns.map(x=>{
    const v=stackExtra(joker?4699:x,n,x,true);
    const capped=!joker&&n>stack.max[x as typeof fixed[number]];
    return <td key={x} style={{backgroundColor:capped?'transparent':'rgba(40,181,162,'+(.04+.46*Math.sqrt(v/(joker?1115:382)))+')'}}>{capped?'—':v}</td>;
   })}</tr>)}</tbody>
  </table>
 </div>;
}

export function StackGuide(){
 const [rate,setRate]=useState(80);
 const [copies,setCopies]=useState(9);
 return <div className="stack-guide">
  <p>12/27 16:05 起，同時裝備下列同名卡至少兩張，總戰力會額外加分。只改變顯示的 GS，傷害、爆擊率和單卡排行不變。</p>
  <h3>同卡疊加 · 額外 GS</h3>
  <p>不同強化階級合併計數。拿雙手武器時排除盾牌上的卡。每格是該張數的總加分，超過上限（—）沿用最後一格。</p>
  <Grid/>
  <p>* 狂暴小惡魔須另裝備下列任一卡，否則加分為 0。</p>
  <div className="topic-links">{stack.core.map(id=>link(id,stackPartners[id]))}</div>
  <h3>{link(4699,'異●裘卡（鬼牌）')} · 爆擊率試算</h3>
  <div className="stack-controls">
   <label>角色爆擊率 {rate}%<input type="range" min="0" max="100" step="0.1" value={rate} onChange={e=>setRate(e.target.valueAsNumber)}/></label>
   <label>鬼牌 {copies} 張<input type="range" min="1" max="12" value={copies} onChange={e=>setCopies(e.target.valueAsNumber)}/></label>
   <output aria-live="polite">額外 +{stackExtra(4699,copies,rate)} GS</output>
  </div>
  <p>依張數和角色爆擊率查表，窄螢幕可左右滑動。從第 2 張起，每張扣回已計入的 9 GS。第 9 張起觸發係數封頂，之後每多一張就少加 9，最低 0。超過 12 張按 12 張算。</p>
  <Grid joker/>
 </div>;
}

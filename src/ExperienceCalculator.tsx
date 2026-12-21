import {useMemo,useState} from 'react';
import {NumberInput} from './NumberInput';
import {defaultExperienceOptions,eventIntervals,experienceData,groupEquivalentLaps,isClosedStage,rankExperience} from './experience';
import type {ExperienceOptions} from './experience';
import {ExperienceFormula} from './ExperienceFormula';
import {ExperienceCalibration} from './ExperienceCalibration';
import {predictedKills} from './experience-calibration';
import {BarTrack} from './components/visual/Bars';
import './experience.css';

const number=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:0});
const decimal=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const laps=['一','二','三','四','五','六'];
type Metric='base'|'job';
const jobLimits:Record<ExperienceOptions['advancement'],number>={first:50,expanded:70,second:50,third:70};

function optionalNumber(value:string,min:number,max:number){
  if(value.trim()==='')return undefined;
  const parsed=Number(value);
  return Number.isFinite(parsed)?Math.min(max,Math.max(min,parsed)):undefined;
}

function sliderMultiplier(value:string,max:number){
  return Math.round((optionalNumber(value,100,max*100)??100)/5)/20;
}

export function ExperienceCalculator(){
  const [level,setLevel]=useState(String(defaultExperienceOptions.baseLevel));
  const [target,setTarget]=useState<Metric>('base');
  const [options,setOptions]=useState({...defaultExperienceOptions,baseProgress:0,jobProgress:0});
  const [gs,setGs]=useState('');
  const [monsterPercent,setMonsterPercent]=useState(String(defaultExperienceOptions.count*100));
  const [eventPercent,setEventPercent]=useState(String(defaultExperienceOptions.events*100));
  const [all,setAll]=useState(false);
  const baseLevel=optionalNumber(level,1,experienceData.base.max);
  const jobLimit=jobLimits[options.advancement];
  const count=sliderMultiplier(monsterPercent,experienceData.spawn.maxCount);
  const events=sliderMultiplier(eventPercent,experienceData.spawn.maxEvents);
  const model=useMemo(()=>({...options,count,events,baseLevel:Math.floor(baseLevel??1),jobLevel:Math.min(jobLimit,options.jobLevel),
    gs:optionalNumber(gs,0,99999)}),[options,count,events,baseLevel,jobLimit,gs]);
  const rankings=useMemo(()=>baseLevel===undefined?[]:rankExperience(model,target),[baseLevel,model,target]);
  const grouped=useMemo(()=>groupEquivalentLaps(rankings,target),[rankings,target]);
  const best=grouped[0]?.preferred;
  const label=target==='base'?'Base':'Job';
  const intervals=eventIntervals(events);
  const rankingMax=Math.max(1,best?.[target]??0);
  const update=<Key extends keyof ExperienceOptions>(key:Key,value:ExperienceOptions[Key])=>{
    setOptions(previous=>({...previous,[key]:value}));
  };
  const practical=target==='base'?baseLevel!==experienceData.base.max:model.jobLevel<jobLimit;
  return <section className="xp-panel" aria-label="經驗計算">
    <div className="segment xp-target" role="group" aria-label="練等目標">
      <button type="button" className={target==='base'?'on':''} aria-pressed={target==='base'} onClick={()=>setTarget('base')}>Base 經驗</button>
      <button type="button" className={target==='job'?'on':''} aria-pressed={target==='job'} onClick={()=>setTarget('job')}>Job 經驗</button>
    </div>
    <div className="xp-fields">
      <label>目前 Base Lv<input type="number" min={1} max={99} placeholder="輸入 1–99" value={level} onChange={event=>setLevel(event.target.value)} /></label>
      <label>目前戰力 GS（選填）<input type="number" min={0} placeholder="選填，篩選門檻" value={gs} onChange={event=>setGs(event.target.value)} /></label>
      <label>已解鎖的最高週目<select value={options.maxLap} onChange={event=>update('maxLap',Number(event.target.value))}>
        {laps.map((lap,index)=><option key={lap} value={index+1}>{lap}周目</option>)}
      </select></label>
      {target==='job'&&<>
        <label>目前職業階段<select value={options.advancement} onChange={event=>update('advancement',event.target.value as ExperienceOptions['advancement'])}>
          <option value="first">一轉</option><option value="expanded">忍者／神槍手</option><option value="second">二轉</option><option value="third">三轉</option>
        </select></label>
        <label>目前 Job Lv<NumberInput min={1} max={jobLimit} value={model.jobLevel} onNumber={n=>update('jobLevel',Math.floor(n))}/></label>
      </>}
    </div>
    <div className="xp-fields xp-difficulty">
      <label>怪物數量（遊戲設定 %）<input type="number" min={100} max={experienceData.spawn.maxCount*100} step={5}
        value={monsterPercent} onChange={event=>setMonsterPercent(event.target.value)} onBlur={()=>setMonsterPercent(String(Math.round(count*100)))}/></label>
      <label>事件數量（遊戲設定 %）<input type="number" min={100} max={experienceData.spawn.maxEvents*100} step={5}
        value={eventPercent} onChange={event=>setEventPercent(event.target.value)} onBlur={()=>setEventPercent(String(Math.round(events*100)))}/></label>
    </div>
    <details className="xp-advanced">
      <summary>進階試算 <small>{options.serverExp}× 全服經驗 · {options.season?'含活動':'不含活動'}</small></summary>
      <p className="xp-hint">菁英每 {decimal.format(intervals.elite)} 秒（5×） · 怪物潮每 {decimal.format(intervals.horde)} 秒</p>
      <div className="xp-fields">
        <label>開局 Base 經驗進度（%）<NumberInput min={0} max={99.9} value={Math.round(options.baseProgress*1000)/10} onNumber={n=>update('baseProgress',n/100)}/></label>
        {target==='base'&&<><label>實測職業階段<select value={options.advancement} onChange={event=>update('advancement',event.target.value as ExperienceOptions['advancement'])}><option value="first">一轉</option><option value="expanded">忍者／神槍手</option><option value="second">二轉</option><option value="third">三轉</option></select></label><label>實測開局 Job Lv<NumberInput min={1} max={jobLimit} value={model.jobLevel} onNumber={n=>update('jobLevel',Math.floor(n))}/></label></>}
        <label>開局 Job 經驗進度（%）<NumberInput min={0} max={99.9} value={Math.round(options.jobProgress*1000)/10} onNumber={n=>update('jobProgress',n/100)}/></label>
        <label>全服經驗倍率<select value={options.serverExp} onChange={event=>update('serverExp',Number(event.target.value))}>
          {[1,1.25,1.5,1.75,2,2.5,3,4,5].map(multiplier=><option key={multiplier} value={multiplier}>{multiplier}×</option>)}
        </select></label>
      </div>
      <label className="xp-checkbox"><input type="checkbox" checked={options.season} onChange={event=>update('season',event.target.checked)}/>納入活動關卡（依遊戲開放狀態）</label>
      <label className="xp-checkbox"><input type="checkbox" checked={options.includeClosed??false} disabled={!options.season} onChange={event=>update('includeClosed',event.target.checked)}/>也列出目前未開放的活動關卡（參考用）</label>
    </details>

    {best?<div className="xp-results">
      <div className="xp-results-heading"><h2>單場 {label} 經驗排行</h2><span>理論試算</span></div>
      {!practical&&<p className="xp-hint">目前已滿等，僅供經驗參考。</p>}
      {target==='base'&&baseLevel!==undefined&&baseLevel<experienceData.lap.minLv&&<p className="xp-hint">Lv {experienceData.lap.minLv} 前同圖高週目 Base 倍率相同。</p>}
      <ol className="xp-list" role="list" aria-label={`單場 ${label} 經驗排行`}>
        {grouped.slice(0,all?undefined:5).map(({preferred:row,variants})=><li key={row.stage.id+'-'+row.lap}>
          <div className="xp-rank-line">
            <div className="xp-rank-info"><strong>{row.stage.name}</strong>
              <small>{laps[row.lap-1]}週目 · 門檻 {number.format(row.stage.gs[row.lap-1]??0)} GS{row.stage.pending?' · 開放待確認':''}{isClosedStage(row.stage)?' · 未開放':''}</small>
            </div>
            <div className="xp-score"><strong>{number.format(row[target])}<small>／場</small></strong></div>
          </div>
          <BarTrack value={row[target]} domain={[0,rankingMax]}/>
          <small>怪物平均 Lv {decimal.format(row.rule.averageLevel)} · 理論 {number.format(predictedKills(row))} 隻</small>
          {variants.length>1&&<details className="xp-lap-details">
            <summary>另有 {variants.length-1} 個同收益週目</summary>
            <ul>{variants.slice(1).map(variant=><li key={variant.lap}><span>{laps[variant.lap-1]}週目</span><span>門檻 {number.format(variant.stage.gs[variant.lap-1]??0)} GS</span><strong>{number.format(variant[target])}／場</strong></li>)}</ul>
          </details>}
        </li>)}
      </ol>
      {grouped.length>5&&<button className="xp-return" type="button" onClick={()=>setAll(current=>!current)}>{all?'只顯示前五名':`顯示全部 ${grouped.length} 個不同收益選項`}</button>}
    </div>:<p className="xp-hint">{baseLevel===undefined?'輸入目前 Base Lv，查看可刷關卡的經驗排名。':'目前 GS 和周目設定下沒有符合的關卡。'}</p>}
    <p className="xp-hint">單刷理論試算，不含清怪速度與死亡影響，實際以通關結算為準。</p>
    <ExperienceCalibration options={model}/>
    <ExperienceFormula baseLevel={baseLevel}/>
  </section>;
}

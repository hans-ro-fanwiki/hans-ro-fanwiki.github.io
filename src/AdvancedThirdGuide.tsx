import update from './data/hans-20261210.json';

const adv=update.advancedThirdJob;

export function AdvancedThirdGuide(){
 return <section aria-labelledby="advanced-third">
  <h3 id="advanced-third">進階三轉</h3>
  <p>不是新的轉職任務，也沒有新職業可選：<strong>三轉角色轉生 {adv.rebirthRequired} 次</strong>後解鎖，內容是兩項加成。次數由伺服器設定（預設 {adv.rebirthRequired} 次），外觀與技能增幅分開判定。</p>
  <ul>
   <li><strong>轉生職外觀</strong>：到角色面板「外觀」分頁換成騎士領主、超魔導士等造型，只改外觀。<a href="?page=combat#cosmetics">查看全部進階外觀</a></li>
   <li><strong>招牌技能增幅</strong>：指定技能傷害提高，PvP 不適用。十字斬首者沒有招牌技能增幅。</li>
  </ul>
  <p>V0.25.1 起，解鎖時會顯示祝賀，角色面板和選角畫面出現「進階三轉」徽章，招牌技能的傷害數字改為淡金色。</p>
  <details className="combat-details">
   <summary>各職業招牌技能倍率</summary>
   <table className="wiki-mini-table" aria-label="進階三轉招牌技能倍率">
    <thead><tr><th scope="col">三轉（轉生職）</th><th scope="col">招牌技能</th><th scope="col">遠征</th><th scope="col">團本</th></tr></thead>
    <tbody>{adv.entries.flatMap(job=>job.skills.map(skill=><tr key={job.jobId+'-'+skill.id}>
     <th scope="row">{job.jobName}<br/><small>{job.transcendentName}</small></th><td>{skill.name}</td><td>×{skill.expedition}</td><td>×{skill.raid}</td>
    </tr>))}</tbody>
   </table>
  </details>
 </section>;
}

import './raid-rules.css';
import rules from './data/hans-raids.json';
const R=rules.difficultyRules;
import {raidHpText,raidMultiplierText} from './raid-difficulties';
export function RaidDifficultyRules({hard}:{hard:{bossHpYi:number[];minutes:number;dailyNormal:number}}) {
 return <details className="stage-lap-note raid-difficulty-rules"><summary>惡夢／地獄難度規則</summary>
  <div className="table-scroll"><table>
   <thead><tr><th>難度</th><th>王血</th><th>小怪與精英血</th><th>怪物傷害</th><th>全隊倒地上限</th></tr></thead>
   <tbody>{R.names.map((name,i)=><tr key={name}><th scope="row">{name}</th><td>{raidHpText(hard.bossHpYi[i])}</td><td>{raidMultiplierText(R.minionHp[i])}</td><td>{raidMultiplierText(R.damage[i])}</td><td>{R.wipeCap[i]}</td></tr>)}</tbody>
  </table></div>
  <p>惡夢以上時限 {hard.minutes} 分鐘；普通每日 {hard.dailyNormal} 次。{R.dailyNote}</p>
  <p>入場費：首次通關前免費；惡夢 ×{R.feeMultiplier.nightmare}、地獄以上 ×{R.feeMultiplier.hell}（一場最多 {R.feeMultiplier.maxFee.toLocaleString('zh-TW')} 點）。{R.unlock}{R.firstDrop}</p>
  <p className="raid-detail-meta">來源：遊戲內遠征副本管理員視窗（{R.verifiedAt}），地獄Ⅴ依 V0.28.37 公告；V0.34.0 起首領變強，實際王血以遊戲內視窗為準。</p>
 </details>;
}

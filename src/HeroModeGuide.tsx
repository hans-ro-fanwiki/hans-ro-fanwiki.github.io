import hero from './data/hans-hero.json';

const power=(n:number)=>n.toLocaleString('en-US');
const strength=[['王 HP','bossHp'],['小怪 HP','mobHp'],['王傷害','bossDamage'],['小怪傷害','mobDamage'],['怪物數量','count'],['王招冷卻','skillCooldown'],['王招傷害（再乘王傷害）','skillDamage']] as const;

export function HeroModeGuide(){
 return <section aria-labelledby="hero-mode">
  <h3 id="hero-mode">第四章英雄模式（V{hero.version}）</h3>
  <p>第四章四個關卡的加強版，分{hero.tiers.map(t=>t.name).join('、')}三級。V0.25.0 公告為「近期陸續開放」；關卡視窗有沒有出現「英雄模式」按鈕，以遊戲內為準。</p>
  <ul>
   <li><strong>解鎖</strong>：「{hero.tiers[0].name}」需打倒該關第 {hero.unlockLap} 週目（・改⁵）MVP；「{hero.tiers[1].name}」「{hero.tiers[2].name}」需先通關同一關的前一級。帳號內任一角色達成即可。</li>
   <li><strong>組隊</strong>：2～4 人，每位隊員都要解鎖該級且戰力達標。難度滑桿固定。</li>
   <li><strong>復活</strong>：每人每場有次數上限，帶歐西里斯卡再多 {hero.osirisBonusRevives} 次（帶多張不疊加）。</li>
   <li><strong>保底</strong>：每個帳號每天 1 件「・T10・英雄」裝備（公告稱 T11 級），三級、四關共用，可交易，級別越高品質越好。當天拿過後，通關仍有一般掉落。</li>
   <li><strong>通關獎勵</strong>：同一級四關全通，取得該級時裝與稱號。伺服器開啟排行時，另有通關時間排行榜（單人／組隊）。</li>
  </ul>

  <h4>各級戰力門檻與獎勵</h4>
  <table className="wiki-mini-table" aria-label="英雄模式戰力門檻與獎勵">
   <thead><tr><td/>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
   <tbody>
    {hero.stages.map((s,i)=><tr key={s.id}><th scope="row">{s.name}</th>{hero.tiers.map(t=><td key={t.tier}>{power(t.gates[i])}</td>)}</tr>)}
    <tr><th scope="row">每場復活</th>{hero.tiers.map(t=><td key={t.tier}>{t.revives} 次</td>)}</tr>
    <tr><th scope="row">時裝</th>{hero.tiers.map(t=><td key={t.tier}>{t.costume.name}</td>)}</tr>
    <tr><th scope="row">稱號</th>{hero.tiers.map(t=><td key={t.tier}>{t.title}</td>)}</tr>
   </tbody>
  </table>

  <h4>相對第四章第 {hero.unlockLap} 週目的強度</h4>
  <table className="wiki-mini-table" aria-label="英雄模式強度倍率">
   <thead><tr><td/>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
   <tbody>{strength.map(([label,key])=><tr key={key}><th scope="row">{label}</th>{hero.tiers.map(t=><td key={t.tier}>×{t[key]}</td>)}</tr>)}</tbody>
  </table>
  <p>倍率、上表的戰力門檻與復活次數都是遊戲程式的預設值，伺服器可以調整，以遊戲內顯示為準。王招傷害倍率疊在王傷害上，例如「{hero.tiers[0].name}」王招約為一般第 {hero.unlockLap} 週目的 {hero.tiers[0].bossDamage*hero.tiers[0].skillDamage} 倍。</p>

  <h4>英雄精英</h4>
  <p>局內定時出現帶詞綴的精英（剛好有其他公告時會稍微延後）：{hero.tiers.map(t=>`${t.name}每 ${t.eliteEvery} 秒、${t.eliteAffixes}詞綴`).join('；')}。</p>
  <ul>{hero.affixes.map(a=><li key={a.name}><strong>【{a.name}】</strong>{a.text}</li>)}</ul>

  <h4>各關機制（一般模式與英雄模式）</h4>
  {hero.stages.map(s=><details className="combat-details" key={s.id}>
   <summary>{s.name}</summary>
   <ul>
    <li>{s.mechanic}</li>
    <li><strong>英雄模式追加</strong>：{s.heroExtra}</li>
    {s.twinHealPct!==null&&<li>雙王靠近時每秒各回 {s.twinHealPct}% HP，需要拉開打。</li>}
    {s.bosses.map(b=><li key={b.id}><strong>{b.name}</strong>：{b.skills.join(' ')}</li>)}
   </ul>
  </details>)}
  <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a></p>
 </section>;
}

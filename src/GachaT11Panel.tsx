import v0270 from './data/hans-v0270.json';
import v0370 from './data/hans-v0370.json';
import {CHAPTER5_ENHANCED} from './equipment-difficulty';
import {PendingBadge} from './PendingBadge';
import {Point,Points} from './TopicCards';

const {t11,mythic}=v0270.gacha;
const {gachaT11,t11Hell5,pvpHalvedModes}=v0370.hell5Multipliers;

/** 等級選「T11（轉蛋／神話）」時的說明；轉蛋獎池清單要登入轉蛋機才看得到。 */
export function GachaT11Panel({onShowGrade}:{onShowGrade:()=>void}){
 return <section className="gacha-t11" aria-labelledby="gacha-t11-title">
  <h2 id="gacha-t11-title">轉蛋可取得的兩種 T11</h2>
  <Points>
   <Point title="T11（極稀有）" pills={['額外詞綴 ×'+t11.affixMultiplier,'整件 ×'+gachaT11.after]}/>
   <Point title={mythic.difficulty+'（神話）'} pills={[['time','機率 '+mythic.chancePercent+'%'],'額外詞綴 ×'+mythic.affixMultiplier,'整件 ×'+t11Hell5.after,['warn','不能用保底選']]}/>
  </Points>
  <p className="tier-note">以上整件倍率於 {pvpHalvedModes.join('／')} 依原規則減半計算；副本「地獄Ⅴ」首領掉落的每件裝備也有 5% 機率升為 T11・地獄Ⅴ。神話額外詞綴 ×{mythic.affixMultiplier} 來自客戶端資料，尚未於遊戲內核對。</p>
  <p className="tier-note"><PendingBadge label="待補" reason="login"/> 轉蛋 T11 獎池清單與一般 T11 機率請以遊戲內轉蛋機「獎池一覽」與「機率表」為準。</p>
  <div className="gacha-t11-links"><a className="search-more" href="?page=events#gacha">轉蛋機說明</a><button type="button" className="search-more" onClick={onShowGrade}>看 T11 級精良品</button></div>
 </section>;
}
export function T11GradeNote(){
 return <p className="tier-note">名稱是 T10，能力以有效 Tier 11 計算：整件 ×{CHAPTER5_ENHANCED.multiplier}、額外詞綴 ×{CHAPTER5_ENHANCED.extraMultiplier}。撿到後由伺服器決定是否升級，機率未公開。英雄關卡的「T10・英雄」也是 T11 級，<a href="?page=events#hero-mode">看英雄模式</a>。</p>;
}

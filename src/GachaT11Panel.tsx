import v0270 from './data/hans-v0270.json';
import {CHAPTER5_ENHANCED} from './equipment-difficulty';
import {PendingBadge} from './PendingBadge';
import {Point,Points} from './TopicCards';

const {t11,mythic}=v0270.gacha;

/** 等級選「T11（轉蛋限定）」時的說明；獎池清單要登入轉蛋機才看得到。 */
export function GachaT11Panel({onShowGrade}:{onShowGrade:()=>void}){
 return <section className="gacha-t11" aria-labelledby="gacha-t11-title">
  <h2 id="gacha-t11-title">T11 只有轉蛋抽得到，共兩種</h2>
  <Points>
   <Point title="T11（極稀有）" pills={['額外詞綴 ×'+t11.affixMultiplier,'整件 ×'+t11.itemMultiplier+' 以上']}/>
   <Point title={mythic.difficulty+'（神話）'} pills={[['time','機率 '+mythic.chancePercent+'%'],'額外詞綴 ×'+mythic.affixMultiplier,'整件 ×'+mythic.itemMultiplier+' 以上',['warn','倍率待驗證'],['warn','不能用保底選']]}/>
  </Points>
  <p className="tier-note"><PendingBadge/> 神話的詞綴與整件倍率來自客戶端資料，還沒在遊戲內核對。</p>
  <p className="tier-note"><PendingBadge label="待補" reason="login"/> 哪些裝備會出 T11、一般 T11 的機率：要看轉蛋機的「獎池一覽」與「機率表」。整件 ×{t11.itemMultiplier} 是 V0.34.0 提高前的倍率，現在的倍率由伺服器設定。</p>
  <div className="gacha-t11-links"><a className="search-more" href="?page=events#gacha">轉蛋機說明</a><button type="button" className="search-more" onClick={onShowGrade}>看 T11 級精良品</button></div>
 </section>;
}
export function T11GradeNote(){
 return <p className="tier-note">名稱是 T10，能力以有效 Tier 11 計算：整件 ×{CHAPTER5_ENHANCED.multiplier}、額外詞綴 ×{CHAPTER5_ENHANCED.extraMultiplier}。撿到後由伺服器決定是否升級，機率未公開。英雄關卡的「T10・英雄」也是 T11 級，<a href="?page=events#hero-mode">看英雄模式</a>。</p>;
}

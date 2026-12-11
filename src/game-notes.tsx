import {CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT,CHAPTER5_T10_TEXT} from './equipment-difficulty';
import {AdvancedThirdGuide} from './AdvancedThirdGuide';
import {HeroModeGuide} from './HeroModeGuide';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT} from './v0220';
import v0260 from './data/hans-v0260.json';
import {PendingBadge} from './PendingBadge';

export const gameSite='https://ro.hans-webgametw.com/';

const festivalStages:Record<string,{cardNote?:string;duo?:string;intruder:string;mvp:string;length:number;points?:number;exclusiveCards?:string;poolName?:string}>={
 louyang:{duo:'5:30 豬婆龍、紙妖',intruder:'8:00 墨蛇君',mvp:'13:30 白素貞',length:16,points:13},
 xmas:{duo:'8:40 卡崙、卡崙寶寶',intruder:'7:10 冰暴騎士',mvp:'12:30 安東尼奧',length:15,points:12},
 c4f_dongzhi:{intruder:'8:00 冰暴騎士（掉冬至・冰暴騎士卡片 #4993）',mvp:'12:30 卡崙（掉冬至・卡崙卡片 #4992）',length:15,exclusiveCards:'冬至・卡崙卡片、冬至・冰暴騎士卡片（成套【冬至長夜】）',poolName:'冬至'},
 c4f_newyear:{intruder:'8:00 白素貞（掉新年・白素貞卡片 #4995）',mvp:'12:30 豬婆龍（掉新年・豬婆龍卡片 #4994）',length:15,exclusiveCards:'新年・豬婆龍卡片、新年・白素貞卡片（成套【龍蛇賀歲】）',poolName:'新年'},
 c5f_frost:{intruder:'8:00 不死的柯謝伊',mvp:'12:30 硬石猛瑪',length:15,exclusiveCards:'硬石猛瑪、不死的柯謝伊、藤獅卡片',cardNote:'節慶卡掉落由伺服器開啟時，MVP 與闖入首領的卡擲骰寄至信箱；藤獅卡片只能在節慶 NPC 抽到（V0.26.0 公告，機率由伺服器設定）。'},
 c5f_lunar:{intruder:'8:00 讓特',mvp:'12:30 嗒妮小姐',length:15,exclusiveCards:'嗒妮小姐、讓特、新年娃娃卡片',cardNote:'節慶卡掉落由伺服器開啟時，MVP 與闖入首領的卡擲骰寄至信箱；新年娃娃卡片只能在節慶 NPC 抽到（V0.26.0 公告，機率由伺服器設定）。'},
};

export function FestivalNotes({id}:{id:string}){
 const event=festivalStages[id];
 if(!event)return null;
 return <div className="stage-lap-note">
  <strong>活動流程</strong>
  <ul>
   {event.duo&&<li>雙王 {event.duo}。靠近時互相回血，擊倒一隻後另一隻會強化並召怪。</li>}
   <li>闖入首領 {event.intruder}{event.exclusiveCards?'。':'（10% 機率）。遇到時須擊倒才能通關，擊倒後額外獲得 1 點節慶點數。'}</li>
   <li>MVP {event.mvp}。全關 {event.length} 分鐘{event.points?`，至少撐過 ${event.points} 分鐘才能獲得節慶點數`:'（撐到 MVP 出場通關可累積該關獨立節慶點數）'}。</li>
   {event.cardNote&&<li>戰力門檻為用戶端內建值（比照次元裂縫同週目換算），伺服器可調整，以遊戲內顯示為準。</li>}
   {event.cardNote&&<li>專屬卡片：{event.exclusiveCards}。{event.cardNote}</li>}
   {event.exclusiveCards&&!event.cardNote&&<li>專屬卡片與抽獎池：{event.exclusiveCards}。MVP 與闖入首領掉落由伺服器開關控制、擲骰後寄至信箱；依 V0.24.0 公告，節慶司儀「{event.poolName}」獎池亦有小機率抽到這 2 張專屬卡（實際機率由伺服器設定）。</li>}
  </ul>
  活動開放狀態依遊戲內為準。
 </div>;
}

export function GameNotes({standalone=false}:{standalone?:boolean}){
 const Wrap=standalone?'div':'details';
 return <Wrap className="stage-lap-note">
  {!standalone&&<summary>世界王與其他活動</summary>}
  <section aria-labelledby="chapter-5">
   <h3 id="chapter-5">第五章・沙之王朝（V0.25.0）</h3>
   <p><strong>12/10 V0.25.0 第五章已開放。</strong>共 4 張地圖（索格拉特沙漠、螞蟻地獄、人面獅身像、次元裂縫），其中第 3、4 關為雙頭目（雙王靠近時每秒各回 1.5% HP），次元裂縫約 8:00 出現闖入 Boss 魔王莫洛克（是否出現由伺服器決定）。第一週目需通關第四章六週目「生體工學研究所・最深處」且戰力達 13,000 以上（各關、各週目門檻 13,000～16,600）。第二週目起，第 1 關改需通關第五章上一週目的「次元裂縫・魔王甦醒」；同週目其餘關卡需先通關前一關。</p>
   <p>{CHAPTER5_T10_TEXT}</p>
   <p>新增 17 張卡片（含 7 張王卡與【魔王之軀】套裝）、8 件新裝備、4 隻新寵物（泥人、黑蟻、帕莎納、半龍人）。<a href="?page=stages&ch=5">查看第五章關卡及掉落圖鑑</a> · <a href="?page=sets">查看沙之王朝套裝</a></p>
   <p><strong>第四章英雄模式</strong>：第四章各關的加強版，分三級。<a href="?page=events#hero-mode">查看解鎖條件、戰力門檻、獎勵與各關機制</a></p>
   <p><strong>第五章英雄模式（V{v0260.version}）</strong>：第五章六週目通關後開放，戰力門檻 {v0260.heroChapter5.tiers.map(t=>t.minPower.toLocaleString('en-US')).join('／')} 起。<a href="?page=events#hero-mode-c5">查看第五章英雄模式與英雄卡</a></p>
  </section>
  <section aria-labelledby="festival-c5">
   <h3 id="festival-c5">節慶關卡「{v0260.festivals.map(f=>f.name).join('」「')}」（V{v0260.version}）</h3>
   <p>在第五章分頁，標示「特殊關卡」，開放到 {v0260.festivalUntil}。第五章最後一關能打到第幾週目，節慶關就能打到第幾週目，兩關互不影響。</p>
   <ul>{v0260.festivals.map(f=><li key={f.name}><strong>{f.name}</strong>：由{f.host}坐鎮，闖入者是{f.intruder}。</li>)}</ul>
   <p>新增 {v0260.festivalNewCards} 張卡片：王和闖入者的卡由伺服器擲骰，2 張小王卡只能在節慶 NPC 抽到；另有「{v0260.festivalSets.join('」「')}」。</p>
   <p><a href="?page=stages&ch=5">查看節慶關卡、怪物與掉落</a> · <a href="?page=sets">查看套裝</a></p>
  </section>
  <section aria-labelledby="gacha">
   <h3 id="gacha">轉蛋機（V{v0260.version}）</h3>
   <p>廣場的轉蛋機，用「轉蛋代幣」抽獎。單抽 {v0260.gacha.single} 枚、十連抽 {v0260.gacha.ten.toLocaleString('en-US')} 枚，機率相同。</p>
   <ul>
    <li><strong>代幣來源</strong>：{v0260.gacha.tokenSources.join('、')}；全部合計每週最多 {v0260.gacha.tokenWeeklyCap.toLocaleString('en-US')} 枚。</li>
    <li><strong>獎池</strong>：{v0260.gacha.pool.join('、')}。機率表和獎池一覽在轉蛋機裡。</li>
    <li><strong>保底</strong>：累積 {v0260.gacha.pity} 點可以自選獎品。抽到 {v0260.gacha.announceFrom} 會全服公告。</li>
    <li><strong>交易</strong>：代幣可以交易、拍賣、擺攤；拍賣、擺攤只能用 {v0260.gacha.tokenTradeHours} 小時前入帳的代幣。</li>
   </ul>
   <p className="combat-note"><PendingBadge reason="announcement"/> 各獎品機率、保底點數怎麼累積、各來源給幾枚代幣，公告沒寫，以轉蛋機內顯示為準。</p>
  </section>
  <section aria-labelledby="chapter-4">
   <h3 id="chapter-4">第四章・禁忌的實驗</h3>
   <p><strong>12/5 第四章已開放。</strong> V0.21.0 更新第四章卡片、裝備與戰力門檻。{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT}</p>
   <p>{CHAPTER4_V0220_TEXT}</p>
   <p>{FESTIVAL_V0220_TEXT}</p>
   <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a>：已依 V0.22.0 客戶端重新核對四圖、六週目門檻、怪物、雙頭目、卡片與裝備掉落。</p>
  </section>
  <HeroModeGuide/>
  <AdvancedThirdGuide/>
  <section aria-labelledby="battlefield">
   <h3 id="battlefield">主戰場</h3>
   <p>公告開放時間為每日 21:00～22:00（台灣時間），從第三主城進入。蒼鷹軍與赤獅軍爭奪三個據點，參戰滿 5 分鐘可獲禮包。</p>
   <p>依 12/5 公告，活動首場入場送 1 張獸人英雄卡片。卡片等級依已通關的週目發放，最高改⁵。</p>
   <p>V0.22.1 公告指出，主戰場誤判造成的帳號限制已解除，並改善連線。<a href="?page=notes">查看遊戲公告</a></p>
  </section>
  <h3>世界王</h3>
  <p>11/22 公告為暫停維修，當前狀態以遊戲內為準。11/21 規則為每場 10 個戰場、每個戰場 400 人，全服共 4,000 席，設參加獎與傷害排名獎。</p>
  <h3>無限之塔</h3>
  <p>樓層隨第二章延伸。開放樓層依各角色進度；節慶關卡不列入塔的進度。</p>
  <p>樓層頭飾獎勵（V0.19.1 客戶端資料）：20 層 羽毛帽、50 層 大嘴鳥髮圈、100 層 飛行魔書帽、150 層 女武神羽毛髮圈、200 層 飛里樂之羽翼、300 層 月桂樹頭冠、400 層 黑暗頭盔、500 層 勝利之翼、700 層 皇帝的月桂冠、1000 層 王者之冠。領取條件與道具效果尚未核實。</p>
  <h3>闖入 Boss 的出現時間</h3>
  <p>依客戶端關卡腳本，闖入 Boss 排定在局內約 8:00 出現（聖誕關為 7:10）；是否出現由伺服器決定。客戶端第一次檢查時若已超過排定時間約 5 秒（例如中途重新連線），該局不再觸發。劇情關與無限之塔沒有闖入 Boss。以上為客戶端靜態解析，未經伺服器實測。</p>
  <h3>節慶司儀與卡片回收</h3>
  <p>公告列出元宵燈會裝備池 32 件，聖誕裝備池含燈會裝備共 119 件。卡片回收員已加入第二章卡片，各池的個別品項請以遊戲內為準。{FESTIVAL_V0220_TEXT}</p>
  <a href={gameSite}>漢斯服最新消息</a>
 </Wrap>;
}

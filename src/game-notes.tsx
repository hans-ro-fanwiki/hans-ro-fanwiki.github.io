import {useEffect,useState} from 'react';
import {StackGuide} from './StackGuide';
import {Anvil,Dices,FlaskConical,Gift,Hammer,Map as MapIcon,MessagesSquare,PartyPopper,ScrollText,Shield,Siren,Skull,Snowflake,Sparkles,Swords,TowerControl,Users,Wrench} from 'lucide-react';
import {Point,Points,Topic,TopicGroup,TopicPage} from './TopicCards';
import {CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT,CHAPTER5_T10_TEXT} from './equipment-difficulty';
import {AdvancedThirdGuide} from './AdvancedThirdGuide';
import {HeroModeGuide} from './HeroModeGuide';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT} from './v0220';
import {rulesUpdate,mercenary,guildUpgrades} from './data/hans-v02824.json';
import v0260 from './data/hans-v0260.json';
import v0270 from './data/hans-v0270.json';
import v0370 from './data/hans-v0370.json';
import v0390 from './data/hans-v0390.json';
import v0400 from './data/hans-v0400.json';
import twoHanded from './data/hans-two-handed.json';
import shieldRules from './data/hans-shield-onehand.json';
import fusionRules from './data/hans-card-fusion.json';
import v0282 from './data/hans-v0282.json';
import {mergeThresholds} from './monster-merge';
import {THORNS} from './thorns-bosses';
import {PendingBadge} from './PendingBadge';
import bd1 from './data/hans-bd1.json';

const lostDragon=bd1.worldBossLostDragon;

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
   {event.cardNote&&<li>戰力門檻為參考值（比照次元裂縫同週目換算），實際以遊戲內顯示為準。</li>}
   {event.cardNote&&<li>專屬卡片：{event.exclusiveCards}。{event.cardNote}</li>}
   {event.exclusiveCards&&!event.cardNote&&<li>專屬卡片與抽獎池：{event.exclusiveCards}。MVP 與闖入首領掉落由伺服器開關控制、擲骰後寄至信箱；依 V0.24.0 公告，節慶司儀「{event.poolName}」獎池亦有小機率抽到這 2 張專屬卡（實際機率由伺服器設定）。</li>}
  </ul>
  活動開放狀態依遊戲內為準。
 </div>;
}

const n=(value:number)=>value.toLocaleString('en-US');
const card=(id:number,name:string)=><a href={'?page=cards&detail=card:'+id}>{name}</a>;
const GROUPS=[['events-now','限時與每日'],['events-chapters','章節與英雄'],['events-play','常駐玩法'],['events-versions','版本更新']] as const;
const taipeiToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());

function TimedTopics(){
 const [today,setToday]=useState(taipeiToday);
 const [newYearEnded,setNewYearEnded]=useState(()=>Date.now()>=Date.parse(v0400.newYear.end));
 useEffect(()=>{
  const sync=()=>{setToday(prev=>{const next=taipeiToday();return next===prev?prev:next;});setNewYearEnded(Date.now()>=Date.parse(v0400.newYear.end));};
  const onVis=()=>{if(document.visibilityState==='visible')sync();};
  const timer=window.setInterval(sync,60_000);
  document.addEventListener('visibilitychange',onVis);
  return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',onVis);};
 },[]);
 const xmasEnded=today>'2027-01-03';
 const festivalC5Ended=today>'2027-03-01';
 const xmasNode=<Topic key="xmas-city" id="xmas-city" icon={Snowflake} title="聖誕主城" pills={[xmasEnded?['warn','已結束（2027/1/3）']:['time','到 2027/1/3 晚上'],'雪景','聖誕音樂']}>
  <p>主城換上雪景與聖誕裝飾，普隆德拉、斐揚、吉芬換聖誕音樂。</p>
 </Topic>;
 const festivalC5Node=<Topic key="festival-c5" id="festival-c5" icon={PartyPopper} title={v0260.festivals.map(f=>f.name).join('、')+'（節慶關卡）'} pills={[festivalC5Ended?['warn','已結束（2027/'+v0260.festivalUntil+'）']:['time','到 2027/'+v0260.festivalUntil],'第五章特殊關卡',['good',`新卡 ${v0260.festivalNewCards} 張`]]}>
  <Points>
   {v0260.festivals.map(f=><Point key={f.name} title={f.name} pills={['王：'+f.host,'闖入：'+f.intruder]}/>)}
   <Point title="可打週目" pills={[['need','同第五章最後一關']]}>第五章最後一關能打到第幾週目，節慶關就能打到第幾週目，兩關互不影響。</Point>
   <Point title="新卡片" pills={['王與闖入者掉卡','小王卡只能抽']}>王和闖入者的卡由伺服器擲骰，2 張小王卡只能在節慶 NPC 抽到；另有「{v0260.festivalSets.join('」「')}」。</Point>
  </Points>
  <p><a href="?page=stages&ch=5">查看節慶關卡、怪物與掉落</a> · <a href="?page=sets">查看套裝</a></p>
 </Topic>;
 const newYearNode=<Topic key="newyear-bonus" id="newyear-bonus" icon={Gift} title="元旦獎勵加倍" pills={[newYearEnded?["warn","已結束（2027/1/1）"]:["time","2027/1/1 23:00 截止"],"獎勵與上限 ×2"]} open={!newYearEnded}><p>{v0400.newYear.summary}</p><p className="combat-note">{v0400.newYear.excluded}</p></Topic>;
 const activeTimed=[!newYearEnded&&newYearNode,!xmasEnded&&xmasNode,!festivalC5Ended&&festivalC5Node].filter(Boolean);
 const endedTimed=[newYearEnded&&newYearNode,xmasEnded&&xmasNode,festivalC5Ended&&festivalC5Node].filter(Boolean);
 return <TopicGroup id="events-now" title="限時與每日">
  {activeTimed}
  <Topic id="battlefield" icon={Swords} title="主戰場" pills={[['time','每日 21:00～22:00'],['need','參戰滿 5 分鐘'],['good','禮包']]}>
   <Points>
    <Point title="玩法" pills={['蒼鷹軍 vs 赤獅軍','搶 3 個據點']}>從第三主城進入，時間為台灣時間。</Point>
    <Point title="首場獎勵" pills={[['good','獸人英雄卡片 ×1'],'最高改⁵']}>依 2026/12/5 公告，活動首場入場送 1 張獸人英雄卡片。卡片等級依已通關的週目發放。</Point>
    <Point title="帳號限制誤判" pills={['V0.22.1 已解除']} link={<a href="?page=notes">查看遊戲公告</a>}>V0.22.1 公告指出，主戰場誤判造成的帳號限制已解除，並改善連線。</Point>
   </Points>
  </Topic>
  <Topic id="world-boss" icon={Skull} title="世界王" pills={[['time','每週固定輪替'],'新王：'+lostDragon.name]}>
   <p><a href="?page=combat#worldboss">看世界王輪替表</a></p>
   <details className="combat-details" id="world-boss-lost-dragon">
    <summary>新世界王「{lostDragon.name}」（V0.29.0）</summary>
    <p>外觀獎勵頭飾「<a href={'?page=items&detail=item:'+lostDragon.headgear.id}>{lostDragon.headgear.name}</a>」（#{lostDragon.headgear.id}，附「{lostDragon.headgear.lookName}」外觀），另有 <a href={'?page=cards&detail=card:'+lostDragon.cardId}>{lostDragon.name}卡片</a>。開放時段與獎勵機率以遊戲內為準。</p>
   </details>
   <p className="combat-note">2026/11/22 公告為暫停維修，當前狀態以遊戲內為準。2026/11/21 規則為每場 10 個戰場、每個戰場 400 人，全服共 4,000 席，設參加獎與傷害排名獎。</p>
  </Topic>
  <Topic id="gacha" icon={Dices} title="轉蛋機" pills={['單抽 '+v0260.gacha.single+' 枚','四池各自保底',['time','代幣每週最多 '+n(v0260.gacha.tokenWeeklyCap)]]}>
   <Points>
    <Point title="抽獎" pills={['單抽 '+v0260.gacha.single,'十連 '+n(v0260.gacha.ten),'機率相同']}>在廣場的轉蛋機，用「轉蛋代幣」抽。</Point>
    <Point title="代幣來源" pills={['關卡','副本','世界王','主戰場','無限之塔']}>{v0260.gacha.tokenSources.join('、')}；2026/12/29 起全部合計每週最多 {n(v0260.gacha.tokenWeeklyCap)} 枚（原 1,500 枚），交易買到的代幣不計入上限。</Point>
    <Point title="分池與獎池" pills={['裝備與道具','武器時裝 '+v0390.gacha.weaponCostumeCount,'帽子時裝 '+v0390.gacha.hatCostumeCount,'背飾 '+v0390.gacha.backCostumeTotal]}>V0.39.0 起分為「{v0390.gacha.pools.join('」「')}」四池，各自有保底與機率表。背飾池含 {v0390.gacha.backGrandPrizes.length} 件最高階能力大獎（頭獎合計 {(v0390.gacha.backGrandRate*100).toFixed(1)}%）與 {v0390.gacha.backNormalCount} 件背飾時裝；{v0400.costumeTrading.rolloutNote}{v0400.costumeTrading.restrictions.slice(-2).join("")}</Point>
    <Point title="保底與大獎保底" pills={[['good',v0260.gacha.pity+' 點自選獎品'],'分池大獎保底']}>抽到 {v0260.gacha.announceFrom} 或背飾大獎會全服公告。V0.40.0 新增分池大獎保底介面：{v0400.gachaPity.rule}{v0400.gachaPity.thresholdNote}</Point>
    <Point title="背飾王卡加成規則" pills={['額外張數上限依設定','進關前穿戴']}>{v0400.gachaPity.backMvpCardNote}</Point>
    <Point title="代幣交易" pills={['可交易','可拍賣','可擺攤']}>V0.26.0 原本規定只能用 {v0260.gacha.tokenTradeHours} 小時前入帳的代幣；V0.27.0 起遊戲內已拿掉 24 小時說明（錯誤訊息改為「暫時不能上架或轉出」），詳細規則以遊戲內為準。</Point>
   </Points>
   <p className="combat-note"><PendingBadge reason="announcement"/> 各獎品機率、保底點數怎麼累積、各來源給幾枚代幣，公告沒寫，以轉蛋機內顯示為準。</p>
  </Topic>
  {endedTimed}
 </TopicGroup>;
}

function ChapterTopics(){
 return <TopicGroup id="events-chapters" title="章節與英雄">
  <Topic id="chapter-5" icon={MapIcon} title="第五章・沙之王朝" pills={['4 張地圖',['need','戰力 13,000 起'],['good','T10 裝備']]}>
   <Points>
    <Point title="地圖" pills={['索格拉特沙漠','螞蟻地獄','人面獅身像','次元裂縫']}>2026/12/10 V0.25.0 開放。第 3、4 關為雙頭目，雙王靠近時每秒各回 1.5% HP。</Point>
    <Point title="第一週目條件" pills={[['need','生體研究所・最深處 六週目'],['need','戰力 13,000 以上']]}>需通關第四章六週目「生體工學研究所・最深處」。各關、各週目門檻 13,000～16,600。</Point>
    <Point title="第二週目起" pills={[['need','先過上一週目次元裂縫']]}>第 1 關改需通關第五章上一週目的「次元裂縫・魔王甦醒」；同週目其餘關卡需先通關前一關。</Point>
    <Point title="闖入首領" pills={['魔王莫洛克',['time','約 8:00']]}>在次元裂縫出現，是否出現由伺服器決定。</Point>
    <Point title="裝備掉落" pills={['六個週目都掉 T10',['good','小機率升 T11 級']]}>{CHAPTER5_T10_TEXT}</Point>
    <Point title="新內容" pills={['卡片 17','裝備 8','寵物 4']}>卡片含 7 張王卡與【魔王之軀】套裝；寵物是泥人、黑蟻、帕莎納、半龍人。</Point>
   </Points>
   <p><a href="?page=stages&ch=5">查看第五章關卡及掉落圖鑑</a> · <a href="?page=sets">查看沙之王朝套裝</a></p>
  </Topic>
  <Topic id="chapter-4" icon={FlaskConical} title="第四章・禁忌的實驗" pills={['建議難度 ×1','一週目 T9',['good','四週目起全 T10']]}>
   <Points>
    <Point title="裝備掉落" pills={['一週目 T9','二、三週目 1%／3% 升 T10',['good','四～六週目 T10']]}>{CHAPTER4_T10_TEXT}</Point>
    <Point title="強化 T10" pills={['五、六週目',['warn','取得待確認']]}>{CHAPTER4_ENHANCED_TEXT}</Point>
    <Point title="難度建議" pills={['先用 ×1']}>{CHAPTER4_V0220_TEXT}</Point>
    <Point title="節慶抽獎" pills={[['warn','卡片機率已調降']]}>{FESTIVAL_V0220_TEXT}</Point>
   </Points>
   <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a></p>
   <p className="combat-note">2026/12/5 開放；V0.21.0 更新卡片、裝備與戰力門檻，已依 V0.22.0 遊戲資料重新核對四圖、六週目門檻、怪物、雙頭目、卡片與裝備掉落。</p>
  </Topic>
  <HeroModeGuide/>
  <AdvancedThirdGuide/>
 </TopicGroup>;
}

function PlayTopics(){
 return <TopicGroup id="events-play" title="常駐玩法">
  <Topic id="endless-tower" icon={TowerControl} title="無限之塔" pills={['帳號共用進度',['good','每週／一次性獎勵'],['good','塔幣跨週保存']]}>
   <p>樓層隨第二章延伸。V0.27.0 起改成帳號共用進度，節慶關卡不列入。V0.40.0 起分為「{v0400.endlessTower.tabs.join('」「')}」三個分頁。</p>
   <Points>
    <Point title="每週與一次性獎勵" pills={[['time','每週一 00:00 重置'],['good','每週最多 200 勳章']]}>{v0400.endlessTower.weeklyReset}{v0400.endlessTower.medalRule}塔幣跨週保留不會重置。</Point>
    <Point title="塔幣商店" pills={v0400.endlessTower.shopItems.map(item=>item.name)}>可兌換{v0400.endlessTower.shopItems.map(item=>item.name+(item.itemId ? `（#${item.itemId}）` : `（${item.delivery}）`)).join("、")}。{v0400.endlessTower.mailNote}實際售價與每週限購量以遊戲內商店為準。</Point>
   </Points>
   <table className="wiki-mini-table" aria-label="無限之塔樓層頭飾獎勵"><thead><tr><th scope="col">樓層</th><th scope="col">頭飾</th></tr></thead>
    <tbody>{TOWER_REWARDS.map(([floor,name])=><tr key={floor}><th scope="row">{floor}</th><td>{name}</td></tr>)}</tbody></table>
   <p className="combat-note">頭飾依 V0.19.1 遊戲資料整理，領取條件與道具效果以遊戲內為準。</p>
  </Topic>
  <Topic id="intruder" icon={Siren} title="闖入首領" pills={[['time','約 8:00'],['time','聖誕關 7:10'],'不一定出現']}>
   <p>是否出現由伺服器決定。劇情關與無限之塔沒有闖入首領。</p>
   <p className="combat-note">若中途重新連線且已超過排定時間約 5 秒，該局將不再觸發。</p>
  </Topic>
  <Topic id="festival-npc" icon={Gift} title="節慶司儀與卡片回收" pills={['元宵池 32 件','聖誕池 119 件']}>
   <p>公告列出元宵燈會裝備池 32 件，聖誕裝備池含燈會裝備共 119 件。卡片回收員已加入第二章卡片，各池的個別品項請以遊戲內為準。{FESTIVAL_V0220_TEXT}</p>
   <p><a href="?page=combat#recycler">看回收規則</a></p>
  </Topic>
 </TopicGroup>;
}

function VersionTopics(){
 const wardrobePairs=Array.from({length:Math.ceil(v0370.wardrobe.byType.length/2)},(_,i)=>[v0370.wardrobe.byType[i*2],v0370.wardrobe.byType[i*2+1]] as const);
 const h5=v0370.hell5Multipliers;
 return <TopicGroup id="events-versions" title="版本更新">
  <Topic id="v0400" icon={Sparkles} title="V0.40.0（2027/1/1）" pills={['遠征王印加強','莫洛克憤怒卡','傭兵加成','無限之塔獎勵']} open>
   <Points>
    <Point title="資料來源">依 2027/1/1 官方公告與同版公開客戶端資料整理。<a href="?page=notes">查看官方公告</a>。</Point>
    <Point title="遠征王印（S18）與莫洛克憤怒卡（#4690）" pills={['6 件再 −7%','額外王裝 6%～7.5%','王卡 +10%',['warn','開放待確認']]} link={<><a href="?page=cards&mode=sets">查看卡片套裝</a><a href="?page=cards&detail=card:4690">查 4690 卡片</a></>}>【遠征王印（S18）】6 件效果強化：受到所有傷害 −6% 後再乘算 −7%；擊殺遠征王時，新增額外 {v0400.raidSets.s18.extraGearChanceRange} 機率多得一件王裝備、王卡機率 {v0400.raidSets.s18.extraCardChance}（僅遠征副本）。{v0400.raidSets.s18.statusNote}{v0400.raidSets.s19.statusNote}{v0400.raidSets.cardNote}{card(4690,'莫洛克化身・憤怒卡片')}補齊受擊判定：{v0400.card4690.countRule}</Point>
    <Point title="魅影分身（假爆彈）說明更新" pills={['範圍傷害不遞減','多分身重疊 2～3 次']} link={<a href="?page=skills&q=假爆彈">查看假爆彈技能</a>}>客戶端更新假爆彈描述：{v0400.feintBomb.description}對應天賦「Second Decoy」同步補註：{v0400.feintBomb.secondDecoyNote}</Point>
    <Point title="傭兵出戰加成與副本個人死亡上限" pills={['單人遠征／個人副本','死亡上限 不限／3／5／10']} link={<><a href="?page=combat&merc=1#newsys">看傭兵加成</a><a href="?page=stages&raid=all&rules=1">看副本規則</a></>}>傭兵出戰加成：{v0400.mercenaryBuffs.scope}{v0400.mercenaryBuffs.classes.map(c=>c.name+c.referenceEffect+" "+c.officialPercent+"%").join("、")}。團隊副本可設定個人死亡上限（{v0400.raidDeathLimit.options.join('／')}）：{v0400.raidDeathLimit.relaxOnlyRule}{v0400.raidDeathLimit.penaltyRule}</Point>
    <Point title="無限之塔每週／一次性獎勵與塔幣商店" pills={['本週／一次性／塔幣商店',['good','每週最多 200 勳章']]} link={<a href="#endless-tower">看無限之塔說明</a>}>{v0400.endlessTower.weeklyReset}{v0400.endlessTower.medalRule}塔幣跨週不重置，可兌換{v0400.endlessTower.shopItems.map(item=>item.name).join("、")}。</Point>
    <Point title="轉蛋分池大獎保底與背飾王卡加成" pills={['各池獨立保底',['warn','抽數依伺服器設定']]} link={<a href="#gacha">看轉蛋機說明</a>}>{v0400.gachaPity.rule}{v0400.gachaPity.thresholdNote}{v0400.gachaPity.backMvpCardNote}</Point>
    <Point title="精簡掉落／自動存箱、地獄精華升階與 8 件新武器時裝" pills={['按 B 開箱','地獄精華 #7543',`衣帽間武器外觀 ${v0400.weaponCostumes.totalBefore}→${v0400.weaponCostumes.totalAfter}`]}>
     <p>{v0400.compactDrops.requires}{v0400.compactDrops.chestRule}{v0400.compactDrops.rareDisplayRule}</p>
     <p>新增「{v0400.hellEssence.name}」（#{v0400.hellEssence.itemId}），於「{v0400.hellEssence.path}」升階副本裝備難度詞綴：{v0400.hellEssence.rules}來源：{v0400.hellEssence.sources.join('、')}。</p>
     <details className="combat-details">
      <summary>查看本次新增的 {v0400.weaponCostumes.added.length} 件武器時裝（依客戶端靜態清單，衣帽間總數 {v0400.weaponCostumes.totalBefore}→{v0400.weaponCostumes.totalAfter}）</summary>
      <table className="wiki-mini-table" aria-label="V0.40.0 新增武器時裝清單">
       <thead><tr><th scope="col">ID</th><th scope="col">武器類型</th><th scope="col">外觀名稱</th></tr></thead>
       <tbody>{v0400.weaponCostumes.added.map(w=><tr key={w.id}><th scope="row">#{w.id}</th><td>{w.weaponType}</td><td>{w.name}</td></tr>)}</tbody>
      </table>
     </details>
    </Point>
    <Point title="時裝交易、永久坐騎、裝備組合、公會與轉性" pills={['永久坐騎 150,000 點','裝備組合','公會改名／彈劾']} link={<><a href="?page=combat#newsys">看新系統總覽</a><a href="?page=combat#trading">看交易規則</a></>}>{v0400.costumeTrading.rolloutNote}{v0400.costumeTrading.restrictions.slice(-2).join("")}{v0400.permanentMount.note}{v0400.permanentMount.scope}另新增裝備組合一鍵切換、公會改名（300,000 點）／入會條件／倉庫篩選與紀錄／會長彈劾與保護期、角色轉性（{n(v0400.genderChange.priceKafra)} 點，開關與限制依伺服器設定）。</Point>
    <Point title="裝備降階修正與其他改善">{v0400.otherNotes.gearTierFix}{v0400.otherNotes.fixes}</Point>
    <Point title="元旦獎勵加倍" pills={["2027/1/1 23:00 截止"]} link={<a href="#newyear-bonus">查看活動與不加倍項目</a>}/>
    <Point title="其他調整" pills={['烈陽神盔','特效關閉規則']}>英雄時裝 #5353「{v0400.otherNotes.heroHelmetRename.before}」改名為「{v0400.otherNotes.heroHelmetRename.after}」。{v0400.otherNotes.effectsOffRule}</Point>
   </Points>
  </Topic>
  <Topic id="v0390" icon={Sparkles} title="V0.39.0（2026/12/28～12/30）" pills={['轉蛋分池','背飾能力','極限挑戰',['good','代幣上限 '+n(v0390.gacha.tokenWeeklyCap)]]}>
   <Points>
    <Point title="轉蛋分池與背飾能力" pills={['四池各自保底','背飾頭獎 0.1%',['warn','當時附能力不可交易']]} link={<a href="#gacha">看轉蛋機說明</a>}>時裝轉蛋拆分為「武器時裝（{v0390.gacha.weaponCostumeCount}）」「帽子時裝（{v0390.gacha.hatCostumeCount}）」「背飾（{v0390.gacha.backCostumeTotal}）」三池加上「裝備與道具」池。背飾大獎 4 件：{v0390.gacha.backGrandPrizes.map(b=>b.name).join('、')}（附最高階能力，頭獎合計 0.1%），另有 {v0390.gacha.backNormalCount} 件背飾時裝。12/29 起轉蛋代幣每週上限由 {n(v0390.gacha.tokenWeeklyCapBefore)} 枚提升為 {n(v0390.gacha.tokenWeeklyCap)} 枚（交易買入不計入）。</Point>
    <Point title="極限挑戰（難度階）" pills={v0390.extremeChallenge.tiers.map(t=>'×'+t)}>更高的難度階，怪物更強，材料與卡片更多。12/29 起難度階 ×10／×30／×100 時，第四章（第 5、6 週目）、第五章與無際篇章的 T10 升 T11 機率提高到約 ×{v0390.extremeChallenge.t11Boost['10']}／×{v0390.extremeChallenge.t11Boost['30']}／×{v0390.extremeChallenge.t11Boost['100']}（第五章與無際仍有每場與每日上限）；英雄關卡每日保底裝備的英雄詞綴更強；無際套裝部件品質更好且掉落機率 ×{v0390.extremeChallenge.bd1SetDropBoost['10']}／×{v0390.extremeChallenge.bd1SetDropBoost['30']}／×{v0390.extremeChallenge.bd1SetDropBoost['100']}。不適用於副本、個人／每日王、節慶／活動、劇情與無限之塔。</Point>
    <Point title="新副本卡與副本套卡" pills={['3 張新副本卡',['warn','副本套卡暫時關閉']]} link={<><a href="?page=cards&mode=sets">查看卡片套裝</a><a href="?page=stages&raid=all">查看團隊副本</a></>}>已收錄 3 張新副本卡：{card(6004608,'獸人酋長卡片')}（獸人的記憶）、{card(6004604,'闇答萊屍之靴卡片')}（舊格拉斯特海姆，特技【闇影步】）、{card(6004605,'別西卜之翼卡片')}（封印神殿，特技【蠅翼護幕】），實際開放與兌換以遊戲內為準。公告註明副本套卡「{v0390.raidSetsPaused.join('」「')}」的套裝效果暫時關閉，修正後另行開放。</Point>
    <Point title="王域新卡與後續預告" pills={[['warn','王域尚未開放'],'四轉／時裝預告']} link={<a href="?page=cards&q=王域">查看 7 張王域卡</a>}>已登錄 7 張王域卡片資料（{card(4425,'阿特羅斯')}、{card(4451,'骷髏觸角魔')}、{card(4507,'聖甲蟲女王')}、{card(4574,'將軍大賢')}、{card(4575,'衛士小賢')}、{card(4576,'喬伊亞')}、{card(4580,'守護者卡德斯')}），王域玩法尚未開放，實際掉落以開放公告為準。12/30 另預告四轉職業與百件以上全新時裝即將分批推出。</Point>
    <Point title="副本建議戰力、信箱提醒與修正" link={<a href="?page=notes">看公告原文</a>}>副本隊伍視窗新增難度建議戰力與隊伍平均戰力（僅參考，不限制進入）；信箱有 100 封附件未領時，英雄關卡開始前與結算畫面會提醒先清理信箱；已排除副本中俄塞里斯卡、木乃伊卡失效問題，並改善面對面交易斷線／過期邀請與世界王排隊狀態。</Point>
   </Points>
  </Topic>
  <Topic id="v0380" icon={Sparkles} title="V0.38.0（2026/12/27）" pills={['英雄卡加強','公會留言板','特效調整']}>
   <Points>
    <Point title="英雄卡與第五章節慶卡" pills={['小王 ×1.65','精英 ×1.5','第四章英雄王 ×1.5']} link={<><a href="?page=cards&hc=1&q=英雄&mode=gs">查英雄卡 GS</a><a href="#hero-gear">看英雄裝備倍率</a><a href="#card-stack">試算異●卡疊加</a></>}>第四、五章英雄小王與精英卡加強，第五章英雄王卡倍率維持原值。第五章節慶卡依公告強化至原本的 2.7～3.7 倍，各階數值依卡片分類計算。{card(4376,'嗒妮小姐')}、{card(4462,'硬石猛瑪')}、{card(4463,'藤獅')}、{card(4996,'不死的柯謝伊')}、{card(4997,'讓特')}、{card(4998,'新年娃娃')}</Point>
    <Point title="卡片合成防誤合" link={<a href="?page=combat&fusion=1#newsys">看合成說明</a>}>遊戲無法辨識名稱、只顯示原卡號的卡片會從合成清單隱藏，待資料補齊再顯示。另有英雄卡限制，伺服器指定的英雄卡會留在清單中，但無法點選合成。可合成項目、費用和上限以合成師視窗為準。</Point>
    <Point title="技能特效與武器發光" pills={['可分開設定']}>武器發光選低時會保留自己與隊友的發光，其他玩家只顯示最近幾位。技能特效關閉後仍保留傳送門與王的攻擊預告。</Point>
    <Point title="公會留言板與公開聊天">公會視窗新增留言板分頁。公開聊天減少一般字詞誤擋，仍會過濾聯絡方式。</Point>
    <Point title="副本傷害與連線修正" link={<a href="?page=notes">看公告原文</a>}>超大傷害改用簡寫，修正副本傷害超過約 21 億時的計算錯誤、開副本卡頓、公會戰結算卡住及重開後誤封。</Point>
   </Points>
  </Topic>
  <Topic id="card-stack" icon={Sparkles} title="異●卡片戰力疊加" pills={['6 張卡','鬼牌爆擊率試算','只影響 GS']}><StackGuide/></Topic>
  <Topic id="v0370" icon={Sparkles} title="V0.37.0（2026/12/26）" pills={[['good','衣帽間'],'無際屬性','地獄Ⅴ強化','傭兵背包']}>
   <Points>
    <Point title="衣帽間（武器時裝熔鑄）" pills={[`${v0370.wardrobe.total} 款武器外觀`,'消耗原武器',['warn','不可復原']]}>
     <p><strong>操作方式</strong>　從外觀面板武器列「衣帽間」或鍛造「熔鑄」分頁進入，可把擁有的武器熔鑄成外觀，隨時套用、換下或隱藏，不影響手上真正武器。</p>
     <p><strong>熔鑄與顯示限制</strong>　會消耗原武器（鍛造／精煉／詞綴一併消失），不可重複熔鑄，已熔鑄的武器無法登錄套裝圖鑑。發光仍照真武器；可勾選「只看看得到的」篩選外觀，沒有可熔鑄武器時可查看「未取得」。雙持、騎乘或沒拿武器時不顯示時裝武器，雙持時可卸下副手改為單手顯示；超初、忍者系、武僧系多數外觀無法套用。</p>
     <details className="combat-details">
      <summary>查看 {v0370.wardrobe.byType.length} 種武器分類（共 {v0370.wardrobe.total} 款）</summary>
      <table className="wiki-mini-table" aria-label="衣帽間武器外觀分類統計">
       <thead><tr><th scope="col">武器</th><th scope="col">款數</th><th scope="col">武器</th><th scope="col">款數</th></tr></thead>
       <tbody>{wardrobePairs.map(([a,b])=><tr key={a.type}>
        <th scope="row">{a.type}</th><td>{a.count}</td>
        <th scope="row">{b?b.type:'—'}</th><td>{b?b.count:'—'}</td>
       </tr>)}</tbody>
      </table>
     </details>
    </Point>
    <Point title="跳過洗鍊、鍛造、精煉確認" pills={['每台裝置分開記憶',['warn','精煉失敗仍會消失']]}>在確認視窗勾選後，下次會直接執行。點「已跳過確認」即可恢復。鍛造重置、換石頭和移除鍛造仍須確認。</Point>
    <Point title="圖鑑紅點與地獄Ⅴ套裝">背包或倉庫有可登錄裝備時，圖鑑按鈕會出現紅點。副本入口的地獄Ⅴ說明可展開查看三套地獄套裝效果。</Point>
    <Point title="無際篇章屬性自動切換" pills={[['good','自動選較高傷害'],'不吃鍛造加成']} link={<a href="?page=stages&ch=60#element-lookup">看無際屬性倍率與提示</a>}>無際篇章會比較武器屬性與無屬性的實際傷害，無屬性較高時自動切換，不套用鍛造屬性加成（無屬性本身也無效時例外）；各關與馬來亞區屬性提示同步更新。</Point>
    <Point title="地獄Ⅴ與 T11 裝備強化" pills={[`地獄Ⅴ ×${h5.hell5.after}`,`T11・地獄Ⅴ ×${h5.t11Hell5.after}`,`轉蛋 T11 ×${h5.gachaT11.after}`]} link={<a href="?page=items&tier=11">看轉蛋 T11 說明</a>}>「・地獄Ⅴ」整件倍率 {h5.hell5.before}→{h5.hell5.after}、「T11・地獄Ⅴ」{h5.t11Hell5.before}→{h5.t11Hell5.after}、轉蛋「T11」{h5.gachaT11.before}→{h5.gachaT11.after}，已持有裝備立即生效（{h5.pvpHalvedModes.join('／')}依原規則減半）。</Point>
    <Point title="傭兵背包（採集）正式開放" pills={['自動撿裝與卡','Lv2 含磁鐵','Lv3 含寶箱']} link={<a href="?page=combat&merc=1#newsys">看傭兵養成</a>}>買過背包等級的傭兵會自動撿取附近掉落的裝備與卡片，等級越高撿越遠、一次撿越多；購買後下一場開始生效。</Point>
    <Point title="物品來源與地獄Ⅴ標示修正" pills={[`${v0370.itemSource.kindCount} 種來源標示`,'・地獄Ⅴ修正']} link={<a href="?page=notes">看公告原文</a>}>裝備說明名稱下方新增「來源：…」行（章節、副本、難度、轉蛋、世界王等）；修正地獄Ⅴ副本掉落與套裝標示為「・地獄Ⅴ」，並進行伺服器記憶體與卡頓優化。</Point>
   </Points>
  </Topic>
  <Topic id="v0360" icon={Sparkles} title="V0.36.0（2026/12/25）" pills={[['good','副本卡加強'],'鍛造發光','新坐騎']}>
   <Points>
    <Point title="副本卡片加強" pills={['地獄Ⅴ','約 1.25 倍']} link={<a href="?page=cards">查卡片效果與傭兵適用性</a>}>地獄Ⅴ副本卡的基礎素質與特技上限大幅提升，約為無際篇章 6 週目卡片的 1.25 倍。地獄Ⅳ以下依難度遞減。遊戲會標示已達上限的數值，傭兵身上的副本卡維持舊數值。</Point>
    <Point title="鍛造武器發光正式開放" pills={['+7 起疊加','+10 最華麗']}>站立或攻擊時，其他玩家也看得到發光。+7 起光暈與光點層層疊加。已修正人多時發光消失的問題，請重新整理頁面。</Point>
    <Point title="4 款新坐騎外觀" pills={['主城坐騎管理員']}>叛亂者・機車、十字軍・大嘴鳥（舊款）、拳皇・獬豸、獵靈士・獬豸。</Point>
    <Point title="保留 3 倍速" pills={['重新整理','斷線重連']}>原本使用 3 倍速的場次會自動恢復 3 倍速。</Point>
    <Point title="主機升級與修正" pills={['存檔與卡頓改善']} link={<a href="?page=notes">看公告原文</a>}>修正異●卡換裝時的位置判斷，以及聖誕主城偶爾變回普通主城的問題。「反叛者」統一改名為「叛亂者」。</Point>
   </Points>
  </Topic>
  <Topic id="v0350" icon={Sparkles} title="V0.35.0（2026/12/24）" pills={[['good','異●卡片'],'外觀與坐騎','鍛造發光']}>
   <Points>
    <Point title="異●卡片" pills={['15 種','一般關卡怪掉落',['good','多張可疊加'],['warn','機率未公開']]} link={<a href="?page=cards&q=異●">看 15 張異●卡片</a>}>各有專屬效果，插在傭兵身上都沒有作用。合成規則和小王卡相同。</Point>
    <Point title="前面章節卡片新效果" pills={['15 張','指定卡片 25% 效果',['good','可跟原卡相加']]} link={<>{card(4019,'蜂兵')}{card(4023,'沙漠幼狼')}{card(4072,'巨石怪')}{card(4074,'大腳熊')}{card(4089,'異變魚')}{card(4106,'木乃伊')}{card(4113,'傀儡娃娃')}{card(4122,'小惡魔')}{card(4124,'米杜沙')}{card(4136,'卡利斯格')}{card(4229,'鐘塔守護者')}{card(4230,'火忍西怒畢')}{card(4299,'古鐘魔')}{card(4316,'偽天使')}{card(4438,'惡耗女妖')}</>}/>
    <Point title="職業平衡公告" pills={['30 條','技能前後數值']} link={<><a href="?page=balance&v=0.34.0">看各職業技能的倍率</a><a href="?page=notes">看公告原文</a></>}/>
    <Point title="外觀欄" pills={['武器','盾牌','背飾','坐騎']}>角色視窗「外觀」。新外觀有瘋狂兔寶寶（盾牌）、超大泰迪熊與瘋狂兔寶寶後背包、三款背掛盾牌、嘲弄之盾，從轉蛋與無限之塔取得。武器外觀可以選「隱藏」。</Point>
    <Point title="坐騎外觀" pills={['600,000 卡普拉點數',['good','永久'],['warn','限定職業']]}>主城「坐騎管理員」→「坐騎外觀」。V0.36.0 再新增 4 款。買過的可隨時切換，只有有專屬坐騎的職業看得到按鈕，例如盧恩騎士、十字軍、皇家禁衛隊、遊俠、機械工匠、叛亂者。</Point>
    <Point title="鍛造武器發光" pills={['等級越高越亮','雙手武器各自發光']}>V0.36.0 正式開放，可在設定的特效等級調整，關閉時不顯示。</Point>
    <Point title="活動禮物" pills={[['need','帳號有 10 級角色']]}>還沒到 10 級的，升到後打開信箱就會收到。</Point>
    <Point title="攻略百科・最新消息" pills={['有新內容亮紅點']}/>
   </Points>
  </Topic>
  <Topic id="v0340" icon={Sparkles} title="V0.34.0（2026/12/24）" pills={[['good','地獄套裝'],['good','全職業技能增幅'],'修煉場']}>
   <Points>
    <Point title="全職業技能增幅" pills={['一到三轉都有','刺客系不變']} link={<a href="?page=balance&v=0.34.0">看各職業技能的倍率</a>}/>
    <Point title="地獄套裝" pills={['地獄Ⅴ首領掉落','3 件換 1 件指定部位']} link={<><a href="?page=sets&set=hell_crimson">赤焰煉獄（物理）</a><a href="?page=sets&set=hell_abyss">墮天深淵（魔法）</a><a href="?page=sets&set=hell_dragon">黑龍冥騎（生存）</a></>}/>
    <Point title="地獄Ⅴ裝備與 T11" pills={[['good','大幅提升'],'新舊都適用']}>公告稱媲美無際篇章第六週目。之前拿到的地獄Ⅳ、Ⅴ難度裝一起提高，名稱統一成「・地獄Ⅴ」；之後地獄Ⅳ新掉的維持「・地獄Ⅳ」。</Point>
    <Point title="地獄Ⅴ首領變強" pills={[['need','建議戰力 15,000 以上']]} link={<a href="?page=stages&raid=all&rules=1">看副本規則</a>}/>
    <Point title="魔法鍛造加成" pills={[['good','最多 ×1.75'],'指定法術']} link={<a href="?page=stages&ch=60#element-forge">看法術清單與規則</a>}>指定法術也吃武器鍛造加成。鐵匠也能花卡普拉點數移除鍛造屬性。</Point>
    <Point title="修煉場" pills={['測每秒傷害','不限時間次數',['warn','組隊不能進']]}>遠征視窗週目列、六週目右邊。對大型天使波利測傷害，畫面會顯示每秒傷害、總傷害與單下最高。屬性相剋不影響，鍛造加成照算；傭兵不參加，也不會得到或失去任何東西。</Point>
    <Point title="無際篇章寶箱" pills={[['warn','升級菁英改機率掉']]}>一般怪升級的菁英怪改成有機率掉，定時出現的照常掉。</Point>
    <Point title="攻略百科" pills={['開始畫面右上角']}>不用進遊戲就能看圖書館；轉蛋、無際篇章要登入才看得到。</Point>
    <Point title="盾牌卡" pills={[['warn','只在盾牌上生效']]}>插在其他部位的會退回卡冊。</Point>
    <Point title="升星" pills={['按一下就升',['warn','失敗仍掉 1 星']]}>拿掉確認視窗。</Point>
    <Point title="其他" pills={['拍賣場章節篩選','世界王傷害上限放寬']}>拍賣場可依章節篩選；世界王每秒傷害上限暫時放寬。</Point>
   </Points>
  </Topic>
  <Topic id="v0332" icon={Hammer} title="V0.29.0～V0.33.2（2026/12/22～12/23）" pills={['屬性鍛造 +'+bd1.eleForge.upgrade.maxLevel,'暴擊核心卡','轉移卡片']}>
   <Points>
    <Point title="屬性鍛造" pills={['最高 +'+bd1.eleForge.upgrade.maxLevel,['good','第一～五章也有效']]} link={<a href="?page=stages&ch=60#element-forge">看加成、手別倍率與生效範圍</a>}/>
    <Point title="暴擊系核心卡" pills={['依暴擊率加成',['good','單隻王也有傷害'],['warn','傭兵沒有新加成']]} link={<>{card(4430,'烈焰之魂')}{card(4147,'惡魔之鐮')}{card(4487,'地獄火柱')}{card(4997,'火山爆竹')}{card(4993,'冬至・晝長')}{card(4485,'永夜')}</>}/>
    <Point title="小王卡改版" pills={['監視者改常駐砲台',['good','其他 5 張增強']]} link={<>{card(4392,'監視者')}{card(4675,'變異連射')}{card(4677,'狼群')}{card(4682,'孵化')}{card(4352,'變異之軀')}{card(4679,'巨像踐踏')}</>}/>
    <Point title="卡片回收員" pills={['加入 74 張無際篇章卡']} link={<a href="?page=combat#recycler">看回收規則</a>}/>
    <Point title="轉移卡片" pills={['只移到能插的部位',['good','卡不會消失']]}>換裝時盾牌卡只會移到盾牌。沒移過去的卡留在原裝備。</Point>
    <Point title="背包「材料」分頁" pills={['數量','用途','交易方式']}>可看屬性石與屬性材料。</Point>
    <Point title="停用神格切換" pills={['功績記錄者 → 強化']}>勾選後，開寶箱就不再出現其他神格。</Point>
    <Point title="3 倍速" pills={['入場滑桿全部拉滿']}>第一～五章與英雄關卡適用，會自動開啟。</Point>
    <Point title="世界王" pills={['每週固定輪替']} link={<a href="?page=combat#worldboss">看輪替表</a>}/>
   </Points>
  </Topic>
  <Topic id="v02831" icon={ScrollText} title="V0.28.28～V0.28.31（2026/12/19～12/20）" pills={['卡片套裝','積分賽','英雄壓力']}>
   <Points>
    <Point title="圖鑑" link={<><a href="?page=cards&mode=sets">卡片套裝</a><a href="?page=items">第四、五章裝備</a></>}>變異的闇●劍士、電漿兩張卡只改名稱，效果不變。</Point>
    <Point title="戰鬥與積分賽" link={<><a href="?page=combat#newsys">積分賽雕像與稱號</a><a href="?page=combat#overflow">溢出加成顯示與傷害上限</a><a href="#hero-pressure">英雄壓力與大招</a></>}/>
    <Point title="傭兵與裝備" link={<><a href="?page=combat&merc=1#newsys">智能傭兵升級、插卡與外觀</a><a href="?page=combat#reforge">洗鍊礦石</a></>}/>
    <Point title="副本、公會與主城" link={<><a href="?page=stages&raid=all&rules=1">團隊副本規則</a><a href="?page=combat&guild=1#newsys">公會戰與公會王</a><a href="?page=combat#trading">主城與回購</a></>}/>
   </Points>
  </Topic>
  <Topic id="v02827" icon={MessagesSquare} title="V0.28.25～V0.28.27（2026/12/16）" pills={['公開頻道','卡片掉落','對戰隱身']}>
   <Points>
    <Point title="公開頻道（V0.28.27）">{rulesUpdate.chat}</Point>
    <Point title="卡片掉落（V0.28.26）">{rulesUpdate.cards}</Point>
    <Point title="傭兵插卡" pills={['防禦卡保護玩家',['warn','瘋●卡代價玩家承擔']]} link={<a href="?page=combat&merc=1#newsys">看傭兵說明</a>}>{mercenary.cardPath}。</Point>
    <Point title="公會" link={<a href="?page=combat&guild=1#newsys">看公會說明</a>}>{guildUpgrades.lastOnline}。{guildUpgrades.cleanup}{guildUpgrades.flag}</Point>
    <Point title="對戰隱身（V0.28.25）">{rulesUpdate.stealth}</Point>
   </Points>
  </Topic>
  <Topic id="v02824" icon={Users} title="V0.28.3～V0.28.24（2026/12/13～12/15）" pills={['傭兵','掛網場','個人副本','套裝圖鑑']}>
   <Points>
    <Point title="傭兵系統" pills={['5 種職業',['good','休息中也算 30% 戰力']]} link={<a href="?page=combat&merc=1#newsys">看傭兵說明</a>}/>
    <Point title="掛網場" pills={['挖礦','釣魚',['warn','按開始才會收穫']]} link={<a href="?page=combat&idle=1#newsys">看掛網場</a>}/>
    <Point title="個人副本" pills={['延伸到第四、五章',['time','惡夢、地獄每日各 1 次']]} link={<a href="?page=combat&solo=1#newsys">看個人副本</a>}/>
    <Point title="每日個人王" pills={['全服同王',['time','每日 1 次'],['good','勝利保底 1 件可交易裝備']]} link={<a href="?page=combat&dboss=1#newsys">看每日個人王</a>}/>
    <Point title="套裝圖鑑" pills={['19 套',['good','全帳號永久加成'],['warn','淬鍊後無法還原']]} link={<a href="?page=combat&codex=1#newsys">看套裝圖鑑</a>}>淬鍊登錄集滿一套，全帳號永久加成。</Point>
    <Point title="公會" pills={['點數','圖徽','戰旗','公會王']} link={<a href="?page=combat&guild=1#newsys">看公會說明</a>}>倉庫可查剩餘領取次數與批量清理。</Point>
    <Point title="遠征勳章" pills={[['time','每週上限 2,500 枚'],'過關掉 1～8 枚']} link={<a href="?page=combat&solo=1#newsys">看遠征勳章</a>}>副本獎勵增加，一般關卡過關掉 1～8 枚。</Point>
    <Point title="團隊副本" pills={['快速加入可選難度']} link={<a href="?page=stages&raid=all">看團隊副本</a>}>第 6～8 個副本通關獎勵更正為神之金屬。</Point>
    <Point title="角色面板" pills={['顯示雙重施放溢出倍率']} link={<a href="?page=combat#overflow">看溢出倍率</a>}>詳細能力可查換算與 Flee 生效狀態。</Point>
    <Point title="阿修羅霸凰拳" pills={['傷害數字放大 6 倍',['warn','實際傷害略降']]} link={<a href="?page=skills&sk=asura_strike">看技能</a>}>自己的喊招與傷害數字放大。</Point>
   </Points>
  </Topic>
  <Topic id="v0282" icon={Wrench} title="V0.28.1／V0.28.2（2026/12/13）" pills={['打孔器','能力點上限 '+v0282.statCap.after,'反傷小王']}>
   <Points>
    <Point title="打孔器" pills={[`每孔 ${v0282.holePunch.perHole} 個`,`${v0282.holePunch.medalPrice} 勳章／個`,['good','一定成功']]} link={<a href="?page=combat#newsys">看打孔新舊價格對照</a>}>打孔改用道具「{v0282.holePunch.name}」，在背包點裝備按「打孔」，每打 1 孔消耗 {v0282.holePunch.perHole} 個（第 1～{v0282.holePunch.maxSlots.twoHand} 孔都一樣）。在遠征副本管理員「兌換」分頁購買，不限每週次數（一次 {v0282.holePunch.perPurchase.join('～')} 個，直接入帳）。可以面對面交易、上拍賣所、擺攤，不能存公會倉庫。跟以前的勳章價格比，第 1～4 孔變貴、第 5 孔相同、第 6 孔以後變便宜；已打好的孔不受影響，品質自帶的孔不用打。</Point>
    <Point title="孔數上限（不變）" pills={['一般 '+v0282.holePunch.maxSlots.other,'盾牌 '+v0282.holePunch.maxSlots.shield,'單手 '+v0282.holePunch.maxSlots.oneHand,'雙手 '+v0282.holePunch.maxSlots.twoHand]}/>
    <Point title="盾牌卡片（V0.28.1）" pills={[`×${shieldRules.shieldCardMultiplierBefore} → ×${shieldRules.shield.cardMultiplier}`]}>盾牌詞綴 ×{shieldRules.shield.affixMultiplier} 不變。換裝搬卡會檢查部位，只有單手劍／短劍適用副手盾牌卡，不合的卡留在原裝備上；左手拿武器（雙刀）不適用單手武器的補強。</Point>
    <Point title="能力點上限" pills={[`${v0282.statCap.before} → ${v0282.statCap.after}`,'STR／AGI／INT／DEX']} link={<a href="?page=combat">看戰鬥機制</a>}>單項分配上限提高；自己分配超過 99 的點數對 ATK／MATK 貢獻減半的規則不變。AGI 冷卻縮短參考：{v0282.statCap.agiCooldownCut.map(x=>x.agi+' 點約 −'+x.percent+'%').join('、')}。</Point>
    <Point title="第五章怪物合體" pills={[`一般 ${mergeThresholds.chapter5.normal} 隻`,`效能 ${mergeThresholds.chapter5.perf} 隻`]}>第五章（含節慶關卡與英雄模式）的合體門檻改成跟第四章一樣（其他章節維持 {mergeThresholds.default.normal}／{mergeThresholds.default.perf} 隻）。擊殺數、經驗、掉落總量不變；合體怪單隻血量改為無條件捨去，總血量不會超過原本各隻加總。</Point>
    <Point title="反傷小王" pills={[['time',THORNS.spawnAt+' 出場'],['warn',`每次被打中反彈 ${THORNS.damage}`],`冷卻 ${THORNS.cooldownSeconds} 秒`]} link={<><a href="?page=stages&amp;ch=4">第四章關卡</a><a href="?page=stages&amp;ch=5">第五章關卡</a></>}>{THORNS.bosses.map(b=>`「${b.name}」（${b.stageName}）`).join('、')}及對應英雄模式。反彈的是真實傷害（無視防禦，可能致死），冷卻以同一隻怪計算；{THORNS.excludedModes.join('、')}不觸發。</Point>
    <Point title="八方苦無說明更新" pills={['8 個方向','共 16 把']} link={<a href="?page=skills&amp;sk=kunai_splash">查看八方苦無</a>}>改為「向八個方向射出 16 把苦無（每個方向 2 把），每把都會貫穿一個敵人」。</Point>
   </Points>
  </Topic>
  <Topic id="v0280" icon={Shield} title="V0.28.0（2026/12/12）" pills={['盾牌與單手武器','幸運商人','黑暗模式']}>
   <Points>
    <Point title="拿盾牌" pills={[`詞綴 ×${shieldRules.shield.affixMultiplier}`,`卡片 ×${shieldRules.shield.cardMultiplier}`,`最多 ${shieldRules.shieldCardSlots} 孔`]} link={<a href="?page=items&amp;slot=shield">查看盾牌</a>}>盾牌的詞綴包含技能詞綴；卡片效果原為 ×{shieldRules.shieldCardMultiplierBefore}，V0.28.1 調為 ×{shieldRules.shield.cardMultiplier}。盾牌與拿盾牌的單手武器戰力另 ×{shieldRules.shield.gsMultiplier}；戰力重新計算，只升不降。V0.28.2 起改用打孔器。V0.28.1 起換裝搬卡會檢查部位（只有單手劍／短劍適用副手盾牌卡），不合的卡留在原裝備上。</Point>
    <Point title="單手武器" pills={[`卡片 ×${shieldRules.oneHandWithShield.cardMultiplier}`,`不拿盾：詞綴 ×${shieldRules.oneHandWithoutShield.affixMultiplier}`,['warn','雙刀不適用']]}>卡片加成拿不拿盾牌都算；左手拿武器（雙刀）不適用單手武器的補強。</Point>
    <Point title="掉落" pills={[['good','小怪掉全部部位'],'第四、五章']} link={<a href="?page=stages&amp;ch=5">查看關卡掉落</a>}>公告寫「第四～六章的小怪，全部部位的裝備都會掉」（目前開放到第五章）。第四章 4 關、第五章 4 關與第五章節慶 2 關的首領與小怪裝備掉落表已同步更新。</Point>
    <Point title="幸運商人・猜拳" pills={[['time','每天一場'],'押 1 萬～10 萬點','最多連勝 10 場']}>在普隆德拉南邊大路、轉生師右邊，押卡普拉點。贏了彩金翻倍，最高 1,024 倍；平手重猜，每局結束可驗證商人的出拳。</Point>
    <Point title="幸運商人・樂透" pills={['1～52 選 6 號','一張 1,000 點',['time','21:00 開獎']]}>每人每天最多 50 張，20:30 停售；彩池是當天銷售額的 90%，頭獎每天另有起始獎金 1,000 萬，沒開出就累積，獎金寄到信箱。</Point>
    <Point title="幸運商人資格" pills={[['need','Base Lv 30 以上'],['need','帳號滿 3 天']]}>交易鎖定中不能參加。</Point>
    <Point title="公會" pills={['置頂公告','分享招募卡']}>會長、副會長可以設定置頂公告（最多 5 行、200 字）；團長可以把副本招募卡「分享到公會」，公會成員一鍵加入。</Point>
    <Point title="英雄模式" pills={[['good','每日獎勵保底傳說']]}/>
    <Point title="遠征副本" pills={[['warn','沒造成傷害不能擲骰']]}/>
    <Point title="介面與交易" pills={['黑暗模式','頻道開關','標示不能交易原因']}>黑暗模式在設定 → 畫面 → 外觀；聊天頻道開關是聊天列的 👁 按鈕，密語和系統公告不能關；不能交易的物品直接標示原因。財富排行超過 1 億時顯示「1 億 up」。</Point>
   </Points>
  </Topic>
  <Topic id="v0270" icon={Anvil} title="V0.27.0／V0.27.1（2026/12/12）" pills={['神話 T11','鐵匠的祝福','雙手武器']}>
   <Points>
    <Point title={'轉蛋：'+v0270.gacha.mythic.name} pills={['機率 '+v0270.gacha.mythic.chancePercent+'%','全服公告',['warn','不能用保底選']]}>新增的最高等級（{v0270.gacha.mythic.difficulty}）。</Point>
    <Point title="轉蛋：一般 T11" pills={[`×${v0270.gacha.t11.previousItemMultiplier} → ×${v0270.gacha.t11.itemMultiplier}`,['good','V0.34.0 再提高']]}>整件能力倍率；V0.34.0 後的倍率由伺服器設定。</Point>
    <Point title="轉蛋：其他" pills={[`極稀有時裝 ${v0270.gacha.ultraRareCostumes.count} 件`,'精煉礦石','防爆道具']}>極稀有時裝：{v0270.gacha.ultraRareCostumes.note}，抽到全服公告，不能用保底選。{v0270.gacha.duplicateRule}。</Point>
    <Point title="鐵匠的祝福" pills={[['need',`精煉 +${v0270.blacksmithBlessing.minRefine} 以上`],['good','失敗不損壞'],`每次 ${v0270.blacksmithBlessing.consumedPerRefine} 個`]}>精煉到 +9、+10 時勾選使用，失敗時裝備不會損壞、精煉值不變；成功也消耗。可以交易、上拍賣所、擺攤，轉蛋可抽到。鑲的卡片照舊會先退回卡冊。</Point>
    <Point title="雙手武器" pills={[`詞綴 ×${twoHanded.affixMultiplier}`,`最多 ${twoHanded.cardSlots.twoHand} 孔`]} link={<a href="?page=combat#newsys">看打孔價格</a>}>主屬性、暴擊類、HP 類、技能詞綴都算（單手武器 {twoHanded.cardSlots.oneHand} 孔）；樂器、鞭子也算雙手武器，基本攻擊提高到與弓相同；戰力重新計算，不會比更新前低。</Point>
    <Point title="無限之塔" pills={[['good','帳號共用進度']]}>塔代幣每局結算時發放；老玩家依更新前樓層補發代幣。</Point>
    <Point title="副本人數下限" pills={[`普通 ${v0270.raid.minPlayers.normal} 人`,`惡夢 ${v0270.raid.minPlayers.nightmare} 人`,`地獄 ${v0270.raid.minPlayers.hell} 人`,['good','入場費減半']]}/>
    <Point title="卡片合成師" pills={[['good',`一般卡手續費約 1/${Math.round(1/fusionRules.feeMul.normal)}`],'改⁵→+1 為 8 萬']} link={<a href="?page=combat&fusion=1#newsys">看合成手續費</a>}/>
    <Point title="交易安全" pills={['內容被改就自動取消']}>交易視窗改顯示伺服器上的真實資料；雙方鎖定後任一方內容被改動，這次交易自動取消；交易時可以看對方的外觀。</Point>
    <Point title="修正">部分遠征副本取得的 T9／T10 裝備無法上架或交易（重新登入後生效）；轉蛋獎池的武器預覽位置、拍賣所時裝武器圖示顯示「?」、轉蛋機率顯示 0%；卡片回收「全部選取」、面對面交易無法放入轉蛋代幣；世界王時裝。</Point>
   </Points>
   <p className="combat-note"><PendingBadge reason="mismatch"/> 轉蛋各獎品機率（除公告的神話 0.01%）、神話 T11 詞綴 ×2.7 與整件 ×1.25、入場費減半後的金額、小王卡合成費倍率，皆以遊戲內實際顯示為準。<a href="?page=notes">查看遊戲公告原文整理</a></p>
  </Topic>
 </TopicGroup>;
}

const TOWER_REWARDS=[[20,'羽毛帽'],[50,'大嘴鳥髮圈'],[100,'飛行魔書帽'],[150,'女武神羽毛髮圈'],[200,'飛里樂之羽翼'],[300,'月桂樹頭冠'],[400,'黑暗頭盔'],[500,'勝利之翼'],[700,'皇帝的月桂冠'],[1000,'王者之冠']] as const;

export function GameNotes(){
 return <TopicPage groups={GROUPS}>
  <TimedTopics/>
  <ChapterTopics/>
  <PlayTopics/>
  <VersionTopics/>
  <a className="topic-link" href={gameSite}>漢斯服最新消息</a>
 </TopicPage>;
}

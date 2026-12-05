# HANS 官方圖書館資料來源與第四章稽核交接

更新：2026-12-05（台灣時間）。供 ChatGPT、Claude、Codex 及其他維護者接續。只記錄公開資料的查核方式與狀態，未更新正式圖鑑。

## 2026-12-05 後續：已成功直接讀取遊戲內圖書館

OpenChatX open-browser-use 接管已開啟的官方 HANS 分頁，透過 page_info 確認圖書館選單，再用 CDP Runtime.evaluate 讀取公開頁面 DOM。performance.getEntriesByType('resource') 確認已載入的 main、soul_linker、manifest URL 與上列 V0.20.0 相符（未重新計算內容雜湊）。無須重新下載、OCR、重新整理或操作角色。

在現有圖書館選單找到 button.wk-nav-card，按其顯示文字選「關卡介紹」，讀取圖書館頁面的可見文字；只切換普通 UI 分類，不存取帳號資料、不修改遊戲狀態。此法在伺服器顯示緊急維修與連線中時仍成功讀取關卡。以下為當時 UI 顯示值，尚未證實實際可入場、其他周目或雙頭目完整規則。

| 地圖 | 地圖顯示 MVP | 時間 | 等級 | Tier | GS |
| --- | --- | --- | --- | --- | --- | --- |
| 朱諾遺跡・過載核心 | 貝思波 | 15 分鐘 | 96–99 | 9 | 8000 |
| 齊爾的機械工廠 | 齊爾-D-01 | 16 分鐘 | 96–99 | 9 | 8000 |
| 生體工學研究所 | 闇●十字刺客 艾勒梅斯 | 16 分鐘 | 96–99 | 9 | 8000 |
| 生體工學研究所・最深處 | 闇●超魔導師 凱特莉娜 | 17 分鐘 | 96–99 | 9 | 8000 |

第一張解鎖條件是達納托斯之塔・中元鬼門祭的 MVP，後三張依序擊敗上一張 MVP。切換「依部位分的卡片」時 OpenChatX socket I/O timeout，隨後一次唯讀檢查亦逾時；無法確認切換成功與否。未重整遊戲。卡片、裝備、一般怪物、其他頭目及各周目仍待驗證；不能把表列單一 MVP 當作完整頭目清單。後續優先在正常連線時逐頁讀取圖書館 UI，並與同版靜態註冊表及正式維基比對；不將整頁 HTML、聊天或帳號資料放進 Git。

## 已確認與未確認

- 官方首頁公告第四章「禁忌的實驗」已完成測試，連線問題修復後繼續開放；不據此判定目前實際可入場。
- 使用者曾在普隆德拉圖書館員開啟「關卡介紹」「依部位分的卡片」「依部位分的裝備」，但遊戲卡住。優先採公開靜態資料，不需要登入或控制遊戲視窗。
- 12/04 V0.19.2 的前次交接已定位下列圖書館 renderer 與資料流；本輪未重跑舊快照，不能宣稱已驗證 V0.20.0。
- 12/05 本輪可讀官方首頁的公告；網頁讀取工具無法取得三個新版靜態檔。Windows 本機 Python urllib 對首頁及三個已知 URL 均收到 HTTP 403。未取得檔案內容，未能獨立重算 SHA 或逐筆驗證第四章地圖、怪物、卡片、裝備及掉落關係。
- GitHub Actions 來源監測在 2026-12-05 02:30:39 UTC 成功記錄下方三個 SHA；本輪已從 Issue #10 核對該紀錄。監測結果證明當時取得公開檔案指紋，不證明本輪已讀到內容。
- 不修改 catalog、來源審核版號或公開更新紀錄，直到實際取得對應版本、核對內容並通過測試。

## 取得同版公開快照

官方首頁：https://ro.hans-webgametw.com/
從首頁當前 HTML 的 script/modulepreload 查出 main、soul_linker 模組及該版 manifest URL，記錄時間、URL、版號、SHA-256。若更新則追當前首頁，不混用不同版。原始檔只保存在 gitignored evidence/，不執行遊戲 JS、不提交原始 bundle 或圖片。

V0.20.0 的 12/05 監測指紋（不是本輪重新計算）：

| 檔案 | SHA-256 |
| --- | --- |
| [main](https://ro.hans-webgametw.com/build/main-BNOcv2PN.hz3ccf004f.js) | `0e69771ceb9e764dc9bda61e62ce8f67b2e2ba9f6b30644a0420870574370d94` |
| [soul_linker](https://ro.hans-webgametw.com/build/soul_linker-DllBVIRO.hz1425c2d5.js) | `ecb9f54664575e28940a0b7d8a9da7c8fb245eba7ff275a46d092d9ef058be24` |
| [manifest](https://ro.hans-webgametw.com/assets/manifest.json?v=1b3ae686) | `3b584ed110799fbd2946fb3a99546d8aeb16ed208391d41e6e8433956f0af04f` |

[GitHub Actions 監測紀錄](https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/issues/10#issuecomment-7430317296)。若官方來源暫不可讀，記錄 HTTP 狀態並停止匯入；可檢查已合法取得的本機 evidence 快照或既有來源監測工作是否有可用產物，不以舊資料冒充新版，不繞過存取限制。

## 圖書館靜態解析方法

在 main 用中文標題及下列頁面 ID 尋找 renderer，使用 TypeScript AST 跟隨引用、變數與匯入別名。以下短名稱來自上一版交接（V0.19.2），僅供定位，勿硬套新版。

| 圖書館頁面 | ID | 前次定位 |
| --- | --- | --- |
| 關卡介紹 | stages | 關卡清單 xe、規則 tt、名稱 _e，另追各章周目及主城選單入場條件。 |
| 依部位分的卡片 | cards | w_()、Nh：怪物（普通、迷你王、MVP）ID 映射卡片 ID，再查卡片註冊表的部位、效果。 |
| 依部位分的裝備 | equip | y_()、Zi：怪物掉落裝備，合併 tt 通關獎勵，過濾 secret、starter。 |
| 其他來源的裝備 | hans_moregear | 補章節、副本、世界王等其他來源；新版重新確認覆蓋範圍。 |

重用 `scripts/hans-static.cjs`、`scripts/import-hans-source.cjs`、`scripts/import-hans-chapter3.cjs` 的 AST 與 SHA 驗證機制。前次 importer 曾使用 main xe、RO_LAPC、RO_C2T，soul yW、UA 等表；新版追實際匯入別名及第四章專用表，不能假設所有資料已在舊共用表。

## 接續驗收

1. 依 AGENTS.md 從最新 origin/main 建 Dev 分支，對照正式站，不沿用過時工作目錄。查閱 PROJECT_CONTEXT.md、README、docs/HANS_SOURCE_AUDIT.json。
2. 取得、核驗同版快照，先讀第四章 stage ID、繁中名稱、波次、各周目、GS、Tier、怪物和雙頭目 ID；再追卡片／裝備註冊與實際掉落來源。保留多對多關係，區分資料已登錄、公告已發布、伺服器已開放。
3. 裝備核對固定能力、基礎值、職業限制、部位、星級、Tier 及通關獎勵；卡片核對部位、普通／小王／MVP／團本來源、效果及圖示。不要把 manifest 傳統 RO 描述當成 HANS 效果。地獄副本卡另追專用掉落及註冊表。
4. 卡片改⁵ +1 起的各級數值、特殊能力、GS 保底與權重、倍率、取整及例外逐級核對；普通、MVP、地獄副本卡至少各一例。
5. 固定三方比對：官方圖書館（公開說明、繁中名稱及覆蓋範圍）→ 同版原始規則與註冊表（數值、例外、掉落關聯）→ 最新正式粉絲維基（缺漏／衝突）。不同來源有衝突時保留版本及差異，必要時等同版實測；未證實項目不得寫成確定資料。
6. 先列缺漏、衝突與待驗證清單，再更新已查證的資料。依既有規則跑 npm test、npm run typecheck、VITE_PUBLIC_MODE=1 npm run build、node scripts/verify-public-dist.mjs；來源匯入需同版雜湊匹配。確認所有引用、周目與卡片等級，再依專案正式發布流程處理。

本輪僅保存交接文件，未修改網站功能或部署正式站；第四章四類逐筆資料仍待取得快照。

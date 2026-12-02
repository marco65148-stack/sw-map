# v76：服務成果圖層、內部拜訪紀錄、列印 A4 焦點簡報、清理舊檔（SW 快取 sw-map-v76）

基底：v75（main `aa29d1d`，快取 `sw-map-v75`）。本機分支 `v76-term-tools`，未 commit、未 push。
新檔：`v76.js`、`v76.css`、`achievements.json`、`tools/v76-check.js`、本檔。

## 1. 清理
- 全 repo 移除官方開票單位舊稱、舊代稱、席次字樣：註解／說明改為「官方開票結果」「self」「本人」「席次」等中性說法（`sw.js`、`v53.js`、`v74.js`、`v74.css`、`tools/v74-check.js`、`CHANGES-v70／72／73／74.md`）。
- `CHANGES-v74.md` 第二輪標題與說明不再寫出本名（改「顯示名稱改用本名」）。
- `sw-votes.json`：刪除未使用的 `meta.disclaimer`（全站無程式讀取）。其他得票資料未動。
- 刪除車隊路線舊檔（6 個車隊 GPX、`v33.js`／`v33.css`／`v34–37.js`／`v39.js`、`mc33–37.json`／`mc39.json`）：index.html、sw.js PRE 與所有載入的 js 都沒有引用。`index.html` 移除只服務車隊的 `.swgpx` CSS。`sweeper/` 與各里 GPX 保留。
- `README.md`：專案簡介、檔案結構、鐵律（不放個資；`staff=1` 只是視角切換；拜訪紀錄只存本機）、`achievements.json` 格式。

## 2. 服務成果（achievements.json）
- 正式檔 `items` 為空陣列（尚待匯入已公開政績），沒有任何示範或假資料。
- `v76.js` 載入（`cache:no-cache`）；失敗或格式錯一律視為空，不寫 console，面板顯示空狀態與小字說明。
- 逐筆驗證：id 唯一、d／li 為已知里、title／summary 非空、done 為 `YYYY-MM` 且不晚於本月、url 必須 https、cat 不在清單改「其他」、lat／lng 兩者皆省略或皆為臺北市範圍內數字；不合格略過並計數。
- 面板（經營焦點下方）「服務成果」開關（沿用 `v71-tg` 開關樣式，存 `swV76ach`，預設開）。
  - 有資料：地圖依類別顯示 SVG 線條標記（路平／公園／人行道／交通／其他，`.ico` 遮罩做法）；點標記彈出卡：標題、一句話成果、完工年月、類別、「查看公開貼文」（`target=_blank rel=noopener`）。點里彈窗加「服務成果（N）」區塊（手機底部卡同樣有）。
  - 無資料：面板顯示「尚待匯入已公開政績」＋可展開的「維護格式」欄位說明；不顯示標記，點里彈窗不出現該區塊。
- QA：`?achsrc=xxx.json` 改讀同源其他檔（檔名需符合 `^[\w-]+\.json$`）。

## 3. 內部拜訪紀錄（只在 `staff=1`）
- 公開版不插入任何拜訪相關 DOM、不讀寫拜訪 localStorage（`#fb` 選項由 v61 只在 staff 時寫入）。
- localStorage `swV76visits`：`{"v":1,"visits":{"大安|黎和里":{"date":"YYYY-MM-DD","note":"…","ts":<ms>}}}`。key 與 `sw-votes.json` rows 相同，**用半形「|」**；匯入時全形「｜」自動轉半形。
- 點里彈窗「上次拜訪」：日期＋幾天前、備註；「今天已訪」、日期（`max`＝今天，儲存時再驗不可為未來）、備註（≤40 字）、「儲存」、「清除」（confirm）。document 層捕獲階段事件委派＋`data-v76-*`，桌機彈窗與手機 `#sbody` 都可用；儲存後即時換新兩邊區塊並重畫底色／圖例。彈窗內容是綁定時字串，所以每次 `popupopen` 也會把拜訪區塊換成最新。
- `#fb` 多「多久沒拜訪（內部）」`visit`：≤30 天綠、31–90 天黃、>90 天紅、未記錄灰；圖例四格含里數與「紀錄只存在本機瀏覽器」。日期以 Asia/Taipei 計算。接法同 v75：`v61-votes.js` 的 `fillStyle`／`setLegend` 問 `window.__v76.staffFill／staffLegend`。
- 內部視角面板（v75「內部視角」列下方）：「匯出拜訪紀錄（JSON）」（`sw-visits-YYYYMMDD.json`）、「匯入拜訪紀錄（JSON）」：檢查可解析、`v===1`、`visits` 為物件、key 為已知里、date 合法且不在未來、note 為字串且 ≤40；無效略過計數；confirm「有效 N 筆、略過 M 筆，將與現有紀錄合併（同一里保留日期較新者）」後寫入，完成用 v75 toast 提示。
- 測試 API：`window.__v76.importVisits(obj)`（不經 confirm，回傳 `{ok, skip, applied}`）、`window.__v76.exportVisits()`；公開版兩者不碰 localStorage。
- 分享：v75 `shareURL` 公開連結把 `fb=visit` 改回 `sw26`；v75 網址列包裝在非 staff 時把 `fb=rk1／rkme／visit` 改回 `sw26`；v61 在非 staff 載入時本來就不認 `visit`，退回預設。

## 4. 列印 A4 焦點簡報
- 面板經營焦點下方「列印本區焦點（A4）」→ 產生 `#v76-print` 後 `window.print()`；`window.__v76.buildPrint()` 只產生內容。
- 兩頁（大安、文山）：標題、產生日期、分區總覽（得票數、得票率、升降里數、投票率）、「高票但掉票」「低基期暴漲」表（里名、2022→2026 得票率、升降百分點、里長、電話）、規則說明。沒有候選人姓名、名次或對手資訊。
- 數字：`v75.js` 把總覽計算抽成 `ovNums()`（`ovBlock` 與列印共用），並匯出 `foRule／fmtD／f2／fmtN／vTxt／toast`；列印直接用 `__v75.lists()`、`ovNums()`，沒有另寫公式。
- `@media print`：只在按鈕觸發時（`body.v76-pr-on`）隱藏其他所有元素、只印 `#v76-print`；A4 直式、邊界 12mm、黑白、`tr` 不跨頁、表頭每頁重複。平常 Ctrl+P 行為不變。

## 5. 版本
- `sw.js`：`sw-map-v76`；PRE 加 `v76.css`、`v76.js`、`achievements.json`；PRE 無已刪檔。
- `index.html`：載入 `v76.css`、`v76.js`（v75 之後）。
- `tools/v76-check.js`：achievements 格式、禁止字（Unicode 跳脫）、車隊舊檔不存在、PRE／index.html 引用檔存在、`meta.disclaimer` 已刪。

## 舊檔接線改動
- `v61-votes.js`：staff 時 `SW_MODES.visit`、`#fb` 選項、`fillStyle`／`setLegend` 接 `__v76`、`disableNewModes` 含 visit、`popAll` 接 `__v76.popBlock`。
- `v75.js`：`ovNums` 抽出、匯出共用函式、分享與網址列處理 `visit`。

## 拿不準之處
- `v61-votes.js` 既有 `rkme` 選項文字含本名（v75 既有），本版未改，待確認。
- `v34.css`、`v35.css`、`v36.css` 也只服務車隊路線、未被載入，但不在指定刪除清單，先保留。
- 本機無法執行瀏覽器，畫面與列印沒有實機驗證。

## v76a（2026-12-03：空資料時隱藏服務成果區塊）

- 有效項目為 0（`items` 空陣列、讀取失敗、或全部略過）時，面板「服務成果」區塊與開關整個隱藏，不留空狀態文字。
- 地圖介面不再顯示維護說明；維護格式改只寫在 README。
- 有效項目 > 0 時，區塊與圖層開關自動出現，行為與 v76 有資料時相同。
- Service Worker 快取改為 `sw-map-v76a`，讓已快取 v76 的使用者拿到新畫面。


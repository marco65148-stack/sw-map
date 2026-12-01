# v69：拿掉 3D、資料介面加克制的科技感、修手機 CLS

基底：v68（`3b309c9`，快取 `sw-map-v68`）→ v69（快取 `sw-map-v69`）。只改本機分支 `v69-tech-ui`，沒有 push、沒有部署。

未動：`today.json`、`data.json`、`sw-votes.json`、圖磚來源、`tiles-v2` 快取名稱、得票率定義與計算、色階 breaks／colors、v68 短標題、title／meta。
未刪歷史檔：`maplibre-gl.js`、`maplibre-gl.css`、`v28.js`、`v29.*` 等都留在倉庫（只是主站不再載入 maplibre）。`v28.css` 原樣保留（裡面本來就沒有 `#b3d`／`#m3d` 選擇器）。

## 改了哪些檔

| 檔案 | 內容 |
|---|---|
| `v68.js` | 刪掉整段 3D；留提示＋問地圖（`window.__ask` 邏輯一行沒改）；提示改成 CLS 安全；新增資料卡進場與數字翻動（`window.__roll`） |
| `sw.js` | `V='sw-map-v69'`；拿掉 OpenFreeMap 的兩個例外；PRE 加 `v69.css`；註解更新 |
| `index.html` | `#tip` 內放手機／電腦兩段文字；`#tip` 位移改用 transform（`--tipy`）；引入 `v69.css` |
| `v56.js` | 時間軸出現時提示列改用 `--tipy` 讓位（原本改 `bottom`）；清單摘要數字包 `<b class="nm">`、時間軸時段包 `<span class="tm">`（行為不變） |
| `v61-votes.js` | 點里彈窗改成資料卡結構（文字與順序不變，數字多包 `.cu`，多一條得票率細條）；里界 hover／選取加 `li-hov`／`li-sel` class；舊註解中的姓名改成「候選人」 |
| `v61-votes.css` | 只改檔頭註解（拿掉姓名） |
| `v69.css`（新增） | 科技感樣式：彈窗、手機底部卡、`#panel`、問句結果卡、時間軸／行程清單、里界光暈、淺色模式、reduced-motion |

## 3D 怎麼清掉

- `v68.js`：整段刪掉，包括 `D3` 狀態、`STYLE_URL`（OpenFreeMap liberty）、中文地名處理、`loadCss`／`loadJs`／`libs`（延遲載入 `maplibre-gl.*`）、`getStyle`、`ramp`／`binColor`／`fc`／`pop3d`／`legend`／`msg3d`、`buildOverlay`（`#m3d`、`#m3dbar`、`#m3dlg`、`#m3dmsg`）、`addLi`、`enter3d`／`exit3d`、`btn3d`（`#b3d` 插進 `#tools` 最上面）、`window.__3d`，以及 `#b3d`／`#m3d*`／`.maplibregl-popup` 的內嵌 CSS。`go()` 不再呼叫 `btn3d()`。
- `sw.js`：拿掉 `tiles.openfreemap.org` 的 styles／TileJSON 不快取例外，也從 runtime 圖磚快取的主機清單拿掉 `tiles.openfreemap.org`。OSM、國土測繪（以及原本就有的 cartocdn）快取邏輯不變。`maplibre-gl.*` 本來就不在 PRE，現在也沒加進去。
- `index.html`：本來就沒有 3D 專用 markup，Leaflet 初始化沒動。
- 檢查：在主站會載入的檔（`index.html`、`sw.js`、`v68.js`、`v56.js`、`v56m.js`、`v61-votes.*`、`v69.css`、`v28.css`、`v30.*`、`v31-55.js`、`v32-55.js`、`v32.css`、`v41*`、`v51/53/57/58/59.js`、`v62.*`、`manifest.webmanifest`）裡 grep `maplibregl|maplibre-gl|enter3d|b3d|openfreemap|m3d|__3d`：**0 筆**。剩下的「3D」字樣只出現在說明「已拿掉」的註解（`v68.js`、`sw.js`），以及 `v30.js` 一行很早期的註解＋對 `window.__gl` 的空操作（v29 年代留下來的，沒有 3D 入口、不載入任何東西，這次沒動）。

## 科技感做在哪些元件（`v69.css`，加上少量 markup）

共用手法：深色玻璃（沿用 `.glass`／`--gl` 的 blur）、細青藍角落 L 形定位線（`--cn`，只用背景漸層，不加 DOM、不影響版面）、數字等寬（`tabular-nums`＋等寬字體）、進場只用 `transform`＋`opacity`（約 200–250ms）。

1. **點里彈窗**（`.leaflet-popup-content-wrapper`）：玻璃底＋角落線＋淡淡的青色外光；內層 wrapper 有一次進場動畫（不動 Leaflet 用 transform 定位的 `.leaflet-popup` 本身）。`v61-votes.js` 的 2022／2026 兩行變成 `.swv-yr`：年份、得票率（2026 用淡紫主色）、票數／有效票，下面一條 5px 細條；細條顏色就是該里在既有 `shareRamp` 色階的顏色，上面疊細光澤，進場時 `scaleX` 長出來＋一次光澤掃過。細條長度＝得票率÷全部里兩屆的最高得票率，純視覺比例，不影響任何數字或色階。
2. **手機底部卡** `#sheet`／`#sbody`：同樣的角落線、上緣一條細光線，新卡片內容進場一次。
3. **`#panel`**：角落線；小標前加一小段青色短線；圖例色帶（`.swv-bar`）疊上靜態光澤，換模式時一次光澤掃過。色票與分級不變。
4. **問句結果卡**（`#sr .ask`）：第一列（答案標題）左側 2px 青→紫漸層線＋淺底；說明列淺底；答案裡的得票率、票數、筆數、處數用等寬粗體。只有答案內容變了才播進場＋數字翻動，每打一個字重畫但答案相同就不重播。
5. **時間軸 `#tdtl`／行程清單**：時間軸卡片角落線＋外光＋出現時滑入；目前時間 `.hm` 等寬、青色微光（淺色模式深藍、不發光）；時段 `.tm` 等寬。行程清單的筆數 `.nm`、時間 `.t` 等寬。暗色時 `#tdlist` 改成玻璃卡，同時修正原本深灰字放在深色底的對比（`.p`、`.go`、`.nopt`、`.tdl-min`）。
6. **里界 hover／選取**：`li-hov`＝細青色 drop-shadow；`li-sel`（點開該里彈窗）＝青色 2.5px 線＋兩層淡光暈，並 `bringToFront`。不閃爍；里名標籤在更上層的 pane，不會被蓋住。手機的彈窗會轉成底部卡並立刻關掉，所以選取在點地圖空白處、關閉底部卡或選別的里時才清掉。

**數字翻動**（`v68.js` 的 `roll`）：逐位數從 0 走到目標值，逗號、小數點、% 位置不動；字數不變加上等寬數字，所以寬度不會跳。約 480ms，只在彈窗／底部卡／問句卡剛出現時跑一次，最後一定寫回原字串（顯示一樣最多兩位小數）。

**淺色模式 `body.light`**：角落線改成低調的藍（`rgba(37,99,235,.45)`），外光改成一般陰影＋淡藍細描邊；得票率主數字改深紫 `#4c1d95`、時間改深藍，不加 text-shadow；里界 hover／選取改深青／深藍細描邊＋很小的陰影。文字一律維持深色配白底。

**`prefers-reduced-motion: reduce`**：關掉所有進場、細條長出、光澤掃過、提示列 transition；JS 數字翻動也會檢查並直接跳過。玻璃、角落線、等寬數字這些靜態樣式保留。

## CLS 怎麼修（v68 行動版 0.132）

1. **3D 鈕**：v68 等地圖資料載完後才用 `afterbegin` 把 `#b3d` 插到 `#tools` 最上面，把整排工具鈕往下推（手機在可視區內），這應該是主要來源。v69 不再插這顆鈕，也沒有新增任何動態插入 `#tools` 的按鈕。
2. **`#tip` 換字**：v68 進頁後才用 JS 把桌面文字換成手機文字，`#tip` 的高度跟著變，而它是底部對齊，所以上緣會位移。v69 把兩段文字都寫在 `index.html`，用 media query（≤760px）切換，進頁第一個畫面就是正確文字，JS 不再換字。
3. **時間軸讓位**：v56 原本在 `body.tdtl` 時把 `#tip`／`#tipq` 的 `bottom` 從 22／68 改成 110／178（如果使用者之前開過行程圖層，進頁就會發生）。v69 改成 `--tipy` 加 `transform: translate(...)`（桌面 −88px、手機 −110px），位置一樣，但 transform 不算 layout shift。
4. **`#tipq`**：原本用 `display:none`／`block` 切換，現在固定 `display:block`，用 `opacity`／`visibility` 淡入淡出（本來就是 absolute overlay）。
5. 新加的動效全部只用 `transform`／`opacity`，不改寬高、margin、top／bottom；數字翻動保持字數不變。
6. `index.html`、`v56.js` 都有加註解說明這些是為了避免 CLS。

## 怎麼還原

- 全部回到 v68：`git checkout 3b309c99363b9c941cae71d23a4e58dc15d40459 -- index.html sw.js v56.js v61-votes.js v61-votes.css v68.js`，然後刪掉 `v69.css`。注意快取名稱會回到 `sw-map-v68`；如果 v69 已經部署過，請改成新的名稱（例如 `sw-map-v70`）再部署，使用者才會拿到新檔。
- 只拿掉科技感、保留 3D 移除與 CLS 修正：`index.html` 拿掉 `<link rel="stylesheet" href="v69.css">`、`sw.js` 的 PRE 拿掉 `'v69.css'`，再改快取名稱。彈窗多出的 class 和空的細條元素在沒有 `v69.css` 時不影響閱讀（細條沒有高度就不會顯示；`.swv-yr` 是 block，每年一行，跟原本的 `<br>` 換行一樣）。
- 這些改動目前還沒 commit（這個環境的權限不允許 `git add`／`git commit`），還在 `v69-tech-ui` 的工作目錄裡。如果還沒 commit，`git checkout -- index.html sw.js v56.js v61-votes.js v61-votes.css v68.js` 加上刪掉 `v69.css` 就能回到 v68；commit 之後則可以用 `git revert`。

## 驗證狀況

- 已用 grep 做靜態檢查（上面的 3D 字串、姓名字串：本次新增或改過的檔都是 0 筆）。
- 這個環境不允許執行 `node --check`，所以 JS 語法是人工逐段讀過確認的；沒有跑瀏覽器測試（照指示交給執行端）。建議執行端測：搜尋「光明」、問句（「得票率最高的里」「今天有哪些活動」「大安拜票路口」）、時間軸播放、行程清單、拜票點切換、里辦、圖層、定位、日夜切換、手機第一次進來拜票點預設關，以及 Lighthouse 行動版＋Slow 4G 的 CLS。

## 執行端把關時補的一行

- `v68.js` 的數字翻動：把最終值寫在 `data-fin`，已播過或中途被重進時會回到最終值，避免截到動畫中間的數字（得票率本身沒改）。

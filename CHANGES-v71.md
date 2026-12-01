# v71：全面設計翻修（精品戰情室美學）

基底：v70（`1737752`，快取 `sw-map-v70`）→ 本版快取 `sw-map-v71`。
方向：克制、對齊、留白、細線（參考 Linear／Stripe／Mapbox Studio），不是在 v70 上再疊一層霓虹。
仍是純 2D Leaflet，沒有 3D、沒有載入 MapLibre／OpenFreeMap，圖磚來源與 `tiles-v2` 快取名稱不變；`today.json` 仍不進 PRE、一律走網路。
`today.json`、`data.json`、`sw-votes.json` 都沒改。得票率定義（票數÷有效票、最多兩位小數）、`shareRamp` 的 breaks／計算、`roll`／`data-fin` 都沒動。
沒有 push、沒有部署。

## 改了哪些檔

| 檔案 | 內容 |
|---|---|
| `v71.css`（新增） | 本版主視覺：SVG 圖示、玻璃面板、頂部指令列、標記、里心微徽章、選取聚焦、面板控制項、彈窗儀表板、淺色與 reduced-motion。在 `v70.css` 之後載入。 |
| `v71.js`（新增） | 行為層：`#fd` 分段控制、`#fb`／`#fab` 自訂下拉（綁回原生 select）、里心徽章 hover／選中高亮、選取聚焦（`body.v71-focus`）。 |
| `index.html` | 引入 `v71.css`／`v71.js`；工具列、主題鈕、關閉鈕、提示列、搜尋框圖示改 SVG；拜票點標記改六角信標＋編號；拜票點彈窗的 📣／⚠ 改 SVG；`#fcv` 改開關 markup；圖例改六角小圖；底部說明改 `<details>` 折疊；修里心標籤 `<bclass` → `<b class`。 |
| `sw.js` | `V='sw-map-v71'`；PRE 加 `v71.css`、`v71.js`；加一行 v71 註解（仍無 3D、today.json 不快取、tiles-v2 不變）。 |
| `v61-votes.js` | 點里彈窗加雙環弧形儀表（`.v71-g`）、讀數欄（`.v71-rd`）、年份色鍵（`.v71-key`）、投票率細長條（`.v71-to`）。文字、數字、順序、公式、色階都不變。 |
| `v32-55.js` | 拜票點 chip 改 `ico i-hex`；`place()` 不再把手機 `#chips` 推到 `top:146px`（只清 inline top，位置交給 CSS）。 |
| `v53.js` | 里辦 chip、標記 `.lo-mk`、彈窗（電話／說明／警示／導航）圖示改 SVG。 |
| `v56.js` | 行程 chip、清單鈕 `#tdlb`、清單標題、彈窗、「地點未定」、時間軸（時間軸／播放／暫停／收起）改 SVG；`place()` 在手機改放到 `#hud` 下面、左距 62px（避開左上圖層鈕）。 |
| `v31-55.js` | 次要編輯器 `#bpoi`／`#poi`／`#poiF`／點位彈窗的 📌📍✏️🗑💾⬇️⬆️⏱✕ 改 SVG 或純文字（`<option>` 不能放 SVG，改純文字）。功能與 id 不變。 |
| `v68.js` | 提示鈕 `#tipq` 💡 → `ico i-info`；行程「地點未定」說明拿掉 📍。`hudPlace`／`hudInit`／`__ask`／`roll` 未改。 |
| `v56m.js`、`v41-56.js`、`v58.js` | 定位提示與導航鈕拿掉 📍🧭（導航鈕改 SVG）。 |

沒刪任何歷史檔（`maplibre-gl.*`、`v28.js` 等都還在）；`v70.css` 保留，由 `v71.css` 覆寫。

## 圖示（任務一）

- 全部改成 `<i class="ico i-xxx" aria-hidden="true"></i>`：24×24 viewBox、1.5px 線、round cap／join，SVG 以 data URI 當 CSS `mask`，顏色＝`currentColor`。沒有外部 icon CDN、沒有字型。
- 定義在 `v71.css` 第 1 節：`i-search i-hex i-hexd i-pin i-home i-cal i-list i-sun i-moon i-locate i-full i-share i-menu i-sliders i-play i-pause i-info i-clock i-x i-nav i-phone i-warn i-edit i-trash i-save i-down i-up i-chev i-check i-tap`。
- 主題鈕：`setTheme` 改成換 `i-sun`／`i-moon` class，不再寫 emoji 進 textContent。
- 搜尋框：`#srch:before` 改 SVG 放大鏡（focus 時變強調色）。
- 提示列：拿掉 👆，改成一個小 `i-tap` 圖示＋原本短句。
- 關閉鈕（`#col`、`#sx`、行程清單、時間軸、`#poiX`）改 1.5px X SVG。Leaflet 彈窗內建的 × 是純文字，保留、只調樣式。
- `aria-label`、`title`、可見文字都保留；工具列仍是 44×44，chip 34px 高（手機 38px）。
- 仍保留的符號：↑↓→（資料箭頭，非 emoji）、▾▸▴（行程清單的收合三角，文字字形）。

## 標記與標籤（任務二）

- **拜票點 `.cv-mk`**：不再寫「拜」。改成 28px 六角細框（深色填底＋青色 1.5px 線）＋中央既有序號 `c.no`（等寬字）。約略位置 `.apx` 改淡紫虛線描邊。
  平常不閃；hover 或 `.sel`（既有選中 class）才展開兩圈柔和細圓環脈衝，選中時框線變白、加淡青光暈並微放大。拖地圖時沿用 `.leaflet-container.mv` 暫停；reduced-motion 時沒有脈衝，只留選中描邊。
- **行程點 `.td-mk`**：同家族的圓形信標（深色底、細彩框：今天玫瑰／明天藍／已結束灰，編號保留）。只有「進行中」`.now` 與時間軸亮起的 `.tl-on` 才有脈衝；`.nx` 是靜態虛線圈。
- **里辦 `.lo-mk`**：圓角方形線條徽章＋`i-home`（需注意的里辦為琥珀色框）。
- **里心標籤**：里名收斂為 11px／600 字重＋細暗色光暈（不再 3px 粗描邊）；ABC 改小而薄的半透明微徽章（深色：冷灰字、A 最亮 C 最淡；淺色：深灰字＋白底）。沒有字母時自動隱藏。
  hover 該里 → 徽章框變青；選中該里 → 徽章改青→紫漸層（淺色為深藍底白字），里名變亮。`.lz12`–`.lz16` 縮放規則重寫（12 隱藏、13 只剩徽章、14–16 漸大）。
- **`<bclass` typo**：已修成 `<b class`。`refreshLabels()` 仍照舊用 `b.className = letter`，徽章樣式只依 `.li-sw b` 與 `.A/.B/.C`，不衝突。
- **選取聚焦**：點里時 `v71.js` 給 `body` 加 `.v71-focus`，其他里界 `opacity .5`、其他標籤 `.6`；選中里界白色 2.5px 描邊＋輕微提亮＋青紫細光暈（一次 0.5 秒收斂，不閃）。淺色是深色描邊＋淡陰影，沒有紫光。`shareRamp` breaks／計算色都沒動。

## 頂部指令列（任務三-1）

- 電腦：搜尋框（左 60px、上 14px、寬 `min(340px, 100vw−470px)`）與圖層膠囊列（緊貼在下方 `top:64px`）同左緣、同高 44px、同 12px 圓角、同玻璃。膠囊是分段式按鈕，啟用時亮起狀態燈（拜票點青、里辦紫、行程玫瑰／藍／雙色）。寬度避開 `#tools` 與面板（面板開 `100vw−480px`、收合 `100vw−190px`），超出可橫滑。
  寬螢幕（>1100）拜票點計數 `#hud` 排在搜尋框右邊同一列；701–1100 維持 v70 的右下位置。
- 手機（≤700）：搜尋（top 10）→ 膠囊列（top 60，左右各 10、全寬可橫滑）→ `#hud`（top 112，拜票點計數＋座標）三層對齊；`#tools` 移到 top 162、左上 Leaflet 圖層鈕 top 152、行程清單鈕由 `v56.js place()` 放在 `#hud` 下方、左距 62px。互不重疊。
- 全部是 `position:absolute／fixed` overlay，沒有推擠 margin／top 的動畫。
- **v70 座標列**：電腦 `#hudc` 仍在左下；手機仍由 `v68.js hudPlace()` 放進 `#hud` 當第二格，`hudInit` 的即時更新沒改。只換外觀（細玻璃、等寬字）。

## 面板（任務三-2）

- `#fd` 行政區 → 分段控制（全部／大安／文山），選取指示塊用 `transform` 滑動。
- `#fb` 里底色、`#fab` ABC 來源 → 自訂下拉（按鈕＋浮層清單，✓ 標目前值，支援方向鍵／Enter／Esc，離線停用的選項會變淡且不可選）。
- 綁定方式：原生 `<select>` 保留並隱藏（`.v71-native`），自訂 UI 只是改它的 `value` 並 `dispatchEvent(new Event('change',{bubbles:true}))`，所以 `drawCorners`、`cvList`、`base()`、`save()` 等既有邏輯原封不動；程式端改 value（網址還原、`base()`、離線停用）時，`v71.js` 透過實例層的 value setter＋MutationObserver 同步自訂 UI。外層 `<label>` 換成 `<div class="v71-f">`（`#fab-wrap` id 保留）。
- `#fcv` → 滑動開關（真正的 checkbox 仍在、可鍵盤操作，`input:checked + .sw` 純 CSS）。手機第一次預設關、電腦開的邏輯在 `index.html` 沒動。
- `#cvl` 路口清單 → 卡片列：六角編號 ｜ 名稱（單行省略）｜ 行政區小標籤；選中卡片左側亮線。
- **底部灰色說明 `div.note` 收進 `<details class="v71-src">`「資料來源與說明」，預設收合**。展開／收合只靠原生 `details`，沒有高度動畫（只有箭頭旋轉）。`v61-votes.js` 仍能找到 `#panel .note` 補上投票率說明。
- 面板本身：16px 內距、14px 段落間距、細分隔線、段標題小字距＋青紫短線、純玻璃底（拿掉 v70 的角落括號與格線）。

## 彈窗儀表板（任務四）

- 點里彈窗（電腦 Leaflet popup、手機 `#sheet` 都同一份 HTML）：
  - 左：240° 雙環弧形儀表。外環＝2026 得票率（`shareRamp` 色），內環＝2022（中性灰基準），長度比例與既有細條 `meter()` 相同（兩屆共用一把尺）；中央是升降百分點（正負號與 `<0.01` 規則同 `shareDeltaText`，升紅降綠）＋「百分點」。下方有 2026／2022 圖例。
  - 右：原本 2022、2026 兩列（2026 為主 KPI，26px 等寬大字），每列前有年份色鍵。
  - 下：升降 badge、ABC、投票率（文字不變）＋2022／2026 兩條投票率細長條（0–100%）。
- 視覺：頂部 1px 鏡面高光（白→青→紫→透明），8px 格線間距，數字等寬，無大面積霓虹。
- 動效：弧線 `stroke-dashoffset` 0.56 秒展開、長條 `scaleX` 0.5 秒滑開，與 `roll` 數字翻動（0.48 秒）同步，只跑一次；結束一定是 `data-fin` 的正確值（`roll` 未改）。
- 淺色：深色字、淡藍灰軌道、深藍投票率條，沒有紫光。

## 淺色與 reduced-motion（任務五）

- `body.light`：重設 `--gl/--gl2/--bd/--tx/--mu/--ac/--in`（冷白玻璃、#0f172a 字、#0369a1 強調、淡藍灰細框、柔和陰影）。所有新元件都有淺色版本；標籤為深灰字＋白色光暈；選中為深藍，不用紫光。
- `prefers-reduced-motion: reduce`：關掉弧線展開、長條滑開、下拉浮現、分段／開關滑動、標記脈衝、行程脈衝、選取鎖定、呼吸燈、座標燈；保留玻璃、框線、等寬數字、選中描邊與最終靜態圖形（弧長由 SVG 屬性直接決定，不靠動畫）。
- 動效只用 `transform`／`opacity`／`filter`／`stroke-dashoffset`；沒有每幀重繪 96 個里（聚焦是一次 class 切換＋CSS opacity）。脈衝都是 CSS，拖地圖暫停。

## 還原方式

- 只回到 v70 外觀：`index.html` 拿掉 `<link rel="stylesheet" href="v71.css">` 與 `<script src="v71.js"></script>`。
  （此時 SVG 圖示的 `<i class="ico">` 沒有樣式會是空的；要完整回去請用下一條。）
- 完整還原：`git checkout 1737752 -- index.html sw.js v31-55.js v32-55.js v41-56.js v53.js v56.js v56m.js v58.js v61-votes.js v68.js`，再刪 `v71.css`、`v71.js`、`CHANGES-v71.md`。`sw.js` 回到 `sw-map-v70` 後，已裝 v71 的使用者需要再升一次快取名稱才會換回（例如改成 `sw-map-v72`）。

## 檢查

- 已做靜態檢查：所有 JS／HTML／CSS 都掃過，已不含系統 emoji（`↑↓→`、`▾▸▴` 是文字符號，刻意保留）；`index.html`、新增／改過的檔與註解都沒有候選人姓名；`v71.css` 大括號成對。
- 這個環境不能跑 `node --check`，所以 JS 只靠人工逐段檢查，**也沒有開瀏覽器實測**（依簡報交給執行端測）。建議重點測：手機 390 寬頂部三層與 `#tools`／行程清單鈕不重疊、`#fd`／`#fb`／`#fab` 切換後地圖與分享網址同步、網址帶 `fd`／`fb`／`fab` 還原時自訂 UI 顯示正確、點里彈窗儀表數字與文字一致。

## 執行端補丁

`#tools button{display:grid}` 權重高過原本 `#bnorth`／`#brecenter` 的 `display:none`，本機把關時發現「重新置中」「朝前」會在未定位時就出現。已在 `v71.css` 加上 `#tools #bnorth`／`#brecenter` 預設隱藏、`.show` 才顯示，行為回到 v70。

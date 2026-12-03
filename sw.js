const V='sw-map-v77-polish',SHELL='shell-'+V,TILES='tiles-v2',TILE_MAX=5000;
/* v66：內容還原為 v64，快取改名以便已快取 v65 的使用者更新。today.json 仍不進 PRE。 */
/* v67：內容為 v64 功能，只拿掉畫面上的候選人姓名；快取改名讓使用者拿到新文字。 */
/* v68：data.json 瘦身（只留 V、CV）；新增 v68.js（提示、用一句話問地圖；v68 另有 3D 開關，v69 已拿掉）與行程時間軸。today.json 仍不進快取。 */
/* v69：已拿掉 3D 模式（不再載入 3D 函式庫、不再連外部 3D 底圖，相關快取例外一併移除）；資料介面加克制的科技感（新增 v69.css），並修手機 CLS。2D 底圖仍是 OSM／國土測繪，圖磚快取 tiles-v2 不變。v68.js 仍在 PRE（內容只剩提示＋問地圖＋資料卡動效）。today.json 仍不進 PRE、一律走網路。 */
/* v70：強化 HUD 科技感（新增 v70.css：地圖四角框、座標／縮放列、戰情室玻璃面板、KPI 數據卡、雷達光圈、時間軸發光軌道），仍無 3D、仍是純 2D Leaflet；圖磚快取 tiles-v2 不變；today.json 仍不進 PRE、一律走網路。 */
/* v71：全面設計翻修（精品戰情室美學；新增 v71.css 主視覺與 v71.js：SVG 線條圖示、幾何信標標記、頂部指令列、自訂分段／下拉／開關、資料來源折疊、彈窗弧形儀表）。仍無 3D、仍是純 2D Leaflet；圖磚快取 tiles-v2 不變；today.json 仍不進 PRE、一律走網路。 */
/* v72：修好淺色模式里名（z12 起顯示、白色 halo、重疊疏密）、淺色填色較透明；新增 v72.css／v72.js（HUD 掃描線與刻度、選中里鎖定、遙測膠囊、彈窗刻度環與趨勢）。仍無 3D、仍是純 2D Leaflet；圖磚快取 tiles-v2 不變；today.json 仍不進 PRE、一律走網路。 */
/* 上線補齊：寫入完整 v72.js 與 CHANGES-v72.md。快取名仍為 sw-map-v72，新 worker 的 install 會以 cache:reload 重抓 PRE。 */
/* v73：點里彈窗改成 2022 → 2026 SVG 曲線圖（新增 v73.css／v73.js，PRE 一併加入）；里辦公處 10 里里長姓名改依 115 年村里長選舉官方開票結果（v53.js）。仍無 3D、仍是純 2D Leaflet；圖磚快取 tiles-v2 不變；today.json 仍不進 PRE、一律走網路。 */
/* v74：點里彈窗加「當選議員票數（2022 → 2026）」卡（列表｜曲線｜全體斜率圖）＋里底色「依單一當選議員」（新增 v74.css／v74.js／council-votes.json，PRE 一併加入）。仍無 3D、仍是純 2D Leaflet；圖磚快取 tiles-v2 不變；today.json 仍不進 PRE、一律走網路。 */
/* v75：選後版第 1 步。前端不再載入 v56.js（行程圖層／清單／時間軸），也不再有程式讀行程資料檔，PRE 拿掉 v56.js、移除行程資料檔的網路特例；新增 v75.css／v75.js（介面瘦身、點里彈窗里長聯絡卡、問地圖問里長）。行程資料檔本身保留在站上、不進 PRE。仍是純 2D Leaflet；圖磚快取 tiles-v2 不變。 */
/* v76：新增 v76.css／v76.js（服務成果圖層、內部拜訪紀錄只存本機、列印 A4 焦點簡報）與 achievements.json，PRE 一併加入；移除車隊路線舊檔（不在 PRE）。仍是純 2D Leaflet；圖磚快取 tiles-v2 不變。 */
/* v76a：服務成果無資料時隱藏整個區塊與開關；介面不再顯示維護說明（改只在 README）。快取改名讓已快取 v76 的使用者更新。 */
/* v77：點里彈窗與本選區得票總覽改版（得票率／得票數／投票率／總投票一眼看懂）；新增 v77.css 並加入 PRE。快取改名讓使用者更新。 */
/* v77-polish：視覺系統 restyle（去霓虹、單一鋼青訊號色、內層卡片改淺井）；新增 v77-polish.css（在 v77.css 之後載入）並加入 PRE，快取改名 sw-map-v77-polish 讓已快取使用者更新。不改資料與公式。 */
const PRE=['./','index.html','data.json','manifest.webmanifest','leaflet.js','leaflet.css','leaflet.markercluster.js','MarkerCluster.css','layers.png','layers-2x.png','icon-192.png','icon-512.png','icon-180.png','icon-192-maskable.png','icon-512-maskable.png','v41-56.js','v56m.js','v41.css','v51.js','v53.js','v57.js','v58.js','v59.js','v28.css','v30.js','v30.css','v31-55.js','v32-55.js','v32.css','sw-votes.json','v61-votes.js','v61-votes.css','v62.js','v62.css','v68.js','v69.css','v70.css','v71.css','v71.js','v72.css','v72.js','v73.css','v73.js','v74.css','v74.js','council-votes.json','v75.css','v75.js','v76.css','v76.js','achievements.json','v77.css','v77-polish.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(PRE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('shell-')&&k!==SHELL)||(k.startsWith('tiles-')&&k!==TILES)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
let trimming=false;async function trim(){if(trimming)return;trimming=true;try{const c=await caches.open(TILES);const ks=await c.keys();for(let i=0;i<ks.length-TILE_MAX;i++)await c.delete(ks[i])}finally{trimming=false}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if((u.hostname.endsWith('basemaps.cartocdn.com')||u.hostname.endsWith('tile.openstreetmap.org')||u.hostname==='wmts.nlsc.gov.tw')){ // runtime cache-first for tiles actually viewed
  e.respondWith(caches.open(TILES).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;try{const r=await fetch(e.request);if(r.ok||r.type==='opaque'){c.put(e.request,r.clone());trim()}return r}catch(err){return new Response('',{status:504})}}));return}
 if(u.origin===location.origin){ // stale-while-revalidate for app shell + data
  if(e.request.mode==='navigate'||/(\/|index\.html|sw-idx\.json)$/.test(u.pathname)){e.respondWith(caches.open(SHELL).then(async c=>{try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)c.put(e.request,r.clone());return r}catch(err){return (await c.match(e.request,{ignoreSearch:true}))||(await c.match('index.html'))||Response.error()}}));return}
  e.respondWith(caches.open(SHELL).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit);return hit||net}))}
});

const V='sw-map-v68',SHELL='shell-'+V,TILES='tiles-v2',TILE_MAX=5000;
/* v66：內容還原為 v64，快取改名以便已快取 v65 的使用者更新。today.json 仍不進 PRE。 */
/* v67：內容為 v64 功能，只拿掉畫面上的候選人姓名；快取改名讓使用者拿到新文字。 */
/* v68：data.json 瘦身（只留 V、CV）；新增 v68.js（提示、用一句話問地圖、3D 開關）與行程時間軸。maplibre-gl.js／.css 只在切 3D 時才載入，不進 PRE。today.json 仍不進快取。 */
const PRE=['./','index.html','data.json','manifest.webmanifest','leaflet.js','leaflet.css','leaflet.markercluster.js','MarkerCluster.css','layers.png','layers-2x.png','icon-192.png','icon-512.png','icon-180.png','icon-192-maskable.png','icon-512-maskable.png','v41-56.js','v56m.js','v41.css','v51.js','v53.js','v56.js','v57.js','v58.js','v59.js','v28.css','v30.js','v30.css','v31-55.js','v32-55.js','v32.css','sw-votes.json','v61-votes.js','v61-votes.css','v62.js','v62.css','v68.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(PRE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('shell-')&&k!==SHELL)||(k.startsWith('tiles-')&&k!==TILES)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
let trimming=false;async function trim(){if(trimming)return;trimming=true;try{const c=await caches.open(TILES);const ks=await c.keys();for(let i=0;i<ks.length-TILE_MAX;i++)await c.delete(ks[i])}finally{trimming=false}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(u.origin===location.origin&&/\/today\.json$/.test(u.pathname))return; // 今日行程：一律走網路、不進快取（避免顯示舊資料）
 if(u.hostname==='tiles.openfreemap.org'&&(/^\/styles\//.test(u.pathname)||/^\/[a-z]+\/?$/.test(u.pathname)))return; // v68：3D 樣式與 TileJSON 會指向每週更新的圖磚版本，不可永久快取；只有圖磚本身走下面的 TILES
 if((u.hostname.endsWith('basemaps.cartocdn.com')||u.hostname.endsWith('tile.openstreetmap.org')||u.hostname==='tiles.openfreemap.org'||u.hostname==='wmts.nlsc.gov.tw')){ // runtime cache-first for tiles actually viewed
  e.respondWith(caches.open(TILES).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;try{const r=await fetch(e.request);if(r.ok||r.type==='opaque'){c.put(e.request,r.clone());trim()}return r}catch(err){return new Response('',{status:504})}}));return}
 if(u.origin===location.origin){ // stale-while-revalidate for app shell + data
  if(e.request.mode==='navigate'||/(\/|index\.html|sw-idx\.json)$/.test(u.pathname)){e.respondWith(caches.open(SHELL).then(async c=>{try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)c.put(e.request,r.clone());return r}catch(err){return (await c.match(e.request,{ignoreSearch:true}))||(await c.match('index.html'))||Response.error()}}));return}
  e.respondWith(caches.open(SHELL).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit);return hit||net}))}
});

/* v32-55：地圖上方一列圖層開關。v64 起只剩「拜票點」（里辦公處、行程 chip 由 v53／v56 之後加入）。無 API key。
   v71：圖示改成 SVG class（ico i-hex），不再寫 emoji；手機不再把 #chips 推到 top:146px，位置改由 v71.css 的頂部指令列負責。 */
(function(){
/* v75：頂部 chip 列拿掉「拜票點」（拜票路口改在面板下方「選前參考」details 裡的 #fcv 開關），頂部只留 v53 的「里辦公處」。setCv／state 保留供相容。 */
const CH=[];
function go(){const m=window.__map;if(!m||!window.__poi)return setTimeout(go,200);init(m)}
function cvBuiltOn(){const f=document.getElementById('fcv');return f?f.checked:false}
function state(c,m){const P=window.__poi.LY;
 if(c==='cv')return m.hasLayer(P.cv)||cvBuiltOn();
 return m.hasLayer(P[c])}
function setCv(on,m){const P=window.__poi.LY;const f=document.getElementById('fcv');
 if(f&&f.checked!==on){f.checked=on;f.dispatchEvent(new Event('change'))}
 on?P.cv.addTo(m):m.removeLayer(P.cv);const s=window.__poi.st();s.on.cv=on;try{localStorage.setItem('swPOI1',JSON.stringify(s))}catch(e){}}
function tap(c,m){const P=window.__poi.LY,on=state(c,m);
 if(c==='cv')setCv(!on,m);
 else{const cb=document.getElementById('poiOn-'+c);on?m.removeLayer(P[c]):P[c].addTo(m);if(cb){cb.checked=!on;cb.dispatchEvent(new Event('change'))}}
 sync(m)}
function sync(m){CH.forEach(([c])=>{const b=document.getElementById('chip-'+c);if(!b)return;const on=state(c,m);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
/* v71：頂部指令列（v71.css）統一負責 #chips 位置；這裡只清掉 inline top，不再把手機 chip 推到 146px */
function place(){const r=document.getElementById('chips');if(!r)return;r.style.top=''}
function init(m){
 document.body.insertAdjacentHTML('beforeend','<div id="chips" class="glass" role="toolbar" aria-label="圖層開關">'+CH.map(([c,i,t])=>`<button type="button" id="chip-${c}" data-c="${c}" aria-pressed="false"><span class="dot"></span><i class="ico ${i}" aria-hidden="true"></i><span class="lb">${t}</span></button>`).join('')+'</div>');
 document.querySelectorAll('#chips button').forEach(b=>b.onclick=()=>tap(b.dataset.c,m));
 m.on('layeradd layerremove',()=>sync(m));const f=document.getElementById('fcv');if(f)f.addEventListener('change',()=>sync(m));
 place();addEventListener('resize',place);sync(m);window.__chips={sync:()=>sync(m),state:c=>state(c,m)}}
go()})();

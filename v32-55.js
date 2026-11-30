/* v32-55：地圖上方一列圖層開關。v64 起只剩「📌 拜票點」（里辦公處、行程 chip 由 v53／v56 之後加入）。無 API key。 */
/* v65：預設不載入。由 index.html 的 __EXTRA_LAYERS 載入器在 cv／lo／td 任一為 true 時載入；cv=false 時只建立空的 #chips 給 v53／v56 放按鈕，不需 v31-55。 */
(function(){
const XL=window.__EXTRA_LAYERS||{cv:true};
const CH=XL.cv?[['cv','📌','拜票點']]:[];
function go(){const m=window.__map;if(!m||(CH.length&&!window.__poi))return setTimeout(go,200);init(m)}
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
/* 手機：原本跟著（已移除的）模式切換列的位置（top:146px），v64 保持同一位置 */
function place(){const r=document.getElementById('chips');if(!r)return;r.style.top=innerWidth<=760?'146px':''}
function init(m){
 document.body.insertAdjacentHTML('beforeend','<div id="chips" class="glass" role="toolbar" aria-label="圖層開關">'+CH.map(([c,i,t])=>`<button type="button" id="chip-${c}" data-c="${c}" aria-pressed="false"><span class="dot"></span>${i} ${t}</button>`).join('')+'</div>');
 document.querySelectorAll('#chips button').forEach(b=>b.onclick=()=>tap(b.dataset.c,m));
 m.on('layeradd layerremove',()=>sync(m));const f=document.getElementById('fcv');if(f)f.addEventListener('change',()=>sync(m));
 place();addEventListener('resize',place);sync(m);window.__chips={sync:()=>sync(m),state:c=>state(c,m)}}
go()})();

/* v31-55：可編輯圖層（拜票點）＋到訪時間；v55 起移除全聯／市場／公園圖層（2026-11-23）。資料存在本瀏覽器 localStorage（key: swPOI1），可匯出／匯入 JSON。無 API key。 */
(function(){
/* v71：圖示改 SVG class（ico i-*，樣式在 v71.css），不再用 emoji；功能與 id 不變 */
/* v75：編輯器標題與匯出檔名「行程點」改「拜票點」（選後版畫面不再出現「行程」字樣）；功能、id、localStorage key 不變。 */
const KEY='swPOI1',CATS={cv:'拜票點'},ICON={cv:'<i class="ico i-hex" aria-hidden="true"></i>'},IC=n=>'<i class="ico i-'+n+'" aria-hidden="true"></i>';
let st=null,DEF={cv:[]},LY={},addCat=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function go(){const m=window.__map;if(!m||!document.getElementById('tools'))return setTimeout(go,200);init(m)}
function load(){try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j&&j.items)return j}catch(e){}return null}
function save(){st.saved=new Date().toISOString();try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){alert('儲存失敗：'+e.message)}}
function seed(){const s=load()||{v:1,items:{},on:{cv:innerWidth>760}}; /* v68：手機第一次進來預設不開拜票點；已存過的選擇照舊 */for(const c in CATS)if(!s.items[c])s.items[c]=JSON.parse(JSON.stringify(DEF[c]||[]));if(!s.seen){s.seen=[];for(const c in CATS)(s.items[c]||[]).forEach(x=>s.seen.push(x.id));for(const c in CATS)(DEF[c]||[]).forEach(x=>{if(!/^osm/.test(x.id)&&!s.seen.includes(x.id))s.seen.push(x.id)})}for(const c in CATS)(DEF[c]||[]).forEach(x=>{if(!s.seen.includes(x.id)){s.seen.push(x.id);s.items[c].push(JSON.parse(JSON.stringify(x)))}});for(const c in CATS)(s.items[c]||[]).forEach(x=>{const d=(DEF[c]||[]).find(y=>y.id===x.id);if(d&&d.type&&!x.type)x.type=d.type});s.on=s.on||{};return s}
function all(){const a=[];for(const c in CATS)st.items[c].forEach(x=>a.push({...x,cat:c}));return a}
function find(id){for(const c in CATS){const x=st.items[c].find(y=>y.id===id);if(x)return[c,x]}return[null,null]}
function icon(c,x){const t=x.time?`<i>${esc(x.time)}</i>`:'';
 const lab=ICON[c]+' '+esc(x.name);
 return L.divIcon({className:'',iconSize:[24,24],iconAnchor:[12,12],popupAnchor:[0,-12],html:`<div class="poi-mk poi-${c}" title="${esc(x.name)}">${lab}${t}</div>`})}
function pop(c,x){const info=[x.date&&('日期：'+esc(x.date)),x.time&&('<b>到訪時間：'+esc(x.time)+'</b>'),x.addr&&('地址：'+esc(x.addr)),x.hours&&('營業：'+esc(x.hours)),x.type&&('<b>'+esc(x.type)+'</b>'),x.kind&&('類型：'+esc(x.kind)),x.area&&('面積約 '+Math.round(x.area).toLocaleString()+' ㎡'),x.note&&('備註：'+esc(x.note)),x.src&&('<small style="opacity:.6">來源：'+esc(x.src)+'</small>'),x.osm&&('<small><a href="'+esc(x.osm)+'" target="_blank" rel="noopener">OSM</a></small>')].filter(Boolean).join('<br>');
 return `<div class="poi-pop" data-id="${esc(x.id)}"><b>${ICON[c]} ${esc(x.name)}</b><br><small>${CATS[c]}</small><br>${info}<br><button type="button" onclick="__poi.edit('${esc(x.id)}')">${IC('edit')} 編輯／時間</button><button type="button" onclick="__poi.del('${esc(x.id)}')">${IC('trash')} 刪除</button></div>`}
function draw(){const m=window.__map;for(const c in CATS){const g=LY[c];g.clearLayers();st.items[c].forEach(x=>{
  const mk=L.marker([x.lat,x.lon],{icon:icon(c,x),zIndexOffset:x.time?800:0});mk.__id=x.id;mk.bindPopup(pop(c,x),{maxWidth:280});g.addLayer(mk)})}
 list();sync()}
function sync(){const m=window.__map;for(const c in CATS){const on=m.hasLayer(LY[c]);const cb=document.getElementById('poiOn-'+c);if(cb)cb.checked=on}}
function hm(t){if(!t)return 1e9;const[a,b]=t.split(':').map(Number);return a*60+b}
function list(){const el=document.getElementById('poiL');if(!el)return;const f=document.getElementById('poiCat').value;const now=hm((document.getElementById('f0')||{}).value||new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())); /* v64：#f0 時間欄已移除，改用現在（臺北）時間 */
 let a=all().filter(x=>f==='timed'?!!x.time:x.cat===f);
 a.sort((p,q)=>((p.date||'')+String(hm(p.time)).padStart(5,'0')).localeCompare((q.date||'')+String(hm(q.time)).padStart(5,'0'))||p.name.localeCompare(q.name,'zh-Hant'));
 let nx=false;el.innerHTML=a.length?a.map(x=>{let cl='';if(f==='timed'&&now<1e9&&x.time){if(hm(x.time)<now)cl='past';else if(!nx){cl='next';nx=true}}
  return `<div class="it ${cl}" data-id="${esc(x.id)}"><span class="tm">${esc(x.time||'—')}</span><span class="n"><b>${ICON[x.cat]} ${esc(x.name)}</b><small>${esc([x.date,x.addr||x.note].filter(Boolean).join('｜'))}</small></span><button type="button" data-a="e" aria-label="編輯">${IC('edit')}</button><button type="button" data-a="d" aria-label="刪除">${IC('trash')}</button></div>`}).join(''):'<div style="opacity:.7;padding:8px 0">（尚無資料'+(f==='cv'?'，按「＋新增」在地圖上加拜票點':'')+(f==='timed'?'；在任一點按「編輯」填到訪時間即會出現在這裡':'')+'）</div>';
 document.getElementById('poiN').textContent=a.length+' 筆'}
function fly(id){const[c,x]=find(id);if(!x)return;const m=window.__map;if(!m.hasLayer(LY[c]))LY[c].addTo(m);m.setView([x.lat,x.lon],Math.max(m.getZoom(),17));setTimeout(()=>{LY[c].eachLayer(l=>{if(l.__id===id)l.openPopup()})},350);if(innerWidth<=760)document.getElementById('poi').classList.remove('on')}
function form(c,x,isNew){const F=document.getElementById('poiF');F.innerHTML=`<form><b>${isNew?'新增':'編輯'}${CATS[c]}</b>
 <label>名稱 <input name="name" required value="${esc(x.name||'')}" style="flex:1"></label>
 <label>日期 <input type="date" name="date" value="${esc(x.date||'')}"></label>
 <label>到訪時間 <input type="time" name="time" value="${esc(x.time||'')}"> <button type="button" data-a="clr">清除時間</button></label>
 <label>備註 <textarea name="note" rows="2" style="flex:1">${esc(x.note||'')}</textarea></label>
 <small style="opacity:.7">位置：${(+x.lat).toFixed(5)}, ${(+x.lon).toFixed(5)}</small>
 <div class="btns">${isNew?'':'<button type="button" data-a="del" style="color:#b91c1c">'+IC('trash')+' 刪除</button>'}<button type="button" data-a="cancel">取消</button><button type="submit" style="background:#2563eb;color:#fff">${IC('save')} 儲存</button></div></form>`;
 F.classList.add('on');const fm=F.querySelector('form');fm.name.focus();
 fm.querySelector('[data-a=clr]').onclick=()=>{fm.time.value=''};fm.querySelector('[data-a=cancel]').onclick=()=>F.classList.remove('on');
 const d=fm.querySelector('[data-a=del]');if(d)d.onclick=()=>{F.classList.remove('on');del(x.id)};
 fm.onsubmit=e=>{e.preventDefault();const nm=fm.name.value.trim();if(!nm){fm.name.focus();return}Object.assign(x,{name:nm,date:fm.date.value,time:fm.time.value,note:fm.note.value.trim()});
  if(isNew){x.user=1;st.items[c].push(x)}save();window.__map.closePopup();draw();F.classList.remove('on');toast((isNew?'已新增：':'已儲存：')+nm)}}
function edit(id){const[c,x]=find(id);if(x)form(c,x,false)}
function del(id){const[c,x]=find(id);if(!x)return;if(!confirm('確定刪除「'+x.name+'」？（可用「還原預設」找回內建點）'))return;st.items[c]=st.items[c].filter(y=>y.id!==id);save();window.__map.closePopup();draw();toast('已刪除：'+x.name)}
function toast(t){const h=document.getElementById('poiHint');if(addCat)return;h.textContent=t;h.classList.add('on');clearTimeout(h.__t);h.__t=setTimeout(()=>h.classList.remove('on'),1800)}
function startAdd(c){addCat=c;const h=document.getElementById('poiHint');clearTimeout(h.__t);h.innerHTML=`點地圖放置新的${CATS[c]}<br><button type="button" id="poiCtr">用畫面中心</button><button type="button" id="poiCx">取消</button>`;h.classList.add('on');
 document.getElementById('poiCx').onclick=stopAdd;document.getElementById('poiCtr').onclick=()=>{const p=window.__map.getCenter();place(p)};
 window.__map.getContainer().style.cursor='crosshair';if(innerWidth<=760)document.getElementById('poi').classList.remove('on')}
function stopAdd(){addCat=null;document.getElementById('poiHint').classList.remove('on');window.__map.getContainer().style.cursor=''}
function place(ll){const c=addCat;stopAdd();if(!c)return;form(c,{id:c+'u'+Date.now().toString(36),name:'',lat:+ll.lat.toFixed(6),lon:+ll.lng.toFixed(6)},true)}
function exp(){const b=new Blob([JSON.stringify(st,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='互動地圖-拜票點-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
function imp(file){const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);if(!j.items)throw Error('格式不符');if(!confirm('匯入會取代目前本機資料，確定？'))return;for(const c in CATS)if(!Array.isArray(j.items[c]))j.items[c]=st.items[c];st=j;save();draw();toast('已匯入')}catch(e){alert('匯入失敗：'+e.message)}};r.readAsText(file)}
function reset(){if(!confirm('還原預設會清除你新增的點、填的時間與刪除紀錄（建議先匯出），確定？'))return;localStorage.removeItem(KEY);st=seed();save();draw();toast('已還原預設')}
function init(m){st=seed();
 LY.cv=L.layerGroup();
 if(st.on.cv!==false)LY.cv.addTo(m);
 m.createPane&&0;
 /* v75：#bpoi 移出右側工具列，改成面板「選前參考：拜票路口」details 裡的文字按鈕（id、點擊行為不變；找不到 details 時退回工具列） */
 const cvD=document.querySelector('#panel details.v75-cv');
 if(cvD)(cvD.querySelector('.v75-cvlg')||cvD.querySelector('summary')).insertAdjacentHTML('afterend','<button type="button" id="bpoi" class="v75-bpoi" title="拜票點：開關、到訪時間、新增刪除"><i class="ico i-pin" aria-hidden="true"></i><span>開啟拜票點編輯器</span></button>');
 else document.getElementById('tools').insertAdjacentHTML('beforeend','<button id="bpoi" class="glass" title="拜票點：開關、到訪時間、新增刪除" aria-label="拜票點編輯器"><i class="ico i-pin" aria-hidden="true"></i></button>');
 document.body.insertAdjacentHTML('beforeend',`<div id="poi" class="glass"><h3>${IC('pin')} 拜票點 <span><small id="poiN"></small> <button type="button" id="poiX" aria-label="關閉">${IC('x')}</button></span></h3>
 <div class="row">${Object.keys(CATS).map(c=>`<label><input type="checkbox" id="poiOn-${c}">${ICON[c]}${CATS[c]}</label>`).join('')}</div>
  <div class="row"><button type="button" data-add="cv">＋拜票點</button></div>
 <div class="row"><label>清單 <select id="poiCat"><option value="timed">有到訪時間（依時間）</option><option value="cv">拜票點</option></select></label></div>
 <div id="poiL"></div>
 <div class="row" style="margin-top:10px"><button type="button" id="poiExp">${IC('down')} 匯出</button><button type="button" id="poiImpB">${IC('up')} 匯入</button><input type="file" id="poiImp" accept="application/json,.json" hidden><button type="button" id="poiRst">↺ 還原預設</button></div>
 <small style="opacity:.7">資料只存在這台裝置的這個瀏覽器（重開仍在；換手機／換瀏覽器或清除網站資料就看不到）。要搬到別台請用「匯出／匯入」。「有到訪時間」清單會依現在時間標出已過（淡）與下一站（紅）。</small></div>
 <div id="poiHint" class="glass"></div><div id="poiF"></div>`);
 const P=document.getElementById('poi');document.getElementById('bpoi').onclick=()=>{P.classList.toggle('on');list()};document.getElementById('poiX').onclick=()=>P.classList.remove('on');
 for(const c in CATS)document.getElementById('poiOn-'+c).onchange=e=>{e.target.checked?LY[c].addTo(m):m.removeLayer(LY[c]);st.on[c]=e.target.checked;save()};
 P.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>startAdd(b.dataset.add));
 document.getElementById('poiCat').onchange=list;document.getElementById('poiL').onclick=e=>{const it=e.target.closest('.it');if(!it)return;const a=e.target.closest('button');if(a&&a.dataset.a==='e')edit(it.dataset.id);else if(a&&a.dataset.a==='d')del(it.dataset.id);else fly(it.dataset.id)};
 document.getElementById('poiExp').onclick=exp;document.getElementById('poiImpB').onclick=()=>document.getElementById('poiImp').click();document.getElementById('poiImp').onchange=e=>{if(e.target.files[0])imp(e.target.files[0]);e.target.value=''};document.getElementById('poiRst').onclick=reset;
 const f0=document.getElementById('f0');if(f0)f0.addEventListener('change',list);
 const ct=m.getContainer();ct.addEventListener('click',e=>{if(!addCat)return;if(e.target.closest('.leaflet-control,#poi,#poiHint,#tools,#mode,.glass'))return;e.stopPropagation();e.preventDefault();place(m.mouseEventToLatLng(e))},true);
 m.on('layeradd layerremove',e=>{for(const c in CATS)if(e.layer===LY[c])sync()});
 draw();window.__poi={edit,del,st:()=>st,LY,draw,fly};}
go()})();

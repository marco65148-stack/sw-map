/* v70：只加視覺 class（地圖行程點與清單 now／nx、時間軸目前那幾筆 .act），行為與資料完全不變。
   v56（基於 v55）：清單「地點未定」用語、每天可收合、整份清單可收合（手機不擋地圖）。
   v71：chip／清單／彈窗／時間軸控制的圖示改 SVG class（ico i-*，樣式在 v71.css），不再用 emoji；行為與 id 不變。
   v55：「今日／明日行程」圖層＋「行程清單」— 讀 today.json。
   格式：{updated, days:[{date:"YYYY-MM-DD", events:[...]}, ...]}（也相容舊單日格式 {date, updated, events}）。
   只顯示 date＝今天或明天（Asia/Taipei）的那幾天，其他一律丟掉；今天紅、明天藍；過午夜明天自動變今天、昨天自動消失。絕不顯示舊資料。 */
(function(){
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tpDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(d||new Date());
const tpHM=d=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}).format(d);
const tomorrow=()=>tpDate(new Date(Date.now()+864e5)); // 台北無日光節約
const WK='日一二三四五六',md=d=>d.slice(5,7)+'/'+d.slice(8,10),wk=d=>'週'+WK[new Date(d+'T12:00:00+08:00').getUTCDay()];
const NAME={today:'今日',tomorrow:'明日'},COL={today:'#d6336c',tomorrow:'#1971c2'};
function kind(date){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;if(date===tpDate())return 'today';if(date===tomorrow())return 'tomorrow';return null}
function tm(v,day){if(v==null||v==='')return null;v=String(v).trim();let m=v.match(/^(\d{1,2}):(\d{2})$/);if(m)return {hm:m[1].padStart(2,'0')+':'+m[2],ok:true};
 const d=new Date(v);if(isNaN(d))return {hm:'',ok:false};return {hm:tpHM(d),ok:tpDate(d)===day}}
function evs(list,day){const out=[];(Array.isArray(list)?list:[]).forEach(e=>{if(!e||typeof e!=='object')return;const s=tm(e.start,day),en=tm(e.end,day);if((s&&!s.ok)||(en&&!en.ok))return;
  const lat=Number(e.lat),lng=Number(e.lng);const has=e.lat!=null&&e.lng!=null&&e.lat!==''&&e.lng!==''&&isFinite(lat)&&isFinite(lng)&&lat>21&&lat<26.5&&lng>118&&lng<123;
  out.push({s:s?s.hm:'',e:en?en.hm:'',title:e.title,place:e.place,address:e.address,note:e.note,ll:has?[lat,lng]:null})});
 out.sort((a,b)=>(a.s||'99:99').localeCompare(b.s||'99:99'));return out}
// 回傳 [{date,kind,E}]，只含今天／明天、有行程的天；今天在前
function parse(J){if(!J||typeof J!=='object')return [];const raw=Array.isArray(J.days)?J.days:(J.date!==undefined?[{date:J.date,events:J.events}]:[]);
 const seen={},out=[];raw.forEach(d=>{if(!d||typeof d!=='object')return;const k=kind(d.date);if(!k||seen[d.date])return;seen[d.date]=1;const E=evs(d.events,d.date);if(E.length)out.push({date:d.date,kind:k,E})});
 return out.sort((a,b)=>a.date.localeCompare(b.date))}
function go(){const m=window.__map;if(!m||!window.L||!document.getElementById('chips'))return setTimeout(go,250);init(m)}
function init(m){
 const st=document.createElement('style');st.textContent=
 '.td-mk{width:28px;height:28px;border-radius:50%;background:#d6336c;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5);color:#fff;display:flex;align-items:center;justify-content:center;font:800 14px/1 system-ui}'+
 '.td-mk.tmr{background:#1971c2}.td-mk.past{background:#868e96}.td-pp{font:13px/1.5 "Noto Sans TC",system-ui,sans-serif;max-width:260px}.td-pp .pp-h{font-weight:800;margin-bottom:4px}.td-pp .td-day{display:inline-block;font-size:12px;font-weight:800;color:#fff;background:#d6336c;border-radius:6px;padding:1px 6px;margin-bottom:3px}.td-pp .td-day.tmr{background:#1971c2}'+
 '.td-nav{display:inline-block;margin-top:4px;padding:3px 8px;border-radius:8px;background:#2f9e44;color:#fff!important;text-decoration:none;font-weight:700}.td-src{font-size:11px;color:#868e96;margin-top:6px}'+
 '#chip-td.on{background:#d6336c;border-color:#d6336c;color:#fff}#chip-td.on.tmr{background:#1971c2;border-color:#1971c2}#chip-td.on.both{background:linear-gradient(90deg,#d6336c,#1971c2);border-color:#fff}'+
 '@media (min-width:761px){#chips{flex-wrap:wrap;overflow:visible;row-gap:6px}}'+
 '#tdlb{position:absolute;left:66px;top:150px;z-index:1200;display:none;border:0;border-radius:14px;padding:7px 12px;font:800 13px/1 "Noto Sans TC",system-ui,sans-serif;background:#fff;color:#d6336c;box-shadow:0 1px 5px rgba(0,0,0,.35);cursor:pointer}#tdlb.tmr{color:#1971c2}#tdlb.both{color:#5f3dc4}'+
 '#tdlist{position:absolute;left:66px;z-index:1200;width:310px;max-height:60%;overflow:auto;display:none;background:#fff;color:#212529;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.35);padding:8px 10px}'+
 '#tdlist .tdl-x{position:sticky;top:0;float:right;border:0;background:#fff;font-size:16px;cursor:pointer;padding:2px 6px}'+
 '.tdl-h{font:800 14px/1.4 "Noto Sans TC",system-ui,sans-serif;margin:2px 0 4px}.tdl-h small{font-weight:600;color:#868e96}'+
 '.tdl-d{font:800 13px/1.4 "Noto Sans TC",system-ui,sans-serif;color:#fff;border-radius:8px;padding:3px 8px;margin:8px 0 2px;background:#d6336c}.tdl-d.tmr{background:#1971c2}.tdl-d small{font-weight:600;opacity:.9}'+
 '.td-li{display:flex;gap:8px;align-items:flex-start;width:100%;text-align:left;border:0;border-top:1px solid #e9ecef;background:none;color:inherit;padding:7px 2px;font:13px/1.45 "Noto Sans TC",system-ui,sans-serif}'+
 'button.td-li{cursor:pointer}button.td-li:hover{background:#f1f3f5}.td-li.past{opacity:.55}'+
 '.td-li .n{flex:0 0 auto;min-width:24px;height:24px;border-radius:12px;background:#d6336c;color:#fff;font:800 12px/24px system-ui;text-align:center}.td-li .n.tmr{background:#1971c2}.td-li .n.pst{background:#868e96}.td-li .n.na{background:#adb5bd;padding:0 6px;font-size:11px}'+
 '.td-li .t{font-weight:800}.td-li .p{color:#495057}.td-li .go{color:#1971c2;font-weight:700;font-size:12px}.td-li .nopt{color:#c92a2a;font-weight:700;font-size:12px}'+
 '.tdl-d{display:flex;align-items:center;gap:6px;width:100%;border:0;text-align:left;cursor:pointer}.tdl-d .cv{margin-left:auto;font-size:12px}.tdl-g.col{display:none}'+
 '.tdl-min{float:right;border:1px solid #ced4da;background:#fff;color:#495057;border-radius:10px;font:700 12px/1 system-ui,sans-serif;padding:5px 9px;margin:0 4px 0 0;cursor:pointer}'+
 '#sbody .tdl-min{margin-right:46px}.tdmin .tdl-body{display:none}#tdlist.tdmin{max-height:none}#sheet.tdmin{max-height:120px}'+
 '#tdmsg{position:absolute;left:50%;top:150px;transform:translateX(-50%);z-index:1200;background:rgba(33,37,41,.88);color:#fff;padding:6px 12px;border-radius:14px;font:600 13px/1.4 system-ui,sans-serif;pointer-events:none;display:none;white-space:normal;max-width:calc(100% - 24px);width:max-content;text-align:center;box-sizing:border-box}';
 document.head.appendChild(st);
 m.createPane('tdP').style.zIndex=660;m.createPane('tdL').style.zIndex=640;
 const G=L.layerGroup();let J0=null,DAYS=[],MK={},sig='',tried=false,listOpen=false,MIN=false;const COL0={};
 const msg=document.createElement('div');msg.id='tdmsg';msg.textContent='沒有今日或明日的行程資料';m.getContainer().appendChild(msg);
 const C=document.getElementById('chips');C.insertAdjacentHTML('beforeend','<button type="button" id="chip-td" data-c="td" aria-pressed="false"><span class="dot"></span><i class="ico i-cal" aria-hidden="true"></i><span class="td-lb">行程</span></button>');
 const b=document.getElementById('chip-td'),lb=b.querySelector('.td-lb');
 const btn=document.createElement('button');btn.type='button';btn.id='tdlb';m.getContainer().appendChild(btn);
 const pan=document.createElement('div');pan.id='tdlist';m.getContainer().appendChild(pan);
 [btn,pan].forEach(e=>{L.DomEvent.disableClickPropagation(e);L.DomEvent.disableScrollPropagation(e)});
 const isMob=()=>innerWidth<=700;
 const has=k=>DAYS.some(d=>d.kind===k),cnt=()=>DAYS.reduce((a,d)=>a+d.E.length,0),mkc=()=>DAYS.reduce((a,d)=>a+d.mk,0);
 const dk=()=>has('today')&&has('tomorrow')?'both':has('today')?'today':has('tomorrow')?'tomorrow':null;
 function label(){const T=DAYS.find(d=>d.kind==='today'),M=DAYS.find(d=>d.kind==='tomorrow');
  return T&&M?`今明行程（${md(T.date)}・${md(M.date)}）`:T?`今日行程（${md(T.date)}）`:M?`明日行程（${md(M.date)}）`:'行程'}
 const isPast=(e,k,now)=>k==='today'&&!!(e.e||e.s)&&(e.e||e.s)<now;
 /* v70：只加視覺 class，不改行為。今天「進行中」（開始≤現在<結束，沒寫結束以 1 小時計）的行程＝now；
    今天沒有進行中時，下一場有座標的＝nx。地圖點與清單卡用這兩個 class 加雷達光圈／呼吸光框。 */
 function live(now){const T=DAYS.find(d=>d.kind==='today'),out=new Map();if(!T)return out;const mn=x=>{const r=/^(\d{2}):(\d{2})$/.exec(x||'');return r?(+r[1])*60+(+r[2]):null};const n0=mn(now);
  T.E.forEach(e=>{const s=mn(e.s);if(s==null)return;let en=mn(e.e);if(en==null)en=s+60;else if(en<=s)en=1440;if(s<=n0&&n0<en)out.set(e,'now')});
  if(!out.size){const nx=T.E.find(e=>e.ll&&mn(e.s)!=null&&mn(e.s)>n0);if(nx)out.set(nx,'nx')}return out}
 function draw(){G.clearLayers();MK={};DAYS=J0?parse(J0):[];sig=DAYS.map(d=>d.date+':'+d.kind).join(',');const now=tpHM(new Date()),LV=live(now);
  DAYS.forEach(D=>{const k=D.kind,name=NAME[k],tag=`${name} ${md(D.date)}（${wk(D.date)}）`,pts=[];let n=0;
   D.E.forEach(e=>{e.n=0;if(!e.ll)return;e.n=++n;pts.push(e.ll);
    const nav=`https://www.google.com/maps/dir/?api=1&destination=${e.ll[0]},${e.ll[1]}`;
    const h=`<div class="td-pp"><div class="td-day${k==='tomorrow'?' tmr':''}"><i class="ico i-cal" aria-hidden="true"></i> ${esc(tag)}</div><div class="pp-h">${n}. ${esc(e.title||'（未命名行程）')}</div>`+
     `<div><b>時間</b>：${esc(md(D.date))} ${esc(e.s||'未寫')}${e.e?'–'+esc(e.e):''}</div>`+(e.place?`<div><b>地點</b>：${esc(e.place)}</div>`:'')+(e.address?`<div><b>地址</b>：${esc(e.address)}</div>`:'')+
     (e.note?`<div><i class="ico i-info" aria-hidden="true"></i> ${esc(e.note)}</div>`:'')+`<a class="td-nav" href="${nav}" target="_blank" rel="noopener"><i class="ico i-nav" aria-hidden="true"></i> 導航到這裡</a>`+
     `<div class="td-src">${esc(name)}行程 ${esc(D.date)}${J0.updated?'・資料更新 '+esc(J0.updated):''}</div></div>`;
    const mkr=L.marker(e.ll,{pane:'tdP',title:`${name}行程 ${n}`,keyboard:false,zIndexOffset:k==='today'?1100:1000,icon:L.divIcon({className:'',iconSize:[28,28],iconAnchor:[14,14],popupAnchor:[0,-13],html:`<div class="td-mk${k==='tomorrow'?' tmr':''}${isPast(e,k,now)?' past':''}${LV.has(e)?' '+LV.get(e):''}" data-day="${k}" data-n="${n}">${n}</div>`})}).bindPopup(h,{maxWidth:280}).addTo(G);
    mkr._tdEnd=k==='today'?(e.e||e.s||''):'';mkr._tdE=e;MK[D.date+':'+n]=mkr});
   D.mk=pts.length;
   if(pts.length>1)L.polyline(pts,{pane:'tdL',color:COL[k],weight:4,opacity:.85,dashArray:'8 7',interactive:false,className:'td-line-'+k}).addTo(G)})}
 function listHTML(){const now=tpHM(new Date()),na=cnt()-mkc(),LV=live(now);
  return `<div class="tdl-h"><button type="button" class="tdl-min" data-tdmin="1" aria-expanded="${!MIN}">${MIN?'▴ 展開':'▾ 收合'}</button><i class="ico i-list" aria-hidden="true"></i> 行程清單<br><small class="tdl-sum">${DAYS.map(D=>`${NAME[D.kind]} <b class="nm">${D.E.length}</b> 筆`).join('・')}${na?`；地點未定 <b class="nm">${na}</b> 筆（當提醒，地圖上沒有點）`:''}</small></div><div class="tdl-body">`+
   DAYS.map(D=>{const k=D.kind,c=!!COL0[D.date];return `<button type="button" class="tdl-d${k==='tomorrow'?' tmr':''}" data-tdday="${D.date}" aria-expanded="${!c}"><span>${NAME[k]}（${esc(md(D.date))}）<small> ${esc(wk(D.date))}・<b class="nm">${D.E.length}</b> 筆</small></span><span class="cv">${c?'▸ 展開':'▾'}</span></button><div class="tdl-g${c?' col':''}">`+
    D.E.map(x=>{const p=isPast(x,k,now),tmv=`${esc(x.s||'未寫')}${x.e?'–'+esc(x.e):''}`,pl=[x.place,x.address].filter(Boolean).map(esc).join('｜');
     const inner=`<span class="n${x.n?(p?' pst':k==='tomorrow'?' tmr':''):' na'}">${x.n?x.n:'地點未定'}</span><span><span class="t">${tmv}</span> ${esc(x.title||'（未命名行程）')}${p?'（已結束）':''}${pl?`<br><span class="p">${pl}</span>`:''}${x.n?'<br><span class="go">→ 在地圖上看</span>':'<br><span class="nopt"><i class="ico i-pin" aria-hidden="true"></i> 地點未定，地圖上沒有點</span>'}</span>`;
     const lv=LV.has(x)?' '+LV.get(x):'';return x.n?`<button type="button" class="td-li${p?' past':''}${lv}" data-tdk="${D.date}:${x.n}">${inner}</button>`:`<div class="td-li${p?' past':''}${lv}">${inner}</div>`}).join('')+'</div>'}).join('')+'</div>'}
 /* v71：手機頂部指令列是「搜尋 → 圖層 chip → 拜票點／座標列 #hud」三層，清單鈕放在最下面那層之下、避開左上圖層控制鈕（left 62px） */
 function place(){const cr=C.getBoundingClientRect(),mr=m.getContainer().getBoundingClientRect();let bot=cr.bottom;const hd=document.getElementById('hud');if(isMob()&&hd){const h=hd.getBoundingClientRect();if(h.height)bot=Math.max(bot,h.bottom)}const t=Math.max(10,Math.round(bot-mr.top+8));
  btn.style.top=t+'px';const br=btn.getBoundingClientRect();msg.style.top=(btn.style.display==='block'?t+Math.round(br.height||30)+8:t)+'px';pan.style.top=(t+Math.round(br.height||30)+8)+'px';pan.style.left=btn.style.left=(isMob()?62:Math.round(cr.left-mr.left))+'px'}
 function openList(){if(!cnt())return;MIN=false;if(isMob()){const sh=document.getElementById('sheet'),sb=document.getElementById('sbody');if(sh&&sb){sb.innerHTML='<div class="td-sheet">'+listHTML()+'</div>';sh.classList.add('on')}listOpen=false}else listOpen=true;sync()}
 function closeList(){listOpen=false;sync()}
 btn.onclick=()=>{if(!isMob()&&listOpen)closeList();else openList()};
 document.addEventListener('click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-tdmin],[data-tdday]');if(!t)return;ev.stopPropagation();if(t.dataset.tdmin){MIN=!MIN;const sh=document.getElementById('sheet');if(MIN&&sh)sh.scrollTop=0}else{const d=t.dataset.tdday;COL0[d]=!COL0[d]}sync()},true);
 document.addEventListener('click',ev=>{const it=ev.target.closest&&ev.target.closest('[data-tdk]');if(!it)return;const L0=MK[it.dataset.tdk];if(!L0)return;
  if(isMob()){const sh=document.getElementById('sheet');sh&&sh.classList.remove('on')}
  m.setView(L0.getLatLng(),Math.max(m.getZoom(),17),{animate:false});setTimeout(()=>L0.openPopup(),60)});
 function sync(){const on=m.hasLayer(G),k=dk(),n=cnt(),mk=mkc();b.classList.toggle('on',on);['tmr','both'].forEach(c=>b.classList.toggle(c,(c==='tmr'&&k==='tomorrow')||(c==='both'&&k==='both')));
  b.setAttribute('aria-pressed',on);lb.textContent=label();
  /* v68：有行程但全部沒座標時，也要明講「地圖上沒有點」，不讓人以為圖層壞了 */
  msg.textContent=n&&!mk?'今明行程都還沒有座標，地圖上沒有點（請看行程清單）':'沒有今日或明日的行程資料';
  msg.style.display=on&&tried&&(!n||!mk)?'block':'none';
  btn.style.display=on&&n?'block':'none';['tmr','both'].forEach(c=>btn.classList.toggle(c,(c==='tmr'&&k==='tomorrow')||(c==='both'&&k==='both')));
  const bt='行程清單（'+DAYS.map(D=>`${D.kind==='today'?'今':'明'} ${D.E.length}`).join('・')+'）'+(n>mk?`・地點未定 ${n-mk}`:'');if(btn.__t!==bt){btn.__t=bt;btn.innerHTML='<i class="ico i-list" aria-hidden="true"></i><span>'+esc(bt)+'</span>'}
  pan.classList.toggle('tdmin',MIN);const sh0=document.getElementById('sheet'),sb0=document.getElementById('sbody');if(sh0)sh0.classList.toggle('tdmin',MIN&&!!(sb0&&sb0.querySelector('.td-sheet')));
  const showPan=on&&n&&listOpen&&!isMob();pan.style.display=showPan?'block':'none';
  if(showPan){const html='<button type="button" class="tdl-x" aria-label="關閉"><i class="ico i-x" aria-hidden="true"></i></button>'+listHTML();if(pan.__h!==html){pan.innerHTML=html;pan.__h=html;pan.querySelector('.tdl-x').onclick=closeList}}else if(pan.__h){pan.innerHTML='';pan.__h=''}
  const sb=document.getElementById('sbody');if(sb&&sb.querySelector('.td-sheet')){if(on&&n){const h2=listHTML();if(sb.firstChild.__h!==h2){sb.firstChild.innerHTML=h2;sb.firstChild.__h=h2}}else{const sh=document.getElementById('sheet');sh&&sh.classList.remove('on','tdmin');sb.innerHTML=''}}
  place();tlSync()}
 /* v68：時間軸（滑桿＋播放）。依 today.json 的 start／end 在一天中移動；有座標的點亮起、其他變淡；沒座標的只在文字標「地點未定，地圖上沒有點」。
    預設不播放、不改地圖，使用者動了滑桿或按播放才開始亮點／變淡。重疊時段全部列出，並註明不代表能同時到場。 */
 const TL={day:null,t:null,touched:false,hidden:false,timer:null,sig:''};
 const tl=document.createElement('div');tl.id='tdtl';tl.className='glass';tl.setAttribute('role','group');tl.setAttribute('aria-label','行程時間軸');document.body.appendChild(tl);
 const st2=document.createElement('style');st2.textContent=
  '#tdtl{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:1050;width:min(560px,calc(100% - 24px));box-sizing:border-box;border-radius:14px;padding:6px 8px;display:none;font:13px/1.4 "Noto Sans TC",system-ui,sans-serif}'+
  '#tdtl.mini{width:auto;padding:4px}#tdtl button{font:800 13px/1 "Noto Sans TC",system-ui,sans-serif;min-height:36px;min-width:36px;border-radius:10px;border:1px solid rgba(127,127,127,.45);background:rgba(127,127,127,.1);color:inherit;cursor:pointer;padding:0 8px}'+
  '#tdtl .r1{display:flex;align-items:center;gap:6px}#tdtl input[type=range]{flex:1;min-width:60px;height:32px;accent-color:#d6336c}#tdtl.tmr input[type=range]{accent-color:#1971c2}#tdtl .hm{font:800 15px/1 ui-monospace,Consolas,monospace;min-width:46px;text-align:center}'+
  '#tdtl .dy{color:#fff;background:#d6336c!important;border-color:#d6336c!important}#tdtl.tmr .dy{background:#1971c2!important;border-color:#1971c2!important}'+
  '#tdtl .r2{max-height:78px;overflow:auto;margin-top:4px;font-size:12.5px}#tdtl .r2 .ov{color:#c92a2a;font-weight:700}#tdtl .r2 .it{display:block;width:100%;text-align:left;border:0;background:none;min-height:0;padding:2px 0;font:inherit;cursor:default}#tdtl .r2 button.it{cursor:pointer;text-decoration:underline dotted}#tdtl .r2 .na{color:#c92a2a;font-weight:700}#tdtl .r2 .mu{opacity:.75}'+
  '.td-mk.tl-on{transform:scale(1.3);box-shadow:0 0 0 4px #ffd400,0 0 14px 4px rgba(255,212,0,.8)}.td-mk.tl-dim{opacity:.35}'+
  /* v69（CLS）：時間軸出現時，提示列用 transform（--tipy）往上讓位，不改 bottom */
  'body.tdtl{--tipy:-88px}body.tdtl #tipq{transform:translateY(var(--tipy))}'+
  '@media (max-width:700px){#tdtl{bottom:66px}body.tdtl{--tipy:-110px}#panel:not(.collapsed)~#tdtl{display:none!important}}';
 document.head.appendChild(st2);
 const toMin=hm=>{const x=/^(\d{2}):(\d{2})$/.exec(hm||'');return x?(+x[1])*60+(+x[2]):null};
 const toHM=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');
 function spans(D){return D.E.map(e=>{const s=toMin(e.s);if(s==null)return null;let en=toMin(e.e),est=false;if(en==null){en=Math.min(1440,s+60);est=true}else if(en<=s)en=1440;return {e,s,en,est}}).filter(Boolean)}
 function tlDay(){return DAYS.find(D=>D.date===TL.day)||null}
 function tlRange(S){if(!S.length)return [480,1320];let lo=Math.min(...S.map(x=>x.s))-30,hi=Math.max(...S.map(x=>x.en))+30;lo=Math.max(0,Math.floor(lo/30)*30);hi=Math.min(1440,Math.ceil(hi/30)*30);return [lo,hi]}
 function tlStop(){if(TL.timer){clearInterval(TL.timer);TL.timer=null}const p=tl.querySelector('[data-tl=play]');if(p){p.innerHTML='<i class="ico i-play" aria-hidden="true"></i>';p.setAttribute('aria-label','播放')}}
 function tlMarks(){const D=tlDay(),S=D?spans(D):[],act=new Set(S.filter(x=>x.s<=TL.t&&TL.t<x.en).map(x=>x.e));
  DAYS.forEach(D2=>D2.E.forEach(e=>{if(!e.n)return;const mk=MK[D2.date+':'+e.n];const el=mk&&mk._icon&&mk._icon.querySelector('.td-mk');if(!el)return;const show=TL.touched&&!TL.hidden&&m.hasLayer(G);const on=show&&D2.date===TL.day&&act.has(e);el.classList.toggle('tl-on',on);el.classList.toggle('tl-dim',show&&!on);mk.setZIndexOffset(on?3000:(D2.kind==='today'?1100:1000))}))}
 function tlText(){const D=tlDay();if(!D)return '';const S=spans(D),t=TL.t,act=S.filter(x=>x.s<=t&&t<x.en),un=D.E.length-S.length;
  const row=(x,a)=>{const tx=`<span class="tm">${toHM(x.s)}–${x.est?'?':toHM(x.en)}</span> ${esc(x.e.title||'（未命名行程）')}`,c=a?'it act':'it';return x.e.n?`<button type="button" class="${c}" data-tdk="${D.date}:${x.e.n}">${tx}</button>`:`<span class="${c}">${tx} <span class="na">・地點未定，地圖上沒有點</span></span>`};
  let h='';if(!act.length){const nx=S.filter(x=>x.s>t).sort((a,b)=>a.s-b.s)[0];h=`<span class="mu">${toHM(t)} 沒有進行中的行程</span>`+(nx?`<span class="it mu">下一場：</span>`+row(nx):'')}
  else{if(act.length>1)h+=`<span class="ov">同時段 ${act.length} 場（時間重疊，不代表能同時到場）</span>`;h+=act.map(x=>row(x,1)).join('')} /* v70：目前播放到的那幾筆加 .act（呼吸光框，樣式在 v70.css） */
  if(un)h+=`<span class="it mu">另有 ${un} 筆沒寫時間，不在時間軸上</span>`;if(S.some(x=>x.est))h+=`<span class="it mu">「?」＝沒寫結束時間，暫以 1 小時計</span>`;return h}
 function tlUpd(){const r=tl.querySelector('input[type=range]');if(!r){tlMarks();return}r.value=TL.t;r.setAttribute('aria-valuetext',toHM(TL.t));tl.querySelector('.hm').textContent=toHM(TL.t);tl.querySelector('.r2').innerHTML=tlText();tlMarks()}
 function tlSync(){const on=m.hasLayer(G)&&cnt()>0;document.body.classList.toggle('tdtl',on&&!TL.hidden);
  if(!on){tlStop();tl.style.display='none';TL.sig='';tlMarks();return}
  if(!tlDay())TL.day=(DAYS.find(D=>D.kind==='today')||DAYS[0]).date;const D=tlDay(),S=spans(D),[lo,hi]=tlRange(S);
  if(TL.t==null||TL.t<lo||TL.t>hi){const nw=toMin(tpHM(new Date()));TL.t=D.kind==='today'&&nw>=lo&&nw<=hi?Math.floor(nw/5)*5:lo}
  tl.style.display='block';tl.classList.toggle('mini',TL.hidden);tl.classList.toggle('tmr',D.kind==='tomorrow');
  const sg=[TL.hidden,D.date,lo,hi,DAYS.length].join('|');
  if(sg!==TL.sig){TL.sig=sg;tlStop();
   tl.innerHTML=TL.hidden?'<button type="button" data-tl="open" aria-label="打開行程時間軸"><i class="ico i-clock" aria-hidden="true"></i> 時間軸</button>':
    `<div class="r1"><button type="button" class="dy" data-tl="day" aria-label="切換今天／明天"${DAYS.length>1?'':' disabled'}>${NAME[D.kind]} ${md(D.date)}</button><button type="button" data-tl="play" aria-label="播放"><i class="ico i-play" aria-hidden="true"></i></button><input type="range" min="${lo}" max="${hi}" step="5" aria-label="時間"><b class="hm"></b><button type="button" data-tl="x" aria-label="收起時間軸"><i class="ico i-x" aria-hidden="true"></i></button></div><div class="r2" aria-live="polite"></div>`;
   const r=tl.querySelector('input[type=range]');if(r)r.oninput=()=>{TL.touched=true;tlStop();TL.t=+r.value;tlUpd()}}
  tlUpd()}
 tl.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-tl]');if(!b)return;const a=b.dataset.tl;
  if(a==='x'){TL.hidden=true;TL.touched=false;tlSync()}
  else if(a==='open'){TL.hidden=false;tlSync()}
  else if(a==='day'){const i=DAYS.findIndex(D=>D.date===TL.day);TL.day=DAYS[(i+1)%DAYS.length].date;TL.t=null;tlSync()}
  else if(a==='play'){if(TL.timer){tlStop();return}const r=tl.querySelector('input[type=range]');const lo=+r.min,hi=+r.max;if(TL.t>=hi)TL.t=lo;TL.touched=true;b.innerHTML='<i class="ico i-pause" aria-hidden="true"></i>';b.setAttribute('aria-label','暫停');
   TL.timer=setInterval(()=>{TL.t=Math.min(hi,TL.t+10);tlUpd();if(TL.t>=hi)tlStop()},450);tlUpd()}});
 // 每 30 秒：日期變了（明天→今天、昨天消失）就重畫；否則只更新「已結束」變灰
 function tick(){if(!J0)return;const s2=parse(J0).map(d=>d.date+':'+d.kind).join(',');if(s2!==sig){draw();sync();return}
  const now=tpHM(new Date()),LV=live(now);G.eachLayer(l=>{if(!l._icon)return;const d=l._icon.querySelector('.td-mk');if(!d)return;if(l._tdEnd)d.classList.toggle('past',l._tdEnd<now);if(l._tdE){d.classList.toggle('now',LV.get(l._tdE)==='now');d.classList.toggle('nx',LV.get(l._tdE)==='nx')}});if(listOpen)sync()}
 let busy=false;
 async function load(){if(busy)return;busy=true;try{const r=await fetch('today.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;J0=await r.json();draw()}catch(e){J0=null;draw()}finally{busy=false;tried=true;sync()}}
 const set=on=>{on?G.addTo(m):m.removeLayer(G);try{localStorage.setItem('swTD1',on?'1':'0')}catch(e){}sync();if(on)load()};
 b.onclick=()=>{const on=!m.hasLayer(G);if(on&&!isMob())listOpen=true;if(!on)listOpen=false;set(on)};
 setInterval(()=>{if(m.hasLayer(G))load()},5*60*1000);
 setInterval(tick,30*1000);
 addEventListener('resize',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 let s0=false;try{s0=localStorage.getItem('swTD1')==='1'}catch(e){}if(s0){if(!isMob())listOpen=true;set(true)}else{sync();load()}
 /* v68：給「用一句話問地圖」用：讀目前的 today.json、今明天資料，並可打開行程圖層飛到某一筆 */
 async function focus(key){if(!m.hasLayer(G)){G.addTo(m);try{localStorage.setItem('swTD1','1')}catch(e){}sync();await load()}const L0=MK[key];if(!L0)return false;if(isMob()){const sh=document.getElementById('sheet');sh&&sh.classList.remove('on')}m.setView(L0.getLatLng(),Math.max(m.getZoom(),17),{animate:false});setTimeout(()=>L0.openPopup(),60);return true}
 window.__td={G,set,load,openList,closeList,parse,kind,tpDate,tomorrow,json:()=>J0,tried:()=>tried,days:()=>DAYS,focus,tl:TL,
  state:()=>({on:m.hasLayer(G),cnt:cnt(),mk:mkc(),days:DAYS.map(D=>({date:D.date,kind:D.kind,n:D.E.length,mk:D.mk})),dk:dk(),label:lb.textContent,listOpen,min:MIN,collapsed:Object.keys(COL0).filter(k=>COL0[k]),today:tpDate(),tomorrow:tomorrow(),msg:msg.style.display!=='none',msgText:msg.textContent})}}
go()})();

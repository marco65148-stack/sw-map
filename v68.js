/* v68／v69：掛在既有 2D Leaflet 主地圖上，不換引擎、不連外部 AI、不需要 API key。
   1) 操作提示：手機也顯示一行；淡出後留一顆小「提示」圓鈕（v71 起是 SVG 圖示）可再叫出來（都是 overlay，不推擠版面）。
   2) 用一句話問地圖：window.__ask(q)，由 index.html 的搜尋框呼叫；純本機規則比對（today.json、sw-votes.json、data.json 的里界與拜票點）。
   3) v69：資料卡進場與數字翻動（彈窗、手機底部卡、問句結果卡），只跑一次；prefers-reduced-motion 時不跑。
   4) v70：座標／縮放 HUD（#hudc）即時更新；仍是純 2D Leaflet。
   v69 已完整拿掉 v68 的可切換 3D 模式（不再有 3D 按鈕、不載入任何 3D 函式庫、不連外部 3D 底圖）。
   得票率一律最多兩位小數。畫面文字不放候選人姓名。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pct = function (x) { return (Math.round(Number(x) * 100) / 100).toFixed(2); };
  var fmtN = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var md = function (d) { return d.slice(5, 7) + '/' + d.slice(8, 10); };

  var css = document.createElement('style');
  css.textContent =
    /* v69：#tipq 是 overlay（absolute），一律以 opacity／visibility 顯示與淡出，不用 display 切換 */
    '#tipq{position:absolute;left:12px;bottom:22px;z-index:999;width:36px;height:36px;border-radius:50%;font-size:17px;line-height:1;cursor:pointer;display:block;padding:0;color:inherit;opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s}' +
    '#tipq.on{opacity:1;visibility:visible;transition:opacity .3s}' +
    '@media (max-width:700px){#tipq{left:10px;bottom:68px}}' +
    '#sr div.ask{flex-wrap:wrap;row-gap:2px}#sr div.ask em{margin-left:30px;max-width:none;width:100%;white-space:normal;overflow:visible;font-size:12.5px}' +
    '#sr div.ask.info{cursor:default;font-weight:700}#sr div.ask.info:hover,#sr div.ask.info.on{background:none}#sr div.ask.info i{border-color:#f59f00;color:#b45309}' +
    '#sr div.ask.na em{color:#c92a2a;font-weight:700}';
  document.head.appendChild(css);

  /* ---------- 1) 操作提示 ---------- */
  function tipInit() {
    var tip = $('tip');
    if (!tip || $('tipq')) return;
    /* v69：手機／電腦兩種文字都已寫在 index.html，用 CSS media query 切換；
       不再由 JS 事後換字（換字會改變 #tip 高度，是 v68 手機 CLS 的來源之一）。 */
    var q = document.createElement('button');
    q.id = 'tipq'; q.type = 'button'; q.className = 'glass'; q.innerHTML = '<i class="ico i-info" aria-hidden="true"></i>'; /* v71：SVG 圖示（v71.css），不用 emoji */
    q.title = '操作提示'; q.setAttribute('aria-label', '顯示操作提示');
    tip.insertAdjacentElement('afterend', q);
    var t = null;
    var upd = function () { q.classList.toggle('on', tip.classList.contains('gone')); };
    new MutationObserver(upd).observe(tip, { attributes: true, attributeFilter: ['class'] });
    q.onclick = function () { tip.classList.remove('gone'); clearTimeout(t); t = setTimeout(function () { tip.classList.add('gone'); }, 6000); };
    tip.onclick = function () { tip.classList.add('gone'); };
    upd();
  }

  /* ---------- 2) 用一句話問地圖 ---------- */
  var LI = null; /* [{f, d, li, stem}] 依 stem 長度由長到短 */
  function liIndex() {
    if (LI || !window.V) return LI;
    LI = window.V.features.map(function (f) {
      var p = f.properties;
      return { f: f, d: p.d, li: p.li, stem: p.li.replace(/里$/, '') };
    }).sort(function (a, b) { return b.stem.length - a.stem.length; });
    return LI;
  }
  function findLi(q, dist) {
    var ix = liIndex() || [];
    var out = ix.filter(function (x) { return x.stem.length >= 2 && x.stem !== dist && q.indexOf(x.stem) >= 0 && (!dist || x.d === dist); });
    if (!out.length) return [];
    var best = out[0].stem.length;
    return out.filter(function (x) { return x.stem.length === best; });
  }
  function ring(pt, r) { /* ray casting；r 為 [[lng,lat],...] */
    var x = pt[1], y = pt[0], inside = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      var xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function inPoly(ll, g) {
    var polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.some(function (p) { return ring(ll, p[0]) && !p.slice(1).some(function (h) { return ring(ll, h); }); });
  }
  function liAt(ll) {
    var ix = liIndex() || [];
    for (var i = 0; i < ix.length; i++) if (inPoly(ll, ix[i].f.geometry)) return ix[i];
    return null;
  }
  function info(n, s) { return { t: '答', n: n, s: s || '', info: true, cls: 'ask info' }; }
  function liHit(x, s) {
    var b = L.geoJSON(x.f).getBounds(), ll = b.getCenter();
    return { t: '得票', n: x.li + '（' + x.d + '）', s: s, keep: true, cls: 'ask', fn: function () { showLi(x, b, ll); } };
  }
  function votePop(x) {
    var r = row(x);
    if (!r) return '<b>' + esc(x.d) + '區 ' + esc(x.li) + '</b><br>無本里得票資料';
    return '<b>' + esc(x.d) + '區 ' + esc(x.li) + '</b><br>2026 得票率 <b class="cu">' + pct(r.s26) + '</b><b>%</b>（<span class="cu">' + fmtN(r.v26) + '</span>／' + fmtN(r.e26) + ' 有效票）<br>2022 得票率 <span class="cu">' + pct(r.s22) + '</span>%（' + fmtN(r.v22) + ' 票）<br>2026 得票率 ABC：' + esc(r.a26) + '（區內第' + r.k26 + '）';
  }
  function showLi(x, b, ll) {
    var m = window.map;
    var open = function () {
      var S = window.__swv, opened = false;
      [S && S.fill, window.abc, window.vote].forEach(function (g) {
        if (opened || !g || !m.hasLayer(g)) return;
        g.eachLayer(function (l) { if (!opened && l.feature === x.f) { l.openPopup(ll); opened = true; } });
      });
      if (!opened) L.popup().setLatLng(ll).setContent(votePop(x)).openOn(m);
    };
    var z = Math.min(m.getBoundsZoom(b), 16);
    if (m.distance(m.getCenter(), ll) < 5 && m.getZoom() === z) { open(); return; }
    m.once('moveend', function () { setTimeout(open, 120); });
    m.flyTo(ll, z, { duration: 0.9 });
  }
  function row(x) { var S = window.__swv; return S && S.rows ? S.rows[x.d + '|' + x.li] || null : null; }
  var CN = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  function topN(q) {
    var m = q.match(/(?:前|後|倒數|最[高低多少好差]的?)(\d{1,2}|[一二兩三四五六七八九十])個?/);
    if (!m) return /(?:最高|最低|最多|最少|最好|最差)的?里$|第一/.test(q) && !/前|後|幾個|哪些|排名/.test(q) ? 1 : 5;
    var n = /\d/.test(m[1]) ? +m[1] : CN[m[1]];
    return Math.max(1, Math.min(20, n || 5));
  }

  function askVote(q, dist, lis) {
    var S = window.__swv;
    if (!S || !S.ready) return [info('得票資料還在載入，請稍候再問一次')];
    if (!S.rows) return [info('得票資料載入失敗（離線或檔案有問題），暫時無法回答得票問題')];
    var y22 = /2022|111年/.test(q);
    if (lis.length) {
      return lis.map(function (x) {
        var r = row(x);
        if (!r) return info(x.li + '（' + x.d + '）沒有得票資料');
        return liHit(x, '2026 得票率 ' + pct(r.s26) + '%（' + fmtN(r.v26) + '／' + fmtN(r.e26) + ' 有效票）・2022 ' + pct(r.s22) + '%（' + fmtN(r.v22) + ' 票）');
      });
    }
    if (!/最|前|後|排名|排行|哪[些個]?里|多少|高|低/.test(q)) return null;
    var low = /最低|最差|最少|後\d|後[一二兩三四五六七八九十]|倒數/.test(q);
    var byVotes = !/率/.test(q) && /票數|最多票|最少票|幾票|得票最多|得票最少|票最多|票最少/.test(q);
    var key = byVotes ? (y22 ? 'v22' : 'v26') : (y22 ? 's22' : 's26');
    var n = topN(q);
    var all = (liIndex() || []).filter(function (x) { return (!dist || x.d === dist) && row(x); });
    all.sort(function (a, b) { var d = row(b)[key] - row(a)[key]; return low ? -d : d; });
    var yr = y22 ? '2022' : '2026', what = byVotes ? '得票數' : '得票率';
    var out = [info((dist ? dist + '區' : '全選區') + ' ' + yr + ' ' + what + (low ? '最低' : '最高') + ' ' + Math.min(n, all.length) + ' 個里', '點一列可飛到該里')];
    all.slice(0, n).forEach(function (x, i) {
      var r = row(x), sv = y22 ? r.s22 : r.s26, vv = y22 ? r.v22 : r.v26, ev = y22 ? r.e22 : r.e26;
      var h = liHit(x, yr + ' 得票率 ' + pct(sv) + '%（' + fmtN(vv) + '／' + fmtN(ev) + ' 有效票）');
      h.n = (i + 1) + '. ' + h.n;
      out.push(h);
    });
    return out;
  }

  function askCv(q, dist, lis) {
    var CV = window.CV || [];
    var li = lis.length ? lis.map(function (x) { return x.li; }) : null;
    var a = CV.filter(function (c) { return (!dist || c.d === dist) && (!li || li.indexOf(c.li) >= 0); });
    var head = (dist ? dist + '區' : '') + (li ? li.join('、') : '') + '拜票路口 ' + a.length + ' 處';
    if (!a.length) return [info(head, li ? '這個里沒有列入拜票路口' : '')];
    return [info(head, '點一列可飛到該路口')].concat(a.map(function (c) {
      return { t: '拜票', n: c.no + '. ' + c.name, s: c.d + '區・' + c.li + (c.approx ? '・約略位置' : ''), c: c, ll: [c.lat, c.lon], keep: true, cls: 'ask' };
    }));
  }

  function evDist(e, dist) {
    if (e.ll) { var x = liAt(e.ll); if (x) return x.d; }
    var t = [e.title, e.place, e.address].filter(Boolean).join(' ');
    if (/大安區/.test(t)) return '大安';
    if (/文山區/.test(t)) return '文山';
    if (/(中正|松山|信義|中山|萬華|大同|內湖|南港|士林|北投)區/.test(t)) return '其他';
    var ix = liIndex() || [];
    for (var i = 0; i < ix.length; i++) if (t.indexOf(ix[i].li) >= 0) return ix[i].d;
    if (e.ll) return '其他';
    return '';
  }
  function askEv(q, dist) {
    var TD = window.__td;
    if (!TD) return [info('行程功能還沒準備好，請稍候再問')];
    if (!TD.tried()) return [info('行程資料載入中，請稍候再問一次')];
    var J = TD.json();
    if (!J) return [info('讀不到 today.json（可能離線），暫時無法回答行程問題')];
    var upd = J.updated ? String(J.updated).replace('T', ' ').replace(/(:\d{2})(:\d{2})?([+-]\d{2}:?\d{2}|Z)?$/, '$1') : '未註明';
    var wantT = /今天|今日/.test(q), wantM = /明天|明日/.test(q);
    if (!wantT && !wantM) wantT = wantM = true;
    var DAYS = TD.days(), out = [];
    [['today', wantT, '今天', TD.tpDate()], ['tomorrow', wantM, '明天', TD.tomorrow()]].forEach(function (k) {
      if (!k[1]) return;
      var D = DAYS.find(function (d) { return d.kind === k[0]; });
      if (!D) { out.push(info(k[2] + '（' + md(k[3]) + '）還沒有行程資料', 'today.json 更新於 ' + upd)); return; }
      var E = D.E, skip = 0;
      if (dist) E = E.filter(function (e) { var d = evDist(e, dist); if (!d) skip++; return d === dist; });
      var nm = E.filter(function (e) { return e.ll; }).length;
      out.push(info(k[2] + '（' + md(D.date) + '）' + (dist ? dist + '區' : '') + '行程 ' + E.length + ' 筆' + (E.length ? '，地圖上有點 ' + nm + ' 筆' : ''),
        (dist ? '全部 ' + D.E.length + ' 筆' + (skip ? '，其中 ' + skip + ' 筆沒座標也沒寫區／里，無法判斷' : '') + '・' : '') + '資料更新 ' + upd));
      E.forEach(function (e) {
        var n = (k[0] === 'today' ? '今 ' : '明 ') + (e.s || '時間未寫') + (e.e ? '–' + e.e : '') + ' ' + (e.title || '（未命名行程）');
        if (e.ll && e.n) {
          var key = D.date + ':' + e.n;
          out.push({ t: '行程', n: n, s: [e.place, e.address].filter(Boolean)[0] || '在地圖上看', keep: true, cls: 'ask', fn: function () { TD.focus(key); } });
        } else {
          var h = info(n, '地點未定，地圖上沒有點'); h.t = '行程'; h.cls = 'ask info na';
          out.push(h);
        }
      });
    });
    return out;
  }

  function ask(q0) {
    var q = String(q0 || '').replace(/台/g, '臺').replace(/[\s?？。！!，,、：:「」]/g, '');
    if (q.length < 2) return null;
    var dist = (q.match(/大安|文山/) || [])[0] || '';
    var lis = findLi(q, dist);
    var wantCv = /拜票|路口/.test(q);
    var wantVote = !wantCv && /得票|票數|票率|幾票|多少票|最高|最低|最多|最少|最好|最差|排名|排行|前\d|前[一二兩三四五六七八九十]/.test(q);
    var wantEv = !wantCv && !wantVote && /活動|行程|去哪|跑哪|在哪|有什麼|有哪些|今天|今日|明天|明日/.test(q);
    var r = null;
    if (wantCv) r = askCv(q, dist, lis);
    else if (wantVote) r = askVote(q, dist, lis);
    else if (wantEv) r = askEv(q, dist);
    return r && r.length ? r : null;
  }
  window.__ask = ask;
  window.__askTest = { findLi: findLi, liAt: liAt, evDist: evDist, topN: topN, pct: pct };

  /* ---------- 3) v69：資料卡進場與數字翻動（只跑一次、只用 transform／opacity，不改版面寬高） ---------- */
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  /* 逐位數翻動：每一位數字從 0 往目標值走，逗號、小數點、% 等不動；
     字數不變＋等寬數字，所以寬度不會跳。最後一定寫回原字串。 */
  function roll(el, ms) {
    if (!el) return;
    var fin = el.getAttribute('data-fin');
    if (!fin) { fin = el.textContent; el.setAttribute('data-fin', fin); }
    if (el.__rollRaf) { cancelAnimationFrame(el.__rollRaf); el.__rollRaf = 0; }
    if (RM.matches || !/\d/.test(fin)) { el.textContent = fin; return; }
    if (el.__rolled) { el.textContent = fin; return; } /* 已播過：回到最終值，避免中途數字被當成結果 */
    el.__rolled = 1;
    var t0 = 0, D = ms || 480;
    var step = function (t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k >= 1 ? fin : fin.replace(/\d/g, function (d) { return String(Math.floor(e * Number(d))); });
      if (k < 1) el.__rollRaf = requestAnimationFrame(step);
      else el.__rollRaf = 0;
    };
    el.__rollRaf = requestAnimationFrame(step);
  }
  function rollIn(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.cu').forEach(function (el) { roll(el); });
  }
  window.__roll = rollIn;

  /* 問句結果卡：只有答案內容改變時才播進場＋數字翻動；每次打字重畫但答案相同就不重播 */
  var NUM = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+|\d+(?=\s*(?:%|％|筆|票|處|個里|場))/g;
  var askSig = '';
  function askFx() {
    var sr = $('sr');
    if (!sr) return;
    var rows = sr.querySelectorAll('div.ask');
    var sig = Array.prototype.map.call(rows, function (d) { return d.textContent; }).join('\n');
    var fresh = sig && sig !== askSig;
    askSig = sig;
    Array.prototype.forEach.call(rows, function (d, i) {
      d.classList.add('ask-c');
      if (i === 0) d.classList.add('ask-top');
      d.querySelectorAll('em, span').forEach(function (x) {
        if (x.__cu || x.children.length) return;
        x.__cu = 1;
        var tx = x.textContent;
        if (!NUM.test(tx)) return;
        NUM.lastIndex = 0;
        x.innerHTML = esc(tx).replace(NUM, function (n) { return '<span class="cu">' + n + '</span>'; });
      });
      if (fresh) {
        d.classList.add('ask-in');
        d.style.animationDelay = Math.min(i, 6) * 30 + 'ms';
        rollIn(d);
      } else {
        d.querySelectorAll('.cu').forEach(function (c) { c.__rolled = 1; });
      }
    });
  }
  function fxInit() {
    var m = window.map, sr = $('sr');
    if (sr) new MutationObserver(askFx).observe(sr, { childList: true });
    /* 點里彈窗（電腦）與手機底部卡：卡片剛出現時翻一次數字 */
    /* v70：彈窗開著時隱藏地圖中心準星（#hudf 在 map pane 之上，避免畫到彈窗文字） */
    m.on('popupopen', function () { document.body.classList.add('v70pop'); });
    m.on('popupclose', function () { document.body.classList.remove('v70pop'); });
    m.on('popupopen', function (e) {
      var el = e.popup && e.popup.getElement && e.popup.getElement();
      setTimeout(function () {
        if (innerWidth <= 700) rollIn($('sbody')); else rollIn(el);
      }, 0);
    });
  }
  /* ---------- 4) v70：座標／縮放 HUD（#hudc，markup 在 index.html） ----------
     電腦：左下角細狀態列（fixed overlay）。手機（≤700）：放進頂部 #hud 當第二格（#hud 本來就是滿寬一列，不另佔位置、不擋按鈕）。
     move／zoom 時用 requestAnimationFrame 合併，一幀最多寫一次三個數字（只改 textContent，不重繪里界）。
     prefers-reduced-motion 時數字照樣更新，只是 CSS 關掉小圓點的閃動。 */
  var MOB = window.matchMedia ? matchMedia('(max-width:700px)') : { matches: innerWidth <= 700 };
  function hudPlace() {
    var c = $('hudc'), h = $('hud');
    if (!c || !h) return;
    var z0 = $('hcz');
    if (z0 && /^-/.test(z0.textContent)) z0.textContent = MOB.matches ? '--' : '--.-'; /* 佔位與實際字數一致 */
    if (MOB.matches) { if (c.parentNode !== h) h.appendChild(c); }
    else if (c.parentNode !== document.body) document.body.appendChild(c);
  }
  hudPlace(); /* 在第一次繪製前就放到正確位置，避免事後搬動造成位移 */
  if (MOB.addEventListener) MOB.addEventListener('change', hudPlace); else if (MOB.addListener) MOB.addListener(hudPlace);
  function hudInit() {
    var m = window.map, la = $('hcla'), ln = $('hcln'), zz = $('hcz');
    if (!m || !la) return;
    var raf = 0;
    var put = function () {
      raf = 0;
      var c = m.getCenter(), z = m.getZoom();
      la.textContent = c.lat.toFixed(5);
      ln.textContent = c.lng.toFixed(5);
      zz.textContent = MOB.matches ? String(Math.round(z)) : z.toFixed(1);
    };
    var q = function () { if (!raf) raf = requestAnimationFrame(put); };
    m.on('move zoom moveend zoomend resize', q);
    put();
  }

  function go() {
    if (!window.map || !window.V || !$('tools')) return setTimeout(go, 200);
    tipInit(); liIndex(); fxInit(); hudInit();
  }
  go();
})();

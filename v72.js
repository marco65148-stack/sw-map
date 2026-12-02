/* v72：行為層（只加 UI，不改任何資料、篩選、得票率公式或色階；樣式在 v72.css）。
   1) 里名疏密：z<14 時偵測標籤矩形重疊，重疊就先藏其中一個（優先保留：選中 > hover > 目前模式數值較高 > 較北）；
      z14–15 只藏「大半疊在一起」的；z16 以上全部顯示。只切 class（.v72-hide，visibility／opacity），不動版面、無 CLS。
   2) 切換日夜時重套里底色樣式（淺色模式填色較透明，見 v61-votes.js fillOpacity）。
   3) 選中里：邊界描線一次（pathLength＋stroke-dashoffset）＋里名外圍瞄準框；不額外移動地圖（Leaflet 彈窗本身的 autoPan 照舊）。
   4) 遙測膠囊 #v72tm：目前模式／範圍（全部・大安・文山）或選中的里／票數／得票率（票數÷有效票，兩位小數）；
      數字可短暫遞增，結束一定寫回正確最終值（data-fin）。
   5) 地圖四角 HUD 補上邊緣格線、刻度尺與極弱掃描線（#hudf 內，pointer-events:none）。
   prefers-reduced-motion：不跑描線、數字遞增；掃描線與呼吸燈由 CSS 關掉。沒有任何連外、沒有 3D。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtPct(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function rows() { return window.__swv && window.__swv.rows; }
  function rowOf(p) { var R = rows(); return R && p ? R[p.d + '|' + p.li] || null : null; }
  function mode() { return $('fb') ? $('fb').value : 'sw26'; }

  /* ---------- 5) HUD 外框 ---------- */
  function hudInit() {
    var f = $('hudf');
    if (!f || f.__v72) return;
    f.__v72 = 1;
    f.insertAdjacentHTML('afterbegin', '<i class="v72-grid"></i><i class="v72-scan"></i><i class="v72-rl l"></i><i class="v72-rl r"></i>');
  }

  /* ---------- 1) 里名疏密 ---------- */
  var raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(declutter); }
  function prio(f) {
    var r = rowOf(f && f.properties), m = mode();
    if (!r) return -1;
    if (m === 'sw22') return r.s22;
    if (m === 'swd') return Math.abs(r.ds);
    return r.s26;
  }
  function declutter() {
    raf = 0;
    var map = window.map, lbl = window.lbl, V = window.V;
    if (!map || !lbl || !map.hasLayer(lbl)) return;
    var z = map.getZoom(), ls = lbl.getLayers(), it = [];
    for (var i = 0; i < ls.length; i++) {
      var w = ls[i].getElement && ls[i].getElement();
      var el = w && w.querySelector('.li-lb');
      if (el) it.push({ el: el, f: V.features[i], ll: ls[i].getLatLng() });
    }
    if (z >= 16) { it.forEach(function (x) { x.el.classList.remove('v72-hide'); }); return; }
    var strict = z < 14, W = innerWidth, H = innerHeight;
    /* 先全部讀（一次 layout），再全部寫 */
    it.forEach(function (x) {
      var r = x.el.getBoundingClientRect();
      x.r = r;
      x.vis = r.width > 0 && r.right > -60 && r.left < W + 60 && r.bottom > -60 && r.top < H + 60;
      x.p = x.el.classList.contains('on') ? 3 : x.el.classList.contains('hv') ? 2 : 0;
      x.s = prio(x.f);
    });
    it.sort(function (a, b) { return (b.p - a.p) || (b.s - a.s) || (b.ll.lat - a.ll.lat); });
    var kept = [], pad = strict ? 3 : 0;
    it.forEach(function (x) {
      x.h = false;
      if (!x.vis) return;
      if (x.p < 2) {
        for (var k = 0; k < kept.length; k++) {
          var a = x.r, b = kept[k].r;
          var ix = Math.min(a.right, b.right) - Math.max(a.left, b.left) + pad;
          var iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + pad;
          if (ix > 0 && iy > 0) {
            if (strict) { x.h = true; break; }
            var minA = Math.min(a.width * a.height, b.width * b.height) || 1;
            if (ix * iy > 0.35 * minA) { x.h = true; break; }
          }
        }
      }
      if (!x.h) kept.push(x);
    });
    it.forEach(function (x) { x.el.classList.toggle('v72-hide', x.h); });
  }

  /* ---------- 2) 日夜切換：重套里底色 ---------- */
  function themeWatch() {
    var light = document.body.classList.contains('light');
    new MutationObserver(function () {
      var now = document.body.classList.contains('light');
      if (now === light) return;
      light = now;
      var F = window.__swv && window.__swv.fill, map = window.map;
      if (F && map && map.hasLayer(F)) F.eachLayer(function (l) { F.resetStyle(l); });
      schedule();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- 3) 選中里：描線一次＋瞄準框 ---------- */
  var selF = null, lockM = null;
  function isLi(s) {
    return [window.vote, window.abc, window.__swv && window.__swv.fill].some(function (g) { return g && g.hasLayer && g.hasLayer(s); });
  }
  function trace(path) {
    if (RM.matches || !path) return;
    path.classList.remove('v72-trace');
    path.setAttribute('pathLength', '100');
    void path.getBoundingClientRect();
    path.classList.add('v72-trace');
    clearTimeout(path.__v72t);
    path.__v72t = setTimeout(function () {
      path.classList.remove('v72-trace');
      path.removeAttribute('pathLength');
    }, 700);
  }
  function lock(f) {
    var map = window.map;
    unlock();
    var i = window.V.features.indexOf(f), m = i >= 0 && window.lbl.getLayers()[i];
    if (!m) return;
    lockM = L.marker(m.getLatLng(), {
      interactive: false, keyboard: false, pane: 'lip',
      icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="v72-lock" aria-hidden="true"><b><i></i><i></i><i></i><i></i></b></div>' })
    }).addTo(map);
  }
  function unlock() { if (lockM) { window.map.removeLayer(lockM); lockM = null; } }
  function check() {
    if (!document.querySelector('.leaflet-overlay-pane path.li-sel')) { selF = null; unlock(); }
    tele();
    schedule();
  }
  function selInit(map) {
    map.on('popupopen', function (e) {
      var s = e && e.popup && e.popup._source;
      if (s && s.feature && s._path && isLi(s)) {
        selF = s.feature;
        lock(selF);
        setTimeout(function () { if (s._path && s._path.classList.contains('li-sel')) trace(s._path); }, 0);
      }
      setTimeout(check, 30);
    });
    map.on('popupclose click', function () { setTimeout(check, 30); });
    if ($('sx')) $('sx').addEventListener('click', function () { setTimeout(check, 30); });
  }

  /* ---------- 4) 遙測膠囊 ---------- */
  var T = {};
  function teleInit() {
    if ($('v72tm')) return;
    var d = document.createElement('div');
    d.id = 'v72tm';
    d.setAttribute('role', 'status');
    d.setAttribute('aria-label', '目前檢視遙測');
    d.innerHTML =
      '<span class="lv" aria-hidden="true"><i></i>LIVE</span>' +
      '<span class="cl md"><em>模式</em><b class="zh" id="v72m">—</b></span>' +
      '<span class="cl sc"><em>範圍</em><b class="zh" id="v72s">—</b></span>' +
      '<span class="cl"><em>票數</em><b id="v72v">—</b></span>' +
      '<span class="cl"><em>得票率</em><b id="v72p">—</b></span>' +
      '<span class="cl dl" hidden><em>升降</em><b id="v72d">—</b></span>';
    document.body.appendChild(d); /* 放在 #panel 之後，CSS 才能用 #panel:not(.collapsed)~#v72tm */
    T = { m: $('v72m'), s: $('v72s'), v: $('v72v'), p: $('v72p'), d: $('v72d'), dl: d.querySelector('.dl'), sc: d.querySelector('.sc') };
  }
  /* 數字短暫遞增；結束一定寫回 fin（正確最終字串），並記在 data-fin */
  function put(el, num, fin, fmt) {
    if (!el) return;
    if (el.getAttribute('data-fin') === fin && !el.__v72raf) { el.textContent = fin; return; }
    var from = Number(el.__v72v), to = Number(num);
    el.setAttribute('data-fin', fin);
    el.__v72v = to;
    if (el.__v72raf) { cancelAnimationFrame(el.__v72raf); el.__v72raf = 0; }
    if (RM.matches || !isFinite(from) || !isFinite(to) || from === to) { el.textContent = fin; return; }
    var t0 = 0, D = 520;
    var step = function (t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k >= 1 ? fin : fmt(from + (to - from) * e);
      el.__v72raf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    el.__v72raf = requestAnimationFrame(step);
  }
  function setTxt(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function deltaTxt(ds) {
    /* 與彈窗同規則：最多兩位小數；四捨五入後不到 0.01 寫「<0.01」（方向看顏色） */
    var r = Math.round(ds * 100) / 100;
    if (ds === 0) return '0.00';
    if (Math.abs(r) < 0.01) return '<0.01';
    return (r < 0 ? '−' : '+') + fmtPct(Math.abs(ds));
  }
  function tele() {
    if (!T.m) return;
    var fb = $('fb'), m = mode();
    var o = fb && fb.options[fb.selectedIndex];
    setTxt(T.m, o ? o.textContent : '—');
    var R = rows(), yr = m === 'sw22' ? '22' : '26';
    T.dl.hidden = m !== 'swd';
    if (!R) {
      setTxt(T.s, '—'); setTxt(T.v, window.__swv && window.__swv.ready ? '離線' : '—'); setTxt(T.p, '—');
      return;
    }
    var v, e, s, ds, scope;
    if (selF) {
      var p = selF.properties, r = rowOf(p);
      T.sc.classList.add('sel');
      scope = (innerWidth <= 700) ? p.li : (p.d + '區 ' + p.li);
      if (!r) { setTxt(T.s, scope); setTxt(T.v, '—'); setTxt(T.p, '—'); setTxt(T.d, '—'); return; }
      v = r['v' + yr]; e = r['e' + yr]; s = r['s' + yr]; ds = r.ds;
    } else {
      T.sc.classList.remove('sel');
      var d = $('fd') ? $('fd').value : '', n = 0, v22 = 0, e22 = 0, v26 = 0, e26 = 0;
      Object.keys(R).forEach(function (k) {
        if (d && k.indexOf(d + '|') !== 0) return;
        var x = R[k];
        n++; v22 += x.v22; e22 += x.e22; v26 += x.v26; e26 += x.e26;
      });
      scope = (d ? d + '區' : '全部') + ' ' + n + ' 里';
      v = yr === '22' ? v22 : v26; e = yr === '22' ? e22 : e26;
      s = e > 0 ? v / e * 100 : 0;                 /* 範圍得票率＝範圍總得票÷範圍總有效票 */
      ds = (e26 > 0 ? v26 / e26 * 100 : 0) - (e22 > 0 ? v22 / e22 * 100 : 0);
    }
    setTxt(T.s, scope);
    put(T.v, v, fmtN(v) + ' 票', function (x) { return fmtN(Math.round(x)) + ' 票'; });
    put(T.p, Math.round(s * 100) / 100, fmtPct(s) + '%', function (x) { return fmtPct(x) + '%'; });
    var dt = deltaTxt(ds);
    setTxt(T.d, dt + ' 百分點');
    T.d.className = ds > 0 ? 'up' : ds < 0 ? 'down' : '';
  }
  function hookBase() {
    if (typeof window.base !== 'function' || window.base.__v72) return;
    var ob = window.base;
    window.base = function () { var r = ob.apply(this, arguments); tele(); schedule(); return r; };
    window.base.__v72 = 1;
  }

  /* ---------- 啟動 ---------- */
  function init() {
    var map = window.map;
    /* v75：選後版瘦身——不再建遙測膠囊 #v72tm（含 LIVE），也不再補 #hudf 掃描線與刻度（#hudf 已從 index.html 移除）。
       tele() 在 T.m 不存在時直接 return，所以其他呼叫點不必改。 */
    themeWatch();
    selInit(map);
    map.on('zoomend moveend resize viewreset', schedule);
    map.on('overlayadd', function (e) { if (e.layer === window.lbl) setTimeout(schedule, 0); });
    [window.vote, window.abc].forEach(hov);
    if ($('fd')) $('fd').addEventListener('change', function () { tele(); });
    if ($('fb')) $('fb').addEventListener('change', function () { tele(); schedule(); });
    if ($('fab')) $('fab').addEventListener('change', schedule);
    var ready = function () {
      if (window.__swv && window.__swv.fill) hov(window.__swv.fill);
      hookBase();
      tele();
      schedule();
    };
    addEventListener('swv-ready', ready);
    if (window.__swv && window.__swv.ready) ready();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    tele();
    schedule();
  }
  function hov(g) {
    if (!g || g.__v72h) return;
    g.__v72h = 1;
    g.on('mouseover mouseout', function () { setTimeout(schedule, 0); });
  }
  function go() {
    if (!window.map || !window.lbl || !window.V || !window.vote) return setTimeout(go, 200); /* v75：不再等 #hudf（已移除），否則里名疏密等功能永遠不會啟動 */
    init();
  }
  go();
})();

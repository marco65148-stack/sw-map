/* v68：三件事，都掛在既有 2D Leaflet 主地圖上，不換引擎、不連外部 AI、不需要 API key。
   1) 操作提示：手機也顯示一行；淡出後留一顆小「💡」可再叫出來。
   2) 用一句話問地圖：window.__ask(q)，由 index.html 的搜尋框呼叫；純本機規則比對（today.json、sw-votes.json、data.json 的里界與拜票點）。
   3) 3D 傾斜地圖：按 #b3d 才延遲載入本地 maplibre-gl.js／.css（不在 service worker PRE），里界立體＝2026 得票率，
      底圖用免費 OpenFreeMap（無金鑰）；地名只顯示中文欄位（name:zh-Hant／name:zh／name:nonlatin），沒有就不顯示，絕不顯示英文名；
      底圖載不到就只畫里界。可隨時回到 2D。
   得票率一律最多兩位小數。畫面文字不放候選人姓名。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pct = function (x) { return (Math.round(Number(x) * 100) / 100).toFixed(2); };
  var fmtN = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var md = function (d) { return d.slice(5, 7) + '/' + d.slice(8, 10); };
  var mob = function () { return innerWidth <= 760; };

  var css = document.createElement('style');
  css.textContent =
    '#tipq{position:absolute;left:12px;bottom:22px;z-index:999;width:36px;height:36px;border-radius:50%;font-size:17px;line-height:1;cursor:pointer;display:none;padding:0;color:inherit}' +
    '#tipq.on{display:block}' +
    '@media (max-width:700px){#tipq{left:10px;bottom:68px}}' +
    '#sr div.ask{flex-wrap:wrap;row-gap:2px}#sr div.ask em{margin-left:30px;max-width:none;width:100%;white-space:normal;overflow:visible;font-size:12.5px}' +
    '#sr div.ask.info{cursor:default;font-weight:700}#sr div.ask.info:hover,#sr div.ask.info.on{background:none}#sr div.ask.info i{border-color:#f59f00;color:#b45309}' +
    '#sr div.ask.na em{color:#c92a2a;font-weight:700}' +
    '#b3d{font:900 14px/1 "Noto Sans TC",system-ui,sans-serif!important;letter-spacing:.5px}' +
    '#m3d{position:fixed;inset:0;z-index:2600;background:#eef1f4}#m3d[hidden]{display:none}#m3dmap{position:absolute;inset:0}' +
    '#m3dbar{position:absolute;left:10px;top:10px;z-index:2;display:flex;flex-wrap:wrap;gap:6px;padding:6px;border-radius:14px;max-width:calc(100% - 70px)}' +
    '#m3dbar button{font:800 14px/1 "Noto Sans TC",system-ui,sans-serif;min-height:40px;padding:0 12px;border-radius:10px;border:1px solid rgba(127,127,127,.45);background:rgba(127,127,127,.08);color:inherit;cursor:pointer}' +
    '#m3dbar #m3dback{background:#2563eb;color:#fff;border-color:#2563eb}#m3dbar button[aria-pressed=false]{opacity:.55}' +
    '#m3dlg{position:absolute;left:10px;bottom:24px;z-index:2;padding:8px 10px;border-radius:12px;font:12px/1.4 "Noto Sans TC",system-ui,sans-serif;max-width:calc(100% - 20px);box-sizing:border-box}' +
    '#m3dlg .bar{display:flex;margin:4px 0 2px}#m3dlg .bar i{flex:1;height:10px}#m3dlg .ax{display:flex;justify-content:space-between;opacity:.8}' +
    '#m3dmsg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;padding:14px 18px;border-radius:14px;font:700 14px/1.5 "Noto Sans TC",system-ui,sans-serif;text-align:center;max-width:calc(100% - 40px);display:none}' +
    '#m3d .maplibregl-popup-content{font:13px/1.6 "Noto Sans TC",system-ui,sans-serif;color:#1f2937;border-radius:12px;padding:10px 14px}#m3d .maplibregl-popup-content .pp-h{font-weight:800;font-size:14px;color:#2563eb}#m3d .mu{opacity:.7;font-size:11.5px}' +
    '@media (max-width:760px){#m3dlg{bottom:30px}#m3dbar button{padding:0 10px}}';
  document.head.appendChild(css);

  /* ---------- 1) 操作提示 ---------- */
  function tipInit() {
    var tip = $('tip');
    if (!tip) return;
    var T_DESK = tip.textContent, T_MOB = '👆 點里看得票・搜尋框可問「今天有哪些活動」';
    var setText = function () { tip.textContent = mob() ? T_MOB : T_DESK; };
    setText(); addEventListener('resize', setText);
    var q = document.createElement('button');
    q.id = 'tipq'; q.type = 'button'; q.className = 'glass'; q.textContent = '💡';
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
    return '<b>' + esc(x.d) + '區 ' + esc(x.li) + '</b><br>2026 得票率 <b>' + pct(r.s26) + '%</b>（' + fmtN(r.v26) + '／' + fmtN(r.e26) + ' 有效票）<br>2022 得票率 ' + pct(r.s22) + '%（' + fmtN(r.v22) + ' 票）<br>2026 得票率 ABC：' + esc(r.a26) + '（區內第' + r.k26 + '）';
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
          var h = info(n, '📍 地點未定，地圖上沒有點'); h.t = '行程'; h.cls = 'ask info na';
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

  /* ---------- 3) 3D 傾斜地圖 ---------- */
  var D3 = { on: false, map: null, loading: null, labels: true, labelIds: [], styleOk: false };
  var STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
  var BLANK = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef1f4' } }] };
  var ZH = ['coalesce', ['get', 'name:zh-Hant'], ['get', 'name:zh'], ['get', 'name:nonlatin'], ''];

  function loadCss(href) {
    return new Promise(function (res, rej) {
      if (document.querySelector('link[data-ml]')) return res();
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-ml', '1');
      l.onload = res; l.onerror = function () { rej(new Error('maplibre-gl.css 載入失敗')); };
      document.head.appendChild(l);
    });
  }
  function loadJs(src) {
    return new Promise(function (res, rej) {
      if (window.maplibregl) return res();
      var s = document.createElement('script'); s.src = src;
      s.onload = res; s.onerror = function () { rej(new Error('maplibre-gl.js 載入失敗')); };
      document.head.appendChild(s);
    });
  }
  function libs() {
    return D3.loading || (D3.loading = Promise.all([loadCss('maplibre-gl.css'), loadJs('maplibre-gl.js')]).catch(function (e) { D3.loading = null; throw e; }));
  }
  function getStyle() {
    var ac = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { ac && ac.abort(); }, 8000);
    return fetch(STYLE_URL, ac ? { signal: ac.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (s) {
      clearTimeout(to);
      /* 地名只用中文欄位；沒有中文就空白（不退回英文 name:latin／name_en） */
      D3.labelIds = [];
      (s.layers || []).forEach(function (l) {
        if (l.type !== 'symbol' || !l.layout || l.layout['text-field'] == null) return;
        var tf = JSON.stringify(l.layout['text-field']);
        if (/name|\{nam/.test(tf)) l.layout['text-field'] = ZH;
        D3.labelIds.push(l.id);
      });
      D3.styleOk = true;
      return s;
    }).catch(function (e) {
      clearTimeout(to);
      console.warn('3D 底圖樣式載入失敗，改用無底圖：', e);
      D3.styleOk = false; D3.labelIds = [];
      return BLANK;
    });
  }
  function ramp() {
    var S = window.__swv;
    return S && S.meta && S.meta.shareRamp ? S.meta.shareRamp : { breaks: [0, 2.5, 4, 5.5, 8, 100], colors: ['#f2f0f7', '#cbc9e2', '#9e9ac8', '#756bb1', '#54278f'], labels: ['未滿 2.5%', '', '', '', '8.0% 以上'] };
  }
  function binColor(v, rp) {
    for (var i = 0; i < rp.colors.length; i++) if (v < rp.breaks[i + 1]) return rp.colors[i];
    return rp.colors[rp.colors.length - 1];
  }
  function fc() {
    var rp = ramp();
    return {
      type: 'FeatureCollection',
      features: window.V.features.map(function (f, i) {
        var p = f.properties, r = row({ d: p.d, li: p.li });
        return {
          type: 'Feature', id: i, geometry: f.geometry,
          properties: r ? { i: i, d: p.d, li: p.li, col: binColor(r.s26, rp), h: Math.max(15, r.s26 * 50) } : { i: i, d: p.d, li: p.li, col: '#9aa0a6', h: 8, miss: 1 }
        };
      })
    };
  }
  function pop3d(p) {
    var r = row(p);
    var h = '<div class="pp-h">' + esc(p.d) + '區 ' + esc(p.li) + '</div>';
    if (!r) return h + '無本里得票資料';
    return h + '2026 得票率 <b>' + pct(r.s26) + '%</b>（' + fmtN(r.v26) + '／' + fmtN(r.e26) + ' 有效票）<br>' +
      '2022 得票率 ' + pct(r.s22) + '%（' + fmtN(r.v22) + ' 票）<br>' +
      '2026 得票率 ABC：' + esc(r.a26) + '（區內第' + r.k26 + '）<div class="mu">柱子高度與顏色＝2026 得票率</div>';
  }
  function legend() {
    var rp = ramp(), S = window.__swv;
    $('m3dlg').innerHTML = '<b>2026 得票率（柱高＋顏色）</b><div class="bar">' + rp.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') +
      '</div><div class="ax"><span>' + esc(rp.labels[0]) + '</span><span>' + esc(rp.labels[rp.labels.length - 1]) + '</span></div>' +
      (S && S.ready && !S.rows ? '<div style="color:#c92a2a">得票資料載入失敗，柱子暫以灰色顯示</div>' : '') +
      (D3.styleOk ? '' : '<div class="mu">底圖載不到（離線？），只顯示里界</div>');
  }
  function msg3d(t) { var m = $('m3dmsg'); m.innerHTML = t || ''; m.style.display = t ? 'block' : 'none'; }
  function buildOverlay() {
    if ($('m3d')) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div id="m3d" hidden role="region" aria-label="3D 傾斜地圖"><div id="m3dmap"></div>' +
      '<div id="m3dbar" class="glass"><button type="button" id="m3dback">◀ 回到 2D</button>' +
      '<button type="button" data-p="-10" aria-label="減少傾斜">傾斜－</button><button type="button" data-p="10" aria-label="增加傾斜">傾斜＋</button>' +
      '<button type="button" id="m3dlab" aria-pressed="true">地名</button></div>' +
      '<div id="m3dlg" class="glass"></div><div id="m3dmsg" class="glass"></div></div>');
    $('m3dback').onclick = exit3d;
    $('m3dbar').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-p]');
      if (b && D3.map) D3.map.easeTo({ pitch: Math.max(0, Math.min(70, D3.map.getPitch() + Number(b.dataset.p))), duration: 300 });
    });
    $('m3dlab').onclick = function () {
      D3.labels = !D3.labels; this.setAttribute('aria-pressed', D3.labels);
      if (!D3.map) return;
      D3.labelIds.forEach(function (id) { if (D3.map.getLayer(id)) D3.map.setLayoutProperty(id, 'visibility', D3.labels ? 'visible' : 'none'); });
    };
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && D3.on) exit3d(); });
  }
  function addLi(m) {
    if (m.getSource('li')) { m.getSource('li').setData(fc()); return; }
    m.addSource('li', { type: 'geojson', data: fc() });
    /* 立體里界放在第一個文字圖層之下，地名（中文）才不會被柱子蓋住 */
    var sym = (m.getStyle().layers || []).filter(function (l) { return l.type === 'symbol'; })[0];
    var before = sym ? sym.id : undefined;
    m.addLayer({ id: 'li-line', type: 'line', source: 'li', paint: { 'line-color': '#ffffff', 'line-width': 1, 'line-opacity': 0.8 } }, before);
    m.addLayer({ id: 'li-3d', type: 'fill-extrusion', source: 'li', paint: {
      'fill-extrusion-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#ffd400', ['get', 'col']],
      'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } }, before);
    var sel = null, pp = new maplibregl.Popup({ maxWidth: '280px', closeButton: true });
    pp.on('close', function () { if (sel != null) m.setFeatureState({ source: 'li', id: sel }, { sel: false }); sel = null; });
    m.on('click', 'li-3d', function (e) {
      var f = e.features && e.features[0]; if (!f) return;
      if (sel != null) m.setFeatureState({ source: 'li', id: sel }, { sel: false });
      sel = f.id; m.setFeatureState({ source: 'li', id: sel }, { sel: true });
      pp.setLngLat(e.lngLat).setHTML(pop3d(f.properties)).addTo(m);
    });
    m.on('mouseenter', 'li-3d', function () { m.getCanvas().style.cursor = 'pointer'; });
    m.on('mouseleave', 'li-3d', function () { m.getCanvas().style.cursor = ''; });
  }
  function enter3d() {
    if (D3.on) return;
    buildOverlay();
    var lm = window.map, c = lm.getCenter(), z = lm.getZoom();
    D3.on = true; $('m3d').hidden = false; document.body.classList.add('m3d');
    var b = $('b3d'); if (b) b.setAttribute('aria-pressed', 'true');
    var sh = $('sheet'); if (sh) sh.classList.remove('on');
    if (D3.map) {
      D3.map.resize(); D3.map.jumpTo({ center: [c.lng, c.lat], zoom: Math.max(10, z - 1) });
      addLi(D3.map); legend(); return;
    }
    msg3d('載入 3D 地圖中…');
    if (D3.pending) return;
    D3.pending = true;
    libs().then(getStyle).then(function (style) {
      D3.pending = false;
      if (D3.map) return;
      var m;
      try {
        m = new maplibregl.Map({ container: 'm3dmap', style: style, center: [c.lng, c.lat], zoom: Math.max(10, z - 1), pitch: 55, bearing: -15, maxPitch: 70, attributionControl: { compact: true } });
      } catch (e) {
        msg3d('這台裝置無法顯示 3D（不支援 WebGL）<br><button type="button" onclick="document.getElementById(\'m3dback\').click()">回到 2D</button>');
        return;
      }
      D3.map = m;
      m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      m.on('error', function (e) { console.warn('3D', e && e.error); });
      m.on('load', function () {
        msg3d(''); addLi(m); legend();
        if (!D3.labels) D3.labelIds.forEach(function (id) { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none'); });
      });
      if (!(window.__swv && window.__swv.ready)) addEventListener('swv-ready', function () { if (m.getSource('li')) m.getSource('li').setData(fc()); legend(); }, { once: true });
    }).catch(function (e) {
      D3.pending = false;
      msg3d('3D 載入失敗：' + esc(e.message) + '<br><button type="button" onclick="document.getElementById(\'m3dback\').click()">回到 2D</button>');
    });
  }
  function exit3d() {
    if (!D3.on) return;
    D3.on = false;
    var o = $('m3d'); if (o) o.hidden = true;
    document.body.classList.remove('m3d');
    var b = $('b3d'); if (b) b.setAttribute('aria-pressed', 'false');
    if (D3.map) {
      var c = D3.map.getCenter();
      window.map.setView([c.lat, c.lng], Math.round(D3.map.getZoom() + 1), { animate: false });
    }
    window.map.invalidateSize();
    if (b) b.focus();
  }
  function btn3d() {
    var t = $('tools');
    if (!t || $('b3d')) return;
    t.insertAdjacentHTML('afterbegin', '<button id="b3d" class="glass" type="button" title="3D 傾斜地圖（里界依 2026 得票率立體）" aria-label="切換 3D 傾斜地圖" aria-pressed="false">3D</button>');
    $('b3d').onclick = function () { D3.on ? exit3d() : enter3d(); };
  }
  window.__3d = { enter: enter3d, exit: exit3d, state: function () { return { on: D3.on, loaded: !!D3.map, styleOk: D3.styleOk, labels: D3.labels }; } };

  function go() {
    if (!window.map || !window.V || !$('tools')) return setTimeout(go, 200);
    tipInit(); btn3d(); liIndex();
  }
  go();
})();

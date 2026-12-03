/* v75：選後版第 1 步（樣式在 v75.css）。不改任何得票、投票率公式、色階 breaks、ABC 規則、議員卡排序。
   1) 里長聯絡卡：window.__v75.chiefCard(d, li) 回傳 HTML 字串，v61-votes.js popAll 接在里名標題下方。
      資料用 v53.js 的 96 筆里辦資料（window.__loD，與 window.__lo.D 同一份）。卡內只有 <a>（tel:／導航），
      不需要 DOM 參照或事件，所以手機底部卡 #sbody 複製彈窗 HTML 後一樣可用。
   2) 拜票點預設關閉：index.html 依新 key swV75cv 決定 #fcv 初值（預設不勾）；這裡在 v75 首次載入時把舊 swPOI1 的 on.cv 重設為關一次，
      之後使用者切 #fcv 時把選擇記到 swV75cv（並同步 swPOI1.on.cv 與 v31-55 的自訂拜票點圖層），網址參數 L 仍可覆蓋。
   3) 面板「淺色底圖」下拉 #fbase：OpenStreetMap／國土測繪，行為等同原本左上圖層控制的 baselayerchange（存 swBase57）；
      深色模式時隱藏（v75.css），分享網址 b= 參數照舊（index.html enc() 依 map.hasLayer(baseNlsc) 判斷）。
   4) 問地圖：包在 window.__ask 外層，先處理「XX里里長／里長電話／里辦」「新任里長」「哪些里掉票／成長最多」，其他問句交回 v68.js。
   沒有任何連外請求、沒有 3D、沒有 emoji（圖示沿用 v71 的 ico i-*）。
   ---- 第 2 步 ----
   D) 經營焦點（面板最上方 #v75-fo）：高票但掉票（drop）／低基期暴漲（surge）／所有掉票里（down），規則寫在畫面上，
      名單在執行時由 sw-votes.json 算（不寫死）。焦點效果包在里底色圖層 style 外層（resetStyle 一律經過），
      所以切換底色、縮放、日夜、hover 還原後都還在；選「全部」完全恢復。網址 focus=drop|surge|down。
   E) 本選區得票總覽：電腦在面板（#v75-ov），手機在搜尋框下方的「總覽」膠囊（#v75-ovm，預設收合）；
      大安／文山＝設定 #fd 並送出 change、移到該區；掉票里＝焦點 down。卡上不寫候選人姓名。
   F) 內部視角：只有網址 staff=1 才啟用（不讀寫 localStorage）。#fb 多 rk1（本里第一名）／rkme（本人本里名次），
      選項由 v61-votes.js 在 staff=1 時才寫進 DOM；點里彈窗多「本里名次（內部）」卡（v61 在 staff=1 時才呼叫 rankCard）。
      分享鈕一律產生公開連結（拿掉 staff、fb=rk1／rkme 改回 sw26）；「複製內部連結」才帶 staff=1。網址列在 staff 模式保留 staff=1。
   G) 拜票點編輯器 #bpoi 改在面板「選前參考」details 裡（v31-55.js 接線）。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- 1) 里長聯絡卡 ---------- */
  /* 2026 新任里長（區|里），依 115 年村里長選舉開票結果 */
  var NEW = {
    '大安|光信里': 1, '大安|群賢里': 1, '大安|車層里': 1, '大安|龍圖里': 1, '大安|龍淵里': 1,
    '文山|景美里': 1, '文山|樟文里': 1, '文山|興豐里': 1, '文山|華興里': 1, '文山|萬隆里': 1
  };
  var SRC = '里長姓名依 115 年村里長選舉開票結果；地址電話依各區公所里辦公處一覽表（2026-11-22 擷取）';
  function data() { return window.__loD || (window.__lo && window.__lo.D) || []; }
  function find(d, li) {
    var D = data();
    for (var i = 0; i < D.length; i++) if (D[i].d === d && D[i].li === li) return D[i];
    return null;
  }
  function isNew(d, li) { return !!NEW[d + '|' + li]; }
  function telHref(t) { return 'tel:' + String(t).replace(/[^0-9+]/g, ''); }
  function telTxt(o) { return o && o.t && o.t.length ? o.t.join('、') : '電話未提供'; }

  function chiefCard(d, li) {
    var o = find(d, li), nw = isNew(d, li);
    if (!o) {
      return '<div class="v75-chief" role="group" aria-label="' + esc(li) + '里長聯絡"><div class="v75-ch-h"><i class="ico i-home" aria-hidden="true"></i><span class="v75-ch-k">里長</span><span class="v75-ch-na">資料未提供</span></div>' +
        '<div class="v75-ch-src">' + esc(SRC) + '</div></div>';
    }
    var tels = o.t && o.t.length
      ? o.t.map(function (t) {
          return '<a class="v75-tel" href="' + esc(telHref(t)) + '" aria-label="撥打' + esc(li) + '里長 ' + esc(o.c) + ' 電話 ' + esc(t) + '"><i class="ico i-phone" aria-hidden="true"></i><span>' + esc(t) + '</span></a>';
        }).join('')
      : '<span class="v75-ch-na"><i class="ico i-phone" aria-hidden="true"></i>電話未提供</span>';
    var nav = 'https://www.google.com/maps/dir/?api=1&destination=' + o.p[0] + ',' + o.p[1];
    var memo = [o.w, o.n].filter(Boolean).map(esc).join('　');
    return '<div class="v75-chief" role="group" aria-label="' + esc(li) + '里長聯絡">' +
      '<div class="v75-ch-h"><i class="ico i-home" aria-hidden="true"></i><span class="v75-ch-k">里長</span><b class="v75-ch-n">' + esc(o.c) + '</b>' +
      (nw ? '<span class="v75-new">新任</span>' : '') + '</div>' +
      '<div class="v75-ch-a">' + esc(o.a) + '</div>' +
      (memo ? '<div class="v75-ch-memo">' + memo + '</div>' : '') +
      '<div class="v75-ch-act">' + tels +
      '<a class="v75-nav" href="' + esc(nav) + '" target="_blank" rel="noopener" aria-label="導航到' + esc(li) + '里辦公處（另開 Google 地圖）"><i class="ico i-nav" aria-hidden="true"></i><span>導航</span></a></div>' +
      '<div class="v75-ch-src">' + esc(SRC) + '</div></div>';
  }

  /* ---------- 4) 問地圖：里長／里辦／掉票 ---------- */
  function norm(q0) { return String(q0 || '').replace(/台/g, '臺').replace(/[\s?？。！!，,、：:「」]/g, ''); }
  function fmtD(ds) {
    var r = Math.round(ds * 100) / 100;
    if (ds === 0) return '0.00';
    if (Math.abs(r) < 0.01) return '<0.01'; /* 同 v61／v72：四捨五入後不到 0.01 寫「<0.01」 */
    return (ds < 0 ? '−' : '+') + Math.abs(r).toFixed(2);
  }
  function chiefLine(x, withAddr) {
    var o = find(x.d, x.li);
    if (!o) return '里長資料未提供';
    return '里長 ' + o.c + (isNew(x.d, x.li) ? '（新任）' : '') + '・' + telTxt(o) + (withAddr ? '・' + o.a : '');
  }
  function chiefHit(A, x, withAddr) {
    var h = A.liHit(x, chiefLine(x, withAddr));
    h.t = '里長';
    return h;
  }
  function askChief(q, A) {
    var wantChief = /里長|里辦|新任/.test(q);
    var wantTel = /電話|聯絡|手機|地址/.test(q);
    if (!wantChief && !wantTel) return null;
    if (!wantChief && /拜票|路口/.test(q)) return null; /* 「拜票路口地址」等交回 v68 的拜票問句 */
    var dist = (q.match(/大安|文山/) || [])[0] || '';
    var lis = A.findLi(q.replace(/里長|里辦公處|里辦|電話|聯絡|手機|地址|新任/g, ''), dist);
    var withAddr = /里辦|地址/.test(q);
    if (lis.length) return lis.map(function (x) { return chiefHit(A, x, withAddr); });
    if (!wantChief) return null; /* 只有「電話」沒有里名：交回原本的問句處理 */
    if (/新任/.test(q)) {
      var ix = (A.liIndex() || []).filter(function (x) { return isNew(x.d, x.li) && (!dist || x.d === dist); });
      ix.sort(function (a, b) { return (a.d + a.li).localeCompare(b.d + b.li, 'zh-Hant'); });
      return [A.info((dist ? dist + '區' : '全選區') + ' 2026 新任里長 ' + ix.length + ' 里', '點一列可飛到該里')].concat(ix.map(function (x) { return chiefHit(A, x, false); }));
    }
    return [A.info('請加上里名，例如：景美里里長電話', '也可以問「新任里長」「龍圖里里辦」')];
  }
  function askTrend(q, A) {
    var down = /掉票|掉最多|下滑|退步|流失|衰退|下降|減少/.test(q);
    var up = !down && /成長|進步|上升|增加|長最多|升最多/.test(q);
    if (!down && !up) return null;
    var S = window.__swv;
    if (!S || !S.ready) return [A.info('得票資料還在載入，請稍候再問一次')];
    if (!S.rows) return [A.info('得票資料載入失敗（離線或檔案有問題），暫時無法回答得票問題')];
    var dist = (q.match(/大安|文山/) || [])[0] || '';
    var byVotes = !/率/.test(q) && /票數|幾票|多少票/.test(q);
    var key = byVotes ? 'dv' : 'ds';
    var all = (A.liIndex() || []).filter(function (x) { return (!dist || x.d === dist) && A.row(x); });
    var list, F = lists(), BK = byKey();
    if (down && !byVotes && F) {
      /* v75 第 2 步：得票率下降＝經營焦點「所有掉票里」同一份（ds < 0，依 ds 小→大） */
      list = F.down.filter(function (k) { return !dist || k.split('|')[0] === dist; }).map(function (k) { return BK[k]; }).filter(Boolean);
    } else if (down) {
      list = all.filter(function (x) { var r = A.row(x); return byVotes ? r.dv < 0 : r.ds < 0; });
      list.sort(function (a, b) { return A.row(a)[key] - A.row(b)[key]; });
    } else {
      list = all.slice().sort(function (a, b) { return A.row(b)[key] - A.row(a)[key]; }).slice(0, A.topN(q));
    }
    var scope = dist ? dist + '區' : '全選區';
    var what = byVotes ? '得票數' : '得票率';
    var head = down
      ? A.info(scope + ' 2022→2026 ' + what + '下降的里：' + list.length + ' 個', (byVotes ? '依票數減少排序' : '依百分點降幅排序') + '・點一列可飛到該里')
      : A.info(scope + ' 2022→2026 ' + what + '成長最多 ' + list.length + ' 個里', '點一列可飛到該里');
    var extra = [];
    if (down && !byVotes && F) {
      extra.push({ t: '焦點', n: '在地圖上標出這 ' + F.down.length + ' 里', s: '描邊標出、其他里淡化（面板「經營焦點」）', keep: true, cls: 'ask', fn: function () { setFocus('down'); } });
      extra.push({ t: '焦點', n: '另見：高票但掉票 ' + F.drop.length + ' 里（固樁警戒）', s: foRule('drop').replace(/^規則：/, ''), keep: true, cls: 'ask', fn: function () { setFocus('drop'); } });
    }
    return [head].concat(extra, list.map(function (x, i) {
      var r = A.row(x);
      var s = '得票率 ' + A.pct(r.s22) + '% → ' + A.pct(r.s26) + '%（' + fmtD(r.ds) + ' 百分點）・得票數 ' + (r.dv > 0 ? '+' : r.dv < 0 ? '−' : '') + A.fmtN(Math.abs(r.dv)) + ' 票';
      var h = A.liHit(x, s);
      h.n = (i + 1) + '. ' + h.n;
      return h;
    }));
  }
  function wrapAsk() {
    var orig = window.__ask, A = window.__askTest;
    if (typeof orig !== 'function' || orig.__v75 || !A || !A.liHit) return false;
    var f = function (q0) {
      var q = norm(q0);
      if (q.length >= 2) {
        var r = null;
        try { r = askChief(q, A) || askFocus(q, A) || askTrend(q, A); } catch (e) { console.warn('v75 ask', e); }
        if (r && r.length) return r;
      }
      return orig(q0);
    };
    f.__v75 = 1;
    window.__ask = f;
    return true;
  }

  /* ---------- 2) 拜票點預設關閉＋記住使用者選擇 ---------- */
  function poiSync(on, persist) {
    var P = window.__poi, m = window.map;
    if (!P || !P.LY || !P.LY.cv || !m) return;
    if (on) { if (!m.hasLayer(P.LY.cv)) P.LY.cv.addTo(m); } else if (m.hasLayer(P.LY.cv)) m.removeLayer(P.LY.cv);
    var cb = $('poiOn-cv'); if (cb) cb.checked = on;
    if (persist) {
      try { var s = P.st(); s.on = s.on || {}; s.on.cv = on; localStorage.setItem('swPOI1', JSON.stringify(s)); } catch (e) {}
    }
  }
  function cvInit() {
    var f = $('fcv');
    if (!f) return;
    var first = LS.get('swV75cv') === null;
    if (first) LS.set('swV75cv', '0'); /* 首次載入：舊 swPOI1 若記成開，重設為關一次 */
    poiSync(f.checked, first);
    f.addEventListener('change', function () {
      LS.set('swV75cv', f.checked ? '1' : '0');
      poiSync(f.checked, true);
    });
  }

  /* ---------- 3) 面板「淺色底圖」 ---------- */
  function baseInit() {
    var sel = $('fbase'), m = window.map;
    if (!sel || !m || !window.baseOsm || !window.baseNlsc) return;
    var cur = function () { return LS.get('swBase57') === 'nlsc' ? 'nlsc' : 'osm'; };
    var light = function () { return document.body.classList.contains('light'); };
    if (sel.value !== cur()) sel.value = cur();
    sel.addEventListener('change', function () {
      var v = sel.value === 'nlsc' ? 'nlsc' : 'osm';
      LS.set('swBase57', v);
      if (!light()) return; /* 深色模式一律深色底圖；切回淺色時 index.html setTheme 會照 swBase57 加回 */
      var on = v === 'nlsc' ? window.baseNlsc : window.baseOsm, off = v === 'nlsc' ? window.baseOsm : window.baseNlsc;
      if (window.__tmpBase && m.hasLayer(window.__tmpBase)) m.removeLayer(window.__tmpBase);
      if (m.hasLayer(off)) m.removeLayer(off);
      if (!m.hasLayer(on)) on.addTo(m);
      if (on.bringToBack) on.bringToBack();
    });
    /* 網址 b= 或其他程式改了 swBase57／底圖時，下拉跟著顯示目前值 */
    new MutationObserver(function () { if (sel.value !== cur()) sel.value = cur(); })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* =====================================================================
     第 2 步：D 經營焦點、E 分區總覽、F 內部視角（staff=1）、G 收尾
     ===================================================================== */
  var QS = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
  /* 內部視角只認網址 staff=1；不讀寫 localStorage（關掉參數重開就是公開版） */
  var STAFF = !!(QS && QS.get('staff') === '1');
  var FO_MODES = { drop: 1, surge: 1, down: 1 };
  var INIT_FOCUS = QS && FO_MODES[QS.get('focus')] ? QS.get('focus') : '';
  var INIT_VIEW = !!(QS && QS.get('c'));
  var FOC = { mode: '', keys: {}, applied: false };
  var isMob = function () { return innerWidth <= 700; };
  var RMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function f2(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function dirC(x) { return x > 0 ? 'up' : x < 0 ? 'dn' : 'fl'; }
  function arw(x) { return x > 0 ? '↑' : x < 0 ? '↓' : '＝'; }
  function vTxt(dv) { return (dv > 0 ? '+' : dv < 0 ? '−' : '') + fmtN(Math.abs(dv)) + ' 票'; }
  function key(p) { return p.d + '|' + p.li; }

  /* ---------- 共用：里索引、範圍 ---------- */
  var BYK = null;
  function byKey() {
    if (BYK || !window.V) return BYK || {};
    BYK = {};
    window.V.features.forEach(function (f) { var p = f.properties; BYK[key(p)] = { f: f, d: p.d, li: p.li, stem: p.li.replace(/里$/, '') }; });
    return BYK;
  }
  var BB = {};
  function bnd(k) {
    if (BB[k]) return BB[k];
    var x = byKey()[k];
    return (BB[k] = x ? L.geoJSON(x.f).getBounds() : null);
  }
  function fitKeys(keys) {
    var m = window.map, b = null;
    if (!m) return;
    (keys || Object.keys(byKey())).forEach(function (k) {
      var bb = bnd(k);
      if (!bb) return;
      if (b) b.extend(bb); else b = L.latLngBounds(bb.getSouthWest(), bb.getNorthEast());
    });
    if (!b) return;
    var pOpen = $('panel') && !$('panel').classList.contains('collapsed');
    var o = isMob()
      ? { paddingTopLeft: [16, 120], paddingBottomRight: [60, pOpen ? Math.round(innerHeight * 0.45) : 24] }
      : { paddingTopLeft: [70, 80], paddingBottomRight: [pOpen ? 340 : 80, 30] };
    o.maxZoom = 16;
    o.animate = !RMQ.matches;
    m.fitBounds(b, o);
  }

  /* ---------- D：經營焦點（規則在畫面上，數字執行時從 sw-votes.json 算，不寫死名單） ---------- */
  var FL = null;
  function lists() {
    if (FL) return FL;
    var S = window.__swv;
    if (!S || !S.rows) return null;
    var R = S.rows, K = Object.keys(R);
    if (!K.length) return null;
    var n3 = Math.ceil(K.length / 3); /* 96 里 → 前 32 名 */
    var s = K.map(function (k) { return R[k].s22; }).sort(function (a, b) { return b - a; });
    var th = s[n3 - 1];
    var v = 0, e = 0;
    K.forEach(function (k) { v += R[k].v22; e += R[k].e22; });
    var avg = e ? v / e * 100 : 0;
    var asc = function (a, b) { return R[a].ds - R[b].ds; };
    FL = {
      R: R, n: K.length, n3: n3, th: th, avg: avg,
      drop: K.filter(function (k) { return R[k].s22 >= th && R[k].ds < 0; }).sort(asc),
      surge: K.filter(function (k) { return R[k].s22 < avg && R[k].ds >= 2; }).sort(function (a, b) { return R[b].ds - R[a].ds; }),
      down: K.filter(function (k) { return R[k].ds < 0; }).sort(asc)
    };
    return FL;
  }
  var FO_NAME = { drop: '高票但掉票', surge: '低基期暴漲', down: '所有掉票里' };
  var FO_SUB = { drop: '固樁警戒', surge: '崛起經營', down: '得票率下降' };
  function foRule(m) {
    var F = lists();
    if (!F) return '';
    if (m === 'drop') return '規則：2022 得票率在 ' + F.n + ' 里前 1/3（由高到低第 1–' + F.n3 + ' 名，≥ ' + f2(F.th) + '%）且 2022→2026 得票率下降；依降幅由大到小排。';
    if (m === 'surge') return '規則：2022 得票率低於全選區 2022 得票率（' + f2(F.avg) + '%，' + F.n + ' 里總得票÷總有效票）且 2022→2026 上升 ≥ 2.00 百分點；依升幅由大到小排。';
    if (m === 'down') return '規則：2022→2026 得票率下降的里（依未四捨五入值）；依降幅由大到小排。';
    return '選一類：地圖描邊標出該類的里、其他里淡化，下方列出清單；點一列飛到該里。';
  }
  function liLine(k) {
    var r = lists().R[k];
    return '2022 ' + f2(r.s22) + '% → 2026 ' + f2(r.s26) + '%・' + arw(r.ds) + ' ' + fmtD(r.ds) + ' 百分點・' + vTxt(r.dv);
  }

  /* 焦點樣式：包在里底色圖層的 style 外層（restyleFill／日夜切換／hover 還原都走 resetStyle → 這裡，所以效果會保留） */
  var CC = {};
  function cssVar(n, fb) {
    var lt = document.body.classList.contains('light') ? 'l' : 'd', ck = lt + n;
    if (CC[ck]) return CC[ck];
    var v = getComputedStyle(document.body).getPropertyValue(n).trim();
    return (CC[ck] = v || fb);
  }
  function focusStyle(f, s) {
    if (!s) return s;
    /* Leaflet setStyle 是合併選項：原 style 沒寫 opacity，淡化後要明寫 1 才會還原 */
    if (s.opacity == null) s.opacity = 1;
    if (!FOC.mode || !f || !f.properties) return s;
    if (FOC.keys[key(f.properties)]) {
      s.color = FOC.mode === 'surge' ? cssVar('--k-up', '#c62828') : cssVar('--k-dn', '#2e7d32');
      s.weight = 3.2;
      s.opacity = 1;
    } else {
      s.fillOpacity = Math.min(s.fillOpacity == null ? 0.2 : s.fillOpacity, 0.05);
      s.opacity = 0.2;
      s.weight = 0.6;
    }
    return s;
  }
  function wrapStyle(g) {
    if (!g || !g.options || g.__v75f) return;
    g.__v75f = 1;
    var prev = g.options.style;
    g.options.style = function (f) {
      var s = typeof prev === 'function' ? prev(f) : Object.assign({}, prev || {});
      return focusStyle(f, s);
    };
  }
  function front() {
    if (!FOC.mode) return;
    var m = window.map;
    [window.__swv && window.__swv.fill, window.abc].forEach(function (g) {
      if (!g || !m.hasLayer(g)) return;
      g.eachLayer(function (l) { if (l.feature && FOC.keys[key(l.feature.properties)] && l.bringToFront) l.bringToFront(); });
    });
  }
  function restyleAll() {
    var m = window.map;
    [window.__swv && window.__swv.fill, window.abc].forEach(function (g) {
      if (!g || !m.hasLayer(g)) return;
      g.eachLayer(function (l) { g.resetStyle(l); });
    });
    front();
  }
  function saveURL() {
    try { history.replaceState(history.state, '', location.pathname + location.search + location.hash); } catch (e) {}
  }
  function setFocus(mode, opt) {
    opt = opt || {};
    if (!FO_MODES[mode]) mode = '';
    var F = lists();
    if (!F) return;
    FOC.mode = mode;
    FOC.keys = {};
    FOC.applied = true;
    if (mode) F[mode].forEach(function (k) { FOC.keys[k] = 1; });
    restyleAll();
    renderFocus();
    syncOv();
    if (mode && opt.fit !== false) fitKeys(F[mode]);
    if (opt.save !== false) saveURL();
  }
  function goLi(k) {
    var x = byKey()[k], A = window.__askTest;
    if (!x || !A || !A.liHit) return;
    if (isMob() && $('panel')) $('panel').classList.add('collapsed');
    A.liHit(x, '').fn(); /* 同問地圖：飛到該里並打開原本的點里彈窗（手機會轉成底部卡） */
  }
  function renderFocus() {
    var box = $('v75-fo');
    if (!box) return;
    var F = lists();
    var bt = function (m, txt) {
      var on = FOC.mode === m;
      return '<button type="button" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" class="v75-fb' + (on ? ' on' : '') + (m ? ' m-' + m : '') + '" data-v75-fo="' + m + '"' + (F ? '' : ' disabled') + '>' + txt + '</button>';
    };
    var cnt = function (m) { return F ? '（' + F[m].length + '）' : '（…）'; };
    var h = '<b>經營焦點</b>' +
      '<div class="v75-fseg" role="radiogroup" aria-label="經營焦點">' +
      bt('', '全部') + bt('drop', '高票但掉票' + cnt('drop')) + bt('surge', '低基期暴漲' + cnt('surge')) + bt('down', '所有掉票里' + cnt('down')) + '</div>' +
      '<div class="v75-frule">' + (F ? esc(foRule(FOC.mode)) : '得票資料載入中…') + '</div>';
    if (F && FOC.mode) {
      var R = F.R;
      h += '<ol class="v75-flist m-' + FOC.mode + '" aria-label="' + esc(FO_NAME[FOC.mode]) + '清單">' + F[FOC.mode].map(function (k, i) {
        var r = R[k], x = byKey()[k] || { d: k.split('|')[0], li: k.split('|')[1] };
        return '<li role="button" tabindex="0" data-v75-li="' + esc(k) + '" aria-label="' + esc((i + 1) + '. ' + x.li + '（' + x.d + '）' + liLine(k) + '，飛到該里') + '">' +
          '<span class="n">' + (i + 1) + '</span>' +
          '<span class="nm">' + esc(x.li) + '<small>' + esc(x.d) + '</small></span>' +
          '<span class="dl ' + dirC(r.ds) + '">' + arw(r.ds) + ' ' + fmtD(r.ds) + ' <small>百分點</small></span>' +
          '<span class="sv">2022 ' + f2(r.s22) + '% → 2026 ' + f2(r.s26) + '%</span>' +
          '<span class="dv ' + dirC(r.dv) + '">' + vTxt(r.dv) + '</span></li>';
      }).join('') + '</ol>';
    }
    box.innerHTML = h;
  }

  /* ---------- E：分區／跨屆總覽（sw-votes.json 96 里加總；不寫候選人姓名） ---------- */
  var AG = null;
  function agg() {
    if (AG) return AG;
    var S = window.__swv;
    if (!S || !S.rows) return null;
    var G = {};
    Object.keys(S.rows).forEach(function (k) {
      var r = S.rows[k], d = k.split('|')[0];
      [d, '*'].forEach(function (g) {
        var a = G[g] || (G[g] = { n: 0, up: 0, dn: 0, v22: 0, e22: 0, v26: 0, e26: 0, c22: 0, el22: 0, c26: 0, el26: 0 });
        ['v22', 'e22', 'v26', 'e26', 'c22', 'el22', 'c26', 'el26'].forEach(function (f) { a[f] += r[f]; });
        a.n++;
        if (r.ds > 0) a.up++; else if (r.ds < 0) a.dn++;
      });
    });
    return (AG = G);
  }
  /* v76：總覽數字抽成 ovNums（ovBlock 與 v76 列印簡報共用同一份計算） */
  function ovNums(g) {
    var A = agg(), a = A && A[g];
    if (!a) return null;
    var s22 = a.v22 / a.e22 * 100, s26 = a.v26 / a.e26 * 100, t22 = a.c22 / a.el22 * 100, t26 = a.c26 / a.el26 * 100;
    return { a: a, s22: s22, s26: s26, t22: t22, t26: t26, ds: s26 - s22, dv: a.v26 - a.v22, dt: t26 - t22 };
  }
  function ovBlock(g, name) {
    var o = ovNums(g);
    if (!o) return '';
    var a = o.a, s22 = o.s22, s26 = o.s26, t22 = o.t22, t26 = o.t26, ds = o.ds, dv = o.dv, dt = o.dt;
    /* v77：四個指標（得票率、得票數、投票率、總投票）。總投票＝各里投票數（c 欄，有效票＋無效票）加總，直接用 agg 的 a.c22／a.c26。
       全選區＝2×2 主數字格（.v77-kg／.v77-kc）；大安、文山＝精簡列（.v77-dl／.v77-di，2026 為主＋升降）。 */
    var dc = a.c26 - a.c22;
    var M = [
      { k: '得票率', v: f2(s26) + '%', p: f2(s22) + '%', c: dirC(ds), d: arw(ds) + ' ' + fmtD(ds) + ' 百分點' },
      { k: '得票數', v: fmtN(a.v26) + ' 票', p: fmtN(a.v22) + ' 票', c: dirC(dv), d: arw(dv) + ' ' + vTxt(dv) },
      { k: '投票率', v: f2(t26) + '%', p: f2(t22) + '%', c: dirC(dt), d: arw(dt) + ' ' + fmtD(dt) + ' 百分點' },
      { k: '總投票', v: fmtN(a.c26) + ' 票', p: fmtN(a.c22) + ' 票', c: dirC(dc), d: arw(dc) + ' ' + vTxt(dc) }
    ];
    var ud = '<span class="up">' + a.up + ' 里上升</span>・<span class="dn">' + a.dn + ' 里下降</span>';
    if (g === '*') {
      return '<div class="v75-ob all v77-ob" role="group" aria-label="' + esc(name) + '得票總覽">' +
        '<div class="v75-ot"><b>' + esc(name) + '</b><small>' + a.n + ' 里</small></div>' +
        '<div class="v77-kg">' + M.map(function (m) {
          return '<div class="v77-kc"><span class="k">' + m.k + '</span><b class="v">' + m.v + '</b>' +
            '<span class="d ' + m.c + '">' + m.d + '</span><small class="p">2022 ' + m.p + '</small></div>';
        }).join('') + '</div>' +
        '<div class="v77-oud">得票率：' + ud + '</div></div>';
    }
    return '<div class="v75-ob v77-ob v77-od" role="group" aria-label="' + esc(name) + '得票總覽">' +
      '<div class="v75-ot"><b>' + esc(name) + '</b><small>' + a.n + ' 里｜得票率 ' + ud + '</small></div>' +
      '<div class="v77-dl">' + M.map(function (m) {
        return '<span class="v77-di"><span class="k">' + m.k + '</span><b>' + m.v + '</b>' +
          '<span class="d ' + m.c + '">' + m.d + '</span><small class="p">2022 ' + m.p + '</small></span>';
      }).join('') + '</div></div>';
  }
  function ovHTML() {
    if (!agg()) return '<div class="v75-oh">本選區得票總覽</div><div class="v75-omsg">' + (window.__swv && window.__swv.ready ? '得票資料載入失敗（離線或檔案有問題）' : '得票資料載入中…') + '</div>';
    var F = lists();
    var bt = function (v, txt) { return '<button type="button" class="v75-oa" data-v75-ov="' + v + '" aria-pressed="false">' + txt + '</button>'; };
    /* v77：長公式收進預設收合的「算法」（<details>）；篩選鈕旁只留一句短說明 */
    return '<div class="v75-oh">本選區得票總覽<small>2022 → 2026</small></div>' +
      ovBlock('*', '全選區') + ovBlock('大安', '大安區') + ovBlock('文山', '文山區') +
      '<div class="v75-oact" role="group" aria-label="一鍵篩選">' + bt('d:大安', '大安') + bt('d:文山', '文山') +
      bt('f:down', '掉票里' + (F ? '（' + F.down.length + '）' : '')) + bt('all', '全部') + '</div>' +
      '<div class="v75-onote v77-hint">點一下篩選並移到該範圍，再點一次或「全部」恢復。</div>' +
      '<details class="v77-alg"><summary>算法</summary><div class="v75-onote">' +
      '得票率＝範圍總得票÷範圍總有效票。<br>投票率＝範圍總投票數÷範圍選舉人數。<br>' +
      '總投票數＝範圍各里投票數加總（投票數＝有效票＋無效票）。<br>以上皆為各里加總，不是平均。<br>' +
      '升降里數依各里 2022 → 2026 得票率比較。<br>' +
      '「大安／文山」＝行政區篩選並移到該區；「掉票里」＝經營焦點「所有掉票里」。</div></details>';
  }
  function renderOv() {
    var h = ovHTML();
    if ($('v75-ov')) $('v75-ov').innerHTML = h;
    if ($('v75-ovc')) $('v75-ovc').innerHTML = h;
    var a = agg() && agg()['*'];
    if ($('v75-ovs') && a) $('v75-ovs').textContent = f2(a.v26 / a.e26 * 100) + '%'; /* v77：「得票率」字樣在按鈕 HTML（.v77-ovk） */
    syncOv();
  }
  function syncOv() {
    var d = $('fd') ? $('fd').value : '';
    Array.prototype.forEach.call(document.querySelectorAll('[data-v75-ov]'), function (b) {
      var v = b.getAttribute('data-v75-ov');
      var on = v === 'all' ? (!d && !FOC.mode) : v.indexOf('d:') === 0 ? d === v.slice(2) : FOC.mode === v.slice(2);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function setDist(d) {
    var fd = $('fd');
    if (!fd) return;
    if (fd.value !== d) {
      fd.value = d; /* v71 的分段控制會跟著同步 */
      fd.dispatchEvent(new Event('change', { bubbles: true })); /* 觸發原本 #fd 的行為（拜票點、清單、分享網址 save） */
    }
    fitKeys(d ? Object.keys(byKey()).filter(function (k) { return k.split('|')[0] === d; }) : null);
    syncOv();
  }
  function ovAct(v) {
    var d = $('fd') ? $('fd').value : '';
    if (v === 'all') { if (FOC.mode) setFocus('', { fit: false }); setDist(''); }
    else if (v.indexOf('d:') === 0) setDist(d === v.slice(2) ? '' : v.slice(2));
    else if (v.indexOf('f:') === 0) { var m = v.slice(2); if (FOC.mode === m) { setFocus(''); fitKeys(null); } else setFocus(m); }
    if (isMob()) ovOpen(false);
  }
  function ovOpen(on) {
    var b = $('v75-ovb'), c = $('v75-ovc');
    if (!b || !c) return;
    c.hidden = !on;
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    $('v75-ovm').classList.toggle('open', on);
  }

  /* ---------- 面板 DOM ---------- */
  function panelInit() {
    var P = $('panel');
    if (!P || $('v75-fo')) return;
    var hd = P.querySelector('h3');
    var row = hd && hd.parentNode;
    if (!row) return;
    row.insertAdjacentHTML('afterend',
      '<div class="sec v75-ov" id="v75-ov" role="region" aria-label="本選區得票總覽"></div>' +
      '<div class="sec v75-fo" id="v75-fo" role="region" aria-label="經營焦點"></div>');
    /* 手機：搜尋框下方的「總覽」膠囊（預設收合） */
    document.body.insertAdjacentHTML('beforeend',
      '<div id="v75-ovm"><button type="button" id="v75-ovb" class="glass" aria-expanded="false" aria-controls="v75-ovc">' +
      '<i class="ico i-list" aria-hidden="true"></i><span>總覽</span><small class="v77-ovs"><span class="v77-ovk">得票率 </span><span id="v75-ovs"></span></small><i class="ico i-chev" aria-hidden="true"></i></button>' +
      '<div id="v75-ovc" class="glass" role="region" aria-label="本選區得票總覽" hidden></div></div>');
    $('v75-ovb').addEventListener('click', function () { ovOpen($('v75-ovc').hidden); });
    /* 底部卡打開時收起總覽，不擋 #sheet 與 ✕ */
    var sh = $('sheet');
    if (sh) new MutationObserver(function () { if (sh.classList.contains('on')) ovOpen(false); }).observe(sh, { attributes: true, attributeFilter: ['class'] });
    renderOv();
    renderFocus();
    if ($('fd')) $('fd').addEventListener('change', syncOv);
  }
  document.addEventListener('click', function (e) {
    var t = e.target, el;
    if (!t.closest) return;
    if ((el = t.closest('[data-v75-fo]'))) {
      var m = el.getAttribute('data-v75-fo'), kb = document.activeElement === el;
      if (m !== FOC.mode) setFocus(m);
      var nb = kb && document.querySelector('.v75-fseg [data-v75-fo="' + m + '"]');
      if (nb) nb.focus({ preventScroll: true });
      return;
    }
    if ((el = t.closest('[data-v75-li]'))) { goLi(el.getAttribute('data-v75-li')); return; }
    if ((el = t.closest('[data-v75-ov]'))) { ovAct(el.getAttribute('data-v75-ov')); return; }
    if ((el = t.closest('#v75-cpi'))) { copyInternal(); return; }
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!t.closest) return;
    if ((e.key === 'Enter' || e.key === ' ') && t.hasAttribute && t.hasAttribute('data-v75-li')) { e.preventDefault(); goLi(t.getAttribute('data-v75-li')); return; }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && t.closest('.v75-fseg')) {
      var bs = Array.prototype.slice.call(t.closest('.v75-fseg').querySelectorAll('button'));
      var i = bs.indexOf(t.closest('button'));
      var n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length];
      if (n) { e.preventDefault(); setFocus(n.getAttribute('data-v75-fo')); var f = document.querySelector('.v75-fseg [data-v75-fo="' + n.getAttribute('data-v75-fo') + '"]'); if (f) f.focus(); }
    }
    if (e.key === 'Escape' && $('v75-ovc') && !$('v75-ovc').hidden) ovOpen(false);
  });

  /* ---------- F：內部視角（staff=1） ---------- */
  function cvD() { var V4 = window.__v74; return V4 && V4.cv && V4.cv.ok ? V4.cv : null; }
  function selfName(C) { return (window.__v74 && window.__v74.SELF_LABEL) || C.cands[C.self].name; }
  var PAL = {
    '中國國民黨': ['#1e3a8a', '#2563eb', '#60a5fa', '#4f46e5', '#93c5fd', '#818cf8', '#1d4ed8'],
    '民主進步黨': ['#22c55e', '#86efac', '#15803d', '#065f46'],
    '社會民主黨': ['#e0457b', '#f9a8d4'],
    '台灣民眾黨': ['#22b8c4', '#67e8f9']
  };
  var PCOL = { '中國國民黨': '#1f5fbf', '民主進步黨': '#1b9a4b', '台灣民眾黨': '#22b8c4', '社會民主黨': '#e0457b' };
  var CCOL = null;
  function candCol(i) {
    var C = cvD();
    if (!C) return '#9aa0a6';
    if (!CCOL) {
      var used = {};
      CCOL = C.cands.map(function (c) {
        var p = PAL[c.party] || ['#94a3b8', '#cbd5e1'], k = used[c.party] || 0;
        used[c.party] = k + 1;
        return p[k % p.length];
      });
    }
    return CCOL[i];
  }
  /* 本里名次：2026 以 13 人排；2022 以當年有本選區票數者排（null＝2022 未參選，不計）。同票並列取較前名次 */
  function liRank(k) {
    var C = cvD(), row = C && C.rows[k];
    if (!row) return null;
    var me = C.self, mx = -1;
    row.forEach(function (x) { if (x[0] > mx) mx = x[0]; });
    var top = [];
    row.forEach(function (x, i) { if (x[0] === mx) top.push(i); });
    var r26 = 1 + row.filter(function (x) { return x[0] > row[me][0]; }).length;
    var has22 = [], excl = [];
    row.forEach(function (x, i) { (x[1] == null ? excl : has22).push(i); });
    var r22 = row[me][1] == null ? null : 1 + has22.filter(function (i) { return row[i][1] > row[me][1]; }).length;
    return { row: row, me: me, top: top, mx: mx, r26: r26, n26: row.length, r22: r22, n22: has22.length, excl: excl };
  }
  var BINS = [[1, 3], [4, 6], [7, 9], [10, 11], [12, 13]];
  function binOf(r) { for (var i = 0; i < BINS.length; i++) if (r <= BINS[i][1]) return i; return BINS.length - 1; }
  function binCols() {
    var M = window.__swv && window.__swv.meta;
    return M ? M.shareRamp.colors.slice().reverse() : ['#54278f', '#756bb1', '#9e9ac8', '#cbc9e2', '#f2f0f7'];
  }
  function staffFill(p, mode) {
    if (!STAFF || !p) return null;
    var o = cvD() && liRank(key(p));
    if (!o) return null;
    if (mode === 'rk1') return candCol(o.top[0]);
    if (mode === 'rkme') return binCols()[binOf(o.r26)];
    return null;
  }
  var SWK = function (c) { return '<i class="v75-sw" style="background:' + c + '" aria-hidden="true"></i>'; };
  function staffLegend(mode, lg, title, tip) {
    if (!STAFF || (mode !== 'rk1' && mode !== 'rkme')) return false;
    var C = cvD();
    lg.classList.add('swv-lg');
    if (tip) tip.textContent = '里心標籤：ABC（可切換舊名單／2022／2026 得票率 ABC）。';
    if (!C) {
      if (title) title.textContent = mode === 'rk1' ? '本里第一名（議員）' : '本里名次';
      lg.innerHTML = '<div class="v74-lgn">' + (window.__v74 && window.__v74.cv && window.__v74.cv.ready ? '議員資料載入失敗' : '議員資料載入中…') + '</div>';
      return true;
    }
    var K = Object.keys(C.rows);
    if (mode === 'rk1') {
      var cnt = C.cands.map(function () { return 0; }), tie = 0;
      K.forEach(function (k) { var o = liRank(k); if (!o) return; cnt[o.top[0]]++; if (o.top.length > 1) tie++; });
      var idx = C.cands.map(function (_, i) { return i; }).sort(function (a, b) { return cnt[b] - cnt[a] || a - b; });
      var has = idx.filter(function (i) { return cnt[i] > 0; }), zero = idx.filter(function (i) { return !cnt[i]; });
      var nm = function (i) { return C.cands[i].self ? selfName(C) : C.cands[i].name; };
      if (title) title.textContent = '本里第一名（議員，2026）';
      lg.innerHTML = '<div class="v75-slg">' + has.map(function (i) {
        return '<span>' + SWK(candCol(i)) + esc(nm(i)) + '<small>' + esc(C.cands[i].party) + '</small><b>' + cnt[i] + ' 里</b></span>';
      }).join('') + '</div>' +
        (zero.length ? '<div class="v75-slg0">0 里：' + zero.map(function (i) { return esc(nm(i)); }).join('、') + '</div>' : '') +
        '<div class="v75-slgn">依 2026 本里得票數最高的當選議員著色（政黨色系：國民黨藍、民進黨綠、社民黨粉、民眾黨青）' + (tie ? '；並列 ' + tie + ' 里取 2026 全選區得票較多者' : '') + '。內部視角。</div>';
    } else {
      var bc = [0, 0, 0, 0, 0], cols = binCols();
      K.forEach(function (k) { var o = liRank(k); if (o) bc[binOf(o.r26)]++; });
      if (title) title.textContent = selfName(C) + '本里名次（2026，' + C.cands.length + ' 人中）';
      lg.innerHTML = '<div class="v75-slg">' + BINS.map(function (b, i) {
        return '<span>' + SWK(cols[i]) + '第 ' + b[0] + '–' + b[1] + ' 名<b>' + bc[i] + ' 里</b></span>';
      }).join('') + '</div>' +
        '<div class="v75-slgn">第 1 名＝本里 2026 得票數最多；同票取較前名次。2022 名次與名次變化見點里彈窗。內部視角。</div>';
    }
    return true;
  }
  function rankCard(p) {
    if (!STAFF || !p) return '';
    var hd = '<div class="v75-rk-h"><span class="v75-sb">內部</span>本里名次（內部）</div>';
    var V4 = window.__v74, C = cvD();
    if (!C) return '<div class="v75-rk" role="group" aria-label="本里名次（內部）">' + hd + '<div class="v75-rk-msg">' + (V4 && V4.cv && V4.cv.ready ? '議員資料載入失敗' : '議員資料載入中…') + '</div></div>';
    var k = key(p), o = liRank(k), R = window.__swv && window.__swv.rows && window.__swv.rows[k];
    if (!o || !R) return '<div class="v75-rk" role="group" aria-label="本里名次（內部）">' + hd + '<div class="v75-rk-msg">無本里議員資料</div></div>';
    var nm = function (i) { return C.cands[i].self ? selfName(C) : C.cands[i].name; };
    var tops = o.top.map(function (i) {
      var c = C.cands[i];
      return '<b><i class="v74-dot" style="background:' + (PCOL[c.party] || '#94a3b8') + '" aria-hidden="true"></i>' + esc(nm(i)) + '</b><small>' + esc(c.party) + '</small>' +
        '<span class="v75-rk-n">' + fmtN(o.mx) + ' 票・' + f2(R.e26 ? o.mx / R.e26 * 100 : 0) + '%</span>';
    }).join('<br>');
    var me = o.row[o.me], sn = selfName(C);
    var chg = '';
    if (o.r22 != null) {
      var d = o.r22 - o.r26; /* 正＝名次往前 */
      chg = d > 0 ? '<span class="up">↑ 進步 ' + d + ' 名</span>' : d < 0 ? '<span class="dn">↓ 退後 ' + (-d) + ' 名</span>' : '<span class="fl">＝ 名次不變</span>';
    }
    var exN = o.excl.map(nm).join('、');
    return '<div class="v75-rk" role="group" aria-label="本里名次（內部）">' + hd +
      '<div class="v75-rk-r"><span class="k">本里第一名' + (o.top.length > 1 ? '（並列）' : '') + '</span><span class="v">' + tops + '</span></div>' +
      '<div class="v75-rk-r v75-rk-me"><span class="k">' + esc(sn) + ' 2026</span><span class="v"><b>第 ' + o.r26 + ' 名</b><small>／' + o.n26 + ' 人</small><span class="v75-rk-n">' + fmtN(me[0]) + ' 票・' + f2(R.e26 ? me[0] / R.e26 * 100 : 0) + '%</span></span></div>' +
      '<div class="v75-rk-r v75-rk-me"><span class="k">' + esc(sn) + ' 2022</span><span class="v">' + (o.r22 == null ? '2022 無票數' : '<b>第 ' + o.r22 + ' 名</b><small>／' + o.n22 + ' 人</small><span class="v75-rk-n">' + fmtN(me[1]) + ' 票・' + f2(R.e22 ? me[1] / R.e22 * 100 : 0) + '%</span>') + '</span></div>' +
      (chg ? '<div class="v75-rk-r"><span class="k">名次變化</span><span class="v">' + chg + '</span></div>' : '') +
      '<div class="v75-rk-note">2026 名次以 ' + o.n26 + ' 位當選議員本里得票排序；2022 名次以其中 2022 有本選區票數的 ' + o.n22 + ' 人排序' + (exN ? '（' + esc(exN) + ' 2022 未參選，不計）' : '') + '，兩屆比較基準人數不同。同票取較前名次。</div></div>';
  }

  /* 內部徽章、複製內部連結 */
  function staffInit() {
    if (!STAFF) return;
    document.body.classList.add('v75-staff');
    var P = $('panel'), hd = P && P.querySelector('h3'), row = hd && hd.parentNode;
    if (row && !$('v75-sbar')) row.insertAdjacentHTML('afterend',
      '<div id="v75-sbar"><span class="v75-sb"><i class="ico i-warn" aria-hidden="true"></i>內部視角</span>' +
      '<button type="button" id="v75-cpi" title="複製帶 staff=1 的內部連結">複製內部連結</button></div>');
    var gs = $('gs');
    if (gs && !gs.querySelector('.v75-sb')) gs.insertAdjacentHTML('beforeend', '<span class="v75-sb sm">內部視角</span>');
    if (!$('v75-sfx')) document.body.insertAdjacentHTML('beforeend', '<div id="v75-sfx" class="v75-sb" role="note">內部視角</div>');
  }

  /* ---------- 分享：預設公開連結（不含 staff），內部連結另外複製 ---------- */
  function toast(t) {
    var el = $('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'glass'; document.body.appendChild(el); }
    el.setAttribute('role', 'status');
    el.textContent = t;
    el.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }
  var origShare = null;
  function shareURL(internal) {
    var u = new URL(origShare ? origShare() : location.href, location.href);
    /* index.html 的 enc() 只寫 v／t／b／fd／fb／L／c／z／o；fab（v61）、fcl（v74）原本只進網址列，這裡從網址列補上 */
    var cur = new URLSearchParams(location.search);
    ['fab', 'fcl'].forEach(function (k) { var v = cur.get(k); if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); });
    if (FOC.mode) u.searchParams.set('focus', FOC.mode); else u.searchParams.delete('focus');
    if (internal && STAFF) u.searchParams.set('staff', '1');
    else {
      u.searchParams.delete('staff');
      var fb = u.searchParams.get('fb');
      if (fb === 'rk1' || fb === 'rkme' || fb === 'visit') u.searchParams.set('fb', 'sw26'); /* 公開連結不帶內部底色（v76：含 visit 多久沒拜訪） */
    }
    return u.toString();
  }
  function copyText(u, msg) {
    var fail = function () { try { prompt('複製這個連結：', u); } catch (e) {} };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { toast(msg); }, fail);
    else fail();
  }
  function copyInternal() { if (STAFF) copyText(shareURL(true), '已複製內部連結（含內部視角，勿外流）'); }
  function shareInit() {
    if (typeof window.__shareURL !== 'function' || window.__shareURL.__v75) return;
    origShare = window.__shareURL;
    window.__shareURL = function () { return shareURL(false); };
    window.__shareURL.__v75 = 1;
    var b = $('bsh');
    if (!b) return;
    var msg = STAFF ? '已複製公開連結（不含內部視角）' : '已複製目前畫面連結';
    b.onclick = function () {
      var u = shareURL(false);
      if (navigator.share && matchMedia('(max-width:700px)').matches) {
        navigator.share({ title: '互動地圖', url: u }).then(function () { if (STAFF) toast('已分享公開連結（不含內部視角）'); }, function () { copyText(u, msg); });
        return;
      }
      copyText(u, msg);
    };
    if (STAFF) { b.title = '分享目前畫面（公開連結，不含內部視角）'; b.setAttribute('aria-label', b.title); }
  }
  /* 網址列：staff 模式保留 staff=1（重整後仍是內部）；focus 有選才寫。v61（fab）、v74（fcl）的包裝會疊在這層外面 */
  (function hookURL() {
    if (history.replaceState.__v75) return;
    var orig = history.replaceState.bind(history);
    var f = function (s, t, u) {
      try {
        if (typeof u === 'string') {
          var url = new URL(u, location.href);
          var fm = FOC.applied ? FOC.mode : INIT_FOCUS;
          if (fm) url.searchParams.set('focus', fm); else url.searchParams.delete('focus');
          if (STAFF) url.searchParams.set('staff', '1'); else url.searchParams.delete('staff');
          /* v76：非內部視角時，網址列不保留內部底色（rk1／rkme／visit），退回公開預設 sw26 */
          var ufb = url.searchParams.get('fb');
          if (!STAFF && (ufb === 'rk1' || ufb === 'rkme' || ufb === 'visit')) url.searchParams.set('fb', 'sw26');
          u = url.pathname + url.search + url.hash;
        }
      } catch (e) {}
      return orig(s, t, u);
    };
    f.__v75 = 1;
    history.replaceState = f;
  })();

  /* ---------- 問地圖：高票但掉票／低基期暴漲 ---------- */
  function askFocus(q, A) {
    /* 「高票」只在跟「掉」連用時算（避免「哪個里最高票」被吃掉） */
    var m = /高票(但|卻|又)?掉|固樁/.test(q) ? 'drop' : /暴漲|崛起|成長最多|長最多/.test(q) ? 'surge' : '';
    if (!m) return null;
    if (m === 'surge' && !/暴漲|崛起/.test(q) && /票數|幾票|多少票/.test(q)) return null; /* 「得票數成長最多」交回原本的排序問句 */
    var F = lists();
    if (!F) return [A.info(window.__swv && window.__swv.ready ? '得票資料載入失敗（離線或檔案有問題），暫時無法回答得票問題' : '得票資料還在載入，請稍候再問一次')];
    var dist = (q.match(/大安|文山/) || [])[0] || '';
    var ks = F[m].filter(function (k) { return !dist || k.split('|')[0] === dist; });
    var out = [A.info(FO_NAME[m] + '（' + FO_SUB[m] + '）' + (dist ? dist + '區 ' : '') + ks.length + ' 里', foRule(m).replace(/^規則：/, '') + '・點一列可飛到該里')];
    out.push({ t: '焦點', n: '在地圖上標出這 ' + F[m].length + ' 里', s: '描邊標出、其他里淡化（面板「經營焦點」）', keep: true, cls: 'ask', fn: function () { setFocus(m); } });
    return out.concat(ks.map(function (k, i) { var h = A.liHit(byKey()[k], liLine(k)); h.n = (i + 1) + '. ' + h.n; return h; }));
  }

  /* ---------- 得票資料到了：焦點樣式包裝、總覽、還原 focus= ---------- */
  function onVotes() {
    var S = window.__swv;
    if (!S || !S.ready || onVotes.done) return;
    onVotes.done = 1;
    wrapStyle(S.fill);
    wrapStyle(window.abc); /* v61 refreshAbcStyle 之後會再包一層在外面，只改填色，焦點的淡化／描邊仍在 */
    /* 切換里底色（v61 base 會 bringToBack 整個圖層）後，把焦點里再拉到最上層，描邊不被鄰里蓋住 */
    if (typeof window.base === 'function' && !window.base.__v75) {
      var ob = window.base;
      window.base = function () { var r = ob.apply(this, arguments); front(); return r; };
      Object.keys(ob).forEach(function (k) { window.base[k] = ob[k]; });
      window.base.__v75 = 1;
    }
    renderOv();
    renderFocus();
    if (lists() && INIT_FOCUS) setFocus(INIT_FOCUS, { fit: !INIT_VIEW, save: false });
    else if (lists()) FOC.applied = true;
  }
  /* 內部視角：議員資料到了重畫 rk1／rkme 底色與圖例 */
  function staffRepaint(n) {
    if (!STAFF) return;
    var V4 = window.__v74;
    if (!V4 || !V4.cv || !V4.cv.ready || !window.__swv || !window.__swv.fill) {
      if (n > 0) setTimeout(function () { staffRepaint(n - 1); }, 300);
      return;
    }
    var fb = $('fb');
    if (fb && (fb.value === 'rk1' || fb.value === 'rkme') && typeof window.base === 'function') window.base(fb.value);
  }

  /* ---------- 啟動 ---------- */
  window.__v75 = {
    chiefCard: chiefCard, chief: find, isNew: isNew, NEW: Object.keys(NEW),
    STAFF: STAFF, staffFill: staffFill, staffLegend: staffLegend, rankCard: rankCard,
    lists: lists, agg: agg, setFocus: setFocus, focus: function () { return FOC.mode; }, shareURL: shareURL,
    /* v76：共用格式與數字（列印簡報、拜訪紀錄提示用），不另寫公式 */
    ovNums: ovNums, foRule: foRule, fmtD: fmtD, f2: f2, fmtN: fmtN, vTxt: vTxt, toast: toast
  };

  function rebind() {
    /* 若得票圖層在 v75.js 載入前就綁好彈窗，重新產生一次（讓已綁定的點里彈窗也有里長聯絡卡） */
    var F = window.__swv && window.__swv.fill;
    if (!F || typeof window.__swvRebind !== 'function' || rebind.done) return;
    var need = false;
    F.eachLayer(function (l) {
      var p = !need && l.getPopup && l.getPopup();
      if (p && String(p.getContent()).indexOf('v75-chief') < 0) need = true;
    });
    rebind.done = 1;
    if (need) try { window.__swvRebind(); } catch (e) { console.warn('v75 rebind', e); }
  }
  function go() {
    if (!window.map || !window.corners || !window.V || !$('fcv')) return setTimeout(go, 200);
    cvInit();
    baseInit();
    if (!wrapAsk()) (function retry(n) { if (!wrapAsk() && n > 0) setTimeout(function () { retry(n - 1); }, 300); })(20);
    rebind();
    addEventListener('swv-ready', rebind);
    /* 第 2 步 */
    panelInit();
    staffInit();
    shareInit();
    if (window.__swv && window.__swv.ready) onVotes();
    addEventListener('swv-ready', onVotes);
    staffRepaint(200);
    /* G：拜票點編輯器改在面板 details 裡開；手機先收起面板，編輯器才不會被擋住 */
    (function bp(n) {
      var b = $('bpoi');
      if (!b) { if (n > 0) setTimeout(function () { bp(n - 1); }, 300); return; }
      b.addEventListener('click', function () { if (isMob() && $('panel')) $('panel').classList.add('collapsed'); });
    })(30);
    /* v31-55 的自訂拜票點圖層可能比這裡晚建立：再對齊一次（不寫 localStorage） */
    if (!window.__poi) setTimeout(function () { poiSync($('fcv').checked, false); }, 1500);
  }
  go();
})();

/* v75：手機點里後，地圖把點到的位置移到底部卡上方可見區（v74 以前會被 autoPan 推到底部卡後面） */
(function () {
  /* 手機：彈窗內容會搬到底部卡，Leaflet 的 autoPan 只會把地圖推歪；改由下方 popupopen 自己移 */
  if (window.L && L.Popup && !L.Popup.prototype.__v75pan) {
    var adj = L.Popup.prototype._adjustPan;
    L.Popup.prototype._adjustPan = function () { if (innerWidth <= 700) return; return adj.apply(this, arguments); };
    L.Popup.prototype.__v75pan = 1;
  }
  function go() {
    var m = window.__map;
    if (!m || typeof m.on !== 'function') return setTimeout(go, 200);
    m.on('popupopen', function (e) {
      if (innerWidth > 700 || !e || !e.popup) return;
      var ll = e.popup.getLatLng && e.popup.getLatLng();
      if (!ll) return;
      setTimeout(function () {
        var sh = document.getElementById('sheet');
        if (!sh || !sh.classList.contains('on')) return;
        m.stop();
        var top = innerHeight - sh.offsetHeight, mr = m.getContainer().getBoundingClientRect();
        var visTop = 130, visBot = Math.max(visTop + 60, top - mr.top - 20);
        var pt = m.latLngToContainerPoint(ll), ty = (visTop + visBot) / 2, tx = mr.width / 2;
        if (pt.y > visTop && pt.y < visBot && pt.x > 20 && pt.x < mr.width - 70) return;
        m.panBy([pt.x - tx, pt.y - ty], { animate: !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) });
      }, 120);
    });
  }
  go();
})();

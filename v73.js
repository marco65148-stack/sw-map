/* v73：點里彈窗的 2022 → 2026 曲線圖（樣式在 v73.css）。只產生 SVG 字串，不改任何資料、公式、色階 breaks。
   1) 曲線圖 1「得票數｜得票率」：左右兩個小面板（各自一把 Y 軸，不做雙軸），
      只有 2022、2026 兩個真實節點，中間用平滑三次貝茲曲線連起來（純質感，不放任何中間年份或假資料點）。
      得票率面板加真實基準線：該里所屬行政區平均（虛線）＋全選區平均（點線）。
   2) 曲線圖 2「投票率」：同樣兩個節點＋行政區平均投票率虛線。
   基準一律用真實加總算：範圍得票率＝範圍總得票÷範圍總有效票；範圍投票率＝範圍總投票數÷範圍總選舉人數（不是各里百分比再平均）。
   Y 軸：得票數、得票率從 0 起算（上緣取整齊刻度）；投票率用資料範圍上下各留 2.5 個百分點、取 5 的倍數、跨度至少 10 個百分點
   （不固定 0–100，也不把小幅變化放大成暴漲）。兩端都標刻度值。
   數字格式同 v61-votes.js：得票率／投票率四捨五入到兩位小數；票數千分位。升降顏色同現行（升紅、降綠，見 v71.css --k-up／--k-dn）。
   進場動畫（描線、面積展開、節點點亮，約 500ms）全部在 CSS；prefers-reduced-motion 時 CSS 直接顯示最終曲線，數字一律是最終值（不做遞增）。
   手機會把彈窗 HTML 複製到底部卡 #sbody，所以這裡只輸出字串、不依賴 DOM 參照。沒有任何連外、沒有 3D。 */
(function () {
  'use strict';

  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtPct(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function tickTxt(v) { return String(Math.round(v * 100) / 100); }
  function dirOf(a, b) { return b > a ? 'up' : b < a ? 'down' : 'flat'; }
  function arrow(d) { return d === 'up' ? '↑' : d === 'down' ? '↓' : '＝'; }
  /* 百分點升降：與彈窗 shareDeltaText 同規則（最多兩位小數；四捨五入後不到 0.01 寫 <0.01） */
  function ppTxt(delta) {
    var abs = Math.abs(delta), r = Math.abs(Math.round(delta * 100) / 100);
    if (delta === 0) return fmtPct(0);
    if (r < 0.01) return '&lt;0.01';
    return (delta < 0 ? '−' : '+') + fmtPct(abs);
  }

  /* ---------- 範圍基準（真實加總，只算一次） ---------- */
  var AGG = null;
  function agg() {
    var S = window.__swv;
    if (AGG || !S || !S.rows) return AGG;
    var A = {};
    Object.keys(S.rows).forEach(function (k) {
      var r = S.rows[k], d = k.split('|')[0];
      [d, '*'].forEach(function (g) {
        var a = A[g] || (A[g] = { n: 0, v22: 0, e22: 0, v26: 0, e26: 0, c22: 0, el22: 0, c26: 0, el26: 0 });
        a.n++;
        a.v22 += r.v22; a.e22 += r.e22; a.v26 += r.v26; a.e26 += r.e26;
        a.c22 += r.c22; a.el22 += r.el22; a.c26 += r.c26; a.el26 += r.el26;
      });
    });
    Object.keys(A).forEach(function (g) {
      var a = A[g];
      a.s22 = a.e22 ? a.v22 / a.e22 * 100 : 0;
      a.s26 = a.e26 ? a.v26 / a.e26 * 100 : 0;
      a.t22 = a.el22 ? a.c22 / a.el22 * 100 : 0;
      a.t26 = a.el26 ? a.c26 / a.el26 * 100 : 0;
    });
    AGG = A;
    return AGG;
  }

  /* 上緣整齊刻度（得票數、得票率用，從 0 起算） */
  function niceUp(x) {
    if (!(x > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < m.length; i++) if (m[i] * p >= x - 1e-9) return m[i] * p;
    return 10 * p;
  }

  var uid = 0;
  function n2(v) { return (Math.round(v * 100) / 100).toString(); }

  /* 一個面板：o = { x, w, h, lo, hi, a, b, la, lb, title, base:[{c, a, b}], gid } */
  function panel(o) {
    var L = 26, R = 6, T = 22, B = 16;
    var x0 = o.x + L + 12, x1 = o.x + o.w - R - 14, yb = o.h - B, ph = yb - T;
    var y = function (v) { return T + (1 - (v - o.lo) / (o.hi - o.lo)) * ph; };
    var ya = y(o.a), yB = y(o.b), dx = x1 - x0;
    var s = '';
    /* 微網格：三條水平刻度線＋兩條年份垂直導線（只有 2022、2026） */
    [o.lo, (o.lo + o.hi) / 2, o.hi].forEach(function (t, i) {
      var yy = n2(y(t));
      s += '<line class="gd' + (i === 0 ? ' z' : '') + '" x1="' + (o.x + L) + '" x2="' + (o.x + o.w - R) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="tl" x="' + (o.x + L - 4) + '" y="' + n2(y(t) + 2.6) + '">' + tickTxt(t) + '</text>';
    });
    s += '<line class="gx" x1="' + x0 + '" x2="' + x0 + '" y1="' + T + '" y2="' + yb + '"/>' +
      '<line class="gx" x1="' + x1 + '" x2="' + x1 + '" y1="' + T + '" y2="' + yb + '"/>' +
      '<text class="yr" x="' + x0 + '" y="' + (o.h - 4) + '">2022</text><text class="yr" x="' + x1 + '" y="' + (o.h - 4) + '">2026</text>';
    s += '<text class="ti" x="' + (o.x + 2) + '" y="10">' + o.title + '</text>';
    /* 基準線（真實兩年值，直線連接，同樣只有兩個端點） */
    (o.base || []).forEach(function (b) {
      s += '<g class="bl ' + b.c + '"><line x1="' + x0 + '" x2="' + x1 + '" y1="' + n2(y(b.a)) + '" y2="' + n2(y(b.b)) + '"/>' +
        '<circle cx="' + x0 + '" cy="' + n2(y(b.a)) + '" r="1.5"/><circle cx="' + x1 + '" cy="' + n2(y(b.b)) + '" r="1.5"/></g>';
    });
    /* 本里曲線：兩個真實節點之間的平滑三次貝茲（控制點水平，端點切線平），下方漸層面積 */
    var cd = 'M' + x0 + ' ' + n2(ya) + 'C' + n2(x0 + dx * 0.5) + ' ' + n2(ya) + ' ' + n2(x1 - dx * 0.5) + ' ' + n2(yB) + ' ' + x1 + ' ' + n2(yB);
    s += '<path class="ar" d="' + cd + 'L' + x1 + ' ' + yb + 'L' + x0 + ' ' + yb + 'Z" fill="url(#' + o.gid + ')"/>' +
      '<path class="ln" d="' + cd + '" pathLength="100"/>' +
      '<circle class="nd n22" cx="' + x0 + '" cy="' + n2(ya) + '" r="3.2"/>' +
      '<circle class="hl" cx="' + x1 + '" cy="' + n2(yB) + '" r="6.5"/>' +
      '<circle class="nd n26" cx="' + x1 + '" cy="' + n2(yB) + '" r="3.6"/>';
    /* 數字標籤：較高的節點標在上方、較低的標在下方（下方放不下就改上方），2022 靠左對齊、2026 靠右對齊 */
    var place = function (yy, other) {
      if (yy > other + 0.5 && yy + 13 <= yb + 4) return yy + 13;
      return yy - 7;
    };
    s += '<text class="vl v22" x="' + (x0 - 4) + '" y="' + n2(place(ya, yB)) + '">' + o.la + '</text>' +
      '<text class="vl v26" x="' + (x1 + 4) + '" y="' + n2(place(yB, ya)) + '">' + o.lb + '</text>';
    return s;
  }

  function defs(gid) {
    return '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient></defs>';
  }
  function key(c, txt) { return '<span class="k"><i class="' + c + '" aria-hidden="true"></i>' + txt + '</span>'; }
  function upDn(d, txt) { return '<tspan class="dl ' + d + '">' + arrow(d) + ' ' + txt + '</tspan>'; }

  /* 曲線圖 1：得票數｜得票率 */
  function voteChart(row, dname) {
    var A = agg(), D = A && A[dname], W = A && A['*'];
    var id = 'v73g' + (++uid), id2 = 'v73g' + (++uid);
    var dv = dirOf(row.v22, row.v26), ds = dirOf(row.s22, row.s26);
    var vHi = niceUp(Math.max(row.v22, row.v26) * 1.18);
    var sVals = [row.s22, row.s26];
    if (D) sVals.push(D.s22, D.s26);
    if (W) sVals.push(W.s22, W.s26);
    var sHi = niceUp(Math.max.apply(null, sVals) * 1.18);
    var base = [];
    if (D) base.push({ c: 'd', a: D.s22, b: D.s26 });
    if (W) base.push({ c: 'a', a: W.s22, b: W.s26 });
    var dvTxt = (row.v26 - row.v22 > 0 ? '+' : row.v26 - row.v22 < 0 ? '−' : '') + fmtN(Math.abs(row.v26 - row.v22)) + ' 票';
    var svg = '<svg class="v73-svg" viewBox="0 0 288 112" role="img" aria-label="得票數 2022：' + fmtN(row.v22) + ' 票 → 2026：' + fmtN(row.v26) +
      ' 票；得票率 2022：' + fmtPct(row.s22) + '% → 2026：' + fmtPct(row.s26) + '%' +
      (D ? '；' + dname + '區平均得票率 ' + fmtPct(D.s22) + '% → ' + fmtPct(D.s26) + '%' : '') +
      (W ? '；全選區平均得票率 ' + fmtPct(W.s22) + '% → ' + fmtPct(W.s26) + '%' : '') + '">' +
      defs(id) + defs(id2) +
      panel({ x: 0, w: 136, h: 112, lo: 0, hi: vHi, a: row.v22, b: row.v26, la: fmtN(row.v22), lb: fmtN(row.v26),
        title: '得票數 ' + upDn(dv, dvTxt), gid: id }) +
      '<line class="sp" x1="144" x2="144" y1="4" y2="108"/>' +
      panel({ x: 152, w: 136, h: 112, lo: 0, hi: sHi, a: row.s22, b: row.s26, la: fmtPct(row.s22) + '%', lb: fmtPct(row.s26) + '%',
        title: '得票率 ' + upDn(ds, ppTxt(row.ds) + ' 百分點'), base: base, gid: id2 }) +
      '</svg>';
    var lg = '<div class="v73-lg">' + key('li', '本里') +
      (D ? key('d', dname + '區平均 ' + fmtPct(D.s22) + '% → ' + fmtPct(D.s26) + '%') : '') +
      (W ? key('a', '全選區平均 ' + fmtPct(W.s22) + '% → ' + fmtPct(W.s26) + '%') : '') +
      '</div>';
    return '<figure class="v73-c v73-vote ' + ds + '" data-d="' + dname + '">' + svg + lg + '</figure>';
  }

  /* 曲線圖 2：投票率 */
  function turnChart(row, dname) {
    var A = agg(), D = A && A[dname];
    var id = 'v73g' + (++uid);
    var dt = dirOf(row.t22, row.t26);
    var vals = [row.t22, row.t26];
    if (D) vals.push(D.t22, D.t26);
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    var lo = Math.max(0, Math.floor((mn - 2.5) / 5) * 5), hi = Math.min(100, Math.ceil((mx + 2.5) / 5) * 5);
    if (hi - lo < 10) { if (lo >= 5) lo -= 5; else hi += 5; }
    var svg = '<svg class="v73-svg" viewBox="0 0 288 96" role="img" aria-label="投票率 2022：' + fmtPct(row.t22) + '% → 2026：' + fmtPct(row.t26) + '%' +
      (D ? '；' + dname + '區平均投票率 ' + fmtPct(D.t22) + '% → ' + fmtPct(D.t26) + '%' : '') + '">' + defs(id) +
      panel({ x: 0, w: 288, h: 96, lo: lo, hi: hi, a: row.t22, b: row.t26, la: fmtPct(row.t22) + '%', lb: fmtPct(row.t26) + '%',
        title: '投票率 ' + upDn(dt, ppTxt(row.t26 - row.t22) + ' 百分點'), base: D ? [{ c: 'd', a: D.t22, b: D.t26 }] : [], gid: id }) +
      '</svg>';
    var lg = '<div class="v73-lg">' + key('li', '本里') +
      (D ? key('d', dname + '區平均 ' + fmtPct(D.t22) + '% → ' + fmtPct(D.t26) + '%') : '') +
      '<span class="k ax">Y 軸 ' + lo + '–' + hi + '%</span></div>';
    return '<figure class="v73-c v73-turn ' + dt + '">' + svg + lg + '</figure>';
  }

  /* v61-votes.js 的 swSection 會呼叫這個；回傳 { vote, turn } 兩段 HTML 字串 */
  function charts(row, p) {
    if (!row || !p) return { vote: '', turn: '' };
    return { vote: voteChart(row, p.d), turn: turnChart(row, p.d) };
  }
  window.__v73 = { charts: charts, agg: agg };

  /* 若 sw-votes.json 比本檔先載完、彈窗已綁好（沒有曲線圖），重綁一次彈窗內容 */
  if (window.__swv && window.__swv.fill && typeof window.__swvRebind === 'function') window.__swvRebind();
})();

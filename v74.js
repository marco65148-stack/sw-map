/* self:true 那位的顯示名稱（改這裡即可改）。2026-12-02 指示：議員票數卡與議員下拉用本名「陳聖文」；地圖其他地方仍不顯示。 */
var SELF_LABEL = "陳聖文";

/* v74：點里彈窗「當選議員票數（2022 → 2026）」卡＋里底色「依單一當選議員」（樣式在 v74.css）。
   資料：council-votes.json（13 位 2026 當選議員各里票數，對照 2022；null＝2022 未參選本選區＝「新進」）。
   得票率＝該議員在範圍內得票÷範圍有效票；有效票一律取 sw-votes.json 同 key 的 e22／e26（行政區／全選區＝96 里真實加總，不是各里百分比平均）。
   1) window.__v74.section(p)：v61-votes.js 的 swSection 尾端呼叫，回傳卡片 HTML 字串（列表｜曲線）。
      手機會把彈窗 HTML 複製到底部卡 #sbody，所以互動一律用 document 事件委派＋data-* 屬性，從 .v74-card 的 data-k 重新產生內容，不靠閉包。
   2) 里底色 cv26（該議員 2026 得票率，五分位數 5 級，沿用 shareRamp.colors）、cvd（得票率百分點升降，沿用 deltaRamp）。
      v61-votes.js 的 fillStyle／setLegend 會先問 window.__v74.fill／legend。議員下拉 #fcl（預設 self）。
   3) 分享網址：fb=cv26／cvd 時加 fcl=<2026 號次>。
   數字格式同 v61／v73：得票率兩位小數、票數千分位；升紅（--k-up）降綠（--k-dn）；新進用中性紫。
   沒有任何連外、沒有 3D；prefers-reduced-motion 由 CSS 處理。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  var CV = { ready: false, ok: false, err: '', cands: null, rows: null, self: -1, E: null, Q: {} };

  /* 政黨色（只做小圓點識別） */
  var PARTY = { '中國國民黨': '#1f5fbf', '民主進步黨': '#1b9a4b', '台灣民眾黨': '#22b8c4', '社會民主黨': '#e0457b' };
  function pc(c) { return PARTY[c.party] || '#94a3b8'; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtPct(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function n2(v) { return (Math.round(v * 100) / 100).toString(); }
  function dirOf(a, b) { return b > a ? 'up' : b < a ? 'down' : 'flat'; }
  function arrow(d) { return d === 'up' ? '↑' : d === 'down' ? '↓' : '＝'; }
  /* 百分點：同 v61 shareDeltaText／v73 ppTxt 規則（兩位小數；不到 0.01 寫 <0.01） */
  function ppTxt(delta) {
    var r = Math.abs(Math.round(delta * 100) / 100);
    if (delta === 0) return fmtPct(0);
    if (r < 0.01) return '&lt;0.01';
    return (delta < 0 ? '−' : '+') + fmtPct(Math.abs(delta));
  }
  function voteTxt(dv) { return (dv > 0 ? '+' : dv < 0 ? '−' : '') + fmtN(Math.abs(dv)) + ' 票'; }
  function niceUp(x) {
    if (!(x > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < m.length; i++) if (m[i] * p >= x - 1e-9) return m[i] * p;
    return 10 * p;
  }
  function tickTxt(v) { return String(Math.round(v * 100) / 100); }

  /* 顯示名稱：self 一律 SELF_LABEL */
  function nm(i) { var c = CV.cands[i]; return c.self ? SELF_LABEL : c.name; }
  function isNew(i) { return CV.cands[i].t22 == null; }

  function swRows() { return window.__swv && window.__swv.rows; }

  /* ---------- 範圍有效票（sw-votes.json 96 里加總）與範圍得票率 ---------- */
  function effAgg() {
    if (CV.E) return CV.E;
    var R = swRows();
    if (!R) return null;
    var E = { '*': { e22: 0, e26: 0 } };
    Object.keys(R).forEach(function (k) {
      var d = k.split('|')[0], r = R[k];
      (E[d] || (E[d] = { e22: 0, e26: 0 }));
      [d, '*'].forEach(function (g) { E[g].e22 += r.e22; E[g].e26 += r.e26; });
    });
    CV.E = E;
    return E;
  }
  /* 範圍得票率：行政區用 d26／d22，全選區用 t26／t22；null 表示 2022 未參選 */
  function scope(i, g) {
    var E = effAgg(), c = CV.cands[i];
    if (!E || !E[g]) return null;
    var v26 = g === '*' ? c.t26 : c.d26[g];
    var v22 = c.t22 == null ? null : (g === '*' ? c.t22 : c.d22[g]);
    return { s26: v26 / E[g].e26 * 100, s22: v22 == null ? null : v22 / E[g].e22 * 100 };
  }

  /* 某里某議員 */
  function cell(key, i) {
    var R = swRows(), r = R && R[key], x = CV.rows && CV.rows[key] && CV.rows[key][i];
    if (!r || !x) return null;
    var v26 = x[0], v22 = x[1];
    var o = { i: i, v26: v26, v22: v22, e26: r.e26, e22: r.e22, s26: r.e26 ? v26 / r.e26 * 100 : 0, s22: null, nw: v22 == null };
    if (!o.nw) o.s22 = r.e22 ? v22 / r.e22 * 100 : 0;
    return o;
  }

  /* 該里全部議員，依本里 2026 得票數高→低（同票依 2026 全選區順序）；列表、chip、斜率圖 aria 共用 */
  function ranked(key) {
    var cs = CV.cands.map(function (_, i) { return cell(key, i); }).filter(Boolean);
    cs.sort(function (a, b) { return b.v26 - a.v26 || a.i - b.i; });
    return cs;
  }

  /* 彈窗頂部「↓ 當選議員對照」（v61-votes.js popAll 里名下方呼叫） */
  function jump() {
    return '<button type="button" class="v74-jump" data-v74-jump aria-label="捲到當選議員票數對照">↓ 當選議員對照</button>';
  }

  /* ---------- 彈窗卡 ---------- */
  /* 預設曲線選的議員：正在用「依單一當選議員」著色時跟 #fcl，否則 self */
  function defSel() {
    var m = $('fb') ? $('fb').value : '';
    if ((m === 'cv26' || m === 'cvd') && $('fcl') && $('fcl').value !== '') return +$('fcl').value;
    return CV.self;
  }

  function section(p) {
    if (!p) return '';
    var key = p.d + '|' + p.li;
    /* sel = -2：尚未選過，第一次切到「曲線」時才決定預設（彈窗 HTML 是綁定時產生的，不能在這裡就定死） */
    return '<div class="v74-card" data-k="' + esc(key) + '">' + body(key, { tab: 'list', sel: -2, hi: -2 }) + '</div>';
  }

  function head(st) {
    var t = function (v, txt) {
      var on = st.tab === v;
      return '<button type="button" class="v74-tb' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-v74-tab="' + v + '">' + txt + '</button>';
    };
    return '<div class="v74-hd"><div class="v74-h">當選議員票數（2022 → 2026）</div>' +
      '<div class="v74-seg" role="tablist" aria-label="檢視方式">' + t('list', '列表') + t('curve', '曲線') + '</div></div>';
  }

  function stAttr(st) { return ' data-tab="' + st.tab + '" data-sel="' + st.sel + '" data-hi="' + st.hi + '"'; }

  function body(key, st) {
    if (!CV.ready) return '<div class="v74-h">當選議員票數（2022 → 2026）</div><div class="v74-msg">議員資料載入中…</div>';
    if (!CV.ok) return '<div class="v74-h">當選議員票數（2022 → 2026）</div><div class="v74-msg err">議員資料載入失敗</div>';
    if (!swRows() || !CV.rows[key] || !swRows()[key]) return '<div class="v74-h">當選議員票數（2022 → 2026）</div><div class="v74-msg">無本里議員資料</div>';
    if (st.tab === 'curve' && st.sel === -2) st.sel = defSel();
    if (st.hi < 0) st.hi = st.sel >= 0 ? st.sel : CV.self;
    return '<div class="v74-in"' + stAttr(st) + '>' + head(st) + (st.tab === 'curve' ? curve(key, st) : list(key)) + '</div>';
  }

  /* 列表：依該里 2026 得票數高→低 */
  function list(key) {
    var cs = ranked(key);
    var smax = 0;
    cs.forEach(function (o) { smax = Math.max(smax, o.s26, o.s22 || 0); });
    smax = smax || 1;
    var rows = cs.map(function (o) {
      var c = CV.cands[o.i], name = nm(o.i), dl, spark, aria;
      var y = function (s) { return n2(12 - s / smax * 10); };
      if (o.nw) {
        dl = '<span class="v74-b nw">新進</span><small class="v74-pp">2022 未參選</small>';
        spark = '<svg class="v74-sk nw" viewBox="0 0 28 14" aria-hidden="true"><circle cx="24" cy="' + y(o.s26) + '" r="2"/></svg>';
        aria = name + '：2026 ' + fmtN(o.v26) + ' 票，得票率 ' + fmtPct(o.s26) + '%，新進（2022 未參選）';
      } else {
        var dv = o.v26 - o.v22, ds = o.s26 - o.s22, d1 = dirOf(o.v22, o.v26), d2 = dirOf(o.s22, o.s26);
        dl = '<span class="v74-b ' + d1 + '">' + arrow(d1) + ' ' + voteTxt(dv) + '</span><small class="v74-pp ' + d2 + '">' + ppTxt(ds) + ' 百分點</small>';
        spark = '<svg class="v74-sk ' + d2 + '" viewBox="0 0 28 14" aria-hidden="true"><line x1="4" y1="' + y(o.s22) + '" x2="24" y2="' + y(o.s26) + '"/>' +
          '<circle class="a" cx="4" cy="' + y(o.s22) + '" r="1.4"/><circle cx="24" cy="' + y(o.s26) + '" r="2"/></svg>';
        aria = name + '：2026 ' + fmtN(o.v26) + ' 票，得票率 ' + fmtPct(o.s26) + '%；2022 ' + fmtN(o.v22) + ' 票（' + fmtPct(o.s22) + '%），' +
          voteTxt(dv) + '，' + ppTxt(ds).replace('&lt;', '<') + ' 百分點';
      }
      return '<div class="v74-r' + (c.self ? ' v74-me' : '') + '" role="button" tabindex="0" data-v74-pick="' + o.i + '" aria-label="' + esc(aria) + '，點選看曲線">' +
        '<i class="v74-dot" style="background:' + pc(c) + '" aria-hidden="true"></i>' +
        '<span class="v74-nm">' + esc(name) + '</span>' +
        '<span class="v74-num"><b>' + fmtN(o.v26) + '</b> 票</span>' +
        '<span class="v74-pc">' + fmtPct(o.s26) + '%</span>' +
        '<span class="v74-dl">' + dl + '</span>' + spark + '</div>';
    }).join('');
    return '<div class="v74-cap"><span>依本里 2026 得票數排序</span><span>得票率＝得票÷本里有效票</span></div>' +
      '<div class="v74-list" role="list">' + rows + '</div>';
  }

  /* ---------- 曲線 ---------- */
  /* chip：「全體」之後依本里 2026 得票數高→低（同列表順序） */
  function chips(key, st) {
    var mk = function (v, txt, me) {
      var on = st.sel === v;
      return '<button type="button" class="v74-ch' + (on ? ' on' : '') + (me ? ' v74-me' : '') + '" aria-pressed="' + on + '" data-v74-sel="' + v + '">' + esc(txt) + '</button>';
    };
    return '<div class="v74-chips" role="group" aria-label="選擇議員（依本里 2026 得票數排序）">' + mk(-1, '全體', false) +
      ranked(key).map(function (o) { return mk(o.i, nm(o.i), CV.cands[o.i].self); }).join('') + '</div>';
  }

  function curve(key, st) {
    return chips(key, st) +(st.sel < 0 ? slope(key, st) : one(key, st.sel));
  }

  var uid = 0;
  function defs(gid) {
    return '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient></defs>';
  }
  /* 圖例 helper（v74 修：原名 key 會被 one(key, i)／slope(key, st) 的參數 key 遮蔽 → 「key is not a function」） */
  function lgKey(c, txt) { return '<span class="k"><i class="' + c + '" aria-hidden="true"></i>' + txt + '</span>'; }

  /* 單一面板（同 v73 panel 風格；o.a 可為 null＝新進，只畫 2026 單點） */
  function panel(o) {
    var L = 26, R = 6, T = 22, B = 16;
    var x0 = o.x + L + 12, x1 = o.x + o.w - R - 14, yb = o.h - B, ph = yb - T;
    var y = function (v) { return T + (1 - (v - o.lo) / (o.hi - o.lo)) * ph; };
    var yB = y(o.b), dx = x1 - x0, s = '';
    [o.lo, (o.lo + o.hi) / 2, o.hi].forEach(function (t, i) {
      var yy = n2(y(t));
      s += '<line class="gd' + (i === 0 ? ' z' : '') + '" x1="' + (o.x + L) + '" x2="' + (o.x + o.w - R) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="tl" x="' + (o.x + L - 4) + '" y="' + n2(y(t) + 2.6) + '">' + tickTxt(t) + '</text>';
    });
    s += '<line class="gx" x1="' + x0 + '" x2="' + x0 + '" y1="' + T + '" y2="' + yb + '"/>' +
      '<line class="gx" x1="' + x1 + '" x2="' + x1 + '" y1="' + T + '" y2="' + yb + '"/>' +
      '<text class="yr" x="' + x0 + '" y="' + (o.h - 4) + '">2022</text><text class="yr" x="' + x1 + '" y="' + (o.h - 4) + '">2026</text>';
    s += '<text class="ti" x="' + (o.x + 2) + '" y="10">' + o.title + '</text>';
    (o.base || []).forEach(function (b) {
      if (b.a == null) {
        s += '<g class="bl ' + b.c + '"><circle cx="' + x1 + '" cy="' + n2(y(b.b)) + '" r="1.8"/><line x1="' + (x1 - 10) + '" x2="' + x1 + '" y1="' + n2(y(b.b)) + '" y2="' + n2(y(b.b)) + '"/></g>';
      } else {
        s += '<g class="bl ' + b.c + '"><line x1="' + x0 + '" x2="' + x1 + '" y1="' + n2(y(b.a)) + '" y2="' + n2(y(b.b)) + '"/>' +
          '<circle cx="' + x0 + '" cy="' + n2(y(b.a)) + '" r="1.5"/><circle cx="' + x1 + '" cy="' + n2(y(b.b)) + '" r="1.5"/></g>';
      }
    });
    if (o.a == null) {
      /* 新進：只有 2026 單點，不畫曲線、不畫面積 */
      s += '<text class="v74-na" x="' + n2(x0 + dx * 0.42) + '" y="' + n2(T + ph * 0.5) + '">2022 未參選，無對照</text>' +
        '<circle class="hl" cx="' + x1 + '" cy="' + n2(yB) + '" r="6.5"/><circle class="nd n26 v74-nw" cx="' + x1 + '" cy="' + n2(yB) + '" r="3.6"/>' +
        '<text class="vl v26" x="' + (x1 + 4) + '" y="' + n2(yB - 7) + '">' + o.lb + '</text>';
      return s;
    }
    var ya = y(o.a);
    var cd = 'M' + x0 + ' ' + n2(ya) + 'C' + n2(x0 + dx * 0.5) + ' ' + n2(ya) + ' ' + n2(x1 - dx * 0.5) + ' ' + n2(yB) + ' ' + x1 + ' ' + n2(yB);
    s += '<path class="ar" d="' + cd + 'L' + x1 + ' ' + yb + 'L' + x0 + ' ' + yb + 'Z" fill="url(#' + o.gid + ')"/>' +
      '<path class="ln" d="' + cd + '" pathLength="100"/>' +
      '<circle class="nd n22" cx="' + x0 + '" cy="' + n2(ya) + '" r="3.2"/>' +
      '<circle class="hl" cx="' + x1 + '" cy="' + n2(yB) + '" r="6.5"/>' +
      '<circle class="nd n26" cx="' + x1 + '" cy="' + n2(yB) + '" r="3.6"/>';
    var place = function (yy, other) { return (yy > other + 0.5 && yy + 13 <= yb + 4) ? yy + 13 : yy - 7; };
    s += '<text class="vl v22" x="' + (x0 - 4) + '" y="' + n2(place(ya, yB)) + '">' + o.la + '</text>' +
      '<text class="vl v26" x="' + (x1 + 4) + '" y="' + n2(place(yB, ya)) + '">' + o.lb + '</text>';
    return s;
  }

  /* 單一議員：上＝本里得票率（＋行政區平均虛線、全選區平均點線），下＝得票數小面板 */
  function one(key, i) {
    var o = cell(key, i);
    if (!o) return '<div class="v74-msg">無本里資料</div>';
    var d = key.split('|')[0], D = scope(i, d), W = scope(i, '*'), name = nm(i), c = CV.cands[i];
    var id = 'v74g' + (++uid), id2 = 'v74g' + (++uid);
    var sv = [o.s26, o.s22 || 0];
    if (D) sv.push(D.s26, D.s22 || 0);
    if (W) sv.push(W.s26, W.s22 || 0);
    var sHi = niceUp(Math.max.apply(null, sv) * 1.18);
    var vHi = niceUp(Math.max(o.v26, o.v22 || 0) * 1.18);
    var base = [];
    if (D) base.push({ c: 'd', a: D.s22, b: D.s26 });
    if (W) base.push({ c: 'a', a: W.s22, b: W.s26 });
    var ds = o.nw ? 'flat' : dirOf(o.s22, o.s26), dv = o.nw ? 'flat' : dirOf(o.v22, o.v26);
    var tS = o.nw ? '本里得票率 <tspan class="dl nw">新進</tspan>' : '本里得票率 <tspan class="dl ' + ds + '">' + arrow(ds) + ' ' + ppTxt(o.s26 - o.s22) + ' 百分點</tspan>';
    var tV = o.nw ? '得票數 <tspan class="dl nw">新進</tspan>' : '得票數 <tspan class="dl ' + dv + '">' + arrow(dv) + ' ' + voteTxt(o.v26 - o.v22) + '</tspan>';
    var sc = function (S) { return S ? (S.s22 == null ? '2026 ' + fmtPct(S.s26) + '%' : fmtPct(S.s22) + '% → ' + fmtPct(S.s26) + '%') : ''; };
    var aria = name + '，本里得票率 ' + (o.nw ? '2022 未參選；2026：' + fmtPct(o.s26) + '%' : '2022：' + fmtPct(o.s22) + '% → 2026：' + fmtPct(o.s26) + '%') +
      (D ? '；' + d + '區平均 ' + sc(D) : '') + (W ? '；全選區平均 ' + sc(W) : '');
    var aria2 = name + '，本里得票數 ' + (o.nw ? '2022 未參選；2026：' + fmtN(o.v26) + ' 票' : '2022：' + fmtN(o.v22) + ' 票 → 2026：' + fmtN(o.v26) + ' 票');
    var svg1 = '<svg class="v73-svg v74-svg" viewBox="0 0 288 116" role="img" aria-label="' + esc(aria) + '">' + defs(id) +
      panel({ x: 0, w: 288, h: 116, lo: 0, hi: sHi, a: o.s22, b: o.s26, la: o.nw ? '' : fmtPct(o.s22) + '%', lb: fmtPct(o.s26) + '%', title: tS, base: base, gid: id }) + '</svg>';
    var svg2 = '<svg class="v73-svg v74-svg v74-sm" viewBox="0 0 288 78" role="img" aria-label="' + esc(aria2) + '">' + defs(id2) +
      panel({ x: 0, w: 288, h: 78, lo: 0, hi: vHi, a: o.v22, b: o.v26, la: o.nw ? '' : fmtN(o.v22), lb: fmtN(o.v26), title: tV, gid: id2 }) + '</svg>';
    var lg = '<div class="v73-lg">' + lgKey('li', '本里') +
      (D ? lgKey('d', d + '區平均 ' + sc(D)) : '') + (W ? lgKey('a', '全選區平均 ' + sc(W)) : '') + '</div>';
    var who = '<div class="v74-who' + (c.self ? ' v74-me' : '') + '"><i class="v74-dot" style="background:' + pc(c) + '" aria-hidden="true"></i><b>' + esc(name) + '</b>' +
      (o.nw ? '<span class="v74-b nw">新進</span><small>2022 未參選本選區，無對照</small>' : '') + '</div>';
    return '<figure class="v73-c v74-c ' + ds + '">' + who + svg1 + lg + '</figure>' +
      '<figure class="v73-c v74-c v74-cs ' + dv + '">' + svg2 + '</figure>';
  }

  /* 全體：13 條細線斜率圖（左 2022、右 2026，本里得票率） */
  /* 標籤避讓：items 依 want 排序後，相鄰至少 gap；整體限制在 [lo, hi]。放不下回 false */
  function spread(items, lo, hi, gap) {
    var n = items.length;
    if (!n) return true;
    if ((n - 1) * gap > hi - lo) return false;
    items.sort(function (a, b) { return a.want - b.want || a.o.i - b.o.i; });
    items.forEach(function (it, k) { it.pos = Math.max(it.want, lo, k ? items[k - 1].pos + gap : lo); });
    for (var k = n - 1; k >= 0; k--) items[k].pos = Math.min(items[k].pos, k === n - 1 ? hi : items[k + 1].pos - gap);
    return true;
  }

  function slope(key, st) {
    var cs = ranked(key);
    var mx = 0;
    cs.forEach(function (o) { mx = Math.max(mx, o.s26, o.s22 || 0); });
    /* x1 往左收，右側留 ≈ 76 單位給「姓名 百分比」標籤＋引導線（390px 手機卡內也不出界） */
    var W0 = 288, H = 200, L = 30, x0 = 62, x1 = 198, xl = x1 + 12, T = 16, yb = H - 18, ph = yb - T, hi = niceUp(mx * 1.1);
    var y = function (v) { return T + (1 - v / hi) * ph; };
    var s = '';
    [0, hi / 2, hi].forEach(function (t, i) {
      var yy = n2(y(t));
      s += '<line class="gd' + (i === 0 ? ' z' : '') + '" x1="' + L + '" x2="' + (W0 - 6) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="tl" x="' + (L - 4) + '" y="' + n2(y(t) + 2.6) + '">' + tickTxt(t) + '</text>';
    });
    s += '<line class="gx" x1="' + x0 + '" x2="' + x0 + '" y1="' + T + '" y2="' + yb + '"/><line class="gx" x1="' + x1 + '" x2="' + x1 + '" y1="' + T + '" y2="' + yb + '"/>' +
      '<text class="yr" x="' + x0 + '" y="' + (H - 5) + '">2022</text><text class="yr" x="' + x1 + '" y="' + (H - 5) + '">2026</text>' +
      '<text class="ti" x="2" y="9">本里得票率（%）</text>';
    /* 右側標籤：先試全部避讓（最小間距 ≈ 字高 9，擠時 8）；仍放不下 → 只標選中、self 與本里前 3 名，其餘 hover／選中才顯示（原位） */
    var LB = {}, all = cs.map(function (o) { return { o: o, want: y(o.s26) }; });
    if (!spread(all, T + 2, yb + 2, 9) && !spread(all, T + 2, yb + 2, 8)) {
      var keep = all.filter(function (it, k) { return it.o.i === st.hi || CV.cands[it.o.i].self || cs.indexOf(it.o) < 3; });
      all.forEach(function (it) { it.pos = it.want; it.x = keep.indexOf(it) < 0; });
      spread(keep, T + 2, yb + 2, 9);
    }
    all.forEach(function (it) { LB[it.o.i] = it; });
    /* 選中的畫在最後（最上層） */
    var order = cs.slice().sort(function (a, b) { return (a.i === st.hi) - (b.i === st.hi) || (CV.cands[a.i].self ? 1 : 0) - (CV.cands[b.i].self ? 1 : 0); });
    order.forEach(function (o) {
      var c = CV.cands[o.i], d = o.nw ? 'nw' : dirOf(o.s22, o.s26), yb2 = n2(y(o.s26));
      var cls = 'sl ' + d + (c.self ? ' v74-me' : '') + (o.i === st.hi ? ' on' : '');
      var g = '<g class="' + cls + '" data-v74-hi="' + o.i + '" tabindex="0" role="button" aria-label="' + esc(nm(o.i) + (o.nw ? '：新進，2026 ' + fmtPct(o.s26) + '%' : '：' + fmtPct(o.s22) + '% → ' + fmtPct(o.s26) + '%')) + '">';
      if (!o.nw) {
        var ya = n2(y(o.s22));
        g += '<line class="hit" x1="' + x0 + '" x2="' + x1 + '" y1="' + ya + '" y2="' + yb2 + '"/>' +
          '<line class="sv" x1="' + x0 + '" x2="' + x1 + '" y1="' + ya + '" y2="' + yb2 + '"/>' +
          '<circle class="e0" cx="' + x0 + '" cy="' + ya + '" r="1.8"/>';
      } else {
        g += '<circle class="hit" cx="' + x1 + '" cy="' + yb2 + '" r="7"/>';
      }
      var lb = LB[o.i], ly = n2(lb.pos), xc = lb.x ? ' x' : '';
      g += '<circle class="e1" cx="' + x1 + '" cy="' + yb2 + '" r="' + (o.nw ? 2.6 : 2.2) + '"/>' +
        (Math.abs(lb.pos - lb.want) > 1.5 ? '<path class="ld' + xc + '" d="M' + (x1 + 3) + ' ' + yb2 + 'L' + (xl - 3) + ' ' + ly + '"/>' : '') +
        '<text class="nl' + xc + '" x="' + xl + '" y="' + n2(lb.pos + 2.8) + '">' + esc(nm(o.i)) + ' ' + fmtPct(o.s26) + '%</text>' +
        (o.nw ? '' : '<text class="nl l" x="' + (x0 - 5) + '" y="' + n2(y(o.s22) + 3) + '">' + fmtPct(o.s22) + '%</text>') + '</g>';
      s += g;
    });
    var aria = '本里 ' + cs.length + ' 位當選議員得票率 2022 → 2026 斜率圖（依本里 2026 得票數高→低）：' + cs.map(function (o) {
      return nm(o.i) + (o.nw ? ' 新進 ' + fmtPct(o.s26) + '%' : ' ' + fmtPct(o.s22) + '% → ' + fmtPct(o.s26) + '%');
    }).join('；');
    var h = cell(key, st.hi), rd = '';
    if (h) {
      var hc = CV.cands[st.hi];
      rd = '<div class="v74-rd' + (hc.self ? ' v74-me' : '') + '"><i class="v74-dot" style="background:' + pc(hc) + '" aria-hidden="true"></i><b>' + esc(nm(st.hi)) + '</b>' +
        (h.nw ? '<span>2026 ' + fmtPct(h.s26) + '%（' + fmtN(h.v26) + ' 票）</span><span class="v74-b nw">新進</span>'
          : '<span>' + fmtPct(h.s22) + '% → ' + fmtPct(h.s26) + '%</span><span class="v74-pp ' + dirOf(h.s22, h.s26) + '">' + arrow(dirOf(h.s22, h.s26)) + ' ' + ppTxt(h.s26 - h.s22) + ' 百分點</span>') + '</div>';
    }
    return '<figure class="v73-c v74-c v74-sl">' +
      '<svg class="v73-svg v74-svg v74-slope" viewBox="0 0 ' + W0 + ' ' + H + '" role="img" aria-label="' + esc(aria) + '">' + s + '</svg>' + rd +
      '<div class="v73-lg v74-lgk"><span class="k"><i class="up" aria-hidden="true"></i>升</span><span class="k"><i class="down" aria-hidden="true"></i>降</span>' +
      '<span class="k"><i class="nw" aria-hidden="true"></i>新進（只有 2026）</span><span class="k"><i class="v74-me" aria-hidden="true"></i>' + esc(SELF_LABEL) + '（粗線）</span></div>' +
      '<div class="v74-tip">點線或碰觸端點可高亮；點上方姓名看單人曲線</div></figure>';
  }

  /* ---------- 事件委派（彈窗與 #sbody 共用） ---------- */
  function stOf(card) {
    var n = card.querySelector('.v74-in');
    if (!n) return { tab: 'list', sel: -2, hi: -2 };
    return { tab: n.getAttribute('data-tab') || 'list', sel: +n.getAttribute('data-sel'), hi: +n.getAttribute('data-hi') };
  }
  function rerender(card, st) {
    var sc = card.querySelector('.v74-list'), top = sc ? sc.scrollTop : 0;
    var chs = card.querySelector('.v74-chips'), left = chs ? chs.scrollLeft : 0;
    card.innerHTML = body(card.getAttribute('data-k'), st);
    var c2 = card.querySelector('.v74-chips');
    if (c2) {
      c2.scrollLeft = left;
      var on = c2.querySelector('.v74-ch.on');
      if (on && (on.offsetLeft < c2.scrollLeft || on.offsetLeft + on.offsetWidth > c2.scrollLeft + c2.clientWidth)) c2.scrollLeft = on.offsetLeft - 8;
    }
    var l2 = card.querySelector('.v74-list');
    if (l2) l2.scrollTop = top;
    /* 桌機彈窗：內容高度變了，讓 Leaflet 重新排版 */
    var m = window.map, pp = m && m._popup;
    /* 不可用 pp.update()：它會用綁定時的 HTML 字串重寫內容，把剛切換的狀態洗掉；只重算版面與位置 */
    if (pp && pp._container && pp._container.contains(card) && pp._updateLayout) { pp._updateLayout(); pp._updatePosition(); }
  }
  /* 「↓ 當選議員對照」：捲動最近的可捲祖先（桌機 .leaflet-popup-content、手機 #sheet／#sbody），不用 scrollIntoView 以免推動地圖容器 */
  function scroller(el) {
    for (var n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      var oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n;
    }
    return null;
  }
  function doJump(btn) {
    var root = btn.closest('.dc') || btn.closest('#sbody') || btn.closest('.leaflet-popup-content') || document;
    var card = root.querySelector('.v74-card');
    if (!card) return;
    var sc = scroller(card);
    if (!sc) return;
    var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var xb = sc.querySelector && sc.querySelector(':scope > .xb'), off = (xb && getComputedStyle(xb).position === 'sticky') ? xb.offsetHeight + 6 : 6; /* 手機底部卡：讓卡片標題落在釘住的 ✕ 下方 */
    var top = sc.scrollTop + card.getBoundingClientRect().top - sc.getBoundingClientRect().top - off;
    if (sc.scrollTo) sc.scrollTo({ top: Math.max(0, top), behavior: rm ? 'auto' : 'smooth' });
    else sc.scrollTop = Math.max(0, top);
    var f = card.querySelector('.v74-tb.on');
    if (f) f.focus({ preventScroll: true });
  }

  function act(t) {
    var jb = t.closest && t.closest('[data-v74-jump]');
    if (jb) { doJump(jb); return true; }
    var card = t.closest && t.closest('.v74-card');
    if (!card || !CV.ok) return false;
    var st = stOf(card), el;
    if ((el = t.closest('[data-v74-tab]'))) { st.tab = el.getAttribute('data-v74-tab'); }
    else if ((el = t.closest('[data-v74-pick]'))) { st.tab = 'curve'; st.sel = +el.getAttribute('data-v74-pick'); st.hi = st.sel; }
    else if ((el = t.closest('[data-v74-sel]'))) { st.sel = +el.getAttribute('data-v74-sel'); if (st.sel >= 0) st.hi = st.sel; }
    else if ((el = t.closest('[data-v74-hi]'))) { st.hi = +el.getAttribute('data-v74-hi'); }
    else return false;
    var kb = document.activeElement && card.contains(document.activeElement);
    rerender(card, st);
    /* 鍵盤操作時把焦點放回對應的新元素（內容是重新產生的） */
    if (kb) {
      var f = el.hasAttribute('data-v74-tab') ? card.querySelector('[data-v74-tab="' + st.tab + '"]') :
        el.hasAttribute('data-v74-hi') ? card.querySelector('[data-v74-hi="' + st.hi + '"]') :
        card.querySelector('[data-v74-sel="' + st.sel + '"]');
      if (f) f.focus({ preventScroll: true });
    }
    return true;
  }
  /* 捕獲階段：Leaflet 彈窗會 disableClickPropagation，冒泡到 document 的 click 收不到 */
  document.addEventListener('click', function (e) { if (act(e.target)) e.stopPropagation(); }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target;
    if (!t.closest || !t.closest('.v74-card') || t.tagName === 'BUTTON') return;
    if (act(t)) e.preventDefault();
  });

  /* ---------- 里底色：依單一當選議員 ---------- */
  function curIdx() {
    var s = $('fcl');
    var v = s && s.value !== '' ? +s.value : CV.self;
    return v >= 0 && CV.cands && CV.cands[v] ? v : CV.self;
  }
  /* 五分位數（線性內插），breaks = [min, q20, q40, q60, q80, max] */
  function quint(i) {
    if (CV.Q[i]) return CV.Q[i];
    var R = swRows(), a = [];
    if (!R) return null;
    Object.keys(R).forEach(function (k) { var o = cell(k, i); if (o) a.push(o.s26); });
    a.sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var q = function (p) { var h = (a.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return a[lo] + (a[hi] - a[lo]) * (h - lo); };
    CV.Q[i] = [a[0], q(0.2), q(0.4), q(0.6), q(0.8), a[a.length - 1]];
    return CV.Q[i];
  }
  function bin(v, br, cols) {
    for (var k = 0; k < cols.length - 1; k++) if (v < br[k + 1]) return cols[k];
    return cols[cols.length - 1];
  }
  /* v61-votes.js fillStyle 呼叫：回傳填色字串；資料未就緒回 null */
  function fill(p, mode) {
    var M = window.__swv && window.__swv.meta;
    if (!CV.ok || !M || !p) return null;
    var i = curIdx(), o = cell(p.d + '|' + p.li, i);
    if (!o) return null;
    if (mode === 'cvd' && !o.nw) {
      var r = M.deltaRamp, ds = o.s26 - o.s22;
      if (ds === 0) return r.flatColor;
      return bin(Math.abs(ds), r.breaksAbs, ds > 0 ? r.upColors : r.downColors);
    }
    /* cv26，或 cvd 但為新進（2022 未參選，無升降）→ 改用 2026 得票率色階並在圖例說明 */
    return bin(o.s26, quint(i), M.shareRamp.colors);
  }

  var SW = function (c) { return '<i style="display:inline-block;width:10px;height:10px;background:' + c + ';margin-right:4px;vertical-align:middle;border:1px solid #0002"></i>'; };
  /* v61-votes.js setLegend 呼叫：處理 cv26／cvd 回 true */
  function legend(mode, lg, title, tip) {
    if (mode !== 'cv26' && mode !== 'cvd') return false;
    var M = window.__swv && window.__swv.meta;
    lg.classList.add('swv-lg');
    if (tip) tip.textContent = '里心標籤：ABC（可切換舊名單／2022／2026 得票率 ABC）。';
    if (!CV.ok || !M) {
      if (title) title.textContent = '當選議員得票率（里）';
      lg.innerHTML = '<div class="v74-lgn">' + (CV.ready ? '議員資料載入失敗' : '議員資料載入中…') + '</div>';
      return true;
    }
    var i = curIdx(), name = nm(i), R = swRows(), nwc = isNew(i);
    if (mode === 'cv26' || nwc) {
      var br = quint(i), cols = M.shareRamp.colors;
      if (title) title.textContent = '當選議員 2026 得票率（里）：' + name;
      lg.innerHTML =
        (mode === 'cvd' ? '<div class="v74-lgn nw"><b>新進</b>：2022 未參選本選區，無升降；改以 2026 得票率著色。</div>' : '') +
        '<div class="swv-bar">' + cols.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</div>' +
        '<div class="swv-ax"><span>' + fmtPct(br[0]) + '%</span><span>' + fmtPct(br[5]) + '%</span></div>' +
        '<div class="swv-row">' + cols.map(function (c, k) {
          return '<span>' + SW(c) + fmtPct(br[k]) + '%–' + (k === 4 ? '' : '未滿 ') + fmtPct(br[k + 1]) + '%</span>';
        }).join('') + '</div>' +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">依此人 96 里得票率五分位數分 5 級（每級約 19–20 里）；尺度隨所選議員改變，不能跨人比較色深。得票率＝得票÷該里有效票。</div>';
    } else {
      var up = 0, dn = 0, fl = 0, r = M.deltaRamp;
      Object.keys(R).forEach(function (k) { var o = cell(k, i); if (!o || o.nw) return; if (o.s26 > o.s22) up++; else if (o.s26 < o.s22) dn++; else fl++; });
      if (title) title.textContent = '當選議員 2022→2026 得票率升降（里）：' + name;
      var lb = ['未滿 1 百分點', '1–未滿 2', '2 以上'];
      lg.innerHTML =
        '<div class="swv-row"><span class="swv-up">↑ 上升 ' + up + ' 里</span><span class="swv-down">↓ 下降 ' + dn + ' 里</span><span>＝ 持平 ' + fl + ' 里</span></div>' +
        '<div class="swv-row" style="margin-top:6px">' +
        r.upColors.map(function (c, k) { return '<span>' + SW(c) + '升 ' + lb[k] + '</span>'; }).join('') +
        r.downColors.map(function (c, k) { return '<span>' + SW(c) + '降 ' + lb[k] + '</span>'; }).join('') + '</div>' +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">升紅、降綠；依未四捨五入百分點（得票率＝得票÷該里有效票）。</div>';
    }
    return true;
  }

  /* ---------- 面板：議員下拉 #fcl ---------- */
  function isCv() { var m = $('fb') ? $('fb').value : ''; return m === 'cv26' || m === 'cvd'; }
  function syncUI() {
    var w = $('fcl-wrap'), fb = $('fb');
    document.body.classList.toggle('v74-cv', isCv());
    if (!w || !fb) return;
    /* 放在里底色欄位正下方（v71 會把 label 換成 .v71-f） */
    var box = fb.closest('.v71-f') || fb.closest('label');
    if (box && box.parentNode && box.nextElementSibling !== w) box.parentNode.insertBefore(w, box.nextSibling);
    w.hidden = !isCv() || !CV.ok;
  }
  function fillSelect() {
    var s = $('fcl');
    if (!s || !CV.ok) return;
    /* 依全選區 2026 總票數高→低（JSON 本來就是此順序，這裡再排一次保險）；選項後加總票數，新進另標 */
    var idx = CV.cands.map(function (_, i) { return i; });
    idx.sort(function (a, b) { return CV.cands[b].t26 - CV.cands[a].t26 || a - b; });
    s.innerHTML = idx.map(function (i) {
      var c = CV.cands[i];
      return '<option value="' + i + '">' + esc(nm(i)) + '（' + fmtN(c.t26) + ' 票）' + (c.t22 == null ? '（新進）' : '') + '</option>';
    }).join('');
    var q = new URLSearchParams(location.search).get('fcl'), want = CV.self;
    if (q) CV.cands.forEach(function (c, i) { if (String(c.no26) === q) want = i; });
    s.value = String(want);
    s.addEventListener('change', function () {
      if (isCv() && typeof window.base === 'function') window.base($('fb').value);
    });
  }
  function repaint() {
    if (isCv() && typeof window.base === 'function' && window.__swv && window.__swv.fill) window.base($('fb').value);
  }
  function disableCv() {
    var fb = $('fb');
    if (!fb) return;
    ['cv26', 'cvd'].forEach(function (v) {
      var o = fb.querySelector('option[value="' + v + '"]');
      if (o) { o.disabled = true; if (o.textContent.indexOf('失敗') < 0) o.textContent += '（議員資料載入失敗）'; }
    });
    if (isCv() && typeof window.base === 'function') window.base('sw26');
  }

  /* 分享網址：fb=cv26／cvd 時帶 fcl=<2026 號次> */
  function hookURL() {
    if (history.replaceState.__v74) return;
    var orig = history.replaceState.bind(history);
    history.replaceState = function (s, t, u) {
      try {
        if (typeof u === 'string') {
          var url = new URL(u, location.href);
          if (CV.ok && isCv() && $('fcl')) url.searchParams.set('fcl', String(CV.cands[curIdx()].no26));
          else if (CV.ok) url.searchParams.delete('fcl');
          u = url.pathname + url.search + url.hash;
        }
      } catch (e) {}
      return orig(s, t, u);
    };
    history.replaceState.__v74 = 1;
  }

  /* 已開著的彈窗／手機底部卡：資料到了就更新 v74 卡 */
  function refreshOpen() {
    Array.prototype.forEach.call(document.querySelectorAll('.v74-card'), function (card) { rerender(card, stOf(card)); });
  }

  function load() {
    fetch('council-votes.json', { priority: 'low' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (J) {
        if (!J || !Array.isArray(J.cands) || !J.rows) throw new Error('格式不符');
        CV.cands = J.cands; CV.rows = J.rows;
        CV.self = J.cands.findIndex(function (c) { return c.self; });
        if (CV.self < 0) CV.self = 0;
        CV.ok = true;
      })
      .catch(function (err) {
        console.error('council-votes 載入失敗', err);
        CV.ok = false; CV.err = String(err && err.message || err);
      })
      .then(function () {
        CV.ready = true;
        if (CV.ok) fillSelect(); else disableCv();
        syncUI();
        if (typeof window.__swvRebind === 'function' && window.__swv && window.__swv.fill) window.__swvRebind();
        refreshOpen();
        repaint();
      });
  }

  window.__v74 = { section: section, jump: jump, fill: fill, legend: legend, cv: CV, SELF_LABEL: SELF_LABEL };

  function init() {
    hookURL();
    var fb = $('fb');
    if (fb) fb.addEventListener('change', function () { syncUI(); });
    /* base() 由程式呼叫（網址還原、離線回退）時也同步下拉顯示 */
    var tries = 0;
    (function hook() {
      if (typeof window.base === 'function' && window.__swv && window.__swv.fill) {
        if (!window.base.__v74) {
          var ob = window.base;
          window.base = function () { var r = ob.apply(this, arguments); syncUI(); return r; };
          Object.keys(ob).forEach(function (k) { window.base[k] = ob[k]; });
          window.base.__v74 = 1;
        }
        syncUI();
        return;
      }
      if (++tries < 400) setTimeout(hook, 100);
    })();
    syncUI();
    load();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

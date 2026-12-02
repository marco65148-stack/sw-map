/* v76：服務成果圖層、內部拜訪紀錄（只在 staff=1）、列印 A4 焦點簡報（樣式在 v76.css）。在 v75.js 之後載入。
   不改任何得票、投票率公式；列印用的數字一律取 window.__v75 已算好的 lists()／agg()（ovNums）。
   沒有任何連外請求、沒有 3D、沒有 emoji（圖示沿用 v71 的 ico 遮罩做法，SVG 線條圖示定義在 v76.css）。

   1) 服務成果（achievements.json）
      - 只放「已公開（新聞稿／臉書）且已完工」的項目，每筆都要有公開貼文連結；格式見 README.md。
      - 讀取失敗或格式錯 → 視為無資料（面板顯示空狀態，不寫 console）。每筆做基本驗證：url 必須 https、
        cat 不在清單內改為「其他」、其他欄位不合格 → 略過該筆。lat／lng 省略時用該里里界 bounds 中心。
      - 面板開關 #fach（記在 localStorage swV76ach）；開啟且有資料 → 地圖標記＋點里彈窗「服務成果（N）」區塊。
      - QA：網址 achsrc=xxx.json（只允許同源、檔名 ^[\w-]+\.json$）改讀其他檔。
   2) 內部拜訪紀錄（只在網址 staff=1）
      - 公開版完全不插入任何拜訪相關 DOM，也不讀寫拜訪 localStorage。
      - localStorage swV76visits：{"v":1,"visits":{"大安|黎和里":{"date":"YYYY-MM-DD","note":"…","ts":<ms>}}}
        （key 與 sw-votes.json rows 相同，用半形「|」；匯入時全形「｜」會自動換成半形）。
      - 點里彈窗「上次拜訪」區塊；手機底部卡 #sbody 是複製彈窗 HTML，所以一律用 document 層事件委派＋data-* 屬性。
      - #fb 多 visit「多久沒拜訪（內部）」（v61-votes.js 寫選項並問 __v76.staffFill／staffLegend）。日期一律用台北時間。
      - 內部視角面板：匯出／匯入拜訪紀錄（JSON）。window.__v76.importVisits(obj)／exportVisits() 供測試。
   3) 列印：#v76-print（平時 display:none），兩頁（大安、文山）；window.__v76.buildPrint() 只產生內容不列印。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var QS = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
  /* 內部視角只認網址 staff=1（同 v61／v75）；不是權限控管，只是視角切換 */
  var STAFF = !!(QS && QS.get('staff') === '1');
  var V5 = function () { return window.__v75 || {}; };
  var isMob = function () { return innerWidth <= 700; };

  /* ---------- 台北日期 ---------- */
  function tpeToday() {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      if (o.year && o.month && o.day) return o.year + '-' + o.month + '-' + o.day;
    } catch (e) {}
    /* 台灣沒有日光節約時間：退回 UTC+8 */
    return new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  }
  function dayNum(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    /* 拒絕 2026-02-31 這類不存在的日期 */
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN;
    return Math.round(t / 864e5);
  }
  function validPastDate(s) { var n = dayNum(s); return !isNaN(n) && n <= dayNum(tpeToday()); }
  function daysAgo(s) { return dayNum(tpeToday()) - dayNum(s); }

  /* ---------- 里索引（v53 的 96 筆里辦資料＋里界） ---------- */
  function knownKeys() {
    var o = {};
    (window.__loD || []).forEach(function (x) { o[x.d + '|' + x.li] = 1; });
    if (window.V && window.V.features) window.V.features.forEach(function (f) { var p = f.properties; o[p.d + '|' + p.li] = 1; });
    return o;
  }
  var CEN = {};
  function liCenter(k) {
    if (CEN[k]) return CEN[k];
    var V = window.V;
    if (!V || !window.L) return null;
    for (var i = 0; i < V.features.length; i++) {
      var p = V.features[i].properties;
      if (p.d + '|' + p.li === k) {
        var c = L.geoJSON(V.features[i]).getBounds().getCenter();
        return (CEN[k] = [c.lat, c.lng]);
      }
    }
    return null;
  }

  /* =====================================================================
     1) 服務成果
     ===================================================================== */
  var CATS = ['路平', '公園', '人行道', '交通', '其他'];
  var CAT_CLS = { '路平': 'road', '公園': 'park', '人行道': 'walk', '交通': 'traffic', '其他': 'other' };
  var ACH = { state: 'loading', items: [], byLi: {}, skip: 0, src: 'achievements.json', err: '' };
  var ACH_KEY = 'swV76ach';
  var achLayer = null;
  function achOn() { return LS.get(ACH_KEY) !== '0'; }

  function achSrc() {
    var s = QS && QS.get('achsrc');
    if (!s || !/^[\w-]+\.json$/.test(s)) return 'achievements.json';
    try { if (new URL(s, location.href).origin !== location.origin) return 'achievements.json'; } catch (e) { return 'achievements.json'; }
    return s;
  }
  function curMonth() { return tpeToday().slice(0, 7); }
  /* 單筆驗證：回傳整理後的物件，不合格回傳 null */
  function checkItem(it, known, seen) {
    if (!it || typeof it !== 'object') return null;
    var str = function (v, max) { return typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null; };
    var id = typeof it.id === 'string' && /^[\w-]{1,40}$/.test(it.id) ? it.id : null;
    if (!id || seen[id]) return null;
    if (it.d !== '大安' && it.d !== '文山') return null;
    var li = str(it.li, 10);
    if (!li || !known[it.d + '|' + li]) return null;
    var title = str(it.title, 80), summary = str(it.summary, 200);
    if (!title || !summary) return null;
    if (typeof it.done !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(it.done) || it.done > curMonth()) return null;
    var url;
    try { url = new URL(it.url); } catch (e) { return null; }
    if (url.protocol !== 'https:') return null;
    var cat = CATS.indexOf(it.cat) >= 0 ? it.cat : '其他';
    var hasLat = it.lat != null, hasLng = it.lng != null, ll = null;
    if (hasLat || hasLng) {
      if (!(typeof it.lat === 'number' && typeof it.lng === 'number' && isFinite(it.lat) && isFinite(it.lng))) return null;
      if (it.lat < 24.8 || it.lat > 25.3 || it.lng < 121.3 || it.lng > 121.8) return null; /* 臺北市範圍外 */
      ll = [it.lat, it.lng];
    }
    seen[id] = 1;
    return { id: id, d: it.d, li: li, k: it.d + '|' + li, title: title, summary: summary, done: it.done, cat: cat, url: url.href, ll: ll };
  }
  function achParse(J) {
    var known = knownKeys(), seen = {}, out = [], skip = 0;
    if (!J || typeof J !== 'object' || !Array.isArray(J.items)) throw new Error('格式不符');
    J.items.forEach(function (it) { var o = checkItem(it, known, seen); if (o) out.push(o); else skip++; });
    out.sort(function (a, b) { return a.done < b.done ? 1 : a.done > b.done ? -1 : 0; });
    return { items: out, skip: skip };
  }
  function achLoad() {
    ACH.src = achSrc();
    fetch(ACH.src, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (J) {
        var o = achParse(J);
        ACH.items = o.items;
        ACH.skip = o.skip;
        ACH.state = o.items.length ? 'ok' : 'empty';
      }, function (e) {
        /* 讀取失敗或 JSON 錯：視為空（不寫 console，畫面上用空狀態＋小字說明） */
        ACH.items = [];
        ACH.state = 'error';
        ACH.err = String(e && e.message || e);
      })
      .then(function () {
        ACH.byLi = {};
        ACH.items.forEach(function (x) { (ACH.byLi[x.k] = ACH.byLi[x.k] || []).push(x); });
        achApply(true);
      });
  }
  function fmtMonth(s) { return s.slice(0, 4) + ' 年 ' + (+s.slice(5, 7)) + ' 月'; }
  function achCard(x) {
    return '<div class="v76-ac" role="group" aria-label="服務成果：' + esc(x.title) + '">' +
      '<div class="v76-ac-h"><i class="ico v76-i-' + CAT_CLS[x.cat] + '" aria-hidden="true"></i><b>' + esc(x.title) + '</b></div>' +
      '<div class="v76-ac-s">' + esc(x.summary) + '</div>' +
      '<div class="v76-ac-m"><span>' + esc(x.d) + '區 ' + esc(x.li) + '</span><span>完工 ' + esc(fmtMonth(x.done)) + '</span><span class="v76-cat c-' + CAT_CLS[x.cat] + '">' + esc(x.cat) + '</span></div>' +
      '<a class="v76-ac-a" href="' + esc(x.url) + '" target="_blank" rel="noopener">查看公開貼文</a></div>';
  }
  function achMarkers() {
    var m = window.map;
    if (!m || !window.L) return;
    if (!achLayer) achLayer = L.layerGroup();
    achLayer.clearLayers();
    ACH.items.forEach(function (x) {
      var ll = x.ll || liCenter(x.k);
      if (!ll) return;
      var ic = L.divIcon({ className: '', iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12],
        html: '<div class="v76-am c-' + CAT_CLS[x.cat] + '"><i class="ico v76-i-' + CAT_CLS[x.cat] + '" aria-hidden="true"></i></div>' });
      L.marker(ll, { icon: ic, title: x.title + '（' + x.cat + '）', zIndexOffset: 5000 }).bindPopup(achCard(x), { maxWidth: 280 }).addTo(achLayer);
    });
  }
  /* 開關／資料到了：標記、面板、點里彈窗一起更新 */
  function achApply(rebind) {
    var m = window.map, show = achOn() && ACH.state === 'ok';
    if (m && window.L) {
      if (show) { achMarkers(); if (!m.hasLayer(achLayer)) achLayer.addTo(m); }
      else if (achLayer && m.hasLayer(achLayer)) m.removeLayer(achLayer);
    }
    renderAchPanel();
    if (rebind && typeof window.__swvRebind === 'function' && window.__swv && window.__swv.fill) {
      try { window.__swvRebind(); } catch (e) {}
    }
  }
  function achBlock(k) {
    if (!achOn() || ACH.state !== 'ok') return '';
    var a = ACH.byLi[k];
    if (!a || !a.length) return ''; /* 無資料：不顯示區塊 */
    return '<div class="v76-ach" role="group" aria-label="服務成果">' +
      '<div class="v76-h"><i class="ico v76-i-other" aria-hidden="true"></i>服務成果（' + a.length + '）</div><ul>' +
      a.map(function (x) {
        return '<li><span class="v76-cat c-' + CAT_CLS[x.cat] + '">' + esc(x.cat) + '</span><b>' + esc(x.title) + '</b><small>' + esc(x.done) + '</small>' +
          '<div>' + esc(x.summary) + ' <a href="' + esc(x.url) + '" target="_blank" rel="noopener">查看公開貼文</a></div></li>';
      }).join('') + '</ul></div>';
  }
  var FMT_HELP = '<details class="v76-fmt"><summary>維護格式</summary><div>' +
    '<p>編輯站上 <code>achievements.json</code> 的 <code>items</code> 陣列，每筆一個物件：</p><dl>' +
    '<dt>id</dt><dd>唯一代碼，英數字（例 a001）</dd>' +
    '<dt>d</dt><dd>「大安」或「文山」</dd>' +
    '<dt>li</dt><dd>里名（含「里」字）</dd>' +
    '<dt>title</dt><dd>標題</dd>' +
    '<dt>summary</dt><dd>一句話成果</dd>' +
    '<dt>done</dt><dd>完工年月 YYYY-MM</dd>' +
    '<dt>cat</dt><dd>路平／公園／人行道／交通／其他</dd>' +
    '<dt>url</dt><dd>公開貼文連結（必須 https）</dd>' +
    '<dt>lat、lng</dt><dd>可省略；省略時標在該里中心</dd></dl>' +
    '<p>只放已公開且已完工的項目。完整範例見 README。</p></div></details>';
  function renderAchPanel() {
    var box = $('v76-ach');
    if (!box) return;
    var st = box.querySelector('.v76-ast');
    if (!st) return;
    var cb = $('fach');
    if (cb) cb.checked = achOn();
    var h;
    if (ACH.state === 'loading') h = '<div class="v76-amsg">讀取中…</div>';
    else if (ACH.state === 'ok') {
      var nd = ACH.items.filter(function (x) { return x.d === '大安'; }).length;
      h = '<div class="v76-amsg">已公開完工 ' + ACH.items.length + ' 項（大安 ' + nd + '、文山 ' + (ACH.items.length - nd) + '）' +
        (ACH.skip ? '<small>另有 ' + ACH.skip + ' 筆格式不符已略過</small>' : '') + '</div>' +
        '<div class="v76-alg">' + CATS.map(function (c) { return '<span><i class="v76-am sm c-' + CAT_CLS[c] + '"><i class="ico v76-i-' + CAT_CLS[c] + '" aria-hidden="true"></i></i>' + c + '</span>'; }).join('') + '</div>';
    } else {
      h = '<div class="v76-amsg v76-empty">尚待匯入已公開政績' +
        (ACH.state === 'error' ? '<small>（成果資料檔讀取失敗，視為無資料）</small>' : ACH.skip ? '<small>（' + ACH.skip + ' 筆格式不符已略過）</small>' : '') + '</div>' + FMT_HELP;
    }
    var keepOpen = box.querySelector('.v76-fmt[open]');
    st.innerHTML = h;
    if (keepOpen && st.querySelector('.v76-fmt')) st.querySelector('.v76-fmt').open = true;
  }

  /* =====================================================================
     2) 內部拜訪紀錄（只在 staff=1；公開版下列函式一律不碰 localStorage）
     ===================================================================== */
  var VKEY = 'swV76visits';
  var NOTE_MAX = 40;
  function vLoad() {
    if (!STAFF) return { v: 1, visits: {} };
    var o = null;
    try { o = JSON.parse(LS.get(VKEY) || 'null'); } catch (e) { o = null; }
    if (!o || o.v !== 1 || !o.visits || typeof o.visits !== 'object' || Array.isArray(o.visits)) o = { v: 1, visits: {} };
    return o;
  }
  function vSave(o) { return STAFF ? LS.set(VKEY, JSON.stringify(o)) : false; }
  function vGet(k) { var r = vLoad().visits[k]; return r && validPastDate(r.date) ? r : null; }
  function vBand(r) {
    if (!r) return 'none';
    var d = daysAgo(r.date);
    return d <= 30 ? 'g' : d <= 90 ? 'y' : 'r';
  }
  var VCOL = { g: '#2e9d57', y: '#e6b000', r: '#d64545', none: '#9aa0a6' };
  var VLAB = { g: '30 天內', y: '31–90 天', r: '超過 90 天', none: '未記錄' };
  function agoTxt(d) { return d === 0 ? '今天' : d === 1 ? '昨天' : d + ' 天前'; }

  function visitBlock(k, msg) {
    if (!STAFF) return '';
    var r = vGet(k), today = tpeToday(), sp = k.split('|');
    var now = r
      ? '<b>' + esc(r.date) + '</b><span class="v76-ago b-' + vBand(r) + '">' + esc(agoTxt(daysAgo(r.date))) + '</span>' + (r.note ? '<div class="v76-vnote">備註：' + esc(r.note) + '</div>' : '')
      : '<span class="v76-none">尚未記錄</span>';
    return '<div class="v76-vis" data-v76-vk="' + esc(k) + '" role="group" aria-label="' + esc(sp[1] || '') + ' 上次拜訪（內部）">' +
      '<div class="v76-h"><span class="v75-sb">內部</span>上次拜訪</div>' +
      '<div class="v76-vnow">' + now + '</div>' +
      '<div class="v76-vf">' +
      '<button type="button" class="v76-vb pri" data-v76-v="today">今天已訪</button>' +
      '<input type="date" class="v76-vd" data-v76-vd max="' + today + '" value="' + esc(r ? r.date : '') + '" aria-label="拜訪日期（不可選未來）">' +
      '<input type="text" class="v76-vn" data-v76-vn maxlength="' + NOTE_MAX + '" value="' + esc(r ? r.note : '') + '" placeholder="備註（最多 ' + NOTE_MAX + ' 字）" aria-label="拜訪備註（最多 ' + NOTE_MAX + ' 字）">' +
      '<button type="button" class="v76-vb" data-v76-v="save">儲存</button>' +
      '<button type="button" class="v76-vb" data-v76-v="clear"' + (r ? '' : ' disabled') + '>清除</button>' +
      '</div>' +
      '<div class="v76-vmsg" role="status">' + esc(msg || '') + '</div>' +
      '<div class="v76-vsrc">紀錄只存在本機瀏覽器，不會上傳、不進分享連結。</div></div>';
  }
  /* 彈窗與手機底部卡裡同一里的區塊一起換新 */
  function refreshVisitDOM(k, msg) {
    Array.prototype.forEach.call(document.querySelectorAll('.v76-vis'), function (el) {
      var kk = el.getAttribute('data-v76-vk');
      if (k && kk !== k) return;
      el.outerHTML = visitBlock(kk, kk === k ? msg : '');
    });
    var m = window.map, pp = m && m._popup;
    /* 不用 pp.update()（會用綁定時的 HTML 重寫）；只重算版面與位置，同 v74 */
    if (pp && pp._container && pp._container.querySelector('.v76-vis') && pp._updateLayout) { pp._updateLayout(); pp._updatePosition(); }
  }
  function repaintVisit() {
    var fb = $('fb');
    if (STAFF && fb && fb.value === 'visit' && typeof window.base === 'function') window.base('visit');
    renderVisitBar();
  }
  function setVisit(k, date, note) {
    if (!STAFF || !knownKeys()[k]) return '找不到這個里';
    if (!validPastDate(date)) return '日期格式不對或在未來';
    note = String(note || '').trim();
    if (note.length > NOTE_MAX) return '備註最多 ' + NOTE_MAX + ' 字';
    var o = vLoad();
    o.visits[k] = { date: date, note: note, ts: Date.now() };
    if (!vSave(o)) return '瀏覽器無法儲存（可能是無痕模式或空間已滿）';
    return '';
  }
  function clearVisit(k) {
    if (!STAFF) return;
    var o = vLoad();
    delete o.visits[k];
    vSave(o);
  }
  function onVisitAct(el) {
    var box = el.closest('.v76-vis');
    if (!box) return;
    var k = box.getAttribute('data-v76-vk'), act = el.getAttribute('data-v76-v');
    var dIn = box.querySelector('[data-v76-vd]'), nIn = box.querySelector('[data-v76-vn]');
    var err = '';
    if (act === 'today') err = setVisit(k, tpeToday(), nIn ? nIn.value : '');
    else if (act === 'save') {
      var d = dIn ? dIn.value : '';
      err = !d ? '請先選日期（或按「今天已訪」）' : setVisit(k, d, nIn ? nIn.value : '');
    } else if (act === 'clear') {
      if (!vGet(k)) return;
      if (!confirm('清除「' + (k.split('|')[1] || k) + '」的拜訪紀錄？')) return;
      clearVisit(k);
    } else return;
    if (err) { var mm = box.querySelector('.v76-vmsg'); if (mm) { mm.textContent = err; mm.classList.add('err'); } return; }
    refreshVisitDOM(k, act === 'clear' ? '已清除' : '已儲存');
    repaintVisit();
  }

  /* 填色與圖例（v61-votes.js fillStyle／setLegend 在 fb=visit 時呼叫） */
  function staffFill(p, mode) {
    if (!STAFF || mode !== 'visit' || !p) return null;
    return VCOL[vBand(vGet(p.d + '|' + p.li))];
  }
  function staffLegend(mode, lg, title, tip) {
    if (!STAFF || mode !== 'visit') return false;
    var cnt = { g: 0, y: 0, r: 0, none: 0 }, K = Object.keys(knownKeys());
    K.forEach(function (k) { cnt[vBand(vGet(k))]++; });
    lg.classList.add('swv-lg');
    if (title) title.textContent = '多久沒拜訪（內部）';
    if (tip) tip.textContent = '里心標籤：ABC（可切換舊名單／2022／2026 得票率 ABC）。';
    lg.innerHTML = '<div class="v75-slg">' + ['g', 'y', 'r', 'none'].map(function (b) {
      return '<span><i class="v75-sw" style="background:' + VCOL[b] + '" aria-hidden="true"></i>' + VLAB[b] + '<b>' + cnt[b] + ' 里</b></span>';
    }).join('') + '</div>' +
      '<div class="v75-slgn">依上次拜訪日期到今天（台北時間）的天數著色。紀錄只存在本機瀏覽器，換裝置或清除瀏覽資料就沒有；請定期用「匯出拜訪紀錄」備份。內部視角。</div>';
    return true;
  }

  /* 匯入／匯出 */
  function checkImport(obj) {
    if (!obj || typeof obj !== 'object' || obj.v !== 1 || !obj.visits || typeof obj.visits !== 'object' || Array.isArray(obj.visits)) {
      return { bad: true, valid: {}, ok: 0, skip: 0 };
    }
    var known = knownKeys(), valid = {}, ok = 0, skip = 0;
    Object.keys(obj.visits).forEach(function (k0) {
      var k = String(k0).replace(/｜/g, '|'), r = obj.visits[k0];
      var note = r && r.note == null ? '' : r && r.note;
      if (!known[k] || !r || typeof r !== 'object' || !validPastDate(r.date) || typeof note !== 'string' || note.length > NOTE_MAX) { skip++; return; }
      var rec = { date: r.date, note: note, ts: typeof r.ts === 'number' && isFinite(r.ts) ? r.ts : 0 };
      if (valid[k] && !newer(rec, valid[k])) { skip++; return; } /* 同一檔案內重複的里：保留較新者 */
      if (!valid[k]) ok++; else skip++;
      valid[k] = rec;
    });
    return { bad: false, valid: valid, ok: ok, skip: skip };
  }
  function newer(a, b) { return a.date > b.date || (a.date === b.date && (a.ts || 0) > (b.ts || 0)); }
  function mergeVisits(valid) {
    var o = vLoad(), n = 0;
    Object.keys(valid).forEach(function (k) {
      var cur = o.visits[k];
      if (!cur || !validPastDate(cur.date) || newer(valid[k], cur)) { o.visits[k] = valid[k]; n++; }
    });
    vSave(o);
    return n;
  }
  /* 測試用：不經 confirm 直接合併 */
  function importVisits(obj) {
    if (!STAFF) return { ok: 0, skip: 0, staff: false };
    var c = checkImport(obj);
    if (c.bad) return { ok: 0, skip: 0, error: '格式不符（需要 v:1 與 visits 物件）' };
    var applied = mergeVisits(c.valid);
    refreshVisitDOM(null);
    repaintVisit();
    return { ok: c.ok, skip: c.skip, applied: applied };
  }
  function exportVisits() {
    if (!STAFF) return null;
    var o = vLoad();
    return { v: 1, visits: JSON.parse(JSON.stringify(o.visits)) };
  }
  function toast(t) {
    var f = V5().toast;
    if (typeof f === 'function') f(t); else alert(t);
  }
  function downloadVisits() {
    var o = exportVisits();
    if (!o) return;
    var blob = new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u;
    a.download = 'sw-visits-' + tpeToday().replace(/-/g, '') + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 1000);
    toast('已匯出拜訪紀錄 ' + Object.keys(o.visits).length + ' 里');
  }
  function onImportFile(inp) {
    var f = inp.files && inp.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      inp.value = '';
      var obj;
      try { obj = JSON.parse(String(rd.result)); } catch (e) { alert('匯入失敗：檔案不是有效的 JSON。'); return; }
      var c = checkImport(obj);
      if (c.bad) { alert('匯入失敗：格式不符（需要 "v":1 與 "visits" 物件）。'); return; }
      if (!c.ok) { alert('沒有可匯入的紀錄（略過 ' + c.skip + ' 筆）。'); return; }
      if (!confirm('有效 ' + c.ok + ' 筆、略過 ' + c.skip + ' 筆，將與現有紀錄合併（同一里保留日期較新者）')) return;
      var n = mergeVisits(c.valid);
      refreshVisitDOM(null);
      repaintVisit();
      toast('已匯入拜訪紀錄：更新 ' + n + ' 里（有效 ' + c.ok + '、略過 ' + c.skip + '）');
    };
    rd.onerror = function () { inp.value = ''; alert('匯入失敗：無法讀取檔案。'); };
    rd.readAsText(f);
  }
  function renderVisitBar() {
    var c = $('v76-vcnt');
    if (c) c.textContent = '本機已記錄 ' + Object.keys(vLoad().visits).length + ' 里';
  }
  function visitBarInit(n) {
    if (!STAFF || $('v76-vbar')) return;
    var sb = $('v75-sbar');
    if (!sb) { if (n > 0) setTimeout(function () { visitBarInit(n - 1); }, 300); return; }
    sb.insertAdjacentHTML('afterend',
      '<div id="v76-vbar" role="group" aria-label="拜訪紀錄（內部）"><span id="v76-vcnt"></span>' +
      '<button type="button" id="v76-vex" class="v76-pb">匯出拜訪紀錄（JSON）</button>' +
      '<button type="button" id="v76-vim" class="v76-pb">匯入拜訪紀錄（JSON）</button>' +
      '<input type="file" id="v76-vfile" accept="application/json,.json" hidden></div>');
    $('v76-vex').addEventListener('click', downloadVisits);
    $('v76-vim').addEventListener('click', function () { $('v76-vfile').click(); });
    $('v76-vfile').addEventListener('change', function () { onImportFile(this); });
    renderVisitBar();
  }

  /* 點里彈窗：服務成果＋（staff）上次拜訪；v61-votes.js popAll 呼叫 */
  function popBlock(p) {
    if (!p) return '';
    var k = p.d + '|' + p.li;
    return achBlock(k) + (STAFF ? visitBlock(k) : '');
  }

  /* 事件委派（捕獲階段：Leaflet 彈窗會擋 click 冒泡；同 v74） */
  document.addEventListener('click', function (e) {
    var t = e.target, el;
    if (!t || !t.closest) return;
    if (STAFF && (el = t.closest('[data-v76-v]'))) { e.stopPropagation(); onVisitAct(el); return; }
    if ((el = t.closest('#v76-prb'))) { printFocus(); }
  }, true);
  document.addEventListener('keydown', function (e) {
    /* 備註欄按 Enter＝儲存 */
    if (!STAFF || e.key !== 'Enter' || !e.target || !e.target.hasAttribute || !e.target.hasAttribute('data-v76-vn')) return;
    var b = e.target.closest('.v76-vis');
    var sv = b && b.querySelector('[data-v76-v="save"]');
    if (sv) { e.preventDefault(); onVisitAct(sv); }
  });

  /* =====================================================================
     3) 列印 A4 焦點簡報（數字來自 window.__v75 的 lists／agg／ovNums）
     ===================================================================== */
  function printBox() {
    var b = $('v76-print');
    if (!b) {
      b = document.createElement('div');
      b.id = 'v76-print';
      b.setAttribute('aria-hidden', 'true');
      document.body.appendChild(b);
    }
    return b;
  }
  function buildPrint() {
    var V = V5(), box = printBox();
    var F = V.lists && V.lists(), ok = F && V.ovNums && V.ovNums('大安');
    if (!ok) { box.innerHTML = '<section class="v76-pg"><h1>經營焦點</h1><p>得票資料尚未載入，請稍候再試。</p></section>'; return false; }
    var f2 = V.f2, fmtD = V.fmtD, fmtN = V.fmtN, vTxt = V.vTxt;
    var arw = function (x) { return x > 0 ? '↑' : x < 0 ? '↓' : '＝'; };
    var today = tpeToday();
    var chiefOf = function (d, li) { var o = V.chief && V.chief(d, li); return o ? { c: o.c, t: o.t && o.t.length ? o.t.join('、') : '未提供' } : { c: '未提供', t: '未提供' }; };
    var table = function (keys, d) {
      var rows = keys.filter(function (k) { return k.split('|')[0] === d; });
      var h = '<table class="v76-pt"><thead><tr><th>#</th><th>里名</th><th>2022 → 2026 得票率</th><th>升降（百分點）</th><th>里長</th><th>電話</th></tr></thead><tbody>';
      if (!rows.length) return h + '<tr><td colspan="6" class="na">本區無符合的里</td></tr></tbody></table>';
      return h + rows.map(function (k, i) {
        var r = F.R[k], li = k.split('|')[1], ch = chiefOf(d, li);
        return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(li) + '</td><td class="n">' + f2(r.s22) + '% → ' + f2(r.s26) + '%</td>' +
          '<td class="n">' + arw(r.ds) + ' ' + esc(fmtD(r.ds)) + '</td><td>' + esc(ch.c) + '</td><td class="n">' + esc(ch.t) + '</td></tr>';
      }).join('') + '</tbody></table>';
    };
    var html = ['大安', '文山'].map(function (d) {
      var o = V.ovNums(d), a = o.a;
      return '<section class="v76-pg">' +
        '<h1>' + d + '區 經營焦點</h1>' +
        '<div class="v76-pm">產生日期：' + today + '（台北時間）・資料：2022、2026 臺北市議員選舉第6選舉區各里得票（' + a.n + ' 里）</div>' +
        '<table class="v76-ps"><tbody>' +
        '<tr><th>得票數</th><td>' + fmtN(a.v22) + ' → <b>' + fmtN(a.v26) + '</b></td><td>' + arw(o.dv) + ' ' + esc(vTxt(o.dv)) + '</td></tr>' +
        '<tr><th>得票率</th><td>' + f2(o.s22) + '% → <b>' + f2(o.s26) + '%</b></td><td>' + arw(o.ds) + ' ' + esc(fmtD(o.ds)) + ' 百分點</td></tr>' +
        '<tr><th>升降里數</th><td colspan="2">上升 ' + a.up + ' 里、下降 ' + a.dn + ' 里</td></tr>' +
        '<tr><th>投票率</th><td>' + f2(o.t22) + '% → <b>' + f2(o.t26) + '%</b></td><td>' + arw(o.dt) + ' ' + esc(fmtD(o.dt)) + ' 百分點</td></tr>' +
        '</tbody></table>' +
        '<h2>高票但掉票（固樁警戒）</h2>' + table(F.drop, d) +
        '<h2>低基期暴漲（崛起經營）</h2>' + table(F.surge, d) +
        '<p class="v76-pr">規則・高票但掉票：' + esc(V.foRule('drop').replace(/^規則：/, '')) + '<br>規則・低基期暴漲：' + esc(V.foRule('surge').replace(/^規則：/, '')) +
        '<br>得票率＝得票÷有效票；投票率＝投票數÷選舉人數（範圍內各里加總）。里長與電話依各區公所里辦公處一覽表（2026-11-22 擷取）。</p>' +
        '</section>';
    }).join('');
    box.innerHTML = html;
    return true;
  }
  function printFocus() {
    if (!buildPrint()) { toast('得票資料尚未載入，請稍候再試'); return; }
    document.body.classList.add('v76-pr-on');
    var done = function () { document.body.classList.remove('v76-pr-on'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    try { window.print(); } catch (e) {}
    setTimeout(function () { if (!matchMedia('print').matches) done(); }, 1500);
  }

  /* =====================================================================
     面板 DOM、啟動
     ===================================================================== */
  function panelInit(n) {
    var fo = $('v75-fo');
    if (!fo) { if (n > 0) setTimeout(function () { panelInit(n - 1); }, 300); return; }
    if ($('v76-ach')) return;
    fo.insertAdjacentHTML('afterend',
      '<div class="sec v76-prw" id="v76-prw"><button type="button" id="v76-prb" class="v76-pb"><i class="ico i-list" aria-hidden="true"></i>列印本區焦點（A4）</button>' +
      '<small>大安、文山各一頁：總覽、高票但掉票、低基期暴漲（含里長電話）</small></div>' +
      '<div class="sec v76-ach-p" id="v76-ach" role="region" aria-label="服務成果">' +
      '<label class="v71-tg"><input type="checkbox" id="fach"><span class="sw" aria-hidden="true"></span><span class="tx">服務成果<small>已公開、已完工的項目（地圖標記＋點里彈窗）</small></span></label>' +
      '<div class="v76-ast" role="status"></div></div>');
    var cb = $('fach');
    cb.checked = achOn();
    cb.addEventListener('change', function () { LS.set(ACH_KEY, cb.checked ? '1' : '0'); achApply(true); });
    renderAchPanel();
  }
  function go() {
    if (!window.map || !window.V || !window.L) return setTimeout(go, 200);
    panelInit(30);
    achLoad();
    if (STAFF) {
      visitBarInit(30);
      /* 彈窗內容是綁定時的字串：每次打開都把拜訪區塊換成最新（桌機彈窗＋手機底部卡；index.html 的複製先執行） */
      window.map.on('popupopen', function () { if (document.querySelector('.v76-vis')) refreshVisitDOM(null); });
      /* 網址 fb=visit：v61 可能比 v76 早畫，資料到了再畫一次 */
      var rp = function () { var fb = $('fb'); if (fb && fb.value === 'visit' && typeof window.base === 'function') window.base('visit'); };
      if (window.__swv && window.__swv.ready) rp(); else addEventListener('swv-ready', rp);
    }
    /* 得票資料到了才有 v61 的彈窗：讓已綁定的彈窗也帶上 v76 區塊 */
    addEventListener('swv-ready', function () { if (ACH.state === 'ok' || STAFF) achApply(true); });
    if (STAFF && window.__swv && window.__swv.fill && typeof window.__swvRebind === 'function') { try { window.__swvRebind(); } catch (e) {} }
  }

  window.__v76 = {
    STAFF: STAFF,
    popBlock: popBlock, staffFill: staffFill, staffLegend: staffLegend,
    ach: ACH, achParse: achParse,
    importVisits: importVisits, exportVisits: exportVisits,
    buildPrint: buildPrint, print: printFocus,
    today: tpeToday
  };
  go();
})();

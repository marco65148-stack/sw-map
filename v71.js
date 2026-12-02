/* v71：全面設計翻修的行為層（只加 UI，不改任何資料、篩選或計算邏輯；樣式在 v71.css）。
   1) 面板控制項：#fd（行政區）改分段控制、#fb（里底色）與 #fab（ABC 來源）改自訂下拉。
      原生 <select> 仍在（隱藏），自訂 UI 只是改它的 value 並送出 change（bubbles，讓既有的分享網址 save() 照常吃到）；
      程式端改 value（網址還原、base()、離線停用選項）時，自訂 UI 會自動同步。
   2) 里心微徽章：選中（彈窗開著）或 hover 的里，對應的 .li-lb 加 .on／.hv 高亮；
      有選中的里時 body 加 .v71-focus，其他里界在 CSS 裡微微柔化，讓焦點在選中的里。
   沒有任何連外、沒有 3D；prefers-reduced-motion 由 CSS 處理。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var VD = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

  /* 程式改 select.value 時通知自訂 UI（只包這幾個 select 實例，讀寫行為與原生相同） */
  function watch(sel, cb) {
    if (sel.__v71w || !VD) return;
    sel.__v71w = 1;
    Object.defineProperty(sel, 'value', {
      configurable: true,
      get: function () { return VD.get.call(this); },
      set: function (v) { VD.set.call(this, v); cb(); }
    });
    sel.addEventListener('change', cb);
    new MutationObserver(cb).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  function fire(sel, v) {
    if (sel.value === v) return;
    sel.value = v;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  /* <label>行政區 <select></label> → <div class="v71-f"><span class="v71-fl">行政區</span><select>…</div>
     （label 換成 div：點自訂按鈕時不會把焦點轉給隱藏的原生 select；id 保留） */
  function field(sel) {
    var lab = sel.closest('label');
    var name = '';
    var box;
    if (lab) {
      box = document.createElement('div');
      if (lab.id) box.id = lab.id;
      Array.prototype.forEach.call(lab.childNodes, function (n) { if (n.nodeType === 3) name += n.textContent; });
      name = name.trim();
      lab.parentNode.replaceChild(box, lab);
      box.appendChild(sel);
    } else {
      box = sel.parentNode;
    }
    box.classList.add('v71-f');
    if (name) {
      var s = document.createElement('span');
      s.className = 'v71-fl';
      s.textContent = name;
      box.insertBefore(s, sel);
    }
    sel.classList.add('v71-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    return { box: box, name: name || sel.getAttribute('aria-label') || '' };
  }

  /* ---------- 分段控制（#fd） ---------- */
  function seg(sel) {
    if (!sel || sel.__v71) return;
    sel.__v71 = 1;
    var f = field(sel);
    var w = document.createElement('div');
    w.className = 'v71-seg';
    w.setAttribute('role', 'radiogroup');
    w.setAttribute('aria-label', f.name);
    f.box.appendChild(w);
    var sig = '';
    function build() {
      var opts = Array.prototype.slice.call(sel.options);
      var s2 = opts.map(function (o) { return o.value + '|' + o.textContent + '|' + o.disabled; }).join(',');
      if (s2 !== sig) {
        sig = s2;
        w.innerHTML = '<i class="ind" aria-hidden="true"></i>';
        w.style.setProperty('--n', opts.length);
        opts.forEach(function (o) {
          var b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'radio');
          b.dataset.v = o.value;
          b.textContent = o.textContent;
          b.disabled = o.disabled;
          b.onclick = function () { fire(sel, o.value); };
          w.appendChild(b);
        });
      }
      sync();
    }
    function sync() {
      var bs = w.querySelectorAll('button'), idx = 0;
      Array.prototype.forEach.call(bs, function (b, i) {
        var on = b.dataset.v === sel.value;
        if (on) idx = i;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
      });
      w.style.setProperty('--i', idx);
    }
    w.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var bs = Array.prototype.filter.call(w.querySelectorAll('button'), function (b) { return !b.disabled; });
      var i = bs.findIndex(function (b) { return b.dataset.v === sel.value; });
      var n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length];
      if (n) { e.preventDefault(); fire(sel, n.dataset.v); n.focus(); }
    });
    watch(sel, build); /* build 只有選項真的變了才重畫，其餘只同步選取狀態 */
    build();
  }

  /* ---------- 自訂下拉（#fb、#fab） ---------- */
  var openDD = null;
  function dd(sel) {
    if (!sel || sel.__v71) return;
    sel.__v71 = 1;
    var f = field(sel);
    var w = document.createElement('div');
    w.className = 'v71-dd';
    var lid = 'v71l-' + sel.id;
    w.innerHTML = '<button type="button" class="v71-ddb" aria-haspopup="listbox" aria-expanded="false" aria-controls="' + lid + '"><span class="t"></span><i class="ico i-chev" aria-hidden="true"></i></button>' +
      '<div class="v71-ddl" role="listbox" id="' + lid + '" tabindex="-1" hidden></div>';
    f.box.appendChild(w);
    var btn = w.firstChild, ls = w.lastChild, t = btn.querySelector('.t');
    btn.setAttribute('aria-label', f.name);
    ls.setAttribute('aria-label', f.name);
    function sync() {
      var o = sel.options[sel.selectedIndex];
      t.textContent = o ? o.textContent : '';
      if (!ls.hidden) list();
    }
    function list() {
      ls.innerHTML = '';
      Array.prototype.forEach.call(sel.options, function (o) {
        var it = document.createElement('div');
        it.className = 'opt' + (o.value === sel.value ? ' on' : '') + (o.disabled ? ' dis' : '');
        it.setAttribute('role', 'option');
        it.setAttribute('aria-selected', o.value === sel.value ? 'true' : 'false');
        if (o.disabled) it.setAttribute('aria-disabled', 'true');
        it.dataset.v = o.value;
        it.innerHTML = '<span></span><i class="ico i-check" aria-hidden="true"></i>';
        it.firstChild.textContent = o.textContent;
        ls.appendChild(it);
      });
    }
    function open() {
      if (openDD && openDD !== close) openDD();
      list();
      ls.hidden = false;
      w.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      openDD = close;
      var on = ls.querySelector('.opt.on') || ls.querySelector('.opt:not(.dis)');
      if (on) { on.classList.add('kb'); }
      ls.focus({ preventScroll: true });
    }
    function close(focusBtn) {
      if (ls.hidden) return;
      ls.hidden = true;
      w.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      if (openDD === close) openDD = null;
      if (focusBtn === true) btn.focus();
    }
    function pick(it) {
      if (!it || it.classList.contains('dis')) return;
      fire(sel, it.dataset.v);
      close(true);
    }
    btn.onclick = function () { if (ls.hidden) open(); else close(); };
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
    });
    ls.addEventListener('click', function (e) { pick(e.target.closest('.opt')); });
    ls.addEventListener('keydown', function (e) {
      var its = Array.prototype.filter.call(ls.querySelectorAll('.opt'), function (x) { return !x.classList.contains('dis'); });
      var cur = ls.querySelector('.opt.kb'), i = its.indexOf(cur);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var n = its[Math.max(0, Math.min(its.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
        if (cur) cur.classList.remove('kb');
        if (n) { n.classList.add('kb'); n.scrollIntoView({ block: 'nearest' }); }
      } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(cur); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close();
    });
    watch(sel, sync);
    sync();
  }
  document.addEventListener('click', function (e) {
    if (openDD && !(e.target.closest && e.target.closest('.v71-dd'))) openDD();
  }, true);

  function panelInit() {
    seg($('fd'));
    dd($('fb'));
    if ($('fbase')) dd($('fbase')); /* v75：面板「淺色底圖」下拉（取代左上 Leaflet 圖層控制）也用同一套自訂下拉 */
    if ($('fab')) dd($('fab'));
    else setTimeout(panelInit, 300);
  }

  /* ---------- 里心微徽章高亮＋選取聚焦 ---------- */
  function selInit() {
    var m = window.map;
    if (!m || !window.lbl || !window.V || !window.vote) return setTimeout(selInit, 200);
    var cur = null;
    var lbEl = function (f) {
      var i = window.V.features.indexOf(f);
      if (i < 0) return null;
      var L0 = window.lbl.getLayers()[i];
      var e = L0 && L0.getElement && L0.getElement();
      return e && e.querySelector('.li-lb');
    };
    var mark = function (f) {
      if (cur) cur.classList.remove('on');
      cur = f ? lbEl(f) : null;
      if (cur) cur.classList.add('on');
    };
    var chk = function () {
      var has = !!document.querySelector('.leaflet-overlay-pane path.li-sel');
      document.body.classList.toggle('v71-focus', has);
      if (!has) mark(null);
    };
    m.on('popupopen', function (e) {
      var s = e && e.popup && e.popup._source;
      setTimeout(function () {
        if (s && s.feature && s._path && s._path.classList.contains('li-sel')) mark(s.feature);
        chk();
      }, 0);
    });
    m.on('popupclose click', function () { setTimeout(chk, 0); });
    if ($('sx')) $('sx').addEventListener('click', function () { setTimeout(chk, 0); });
    var hov = function (g) {
      if (!g || g.__v71h) return;
      g.__v71h = 1;
      g.on('mouseover', function (e) { var el = e.layer && e.layer.feature && lbEl(e.layer.feature); if (el) el.classList.add('hv'); });
      g.on('mouseout', function (e) { var el = e.layer && e.layer.feature && lbEl(e.layer.feature); if (el) el.classList.remove('hv'); });
    };
    hov(window.vote);
    hov(window.abc);
    if (window.__swv && window.__swv.fill) hov(window.__swv.fill);
    addEventListener('swv-ready', function () { if (window.__swv) hov(window.__swv.fill); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', panelInit);
  else panelInit();
  selInit();
})();

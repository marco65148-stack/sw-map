/* v62：無障礙與手機圖層列小修。只加屬性／事件，不改圖層邏輯、不改資料。 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  /* A1 面板把手 #grab（div）可用鍵盤開關；#bpn 同步 aria-expanded */
  function a11y() {
    var g = $("grab"), P = $("panel"), bpn = $("bpn");
    if (g && !g.hasAttribute("tabindex")) {
      g.setAttribute("role", "button");
      g.setAttribute("tabindex", "0");
      g.setAttribute("aria-controls", "panel");
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); g.click(); }
      });
    }
    if (P) {
      var f = function () {
        var open = !P.classList.contains("collapsed");
        if (bpn) bpn.setAttribute("aria-expanded", open ? "true" : "false");
        if (g) g.setAttribute("aria-expanded", open ? "true" : "false");
      };
      new MutationObserver(f).observe(P, { attributes: true, attributeFilter: ["class"] });
      f();
    }
  }

  /* M1 手機圖層列：捲到底時拿掉右緣淡出；點到的 chip 自動捲進可視範圍 */
  /* v65：預設沒有 #chips（拜票／里辦／行程都關），等一陣子仍沒有就放棄，不再無限輪詢 */
  var chipTries = 0;
  function chips() {
    var C = $("chips");
    if (!C) { if (++chipTries <= 50) setTimeout(chips, 300); return; }
    var upd = function () {
      C.classList.toggle("v62-end", C.scrollLeft + C.clientWidth >= C.scrollWidth - 4);
    };
    C.addEventListener("scroll", upd, { passive: true });
    addEventListener("resize", upd);
    C.addEventListener("click", function (e) {
      var b = e.target && e.target.closest && e.target.closest("button");
      if (b && innerWidth <= 760 && b.scrollIntoView) {
        try { b.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); } catch (err) {}
      }
    });
    /* 里辦公處、行程 chip 是後續版本插入的，延後再算一次 */
    upd(); setTimeout(upd, 1500); setTimeout(upd, 4000);
    if (window.MutationObserver) new MutationObserver(upd).observe(C, { childList: true, subtree: true, characterData: true });
  }

  /* D1 一致性自檢（只讀、只寫 console）：圖例寫死的「上升 84／下降 12／持平 0」是否與 sw-votes.json 的箭頭欄位一致 */
  function selfCheck() {
    var S = window.__swv;
    if (!S || !S.rows) return;
    var up = 0, dn = 0, fl = 0;
    Object.keys(S.rows).forEach(function (k) {
      var a = S.rows[k] && S.rows[k].as;
      if (a === "↑") up++; else if (a === "↓") dn++; else fl++;
    });
    if (up !== 84 || dn !== 12 || fl !== 0) {
      console.warn("v62 自檢：升降圖例（84／12／0）與資料不一致：", up, dn, fl);
    }
  }
  if (window.__swv && window.__swv.ready) selfCheck();
  else addEventListener("swv-ready", selfCheck);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { a11y(); chips(); });
  else { a11y(); chips(); }
})();

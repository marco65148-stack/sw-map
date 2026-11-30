/* v61-votes（v65 改寫）：只負責「里 ABC」。
   - ABC 上色（abc 圖層樣式）、里心標籤字母、hover／搜尋用的字母（window.__abcLetter），依 #fab「ABC 來源」切換：
       list＝舊名單（預設，data.json 的 abc 欄）／y22＝2022 得票率 ABC／y26＝2026 得票率 ABC（sw-votes.json 的 a22／a26 欄）。
   - 圖例只畫 A／B／C 色；彈窗只寫「區＋里」與 ABC，不再插入得票、得票率、升降、投票率。
   - #fb 只剩 abc／none；舊網址 fb=sw26／sw22／swd／heat 或未知值一律回退 abc。
   - sw-votes.json 仍載入（y22／y26 要用），但不再畫得票率／升降色階。
   v61～v64 的得票率底色、升降箭頭、得票彈窗區塊已移除，原碼見 git 7e65d13:v61-votes.js。 */
(function () {
  const $ = (id) => document.getElementById(id);
  const ac = { A: "#d62728", B: "#ff7f0e", C: "#1f77b4" };
  const SRC_OK = { list: 1, y22: 1, y26: 1 };

  const SWV = {
    ready: false,
    ok: false,
    rows: null,
    matched: 0,
    missing: []
  };
  window.__swv = SWV;

  function normFb(v) {
    return v === "none" ? "none" : "abc";
  }

  function go() {
    if (!window.map || !window.V || !window.vote || !window.abc || !window.lbl || !window.__V) {
      return setTimeout(go, 50);
    }
    boot();
  }

  function lookup(p) {
    if (!SWV.rows || !p) return null;
    return SWV.rows[p.d + "|" + p.li] || null;
  }

  function curSrc() {
    const v = $("fab") && $("fab").value;
    return SRC_OK[v] ? v : "list";
  }

  function swLetter(p) {
    if (!p) return "";
    const src = curSrc();
    if (src === "y22" || src === "y26") {
      const r = lookup(p);
      if (!r) return "";
      return (src === "y22" ? r.a22 : r.a26) || "";
    }
    return p.abc || "";
  }
  window.__abcLetter = swLetter;

  function ensureHatch() {
    const svg = document.querySelector(".leaflet-overlay-pane svg, .leaflet-pane svg");
    if (!svg || svg.querySelector("#swv-hatch")) return;
    const NS = "http://www.w3.org/2000/svg";
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(NS, "defs");
      svg.insertBefore(defs, svg.firstChild);
    }
    const pat = document.createElementNS(NS, "pattern");
    pat.setAttribute("id", "swv-hatch");
    pat.setAttribute("patternUnits", "userSpaceOnUse");
    pat.setAttribute("width", "8");
    pat.setAttribute("height", "8");
    pat.setAttribute("patternTransform", "rotate(45)");
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("width", "8");
    r.setAttribute("height", "8");
    r.setAttribute("fill", "#9aa0a6");
    const ln = document.createElementNS(NS, "line");
    ln.setAttribute("x1", "0");
    ln.setAttribute("y1", "0");
    ln.setAttribute("x2", "0");
    ln.setAttribute("y2", "8");
    ln.setAttribute("stroke", "#fff");
    ln.setAttribute("stroke-width", "3");
    pat.appendChild(r);
    pat.appendChild(ln);
    defs.appendChild(pat);
  }

  /* abc 圖層樣式只包一次（v61～v64 每次切來源都多包一層） */
  function installAbcStyle() {
    if (abc.__v65abc) return;
    abc.__v65abc = 1;
    const prev = abc.options.style;
    abc.options.style = function (f) {
      const s = typeof prev === "function" ? prev(f) : Object.assign({}, prev || {});
      const letter = swLetter(f.properties);
      if (!letter && curSrc() !== "list") {
        /* 2022／2026 來源中查無此里（或資料尚未載入）：灰色斜線 */
        ensureHatch();
        s.fillColor = "url(#swv-hatch)";
        s.color = "#6b7280";
      } else {
        s.fillColor = ac[letter] || "#ccc";
      }
      return s;
    };
  }

  function restyleAbc() {
    if (map.hasLayer(abc)) abc.eachLayer(function (l) { abc.resetStyle(l); });
  }

  function refreshLabels() {
    if (!window.lbl || !lbl.getLayers) return;
    const layers = lbl.getLayers();
    const feats = V.features;
    for (let i = 0; i < layers.length; i++) {
      const p = feats[i] && feats[i].properties;
      if (!p) continue;
      const el = layers[i].getElement && layers[i].getElement();
      if (!el) continue;
      const b = el.querySelector(".li-sw b");
      if (!b) continue;
      const letter = swLetter(p);
      b.textContent = letter;
      b.className = letter;
    }
  }

  function popHTML(p) {
    const letter = swLetter(p);
    let v;
    if (letter) v = '<b style="color:' + (ac[letter] || "inherit") + '">' + letter + "</b>";
    else if (curSrc() === "list") v = "名單無此里";
    else v = SWV.ready ? "此來源無此里" : "資料載入中…";
    return "<b>" + p.d + "區 " + p.li + "</b><br>ABC：" + v;
  }

  function bindPops() {
    [vote, abc].forEach(function (g) {
      g.eachLayer(function (l) {
        if (l.feature && l.feature.properties) l.bindPopup(popHTML(l.feature.properties));
      });
    });
  }

  const TIP = "里心標籤：里名＋ABC（依「ABC 來源」切換）。";
  function setLegend(mode) {
    const title = document.querySelector(".sec.lg > b");
    const lg = $("lg");
    const tip = $("abctip");
    if (!lg) return;
    if (mode === "abc") {
      if (title) title.textContent = "里 ABC";
      lg.classList.add("swv-lg");
      lg.innerHTML =
        '<div class="swv-row">' + ["A", "B", "C"].map(function (k) {
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + ac[k] + ';margin-right:4px;vertical-align:middle;border:1px solid #0002"></i>' + k + "</span>";
        }).join("") + "</div>" +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">依「ABC 來源」切換（舊名單／2022／2026 得票率 ABC）。</div>';
    } else {
      if (title) title.textContent = "里底色：無";
      lg.classList.remove("swv-lg");
      lg.innerHTML = "";
    }
    if (tip) tip.textContent = TIP;
  }

  /* 由 index.html 的 base()／#fb 呼叫；boot() 時才掛到 window.base（在那之前 window.map 還不是 Leaflet 地圖） */
  function baseImpl(v) {
    v = normFb(v);
    map.removeLayer(vote);
    if (v === "abc") {
      if (!map.hasLayer(abc)) abc.addTo(map);
      abc.bringToBack();
      restyleAbc();
    } else {
      map.removeLayer(abc);
    }
    if ($("fb")) $("fb").value = v;
    setLegend(v);
    refreshLabels();
  }

  function onSrcChange() {
    restyleAbc();
    refreshLabels();
    bindPops();
  }

  function boot() {
    const q = new URLSearchParams(location.search);
    const urlFab = q.get("fab");
    const fab = $("fab");
    if (fab && urlFab && SRC_OK[urlFab]) fab.value = urlFab;
    if (fab) fab.onchange = onSrcChange;

    installAbcStyle();
    bindPops();
    window.base = baseImpl;
    /* 以主程式已決定的狀態為準：預設 abc；網址 fb=none 時為 none */
    baseImpl(map.hasLayer(abc) ? "abc" : "none");

    map.on("overlayadd overlayremove", function (e) {
      if (e.layer === abc) setLegend(map.hasLayer(abc) ? "abc" : "none");
    });
    map.on("layeradd", function () { setTimeout(refreshLabels, 0); });
    map.on("popupopen", function (e) {
      const pop = e && e.popup;
      if (!pop) return;
      pop.options.autoPanPaddingTopLeft = [40, 140];
      pop.options.autoPanPaddingBottomRight = [innerWidth > 700 ? 320 : 24, 80];
      if (typeof pop._adjustPan === "function") pop._adjustPan();
    });

    /* 讓分享網址帶上 fab（enc 在閉包裡，改寫 replaceState） */
    if (!history.replaceState.__swv) {
      const orig = history.replaceState.bind(history);
      history.replaceState = function (s, t, u) {
        try {
          if (typeof u === "string") {
            const url = new URL(u, location.href);
            const src = curSrc();
            if (src !== "list") url.searchParams.set("fab", src);
            else url.searchParams.delete("fab");
            u = url.pathname + url.search + url.hash;
          }
        } catch (e) {}
        return orig(s, t, u);
      };
      history.replaceState.__swv = 1;
    }

    const start = function () { loadRows(); };
    if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 0);
  }

  function loadRows() {
    fetch("sw-votes.json", { priority: "low" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(onData)
      .catch(function (err) {
        console.error("ABC 來源資料（sw-votes.json）載入失敗", err);
        SWV.ready = true;
        SWV.ok = false;
        SWV.error = String((err && err.message) || err);
        /* 只能用舊名單：停用 2022／2026 選項並切回 list */
        const fab = $("fab");
        if (fab) {
          ["y22", "y26"].forEach(function (v) {
            const o = fab.querySelector('option[value="' + v + '"]');
            if (o) {
              o.disabled = true;
              if (o.textContent.indexOf("離線") < 0) o.textContent += "（離線無資料）";
            }
          });
          if (fab.value !== "list") fab.value = "list";
        }
        onSrcChange();
      });
  }

  function onData(J) {
    SWV.rows = (J && J.rows) || {};
    const missing = [];
    let matched = 0;
    V.features.forEach(function (f) {
      const p = f.properties;
      if (lookup(p)) matched++;
      else missing.push(p.d + "|" + p.li);
    });
    SWV.matched = matched;
    SWV.missing = missing;
    if (matched !== V.features.length) {
      console.warn("ABC 來源資料與里界對不上：對上 " + matched + "／" + V.features.length, missing);
    }
    SWV.ok = matched === V.features.length;
    SWV.ready = true;
    onSrcChange();
    window.dispatchEvent(new Event("swv-ready"));
  }

  go();
})();

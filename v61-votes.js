/* v61：候選人 2022／2026 各里得票融入地圖。
   預設里底色＝2026 得票率。
   得票率 ABC 可切換：舊名單／2022 得票率／2026 得票率。
   v69：彈窗改成資料卡結構（文字順序與數字不變，只多包 class 與一條細得票率條）；里界 hover／選取加克制光暈（CSS class）。
   v70：彈窗再升級為 KPI 卡（樣式在 v70.css）；內容、公式、色階 breaks 一律不變。
   v71：彈窗加 2022／2026 雙環弧形儀表與投票率細長條（樣式在 v71.css）；文字、公式、色階一律不變。
   v73：彈窗改用 v73.js 的 2022 → 2026 SVG 曲線圖（得票數｜得票率、投票率），拿掉雙環儀表、啞鈴趨勢與細長條；lookup、公式、色階 breaks 不變。
   投票率只在彈窗。地圖不放全選區排名與「當選」。
   v64：拿掉 2024 總統得票率熱圖選項與彈窗中的總統得票率／分級；舊網址 fb=heat 回退為 sw26。
   v74：只做接線——popAll 里名下方接 v74.js 的「↓ 當選議員對照」按鈕；swSection 尾端接 v74.js 的「當選議員票數」卡；#fb 新增 cv26／cvd（依單一當選議員著色，填色與圖例由 v74.js 提供）。
   v75：只做接線——popAll 里名標題下方接 v75.js 的「里長聯絡卡」（window.__v75.chiefCard）。
   v75 第 2 步：只做接線——網址帶 staff=1（內部視角）時 #fb 多 rk1／rkme 兩個選項（填色、圖例、彈窗「本里名次（內部）」卡由 v75.js 提供）；
   沒有 staff=1 時這兩個選項根本不寫進 DOM，網址 fb=rk1／rkme 也會回退為 sw26。
   v76：只做接線——popAll 接 v76.js 的「服務成果（N）」與（staff=1 才有的）「上次拜訪」區塊（window.__v76.popBlock）；
   staff=1 時 #fb 多 visit「多久沒拜訪（內部）」（填色、圖例由 window.__v76.staffFill／staffLegend 提供）；公開版不寫進 DOM，網址 fb=visit 回退為 sw26。 */
(function () {
  const $ = (id) => document.getElementById(id);
  const ac = { A: "#d62728", B: "#ff7f0e", C: "#1f77b4" };
  const SW_MODES = { sw26: 1, sw22: 1, swd: 1, cv26: 1, cvd: 1 };
  /* v75：內部視角只看網址參數（不讀寫 localStorage）；這裡自己判斷，不依賴 v75.js 的載入時機 */
  const STAFF = (function () { try { return new URLSearchParams(location.search).get("staff") === "1"; } catch (e) { return false; } })();
  if (STAFF) { SW_MODES.rk1 = 1; SW_MODES.rkme = 1; SW_MODES.visit = 1; }
  const isStaffMode = (m) => STAFF && (m === "rk1" || m === "rkme");
  const isVisitMode = (m) => STAFF && m === "visit"; /* v76：多久沒拜訪（內部） */

  const SWV = {
    ready: false,
    ok: false,
    meta: null,
    rows: null,
    matched: 0,
    missing: [],
    fill: null
  };
  window.__swv = SWV;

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

  function fmtN(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function fmtPct(x) {
    return (Math.round(x * 100) / 100).toFixed(2);
  }
  function arHTML(a) {
    if (a === "↑") return '<span class="swv-up">↑</span>';
    if (a === "↓") return '<span class="swv-down">↓</span>';
    return '<span class="swv-flat">＝</span>';
  }
  function shareDeltaText(row) {
    const abs = Math.abs(row.ds);
    const rounded = Math.abs(Math.round(row.ds * 100) / 100);
    if (row.as !== "↑" && row.as !== "↓") {
      return arHTML(row.as) + " " + fmtPct(abs) + " 百分點";
    }
    if (rounded < 0.01) {
      return arHTML(row.as) + " <0.01 百分點";
    }
    const sign = row.as === "↓" ? "−" : "+";
    return arHTML(row.as) + " " + sign + fmtPct(abs) + " 百分點";
  }
  function voteDeltaText(row) {
    const sign = row.dv > 0 ? "+" : "";
    return arHTML(row.av) + " " + sign + fmtN(row.dv) + " 票";
  }

  function swLetter(p) {
    const src = ($("fab") && $("fab").value) || "list";
    if (src === "y22" || src === "y26") {
      const r = lookup(p);
      if (!r) return "";
      return src === "y22" ? r.a22 : r.a26;
    }
    return p.abc || "";
  }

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

  function missStyle() {
    ensureHatch();
    return { fillColor: "url(#swv-hatch)", fillOpacity: 0.55, color: "#6b7280", weight: 1 };
  }

  function binColor(val, breaks, colors) {
    for (let i = 0; i < colors.length; i++) {
      if (val < breaks[i + 1]) return colors[i];
    }
    return colors[colors.length - 1];
  }
  function deltaColor(row) {
    const ramp = SWV.meta.deltaRamp;
    if (row.as !== "↑" && row.as !== "↓") return ramp.flatColor;
    const abs = Math.abs(row.ds);
    const cols = row.as === "↑" ? ramp.upColors : ramp.downColors;
    return binColor(abs, ramp.breaksAbs, cols);
  }
  /* v72：淺色模式填色較透明（z≤13 0.32 → z≥17 0.12），讓底圖路名與里名透出來；深色模式維持原本 0.5 → 0.18。
     只改透明度，shareRamp breaks／顏色計算不變。切換日夜時 v72.js 會重套樣式。 */
  function isLight() {
    return document.body.classList.contains("light");
  }
  function fillOpacity(z) {
    if (isLight()) {
      if (z <= 13) return 0.32;
      if (z >= 17) return 0.12;
      return Math.round((0.32 - (z - 13) * (0.32 - 0.12) / 4) * 1000) / 1000;
    }
    if (z <= 13) return 0.5;
    if (z >= 17) return 0.18;
    return Math.round((0.5 - (z - 13) * (0.5 - 0.18) / 4) * 1000) / 1000;
  }

  function fillStyle(f) {
    const z = map.getZoom ? map.getZoom() : 13;
    const mode = $("fb") ? $("fb").value : "sw26";
    const row = lookup(f.properties);
    if (!row) {
      const s = missStyle();
      s.fillOpacity = fillOpacity(z);
      if (z >= 16) s.weight = 0.8;
      return s;
    }
    let fill;
    /* v74：依單一當選議員（議員資料未到時先用灰色，資料到了 v74.js 會重畫） */
    if (mode === "cv26" || mode === "cvd") fill = (window.__v74 && window.__v74.fill(f.properties, mode)) || "#9aa0a6";
    else if (isStaffMode(mode)) fill = (window.__v75 && window.__v75.staffFill && window.__v75.staffFill(f.properties, mode)) || "#9aa0a6"; /* v75：內部視角 */
    else if (isVisitMode(mode)) fill = (window.__v76 && window.__v76.staffFill && window.__v76.staffFill(f.properties, mode)) || "#9aa0a6"; /* v76：多久沒拜訪（內部） */
    else if (mode === "sw22") fill = binColor(row.s22, SWV.meta.shareRamp.breaks, SWV.meta.shareRamp.colors);
    else if (mode === "swd") fill = deltaColor(row);
    else fill = binColor(row.s26, SWV.meta.shareRamp.breaks, SWV.meta.shareRamp.colors);
    /* v72：淺色模式里界改深石板細線（藍圖感，白線在淺色底圖上看不到）；深色維持白線 */
    const s = { fillColor: fill, fillOpacity: fillOpacity(z), color: isLight() ? "rgba(15,23,42,.42)" : "rgba(255,255,255,.75)", weight: 1 };
    if (z >= 16) s.weight = 0.8;
    return s;
  }

  function swSection(p) {
    const row = lookup(p);
    if (!row) {
      return '<div class="swv-pop"><div class="swv-h">市議員得票（第6選舉區）</div><div class="miss">無本里得票資料</div></div>';
    }
    /* v69：文字內容與順序同 v61（2022 行、2026 行…），數字只多包 .cu（翻動）與 .swv-yr／.swv-m（得票率細條）。
       v70：改成 KPI 卡結構（文字、數字、順序、公式都不變，只多包 class）：
       2026 那一行是主 KPI（.kp-hero，大號等寬數字）；細條加刻度（.kp-tk，純裝飾）；
       升降兩行包成 badge（.kp-b up／down／flat，顏色同既有箭頭：升紅、降綠）；ABC 與投票率各一列。 */
    const dir = function (a) { return a === "↑" ? "up" : a === "↓" ? "down" : "flat"; };
    /* v77：年份格改三行——得票率（2026 大號）／得票數（加「票」，獨立放大）／灰色小字「有效票 N」；
       2026 格內併入得票率、得票數升降 badge（取代 v70 的 .kp-ds 獨立列）。數字、公式、色階都不變。 */
    const yr = function (y, s, v, e, hero) {
      return '<div class="swv-yr v77-yr y' + y + (hero ? " kp-hero" : "") + '"><i class="v71-key" aria-hidden="true" style="background:' + shareColor(s) + '"></i><span class="k">' + y + '</span><small class="v77-lb">得票率</small>' +
        '<span class="v77-l"><b class="pc"><span class="cu">' + fmtPct(s) + "</span>%</b>" +
        (hero ? '<span class="kp-b ' + dir(row.as) + '">' + shareDeltaText(row) + "</span>" : "") + "</span>" +
        '<span class="v77-l"><b class="v77-v"><span class="cu">' + fmtN(v) + "</span> 票</b>" +
        (hero ? '<span class="kp-b ' + dir(row.av) + '">' + voteDeltaText(row) + "</span>" : "") + "</span>" +
        '<small class="v77-e">有效票 ' + fmtN(e) + "</small></div>";
    };
    /* v77：投票率＋總投票（c 欄＝投票數＝有效票＋無效票）拉到年份格正下方 */
    const ppD = function (d) {
      const a = d > 0 ? "↑" : d < 0 ? "↓" : "＝";
      const r = Math.abs(Math.round(d * 100) / 100);
      const t = d === 0 ? fmtPct(0) : r < 0.01 ? "&lt;0.01" : (d < 0 ? "−" : "+") + fmtPct(Math.abs(d));
      return { c: dir(a), h: arHTML(a) + " " + t + " 百分點" };
    };
    const nD = function (d) {
      const a = d > 0 ? "↑" : d < 0 ? "↓" : "＝";
      return { c: dir(a), h: arHTML(a) + " " + (d > 0 ? "+" : d < 0 ? "−" : "") + fmtN(Math.abs(d)) + " 票" };
    };
    const tc = function (k, v26, v22, d) {
      return '<div class="v77-tc"><span class="v77-tk">2026 ' + k + '</span><b class="v77-tv">' + v26 + "</b>" +
        '<span class="kp-b ' + d.c + '">' + d.h + "</span>" +
        '<small class="v77-tp">2022 ' + v22 + "</small></div>";
    };
    const toBlock = function () {
      const hasC = typeof row.c22 === "number" && typeof row.c26 === "number";
      return '<div class="v77-to" role="group" aria-label="投票率與總投票">' +
        tc("投票率", '<span class="cu">' + fmtPct(row.t26) + "</span>%", fmtPct(row.t22) + "%", ppD(row.t26 - row.t22)) +
        (hasC ? tc("總投票", '<span class="cu">' + fmtN(row.c26) + "</span> 票", fmtN(row.c22) + " 票", nD(row.c26 - row.c22)) : "") +
        "</div>";
    };
    /* v73：拿掉 v71 雙環儀表、v72 啞鈴趨勢（.v72-tr）、得票率細條（.swv-m）與投票率細長條（.v71-to），
       改成兩張 SVG 曲線圖（v73.js 產生、樣式在 v73.css）：得票數｜得票率接在升降 badge 後；投票率接在投票率文字列前。
       2022／2026 讀數列改成左右兩格（.v73-rd）。文字、數字、順序、公式、色階 breaks 都不變。 */
    const ch = window.__v73 ? window.__v73.charts(row, p) : { vote: "", turn: "" };
    return (
      '<div class="swv-pop v73-pop"><div class="swv-h">市議員得票（第6選舉區）</div>' +
      '<div class="v71-rd v73-rd">' +
      yr("2022", row.s22, row.v22, row.e22, false) +
      yr("2026", row.s26, row.v26, row.e26, true) +
      "</div>" +
      toBlock() + /* v77：投票率＋總投票（年份格正下方、曲線圖之前） */
      ch.vote +
      '<div class="kp-abc"><span class="swv-nw">2022 得票率 ABC：' + grade(row.a22) + "（區內第" + row.k22 + '）</span>　<span class="swv-nw">2026 得票率 ABC：' + grade(row.a26) + "（區內第" + row.k26 + "）</span></div>" +
      ch.turn +
      /* v77：投票率圖標題已含升降，不再重複 v61 的 .kp-to 投票率文字列 */
      (STAFF && window.__v75 && window.__v75.rankCard ? window.__v75.rankCard(p) : "") + /* v75：內部視角「本里名次（內部）」卡，放在 v74 議員卡之前；公開版不呼叫 */
      (window.__v74 ? window.__v74.section(p) : "") + "</div>"
    );
  }

  /* v72：A／B／C 分級徽章（文字仍是同一個字母，只多包一層 class） */
  function grade(l) {
    if (!l) return "";
    return '<b class="v72-gr g' + l + '">' + l + "</b>";
  }
  function shareColor(s) {
    const rp = SWV.meta && SWV.meta.shareRamp;
    return rp ? binColor(s, rp.breaks, rp.colors) : "#756bb1";
  }

  function popAll(p) {
    /* v75：里名標題下方接 v75.js 的「里長聯絡卡」（HTML 字串；卡本身是 block，有卡就不再補 <br>） */
    const chief = window.__v75 && window.__v75.chiefCard ? window.__v75.chiefCard(p.d, p.li) : "";
    const head =
      '<b class="dc-li">' + p.d + "區 " + p.li + "</b>" + (chief || "<br>") +
      '<span class="kp-sub">ABC（名單）：' + (p.abc ? grade(p.abc) + "（第" + p.abcrank + "）" : "名單無此里") + "</span>" +
      (window.__v74 && window.__v74.jump ? window.__v74.jump() : "") + /* v74：↓ 當選議員對照 */
      (window.__v76 && window.__v76.popBlock ? window.__v76.popBlock(p) : ""); /* v76：服務成果（有資料才有）＋上次拜訪（staff=1 才有） */
    return '<div class="dc">' + head + swSection(p) + "</div>";
  }

  /* v73：v73.js（曲線圖）若比得票資料晚載入，重新產生已綁定的點里彈窗內容 */
  window.__swvRebind = function () {
    [SWV.fill, window.vote, window.abc].forEach(function (g) {
      if (!g || !g.eachLayer) return;
      g.eachLayer(function (l) {
        if (l.feature && l.feature.properties && l.getPopup && l.getPopup()) l.setPopupContent(popAll(l.feature.properties));
      });
    });
  };

  function bindPops(layer) {
    if (!layer || !layer.eachLayer) return;
    layer.eachLayer(function (l) {
      if (l.feature && l.feature.properties) l.bindPopup(popAll(l.feature.properties));
    });
  }

  function currentFb() {
    return $("fb") ? $("fb").value : "sw26";
  }

  function refreshAbcStyle() {
    if (!window.abc) return;
    const prev = abc.options.style;
    abc.options.style = function (f) {
      const s = typeof prev === "function" ? prev(f) : Object.assign({}, prev || {});
      const letter = swLetter(f.properties);
      const src = ($("fab") && $("fab").value) || "list";
      if (!letter && src !== "list") {
        const m = missStyle();
        s.fillColor = m.fillColor;
        s.color = m.color;
      } else {
        s.fillColor = ac[letter] || "#ccc";
      }
      return s;
    };
    if (map.hasLayer(abc)) abc.eachLayer(function (l) { abc.resetStyle(l); });
  }

  function refreshLabels() {
    if (!window.lbl || !lbl.getLayers) return;
    const layers = lbl.getLayers();
    const feats = V.features;
    const z = map.getZoom();
    const showAr = currentFb() === "swd" && z >= 15;
    for (let i = 0; i < layers.length; i++) {
      const m = layers[i];
      const p = feats[i] && feats[i].properties;
      if (!p) continue;
      const el = m.getElement && m.getElement();
      if (!el) continue;
      const b = el.querySelector(".li-sw b");
      const letter = swLetter(p);
      if (b) {
        b.textContent = letter || "";
        b.className = letter || "";
      }
      let ar = el.querySelector(".swv-ar");
      if (!ar) {
        ar = document.createElement("span");
        ar.className = "swv-ar";
        if (b && b.parentNode) b.parentNode.appendChild(ar);
        else {
          const sw = el.querySelector(".li-sw");
          if (sw) sw.appendChild(ar);
        }
      }
      const row = lookup(p);
      if (showAr && row) {
        ar.hidden = false;
        ar.textContent = row.as === "↑" ? "↑" : row.as === "↓" ? "↓" : "＝";
        ar.className = "swv-ar " + (row.as === "↑" ? "up" : row.as === "↓" ? "down" : "flat");
      } else {
        ar.hidden = true;
        ar.textContent = "";
        ar.className = "swv-ar";
      }
    }
  }

  const TIP = "里心標籤：ABC（可切換舊名單／2022／2026 得票率 ABC）。";
  function setLegend(mode) {
    const title = document.querySelector(".sec.lg > b");
    const lg = $("lg");
    const tip = $("abctip");
    if (!lg) return;
    if (window.__v74 && window.__v74.legend(mode, lg, title, tip)) return; /* v74：cv26／cvd */
    if (isStaffMode(mode) && window.__v75 && window.__v75.staffLegend && window.__v75.staffLegend(mode, lg, title, tip)) return; /* v75：rk1／rkme（內部視角） */
    if (isVisitMode(mode) && window.__v76 && window.__v76.staffLegend && window.__v76.staffLegend(mode, lg, title, tip)) return; /* v76：visit（內部視角） */
    if (mode === "sw22" || mode === "sw26") {
      const yr = mode === "sw22" ? "2022" : "2026";
      if (title) title.textContent = yr + " 得票率（里）";
      const ramp = SWV.meta.shareRamp;
      lg.classList.add("swv-lg");
      lg.innerHTML =
        '<div class="swv-bar">' + ramp.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</div>" +
        '<div class="swv-ax"><span>' + ramp.labels[0] + "</span><span>" + ramp.labels[ramp.labels.length - 1] + "</span></div>" +
        '<div class="swv-row">' + ramp.labels.map(function (lb, i) {
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + ramp.colors[i] + ";margin-right:4px;vertical-align:middle;border:1px solid #0002\"></i>" + lb + "</span>";
        }).join("") + "</div>" +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">兩屆共用同一把尺（約 1.43%–12.61%）。得票率＝得票÷有效票。</div>';
      if (tip) tip.textContent = TIP;
    } else if (mode === "swd") {
      if (title) title.textContent = "2022→2026 得票率升降（里）";
      const d = SWV.meta.deltaRamp;
      lg.classList.add("swv-lg");
      lg.innerHTML =
        '<div class="swv-row">' +
        '<span class="swv-up">↑ 上升 84 里</span>' +
        '<span class="swv-down">↓ 下降 12 里</span>' +
        "<span>＝ 持平 0 里</span></div>" +
        '<div class="swv-row" style="margin-top:6px">' +
        d.upColors.map(function (c, i) {
          const lb = i === 0 ? "升 未滿 1 百分點" : i === 1 ? "升 1–未滿 2" : "升 2 以上";
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + c + ";margin-right:4px;vertical-align:middle\"></i>" + lb + "</span>";
        }).join("") +
        d.downColors.map(function (c, i) {
          const lb = i === 0 ? "降 未滿 1 百分點" : i === 1 ? "降 1–未滿 2" : "降 2 以上";
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + c + ";margin-right:4px;vertical-align:middle\"></i>" + lb + "</span>";
        }).join("") +
        "</div>" +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">升紅 #D32F2F、降綠 #2E7D32；依未四捨五入百分點。兩位顯示相同仍可能是下降（例如群英里）。</div>';
      if (tip) tip.textContent = "放大（約 15 級以上）時，ABC 旁顯示升降箭頭。縮小時只看色塊，避免雜亂。";
    } else if (mode === "abc") {
      if (title) title.textContent = "ABC（里）";
      lg.classList.add("swv-lg");
      lg.innerHTML =
        '<div class="swv-row">' + ["A", "B", "C"].map(function (k) {
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + ac[k] + ';margin-right:4px;vertical-align:middle;border:1px solid #0002"></i>' + k + "</span>";
        }).join("") + "</div>" +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">依「ABC 來源」切換（舊名單／2022／2026 得票率 ABC）。</div>';
      if (tip) tip.textContent = TIP;
    } else {
      if (title) title.textContent = "里底色：無";
      lg.classList.remove("swv-lg");
      lg.innerHTML = "";
      if (tip) tip.textContent = TIP;
    }
  }

  function restyleFill() {
    if (SWV.fill && map.hasLayer(SWV.fill)) {
      SWV.fill.eachLayer(function (l) { SWV.fill.resetStyle(l); });
    }
  }

  function boot() {
    const q = new URLSearchParams(location.search);
    let urlFb = q.get("fb");
    const urlFab = q.get("fab");
    /* v64：已無 2024 總統得票率熱圖；舊分享網址 fb=heat 安全回退到 2026 得票率 */
    if (urlFb === "heat") urlFb = "sw26";

    /* 得票資料載入前先拿掉 ABC 色塊（除非網址明確指定 abc／none） */
    if (!urlFb || SW_MODES[urlFb]) {
      try { map.removeLayer(vote); } catch (e) {}
      try { map.removeLayer(abc); } catch (e) {}
    }

    setupUI(urlFab);
    const start = function () { loadVotes(urlFb); };
    if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 0);
  }

  function setupUI(urlFab) {
    const fb = $("fb");
    if (fb && !fb.getAttribute("data-swv")) {
      fb.setAttribute("data-swv", "1");
      fb.innerHTML =
        '<option value="sw26">2026 得票率</option>' +
        '<option value="sw22">2022 得票率</option>' +
        '<option value="swd">2022→2026 升降</option>' +
        '<option value="cv26">當選議員 2026 得票率</option>' +
        '<option value="cvd">當選議員 2022→2026 升降</option>' +
        /* v75：內部視角（staff=1）才有的兩個選項；公開版不產生 */
        (STAFF ? '<option value="rk1">本里第一名（議員）</option><option value="rkme">陳聖文本里名次</option><option value="visit">多久沒拜訪（內部）</option>' : "") + /* v76：visit */
        '<option value="abc">ABC</option>' +
        '<option value="none">無</option>';
      fb.value = "sw26";
    }
    if (!$("fab-wrap")) {
      const lab = document.createElement("label");
      lab.id = "fab-wrap";
      lab.innerHTML = 'ABC 來源 <select id="fab">' +
        '<option value="list">舊名單</option>' +
        '<option value="y22">2022 得票率 ABC</option>' +
        '<option value="y26">2026 得票率 ABC</option>' +
        "</select>";
      if (fb && fb.parentNode && fb.parentNode.parentNode) {
        fb.parentNode.insertAdjacentElement("afterend", lab);
      } else if ($("panel")) $("panel").appendChild(lab);
      if (urlFab && (urlFab === "y22" || urlFab === "y26" || urlFab === "list")) $("fab").value = urlFab;
    }
    const note = document.querySelector("#panel .note");
    if (note && !note.getAttribute("data-swv")) {
      note.setAttribute("data-swv", "1");
      note.insertAdjacentHTML("beforeend", "<br>投票率只顯示於點里彈窗。");
    }

    /* 讓分享網址帶上 fab（enc 在閉包裡，改寫 replaceState） */
    if (!history.replaceState.__swv) {
      const orig = history.replaceState.bind(history);
      history.replaceState = function (s, t, u) {
        try {
          if (typeof u === "string") {
            const url = new URL(u, location.href);
            const fab = $("fab");
            if (fab && fab.value && fab.value !== "list") url.searchParams.set("fab", fab.value);
            else url.searchParams.delete("fab");
            u = url.pathname + url.search + url.hash;
          }
        } catch (e) {}
        return orig(s, t, u);
      };
      history.replaceState.__swv = 1;
    }
  }

  function loadVotes(urlFb) {
    fetch("sw-votes.json", { priority: "low" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (J) {
        onData(J, urlFb);
      })
      .catch(function (err) {
        console.error("sw-votes 載入失敗", err);
        disableNewModes();
        SWV.ready = true;
        SWV.ok = false;
        SWV.error = String(err && err.message || err);
      });
  }

  function disableNewModes() {
    const fb = $("fb");
    if (!fb) return;
    ["sw26", "sw22", "swd", "cv26", "cvd", "rk1", "rkme", "visit"].forEach(function (v) { /* v75：rk1／rkme（v76：visit）只在 staff=1 時存在，不存在就略過 */
      const o = fb.querySelector('option[value="' + v + '"]');
      if (o) {
        o.disabled = true;
        if (o.textContent.indexOf("離線") < 0) o.textContent += "（離線無資料）";
      }
    });
    if (SW_MODES[fb.value]) {
      if (typeof origBase === "function") origBase("none");
      else fb.value = "none";
    }
  }

  let origBase = null;

  function onData(J, urlFb) {
    SWV.meta = J.meta;
    SWV.rows = J.rows;
    const missing = [];
    let matched = 0;
    V.features.forEach(function (f) {
      const p = f.properties;
      if (lookup(p)) matched++;
      else missing.push(p.d + "|" + p.li);
    });
    SWV.matched = matched;
    SWV.missing = missing;
    if (matched !== 96) {
      console.warn("得票資料與里界對不上：對上 " + matched + "／96", missing);
    } else {
      console.log("sw-votes：對上 96／96 里");
    }

    SWV.fill = L.geoJSON(V, {
      style: fillStyle,
      onEachFeature: function (f, l) { l.bindPopup(popAll(f.properties)); }
    });
    bindPops(vote);
    bindPops(abc);

    [vote, abc, SWV.fill].forEach(function (g) {
      g.eachLayer(function (l) {
        if (l.__swvHov) return;
        l.__swvHov = 1;
        l.on("mouseover", function () {
          if (innerWidth <= 700) return;
          l.setStyle({ weight: 3, color: "#00e5ff" });
          if (l._path) l._path.classList.add("li-hov");
        });
        l.on("mouseout", function () {
          if (g.resetStyle) g.resetStyle(l);
          if (l._path) l._path.classList.remove("li-hov");
        });
      });
    });

    /* v69：選取（點開彈窗）的里界加 .li-sel 光暈；手機彈窗會轉成底部卡並立刻關掉 Leaflet 彈窗，
       所以手機改在點地圖空白處或關閉底部卡時才清掉。 */
    let selL = null;
    const clearSel = function () {
      if (selL && selL._path) selL._path.classList.remove("li-sel");
      selL = null;
    };
    map.on("popupopen", function (e) {
      const src = e && e.popup && e.popup._source;
      if (!src || !src.feature || !src._path || ![vote, abc, SWV.fill].some(function (g) { return g && g.hasLayer && g.hasLayer(src); })) {
        clearSel();
        return;
      }
      clearSel();
      selL = src;
      src._path.classList.add("li-sel");
      if (src.bringToFront) src.bringToFront();
    });
    map.on("popupclose", function (e) {
      if (innerWidth > 700 && e && e.popup && e.popup._source === selL) clearSel();
    });
    map.on("click", function () { if (innerWidth <= 700) clearSel(); });
    if ($("sx")) $("sx").addEventListener("click", clearSel);

    origBase = window.base;
    window.base = function (v) {
      if (v === "heat") v = "sw26"; /* v64：熱圖已移除，回退 */
      if (SWV.fill) map.removeLayer(SWV.fill);
      map.removeLayer(vote);
      map.removeLayer(abc);
      if (v === "abc") {
        refreshAbcStyle();
        abc.addTo(map).bringToBack();
      } else if (SW_MODES[v]) {
        if (matched < 96 && SWV.fill) {
          /* 未滿 96：不開啟色塊；仍讓彈窗可用 */
          if ($("fb")) $("fb").value = "none";
          setLegend("none");
          refreshLabels();
          if (typeof window.save === "function") try { /* save 可能不在全域 */ } catch (e) {}
          return;
        }
        if ($("fb")) $("fb").value = v;
        SWV.fill.addTo(map).bringToBack();
        restyleFill(); /* v74：先加回地圖再重算色（原本在移除狀態下 restyleFill 會跳過，切換底色要等縮放才變色） */
      } else if (v === "none") {
        /* 只關底色 */
      } else if (origBase) {
        origBase(v);
      }
      if ($("fb")) $("fb").value = v;
      setLegend(v);
      refreshLabels();
    };

    $("fb").onchange = function (e) {
      window.base(e.target.value);
    };
    $("fab").onchange = function () {
      refreshAbcStyle();
      refreshLabels();
      /* 若正在看 ABC 色塊，重畫 */
      if (currentFb() === "abc") {
        if (map.hasLayer(abc)) abc.eachLayer(function (l) { abc.resetStyle(l); });
      }
    };

    map.on("overlayadd", function (e) {
      if ((e.layer === vote || e.layer === abc) && SWV.fill) map.removeLayer(SWV.fill);
    });
    map.on("zoomend", function () {
      restyleFill();
      refreshLabels();
    });
    map.on("layeradd", function () { setTimeout(refreshLabels, 0); });
    map.on("popupopen", function (e) {
      const pop = e && e.popup;
      if (!pop) return;
      pop.options.autoPanPaddingTopLeft = [40, 140];
      pop.options.autoPanPaddingBottomRight = [innerWidth > 700 ? 320 : 24, 80];
      /* v75：手機改由 v75.js 把點的里移到底部卡上方，這裡不再 autoPan（原本會把里推到底部卡後面） */
      if (innerWidth <= 700) return;
      if (typeof pop._adjustPan === "function") pop._adjustPan();
    });

    /* 套用預設或網址指定 */
    let want = "sw26";
    if (urlFb === "abc" || urlFb === "none" || SW_MODES[urlFb]) want = urlFb;
    if (SW_MODES[want] && matched < 96) want = "none";
    window.base(want);

    SWV.ok = matched === 96;
    SWV.ready = true;
    window.dispatchEvent(new Event("swv-ready"));
  }

  go();
})();

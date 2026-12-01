/* v61：候選人 2022／2026 各里得票融入地圖。
   預設里底色＝2026 得票率。
   得票率 ABC 可切換：舊名單／2022 得票率／2026 得票率。
   v69：彈窗改成資料卡結構（文字順序與數字不變，只多包 class 與一條細得票率條）；里界 hover／選取加克制光暈（CSS class）。
   v70：彈窗再升級為 KPI 卡（樣式在 v70.css）；內容、公式、色階 breaks 一律不變。
   v71：彈窗加 2022／2026 雙環弧形儀表與投票率細長條（樣式在 v71.css）；文字、公式、色階一律不變。
   投票率只在彈窗。地圖不放全選區排名與「當選」。
   v64：拿掉 2024 總統得票率熱圖選項與彈窗中的總統得票率／分級；舊網址 fb=heat 回退為 sw26。 */
(function () {
  const $ = (id) => document.getElementById(id);
  const ac = { A: "#d62728", B: "#ff7f0e", C: "#1f77b4" };
  const SW_MODES = { sw26: 1, sw22: 1, swd: 1 };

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
    if (mode === "sw22") fill = binColor(row.s22, SWV.meta.shareRamp.breaks, SWV.meta.shareRamp.colors);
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
    const tArrow = row.at ? " " + arHTML(row.at) : "";
    /* v69：文字內容與順序同 v61（2022 行、2026 行…），數字只多包 .cu（翻動）與 .swv-yr／.swv-m（得票率細條）。
       v70：改成 KPI 卡結構（文字、數字、順序、公式都不變，只多包 class）：
       2026 那一行是主 KPI（.kp-hero，大號等寬數字）；細條加刻度（.kp-tk，純裝飾）；
       升降兩行包成 badge（.kp-b up／down／flat，顏色同既有箭頭：升紅、降綠）；ABC 與投票率各一列。 */
    const yr = function (y, s, v, e) {
      return '<div class="swv-yr y' + y + (y === "2026" ? " kp-hero" : "") + '"><i class="v71-key" aria-hidden="true" style="background:' + shareColor(s) + '"></i><span class="k">' + y + "：</span>" +
        '<b class="pc"><span class="cu">' + fmtPct(s) + "</span>%</b>　" +
        '<span class="vn"><span class="cu">' + fmtN(v) + "</span>／" + fmtN(e) + " 有效票</span>" +
        '<i class="swv-m" aria-hidden="true"><s style="transform:scaleX(' + meter(s) + ");background-color:" + shareColor(s) + '"></s><u class="kp-tk"></u></i></div>';
    };
    const dir = function (a) { return a === "↑" ? "up" : a === "↓" ? "down" : "flat"; };
    /* v71：儀表板版面——左邊 2022／2026 雙環弧形儀表（.v71-g），右邊是原本兩年的文字列（.v71-rd）；
       投票率那行後面多一組 2022／2026 細長條（.v71-to，純視覺）。文字、數字、順序、公式、色階都不變。 */
    return (
      '<div class="swv-pop"><div class="swv-h">市議員得票（第6選舉區）</div>' +
      '<div class="v71-dash">' + gauge(row, dir(row.as)) + '<div class="v71-rd">' +
      yr("2022", row.s22, row.v22, row.e22) +
      yr("2026", row.s26, row.v26, row.e26) +
      "</div></div>" +
      '<div class="kp-ds"><span class="kp-b ' + dir(row.as) + '">得票率 ' + shareDeltaText(row) + "</span><br>" +
      '<span class="kp-b ' + dir(row.av) + '">得票數 ' + voteDeltaText(row) + "</span></div>" +
      trend(row, dir) +
      '<div class="kp-abc"><span class="swv-nw">2022 得票率 ABC：' + grade(row.a22) + "（區內第" + row.k22 + '）</span>　<span class="swv-nw">2026 得票率 ABC：' + grade(row.a26) + "（區內第" + row.k26 + "）</span></div>" +
      '<div class="kp-to">投票率：2022 ' + fmtPct(row.t22) + "% → 2026 " + fmtPct(row.t26) + "%" + tArrow +
      '<span class="v71-to" aria-hidden="true">' + toBar("22", row.t22) + toBar("26", row.t26) + "</span></div></div>"
    );
  }

  /* v71：弧形儀表（240°）。外環＝2026、內環＝2022，長度比例與細條 meter() 相同（兩屆共用一把尺），
     顏色仍用 shareRamp（shareColor）；中央是得票率升降百分點（同 shareDeltaText 的規則，最多兩位小數）。
     弧線用 pathLength=100＋stroke-dashoffset，展開動畫在 v71.css（reduced-motion 時直接顯示最終弧長）。純視覺，不影響任何計算。 */
  function arcD(r) {
    const cx = 40, cy = 40, a0 = 150 * Math.PI / 180, a1 = 390 * Math.PI / 180;
    return "M" + (cx + r * Math.cos(a0)).toFixed(2) + " " + (cy + r * Math.sin(a0)).toFixed(2) +
      "A" + r + " " + r + " 0 1 1 " + (cx + r * Math.cos(a1)).toFixed(2) + " " + (cy + r * Math.sin(a1)).toFixed(2);
  }
  function gauge(row, d) {
    const abs = Math.abs(row.ds), rounded = Math.abs(Math.round(row.ds * 100) / 100);
    let dt;
    if (d === "flat") dt = fmtPct(abs);
    else if (rounded < 0.01) dt = "&lt;0.01";
    else dt = (d === "down" ? "−" : "+") + fmtPct(abs);
    const ro = arcD(33), ri = arcD(25);
    const off = function (s) { return (100 - Number(meter(s)) * 100).toFixed(2); };
    /* 外環（2026）用 shareRamp 色；內環（2022）是對照基準，用中性灰（v71.css） */
    const arc = function (cls, dd, s, col) {
      return '<path class="tr ' + cls + '" d="' + dd + '" pathLength="100"/>' +
        '<path class="v ' + cls + '" d="' + dd + '" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="' + off(s) + '"' + (col ? ' style="stroke:' + col + '"' : "") + "/>";
    };
    /* v72：外圈精密刻度環（同一把尺 0→meterMax：每 5% 一小刻、每 25% 一大刻）＋ 2026 數值端點指示點；中央數字加 .cu 一起翻動（data-fin 為最終值） */
    const k26 = Number(meter(row.s26)), a26 = (150 + 240 * k26) * Math.PI / 180;
    return '<div class="v71-g ' + d + '" aria-hidden="true"><svg viewBox="0 0 80 64">' +
      '<path class="sc" d="' + ticks(false) + '"/><path class="sc mj" d="' + ticks(true) + '"/>' +
      '<path class="tk" d="' + arcD(29) + '" pathLength="100"/>' +
      arc("o", ro, row.s26, shareColor(row.s26)) +
      arc("n", ri, row.s22, null) +
      '<circle class="nd" cx="' + (40 + 33 * Math.cos(a26)).toFixed(2) + '" cy="' + (40 + 33 * Math.sin(a26)).toFixed(2) + '" r="2.4" style="stroke:' + shareColor(row.s26) + '"/>' +
      '<text class="dv cu" x="40" y="40">' + dt + '</text><text class="du" x="40" y="51">百分點</text></svg>' +
      '<small class="v71-gl"><i class="o" style="background:' + shareColor(row.s26) + '"></i>2026<i class="n"></i>2022</small></div>';
  }
  function ticks(major) {
    let d = "";
    for (let i = 0; i <= 20; i++) {
      const mj = i % 5 === 0;
      if (mj !== major) continue;
      const a = (150 + 240 * i / 20) * Math.PI / 180, r0 = mj ? 35.6 : 37, r1 = 39.4;
      d += "M" + (40 + r0 * Math.cos(a)).toFixed(2) + " " + (40 + r0 * Math.sin(a)).toFixed(2) +
        "L" + (40 + r1 * Math.cos(a)).toFixed(2) + " " + (40 + r1 * Math.sin(a)).toFixed(2);
    }
    return d;
  }
  /* v72：A／B／C 分級徽章（文字仍是同一個字母，只多包一層 class） */
  function grade(l) {
    if (!l) return "";
    return '<b class="v72-gr g' + l + '">' + l + "</b>";
  }
  /* v72：2022→2026 趨勢（啞鈴圖）。純視覺：空心點＝2022、實心點＝2026，連線顏色＝方向（升紅、降綠）。
     得票率用兩屆共用的尺（0→meterMax，與細條／儀表同一把尺）；投票率用固定 40–90% 的尺，兩端都標出刻度值，不誇大。 */
  function trend(row, dir) {
    meter(0);
    const lane = function (lb, a, b, lo, hi, dd, ax) {
      const p = function (v) { return Math.max(0, Math.min(100, (Number(v) - lo) / (hi - lo) * 100)); };
      const pa = p(a), pb = p(b), l = Math.min(pa, pb), w = Math.abs(pb - pa);
      return '<div class="ln ' + dd + '"><span class="lb">' + lb + "</span>" +
        '<span class="tk"><i class="cn" style="left:' + l.toFixed(2) + "%;width:" + w.toFixed(2) + "%;transform-origin:" + (pb >= pa ? "0" : "100%") + ' 50%"></i>' +
        '<i class="p a" style="left:' + pa.toFixed(2) + '%"></i><i class="p b" style="left:' + pb.toFixed(2) + '%"></i></span>' +
        '<span class="ax">' + ax + "</span></div>";
    };
    return '<div class="v72-tr" aria-hidden="true"><div class="hd"><span>2022 → 2026</span><span class="lg"><i class="a"></i>2022<i class="b"></i>2026</span></div>' +
      lane("得票率", row.s22, row.s26, 0, meterMax || 100, dir(row.as), "0–" + fmtPct(meterMax || 100) + "%") +
      lane("投票率", row.t22, row.t26, 40, 90, dir(row.at), "40–90%") +
      "</div>";
  }
  function toBar(y, t) {
    const k = Math.max(0, Math.min(1, Number(t) / 100)).toFixed(4);
    return '<i data-y="' + y + '"><s style="transform:scaleX(' + k + ')"></s></i>';
  }

  /* v69：得票率細條只是視覺比例（以兩屆共用色階尺的最大值為滿格），不影響任何計算、色階 breaks 或顯示數字 */
  let meterMax = 0;
  function meter(s) {
    if (!meterMax && SWV.rows) {
      Object.keys(SWV.rows).forEach(function (k) {
        const r = SWV.rows[k];
        meterMax = Math.max(meterMax, r.s22 || 0, r.s26 || 0);
      });
    }
    const k = meterMax > 0 ? s / meterMax : 0;
    return Math.max(0.02, Math.min(1, k)).toFixed(3);
  }
  function shareColor(s) {
    const rp = SWV.meta && SWV.meta.shareRamp;
    return rp ? binColor(s, rp.breaks, rp.colors) : "#756bb1";
  }

  function popAll(p) {
    const head =
      '<b class="dc-li">' + p.d + "區 " + p.li + "</b>" +
      '<br><span class="kp-sub">ABC（名單）：' + (p.abc ? grade(p.abc) + "（第" + p.abcrank + "）" : "名單無此里") + "</span>";
    return '<div class="dc">' + head + swSection(p) + "</div>";
  }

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
    ["sw26", "sw22", "swd"].forEach(function (v) {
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
        restyleFill();
        SWV.fill.addTo(map).bringToBack();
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

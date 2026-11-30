/* v61：陳聖文 2022／2026 各里得票融入地圖。
   預設里底色＝2026 得票率；賴清德 2024 熱圖可選。
   聖文 ABC 可切換：舊名單／2022 得票率／2026 得票率。
   投票率只在彈窗。地圖不放全選區排名與「當選」。
   畫面與彈窗標註「開票結果，以中選會公告為準」。 */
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
  function fillOpacity(z) {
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
    const s = { fillColor: fill, fillOpacity: fillOpacity(z), color: "rgba(255,255,255,.75)", weight: 1 };
    if (z >= 16) s.weight = 0.8;
    return s;
  }

  function swSection(p) {
    const row = lookup(p);
    if (!row) {
      return '<div class="swv-pop"><div class="swv-h">陳聖文 市議員得票（第6選舉區）</div><div class="miss">無本里得票資料</div><small class="swv-dis">開票結果，以中選會公告為準</small></div>';
    }
    const tArrow = row.at ? " " + arHTML(row.at) : "";
    return (
      '<div class="swv-pop"><div class="swv-h">陳聖文 市議員得票（第6選舉區）</div>' +
      "2022：" + fmtPct(row.s22) + "%　" + fmtN(row.v22) + "／" + fmtN(row.e22) + " 有效票<br>" +
      "2026：" + fmtPct(row.s26) + "%　" + fmtN(row.v26) + "／" + fmtN(row.e26) + " 有效票<br>" +
      "得票率 " + shareDeltaText(row) + "<br>" +
      "得票數 " + voteDeltaText(row) + "<br>" +
      '<span class="swv-nw">2022 得票率 ABC：' + row.a22 + "（區內第" + row.k22 + '）</span>　<span class="swv-nw">2026 得票率 ABC：' + row.a26 + "（區內第" + row.k26 + "）</span><br>" +
      "投票率：2022 " + fmtPct(row.t22) + "% → 2026 " + fmtPct(row.t26) + "%" + tArrow +
      '<small class="swv-dis">開票結果，以中選會公告為準</small></div>'
    );
  }

  function popAll(p) {
    const lai =
      "<b>" + p.d + "區 " + p.li + "</b><br>賴清德得票率：" +
      (p.share == null ? "無資料" : p.share + "%") +
      (p.share == null ? "" : " (" + p.lai + "/" + p.valid + "，區內第" + p.rank + ")") +
      (p.laiAbc ? "<br>賴 ABC：" + p.laiAbc + "（依 2024 得票率名次，切點比照聖文名單）" : "") +
      "<br>聖文 ABC（名單）：" + (p.abc ? p.abc + "（第" + p.abcrank + "）" : "名單無此里");
    return lai + swSection(p);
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

  function setLegend(mode) {
    const title = document.querySelector(".sec.lg > b");
    const lg = $("lg");
    const tip = $("abctip");
    if (!lg) return;
    if (!SWV.origLg) {
      SWV.origLg = lg.innerHTML;
      SWV.origTitle = title ? title.textContent : "";
      SWV.origTip = tip ? tip.innerHTML : "";
    }
    if (mode === "sw22" || mode === "sw26") {
      const yr = mode === "sw22" ? "2022" : "2026";
      if (title) title.textContent = "陳聖文 " + yr + " 得票率（里）";
      const ramp = SWV.meta.shareRamp;
      lg.classList.add("swv-lg");
      lg.innerHTML =
        '<div class="swv-bar">' + ramp.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</div>" +
        '<div class="swv-ax"><span>' + ramp.labels[0] + "</span><span>" + ramp.labels[ramp.labels.length - 1] + "</span></div>" +
        '<div class="swv-row">' + ramp.labels.map(function (lb, i) {
          return '<span><i style="display:inline-block;width:10px;height:10px;background:' + ramp.colors[i] + ";margin-right:4px;vertical-align:middle;border:1px solid #0002\"></i>" + lb + "</span>";
        }).join("") + "</div>" +
        '<div style="font-size:11px;opacity:.8;margin-top:4px">兩屆共用同一把尺（約 1.43%–12.61%）。得票率＝得票÷有效票。' +
        "<br>開票結果，以中選會公告為準。</div>";
      if (tip) tip.textContent = "里心標籤：上行聖文 ABC（可切換舊名單／2022／2026 得票率 ABC），下行賴 ABC（不上色）。";
    } else if (mode === "swd") {
      if (title) title.textContent = "陳聖文 2022→2026 得票率升降（里）";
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
        '<div style="font-size:11px;opacity:.8;margin-top:4px">升紅 #D32F2F、降綠 #2E7D32；依未四捨五入百分點。兩位顯示相同仍可能是下降（例如群英里）。' +
        "<br>開票結果，以中選會公告為準。</div>";
      if (tip) tip.textContent = "放大（約 15 級以上）時，聖文 ABC 旁顯示升降箭頭。縮小時只看色塊，避免雜亂。";
    } else {
      lg.classList.remove("swv-lg");
      lg.innerHTML = SWV.origLg;
      if (title) title.textContent = SWV.origTitle || "賴清德 2024 得票率（里）";
      if (tip) tip.innerHTML = SWV.origTip;
    }
  }

  function restyleFill() {
    if (SWV.fill && map.hasLayer(SWV.fill)) {
      SWV.fill.eachLayer(function (l) { SWV.fill.resetStyle(l); });
    }
  }

  function boot() {
    const q = new URLSearchParams(location.search);
    const urlFb = q.get("fb");
    const urlFab = q.get("fab");

    /* 先拿掉預設的賴清德熱圖，避免在得票資料載入前閃一下（除非網址明確指定 heat／abc／none） */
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
        '<option value="sw26">陳聖文 2026 得票率</option>' +
        '<option value="sw22">陳聖文 2022 得票率</option>' +
        '<option value="swd">陳聖文 2022→2026 升降</option>' +
        '<option value="heat">賴清德 2024 得票率</option>' +
        '<option value="abc">聖文 ABC</option>' +
        '<option value="none">無</option>';
      fb.value = "sw26";
    }
    if (!$("fab-wrap")) {
      const lab = document.createElement("label");
      lab.id = "fab-wrap";
      lab.innerHTML = '聖文 ABC 來源 <select id="fab">' +
        '<option value="list">舊名單</option>' +
        '<option value="y22">2022 得票率 ABC</option>' +
        '<option value="y26">2026 得票率 ABC</option>' +
        "</select>";
      if (fb && fb.parentNode && fb.parentNode.parentNode) {
        fb.parentNode.insertAdjacentElement("afterend", lab);
      } else if ($("panel")) $("panel").appendChild(lab);
      if (urlFab && (urlFab === "y22" || urlFab === "y26" || urlFab === "list")) $("fab").value = urlFab;
    }
    if (!$("swv-disclaimer")) {
      const d = document.createElement("div");
      d.id = "swv-disclaimer";
      d.textContent = "開票結果，以中選會公告為準";
      document.body.appendChild(d);
    }
    const note = document.querySelector("#panel .note");
    if (note && !note.getAttribute("data-swv")) {
      note.setAttribute("data-swv", "1");
      note.insertAdjacentHTML("beforeend", "<br>陳聖文 2022／2026 市議員得票為開票結果，以中選會公告為準。投票率只顯示於點里彈窗。");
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
        });
        l.on("mouseout", function () {
          if (g.resetStyle) g.resetStyle(l);
        });
      });
    });

    origBase = window.base;
    window.base = function (v) {
      if (SWV.fill) map.removeLayer(SWV.fill);
      map.removeLayer(vote);
      map.removeLayer(abc);
      if (v === "heat") {
        vote.addTo(map).bringToBack();
      } else if (v === "abc") {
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
      const disc = $("swv-disclaimer");
      if (disc) disc.style.visibility = "hidden";
      const pop = e && e.popup;
      if (!pop) return;
      pop.options.autoPanPaddingTopLeft = [40, 140];
      pop.options.autoPanPaddingBottomRight = [innerWidth > 700 ? 320 : 24, 80];
      if (typeof pop._adjustPan === "function") pop._adjustPan();
    });
    map.on("popupclose", function () {
      const disc = $("swv-disclaimer");
      if (disc) disc.style.visibility = "";
    });

    /* 套用預設或網址指定 */
    let want = "sw26";
    if (urlFb === "heat" || urlFb === "abc" || urlFb === "none" || SW_MODES[urlFb]) want = urlFb;
    if (SW_MODES[want] && matched < 96) want = "none";
    window.base(want);

    SWV.ok = matched === 96;
    SWV.ready = true;
    window.dispatchEvent(new Event("swv-ready"));
  }

  go();
})();

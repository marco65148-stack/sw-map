#!/usr/bin/env node
/* v68：today.json 上架前檢查（只讀，不改任何檔案、不連網路）。
   用法：
     node tools/validate-today.js                 # 檢查 repo 根目錄的 today.json
     node tools/validate-today.js 路徑/today.json
     node tools/validate-today.js --today 2026-12-01   # 指定「今天」（測試用；預設 Asia/Taipei 今天）
   結束碼：
     0 ＝ 全部通過（可能有「警告」，例如地址看起來不在大安／文山）
     1 ＝ 需要處理：有行程缺座標，或沒有明天的資料（今天沒有只列警告）
     2 ＝ 嚴重：檔案讀不到、JSON 壞掉、格式不是 {updated, days:[{date, events:[...]}]}
   地圖本身照樣會顯示缺座標的行程（清單標「地點未定，地圖上沒有點」），所以 1 只是提醒，不會讓網站壞掉。 */
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
let file = path.join(__dirname, '..', 'today.json');
let forceToday = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--today') forceToday = args[++i];
  else file = path.resolve(args[i]);
}

const out = { err: [], need: [], warn: [], ok: [] };
const E = (s) => out.err.push(s), N = (s) => out.need.push(s), W = (s) => out.warn.push(s), OK = (s) => out.ok.push(s);

const tpDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00+08:00'); d.setUTCDate(d.getUTCDate() + n); return tpDate(d); };
const TODAY = forceToday && /^\d{4}-\d{2}-\d{2}$/.test(forceToday) ? forceToday : tpDate(new Date());
const TOMORROW = addDays(TODAY, 1);

/* 里界（data.json 的 V）：用來判斷座標落在大安／文山哪個里；讀不到就只做文字判斷 */
let LI = [];
try {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data.json'), 'utf8'));
  LI = (D.V && D.V.features || []).map((f) => ({ d: f.properties.d, li: f.properties.li, g: f.geometry }));
} catch (e) { W('讀不到 data.json 里界，座標區域只能用文字判斷：' + e.message); }
function ring(lat, lng, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function liAt(lat, lng) {
  for (const x of LI) {
    const polys = x.g.type === 'Polygon' ? [x.g.coordinates] : x.g.type === 'MultiPolygon' ? x.g.coordinates : [];
    if (polys.some((p) => ring(lat, lng, p[0]) && !p.slice(1).some((h) => ring(lat, lng, h)))) return x;
  }
  return null;
}
const OTHER = /(中正|松山|信義|中山|萬華|大同|內湖|南港|士林|北投)區|新北市|桃園|基隆/;

function report(code) {
  const p = (tag, a) => a.forEach((s) => console.log(tag + ' ' + s));
  console.log('檢查 ' + file);
  console.log('今天（Asia/Taipei）＝' + TODAY + '，明天＝' + TOMORROW);
  p('  ✔', out.ok); p('  ⚠ 警告：', out.warn); p('  ✖ 需處理：', out.need); p('  ‼ 嚴重：', out.err);
  console.log(code === 0 ? '結果：通過（0）' : code === 1 ? '結果：需要處理（1）——補座標或補明天資料後再提交' : '結果：格式錯誤（2）——不要提交，先修好');
  process.exit(code);
}

let raw;
try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { E('讀不到檔案：' + e.message); report(2); }
let J;
try { J = JSON.parse(raw.replace(/^﻿/, '')); } catch (e) { E('JSON 無法解析：' + e.message); report(2); }
OK('JSON 可以解析');

if (!J || typeof J !== 'object' || Array.isArray(J)) { E('最外層不是物件 {updated, days}'); report(2); }
if (typeof J.updated !== 'string' || !J.updated.trim()) W('缺 updated（更新時間）字串；地圖與問句會顯示「未註明」');
else if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(J.updated)) W('updated 格式建議 YYYY-MM-DDTHH:MM+08:00，目前是「' + J.updated + '」');
else OK('updated＝' + J.updated);
if (!Array.isArray(J.days)) { E('缺 days 陣列（格式應為 {updated, days:[{date, events:[...]}]}）'); report(2); }

const FIELDS = ['start', 'end', 'title', 'place', 'address', 'lat', 'lng', 'note'];
const HM = /^\d{1,2}:\d{2}$/;
const seen = {};
let total = 0, noCoord = 0;
J.days.forEach((d, di) => {
  const at = 'days[' + di + ']';
  if (!d || typeof d !== 'object') { E(at + ' 不是物件'); return; }
  if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) { E(at + '.date 應為 YYYY-MM-DD，目前是 ' + JSON.stringify(d.date)); return; }
  if (seen[d.date]) W(d.date + ' 出現兩次；地圖只會用第一個');
  seen[d.date] = (seen[d.date] || 0) + 1;
  if (!Array.isArray(d.events)) { E(d.date + ' 缺 events 陣列'); return; }
  const tag = d.date === TODAY ? '（今天）' : d.date === TOMORROW ? '（明天）' : '（不是今明天，地圖不會顯示）';
  OK(d.date + tag + ' ' + d.events.length + ' 筆');
  if (d.date < TODAY) W(d.date + ' 已經過去，可以從 today.json 拿掉（不拿也不會顯示）');
  const live = d.date === TODAY || d.date === TOMORROW; /* 只有今明天會上地圖；其他天缺座標只列警告 */
  const NL = live ? N : W;
  d.events.forEach((e, ei) => {
    const w = d.date + ' 第' + (ei + 1) + '筆';
    if (!e || typeof e !== 'object') { E(w + ' 不是物件'); return; }
    if (live) total++;
    const missing = FIELDS.filter((k) => !(k in e));
    if (missing.length) W(w + ' 少欄位：' + missing.join('、') + '（地圖可讀，但建議補齊）');
    const name = '「' + (e.title || '（未命名）') + '」';
    if (!e.title) W(w + ' 沒有 title');
    if (e.start && !HM.test(String(e.start)) && isNaN(new Date(e.start))) W(w + name + ' start 看不懂：' + e.start);
    if (e.end && !HM.test(String(e.end)) && isNaN(new Date(e.end))) W(w + name + ' end 看不懂：' + e.end);
    if (!e.start) W(w + name + ' 沒寫開始時間（時間軸上不會出現）');
    if (HM.test(String(e.start || '')) && HM.test(String(e.end || '')) && String(e.end).padStart(5, '0') < String(e.start).padStart(5, '0')) W(w + name + ' 結束早於開始');
    const has = e.lat != null && e.lng != null && e.lat !== '' && e.lng !== '';
    const lat = Number(e.lat), lng = Number(e.lng);
    const text = [e.title, e.place, e.address].filter(Boolean).join(' ');
    if (!has) {
      if (live) noCoord++;
      NL(w + name + ' 缺座標（lat/lng）→ 地圖上沒有點' + (e.address ? '；地址：' + e.address : ''));
      if (OTHER.test(text)) W(w + name + ' 地址看起來不在大安／文山：' + (e.address || e.place));
      return;
    }
    if (!isFinite(lat) || !isFinite(lng) || lat < 21 || lat > 26.5 || lng < 118 || lng > 123) {
      if (live) noCoord++;
      NL(w + name + ' 座標不合理（' + e.lat + ', ' + e.lng + '）→ 地圖會當成沒座標；是否 lat/lng 寫反？');
      return;
    }
    const x = LI.length ? liAt(lat, lng) : null;
    if (LI.length && !x) W(w + name + ' 座標不在大安／文山里界內（' + lat + ', ' + lng + '）' + (e.address ? '；地址：' + e.address : ''));
    else if (x) OK(w + name + ' 座標在 ' + x.d + '區' + x.li);
    if (OTHER.test(text)) W(w + name + ' 地址文字看起來不在大安／文山：' + (e.address || e.place));
  });
});

if (!seen[TODAY]) W('沒有今天（' + TODAY + '）的資料');
if (!seen[TOMORROW]) N('沒有明天（' + TOMORROW + '）的資料');
if (!total) W('今明天沒有任何行程');
if (noCoord) N('今明天共 ' + noCoord + '／' + total + ' 筆沒有可用座標');

report(out.err.length ? 2 : out.need.length ? 1 : 0);

/* v76：靜態檢查（唯讀，不寫任何檔、不連外）。用法：node tools/v76-check.js
   1) achievements.json 格式（規則同 v76.js：url 必須 https、cat 不在清單 → 其他、其他欄位不合格 → 該筆無效）
   2) 全 repo（.git 除外）禁止字掃描；禁止字用 Unicode 跳脫寫，原始碼本身不出現
   3) 車隊 GPX 與車隊路線舊檔不存在
   4) sw.js PRE 內的檔案都存在、快取名、v76 檔已在 PRE；index.html 引用的本地 js／css 都存在
   5) sw-votes.json meta 已無 disclaimer */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let bad = 0, warn = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('  [不符] ' + msg); } };
const note = (msg) => { warn++; console.log('  [注意] ' + msg); };
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');

/* ---------- 1) achievements.json ---------- */
console.log('[1] achievements.json');
const S = JSON.parse(rd('sw-votes.json'));
const known = new Set(Object.keys(S.rows));
let A = null;
try { A = JSON.parse(rd('achievements.json')); } catch (e) { ok(false, 'achievements.json 無法解析：' + e.message); }
if (A) {
  ok(A.meta && A.meta.version === 1, 'meta.version 不是 1');
  ok(Array.isArray(A.items), 'items 不是陣列');
  const CATS = ['路平', '公園', '人行道', '交通', '其他'];
  const ids = new Set();
  (A.items || []).forEach((it, i) => {
    const tag = '第 ' + (i + 1) + ' 筆（' + (it && it.id) + '）';
    const e = [];
    if (!it || typeof it !== 'object') { ok(false, tag + ' 不是物件'); return; }
    if (typeof it.id !== 'string' || !/^[\w-]{1,40}$/.test(it.id)) e.push('id');
    else if (ids.has(it.id)) e.push('id 重複'); else ids.add(it.id);
    if (it.d !== '大安' && it.d !== '文山') e.push('d');
    if (typeof it.li !== 'string' || !known.has(it.d + '|' + it.li)) e.push('li（不是已知里）');
    ['title', 'summary'].forEach((k) => { if (typeof it[k] !== 'string' || !it[k].trim()) e.push(k); });
    if (typeof it.done !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(it.done)) e.push('done（YYYY-MM）');
    let u = null; try { u = new URL(it.url); } catch (x) {}
    if (!u || u.protocol !== 'https:') e.push('url（必須 https）');
    if (!CATS.includes(it.cat)) note(tag + ' cat 不在清單，畫面會以「其他」顯示');
    if ((it.lat != null || it.lng != null) && !(typeof it.lat === 'number' && typeof it.lng === 'number')) e.push('lat／lng（要嘛都省略、要嘛都填數字）');
    ok(!e.length, tag + ' 無效欄位：' + e.join('、'));
  });
  console.log('  items：' + (A.items || []).length + ' 筆');
}

/* ---------- 2) 禁止字 ---------- */
console.log('[2] 禁止字掃描');
/* 用碼位組字，讓原始碼本身不出現禁止字 */
const cc = (...a) => String.fromCharCode(...a);
const BAN = [cc(0x4e2d, 0x9078, 0x6703), cc(0x672c, 0x5e2d), cc(0x7b2c, 0x31, 0x33, 0x5e2d), cc(0x660e, 0x6d32)];
const NAME = cc(0x9673, 0x8056, 0x6587);
const NAME_OK = new Set(['sw-votes.json', 'council-votes.json', 'v74.js']);
const BIN = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|zip|pdf)$/i;
const files = [];
(function walk(d) {
  fs.readdirSync(path.join(root, d), { withFileTypes: true }).forEach((x) => {
    const rel = d ? d + '/' + x.name : x.name;
    if (x.name === '.git') return;
    if (x.isDirectory()) walk(rel); else if (!BIN.test(x.name)) files.push(rel);
  });
})('');
let hit = 0;
files.forEach((f) => {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  BAN.forEach((w) => { if (s.includes(w) || f.includes(w)) { hit++; ok(false, f + ' 含禁止字（' + escape(w) + '）'); } });
  if ((s.includes(NAME) || f.includes(NAME)) && !NAME_OK.has(f)) {
    if (f.startsWith('sweeper/') || /\.gpx$/.test(f)) return;
    note(f + ' 含候選人本名（允許清單外，請人工確認）');
  }
});
console.log('  掃描 ' + files.length + ' 個文字檔，禁止字 ' + hit + ' 處');

/* ---------- 3) 車隊舊檔 ---------- */
console.log('[3] 車隊 GPX／車隊路線舊檔');
const fleet = files.filter((f) => /^gpx-車隊/.test(f));
ok(!fleet.length, '仍有車隊 GPX：' + fleet.join('、'));
['v33.js', 'v33.css', 'v34.js', 'v35.js', 'v36.js', 'v37.js', 'v39.js', 'mc33.json', 'mc34.json', 'mc35.json', 'mc36.json', 'mc37.json', 'mc39.json']
  .forEach((f) => ok(!fs.existsSync(path.join(root, f)), f + ' 仍存在'));

/* ---------- 4) sw.js PRE、index.html ---------- */
console.log('[4] sw.js PRE／index.html');
const sw = rd('sw.js');
const vm = /const V='([^']+)'/.exec(sw);
ok(vm && vm[1] === 'sw-map-v76a', "快取名不是 'sw-map-v76a'");
const pm = /const PRE=\[([^\]]*)\]/.exec(sw);
ok(pm, '找不到 PRE');
const PRE = pm ? pm[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean) : [];
PRE.forEach((f) => { if (f !== './') ok(fs.existsSync(path.join(root, f)), 'PRE 內檔案不存在：' + f); });
['v76.js', 'v76.css', 'achievements.json'].forEach((f) => ok(PRE.includes(f), 'PRE 缺 ' + f));
/* 介面不得再出現維護說明或空狀態文案（說明改只在 README） */
;(function () {
  const help = String.fromCharCode(0x7dad, 0x8b77, 0x683c, 0x5f0f);
  const empty = String.fromCharCode(0x5c1a, 0x5f85, 0x532f, 0x5165, 0x5df2, 0x516c, 0x958b, 0x653f, 0x7e3e);
  ['v76.js', 'v76.css', 'index.html'].forEach((f) => {
    const t = rd(f);
    ok(!t.includes(help), f + ' 仍有介面維護說明');
    ok(!t.includes(empty), f + ' 仍有空狀態文案');
  });
})();

console.log('  PRE ' + PRE.length + ' 項');
const html = rd('index.html');
const refs = [];
html.replace(/<(?:script|link)[^>]+(?:src|href)="([^"]+\.(?:js|css))"/g, (m, u) => { if (!/^https?:|^data:/.test(u)) refs.push(u); return m; });
refs.forEach((f) => ok(fs.existsSync(path.join(root, f)), 'index.html 引用的檔案不存在：' + f));
ok(refs.includes('v76.js') && refs.includes('v76.css'), 'index.html 未載入 v76.js／v76.css');
ok(!/swgpx/.test(html), 'index.html 仍有 .swgpx');

/* ---------- 5) sw-votes.json meta ---------- */
console.log('[5] sw-votes.json meta');
ok(!('disclaimer' in S.meta), 'meta 仍有 disclaimer');

console.log(bad ? '\n共 ' + bad + ' 項不符' + (warn ? '、' + warn + ' 項注意' : '') : '\n全部相符' + (warn ? '（' + warn + ' 項注意，請人工確認）' : ''));
process.exitCode = bad ? 1 : 0;

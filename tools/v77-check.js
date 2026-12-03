/* v77：靜態檢查（唯讀，不寫任何檔、不連外）。用法：node tools/v77-check.js
   1) sw.js：快取名 sw-map-v77-polish、PRE 檔案都存在且含 v77.css／v77-polish.css；index.html 引用的本地 js／css 都存在，
      v77.css 在 v76.css 之後、v77-polish.css 在 v77.css 之後且為最後一個樣式檔
   2) 全 repo（.git 除外）禁止字 0 命中；候選人本名只在允許清單內；禁止字用碼位組字，原始碼本身不出現
   3) achievements.json 仍是 items: []
   4) 前端原始碼（*.js／*.css／index.html）不含介面維護說明文案
   5) 四指標加總（sw-votes.json 真實加總，不是平均）與預期一致；c 欄（投票數）≥ e 欄（有效票）
   6) 接線：彈窗有 .v77-yr／.v77-to 並用 c22／c26、不再輸出 .kp-ds／.kp-to；總覽有 .v77-kg／.v77-dl／.v77-alg；ovNums 公式未改 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let bad = 0, warn = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('  [不符] ' + msg); } };
const note = (msg) => { warn++; console.log('  [注意] ' + msg); };
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const cc = (...a) => String.fromCharCode(...a);

/* ---------- 1) sw.js PRE、index.html ---------- */
console.log('[1] sw.js PRE／index.html');
const sw = rd('sw.js');
const vm = /const V='([^']+)'/.exec(sw);
ok(vm && vm[1] === 'sw-map-v77-polish', "快取名不是 'sw-map-v77-polish'");
const pm = /const PRE=\[([^\]]*)\]/.exec(sw);
ok(pm, '找不到 PRE');
const PRE = pm ? pm[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean) : [];
PRE.forEach((f) => { if (f !== './') ok(fs.existsSync(path.join(root, f)), 'PRE 內檔案不存在：' + f); });
['v77-polish.css', 'v77.css', 'v76.js', 'v76.css', 'v75.js', 'v75.css', 'v61-votes.js', 'achievements.json'].forEach((f) => ok(PRE.includes(f), 'PRE 缺 ' + f));
console.log('  快取 ' + (vm && vm[1]) + '，PRE ' + PRE.length + ' 項');
const html = rd('index.html');
const refs = [];
html.replace(/<(?:script|link)[^>]+(?:src|href)="([^"]+\.(?:js|css))"/g, (m, u) => { if (!/^https?:|^data:/.test(u)) refs.push(u); return m; });
refs.forEach((f) => ok(fs.existsSync(path.join(root, f)), 'index.html 引用的檔案不存在：' + f));
ok(refs.includes('v77.css'), 'index.html 未載入 v77.css');
ok(refs.indexOf('v77.css') > refs.indexOf('v76.css'), 'v77.css 應在 v76.css 之後載入');
ok(refs.includes('v77-polish.css'), 'index.html 未載入 v77-polish.css');
ok(refs.indexOf('v77-polish.css') > refs.indexOf('v77.css'), 'v77-polish.css 應在 v77.css 之後載入');
ok(refs.filter((f) => /\.css$/.test(f)).pop() === 'v77-polish.css', 'v77-polish.css 應是最後載入的樣式檔');

/* ---------- 2) 禁止字 ---------- */
console.log('[2] 禁止字掃描');
const BAN = [cc(0x4e2d, 0x9078, 0x6703), cc(0x672c, 0x5e2d), cc(0x7b2c, 0x31, 0x33, 0x5e2d), cc(0x660e, 0x6d32)];
const NAME = cc(0x9673, 0x8056, 0x6587);
const NAME_OK = new Set(['sw-votes.json', 'council-votes.json', 'v74.js', 'v61-votes.js']);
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
['v77.css', 'v77-polish.css', 'v75.js', 'tools/v77-check.js'].forEach((f) => ok(!rd(f).includes(NAME), f + ' 不應新增候選人本名'));
console.log('  掃描 ' + files.length + ' 個文字檔，禁止字 ' + hit + ' 處');

/* ---------- 3) achievements.json ---------- */
console.log('[3] achievements.json');
let A = null;
try { A = JSON.parse(rd('achievements.json')); } catch (e) { ok(false, 'achievements.json 無法解析：' + e.message); }
ok(A && Array.isArray(A.items) && A.items.length === 0, 'achievements.json 的 items 不是空陣列');

/* ---------- 4) 介面維護說明 ---------- */
console.log('[4] 前端原始碼不含維護說明文案');
const help = cc(0x7dad, 0x8b77, 0x683c, 0x5f0f);
const empty = cc(0x5c1a, 0x5f85, 0x532f, 0x5165, 0x5df2, 0x516c, 0x958b, 0x653f, 0x7e3e);
files.filter((f) => !f.includes('/') && /\.(js|css)$/.test(f) || f === 'index.html' || f === 'tools/v77-check.js').forEach((f) => {
  const t = rd(f);
  ok(!t.includes(help), f + ' 含介面維護說明');
  ok(!t.includes(empty), f + ' 含空狀態文案');
});

/* ---------- 5) 四指標加總 ---------- */
console.log('[5] 四指標加總（sw-votes.json）');
const S = JSON.parse(rd('sw-votes.json'));
const G = {};
let cBad = 0, miss = 0;
Object.keys(S.rows).forEach((k) => {
  const r = S.rows[k], d = k.split('|')[0];
  ['v22', 'e22', 'v26', 'e26', 'c22', 'c26', 'el22', 'el26'].forEach((f) => { if (typeof r[f] !== 'number') miss++; });
  if (!(r.c22 >= r.e22 && r.c26 >= r.e26)) cBad++;
  [d, '*'].forEach((g) => {
    const a = G[g] || (G[g] = { n: 0, up: 0, dn: 0, v22: 0, e22: 0, v26: 0, e26: 0, c22: 0, c26: 0, el22: 0, el26: 0 });
    ['v22', 'e22', 'v26', 'e26', 'c22', 'c26', 'el22', 'el26'].forEach((f) => { a[f] += r[f]; });
    a.n++;
    if (r.ds > 0) a.up++; else if (r.ds < 0) a.dn++;
  });
});
ok(!miss, '有 ' + miss + ' 個欄位缺值');
ok(!cBad, '有 ' + cBad + ' 里的投票數小於有效票');
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const EXP = {
  '*': { n: 96, s: ['3.08', '4.21'], v: [8774, 12936], t: ['67.99', '71.83'], c: [292673, 312763], up: 84, dn: 12 },
  '大安': { n: 53, s: ['2.96', '3.64'], v: [4313, 5707], t: ['67.63', '70.61'], c: [150150, 159432], up: 41, dn: 12 },
  '文山': { n: 43, s: ['3.20', '4.80'], v: [4461, 7229], t: ['68.37', '73.14'], c: [142523, 153331], up: 43, dn: 0 }
};
Object.keys(EXP).forEach((g) => {
  const a = G[g], e = EXP[g];
  if (!a) { ok(false, g + ' 無資料'); return; }
  const got = {
    n: a.n, s: [f2(a.v22 / a.e22 * 100), f2(a.v26 / a.e26 * 100)], v: [a.v22, a.v26],
    t: [f2(a.c22 / a.el22 * 100), f2(a.c26 / a.el26 * 100)], c: [a.c22, a.c26], up: a.up, dn: a.dn
  };
  Object.keys(e).forEach((k) => ok(JSON.stringify(got[k]) === JSON.stringify(e[k]), g + ' ' + k + ' 預期 ' + JSON.stringify(e[k]) + '，實得 ' + JSON.stringify(got[k])));
  console.log('  ' + (g === '*' ? '全選區' : g) + '：得票率 ' + got.s.join('→') + '%、得票數 ' + got.v.join('→') + '、投票率 ' + got.t.join('→') + '%、總投票 ' + got.c.join('→') + '、升 ' + a.up + ' 降 ' + a.dn);
});

/* ---------- 6) 接線 ---------- */
console.log('[6] 彈窗／總覽接線');
const v61 = rd('v61-votes.js'), v75 = rd('v75.js'), v77c = rd('v77.css');
ok(/v77-yr/.test(v61) && /v77-to/.test(v61), 'v61-votes.js 缺 .v77-yr／.v77-to');
ok(/row\.c26/.test(v61) && /row\.c22/.test(v61), 'v61-votes.js 總投票未用 c22／c26');
ok(!/class="kp-ds"/.test(v61), 'v61-votes.js 仍輸出 .kp-ds 獨立升降列');
ok(!/class="kp-to"/.test(v61), 'v61-votes.js 仍輸出 .kp-to 投票率文字列');
ok(v61.indexOf('toBlock()') > 0 && v61.indexOf('toBlock()') < v61.indexOf('ch.vote +'), '投票率／總投票應在曲線圖之前');
ok(/window\.__v74\.section\(p\)/.test(v61) && /__v75\.rankCard/.test(v61), '議員票數卡或 staff 名次卡接線遺失');
ok(/v77-kg/.test(v75) && /v77-dl/.test(v75) && /<details class="v77-alg">/.test(v75), 'v75.js 缺 .v77-kg／.v77-dl／.v77-alg');
ok(/a\.c26/.test(v75) && /a\.c22/.test(v75), 'v75.js 總投票未用 a.c22／a.c26');
ok(v75.includes("var s22 = a.v22 / a.e22 * 100, s26 = a.v26 / a.e26 * 100, t22 = a.c22 / a.el22 * 100, t26 = a.c26 / a.el26 * 100;"), 'ovNums 公式被改動');
ok(/class="v77-ovk">得票率 /.test(v75) && /id="v75-ovs"/.test(v75), '手機總覽膠囊缺「得票率」字樣或 #v75-ovs');
ok(/--k-up/.test(v77c) && /--k-dn/.test(v77c) && /body\.light/.test(v77c), 'v77.css 缺升降色或淺色模式樣式');

console.log(bad ? '\n共 ' + bad + ' 項不符' + (warn ? '、' + warn + ' 項注意' : '') : '\n全部相符' + (warn ? '（' + warn + ' 項注意，請人工確認）' : ''));
process.exitCode = bad ? 1 : 0;

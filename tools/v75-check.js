/* v75：靜態檢查用（只讀 sw-votes.json／council-votes.json，不寫任何檔）。
   用法：node tools/v75-check.js
   規則與 v75.js 同一套（這裡獨立再寫一次，用來對照畫面）：
   D 經營焦點
     drop  高票但掉票：s22 ≥ 96 里 s22 由高到低第 32 名的值（前 1/3）且 ds < 0；依 ds 小→大
     surge 低基期暴漲：s22 < 全選區 2022 得票率（Σv22÷Σe22）且 ds ≥ 2（百分點）；依 ds 大→小
     down  所有掉票里：ds < 0；依 ds 小→大（與問地圖「哪些里掉票」同一份）
   E 總覽：大安／文山／全選區 得票數、得票率（Σv÷Σe）、升／降里數、投票率（Σc÷Σel）
   F 內部視角：本里第一名（議員）里數、self 本里名次 5 級里數、並列情形 */
const path = require('path');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'sw-votes.json'));
const C = require(path.join(root, 'council-votes.json'));
const R = S.rows, K = Object.keys(R);
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const fN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const sg = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + f2(Math.abs(x));
const sv = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + fN(Math.abs(x));
let bad = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('  [不符] ' + msg); } };

console.log('96 里：', K.length);
ok(K.length === 96, '里數不是 96');

/* ---------- D ---------- */
const sorted = K.map((k) => R[k].s22).sort((a, b) => b - a);
const th = sorted[31];
let V22 = 0, E22 = 0;
K.forEach((k) => { V22 += R[k].v22; E22 += R[k].e22; });
const avg22 = V22 / E22 * 100;
const nm = (k) => k.split('|')[1].replace(/里$/, '') + '（' + k.split('|')[0] + '）';
const line = (k, i) => { const r = R[k]; return '  ' + (i + 1) + '. ' + nm(k) + '  2022 ' + f2(r.s22) + '% → 2026 ' + f2(r.s26) + '%  ' + sg(r.ds) + ' 百分點  ' + sv(r.dv) + ' 票'; };
const drop = K.filter((k) => R[k].s22 >= th && R[k].ds < 0).sort((a, b) => R[a].ds - R[b].ds);
const surge = K.filter((k) => R[k].s22 < avg22 && R[k].ds >= 2).sort((a, b) => R[b].ds - R[a].ds);
const down = K.filter((k) => R[k].ds < 0).sort((a, b) => R[a].ds - R[b].ds);
console.log('\n[D] 前 1/3 門檻（第 32 高 s22）＝' + f2(th) + '%（未四捨五入 ' + th + '）；第 33 高＝' + f2(sorted[32]) + '%');
console.log('[D] 全選區 2022 得票率＝' + fN(V22) + '÷' + fN(E22) + '＝' + f2(avg22) + '%');
console.log('\n高票但掉票（' + drop.length + '）'); drop.forEach((k, i) => console.log(line(k, i)));
console.log('\n低基期暴漲（' + surge.length + '）'); surge.forEach((k, i) => console.log(line(k, i)));
console.log('\n所有掉票里（' + down.length + '）'); down.forEach((k, i) => console.log(line(k, i)));
const expDrop = ['黎和', '黎元', '芳和', '臨江', '龍陣', '黎孝', '通安', '通化', '法治'];
const expSurge = ['興福', '樟新', '景東', '萬興', '興業', '樟腳', '萬年', '興豐', '車層', '龍生'];
const st = (a) => a.map((k) => k.split('|')[1].replace(/里$/, '')).sort().join(',');
ok(st(drop) === expDrop.slice().sort().join(','), '高票但掉票 名單與預期不同');
ok(st(surge) === expSurge.slice().sort().join(','), '低基期暴漲 名單與預期不同');
ok(down.length === 12, '所有掉票里不是 12');
ok(down.every((k) => R[k].as === '↓') && K.filter((k) => R[k].as === '↓').length === 12, 'ds<0 與 as=↓ 不一致');
/* 邊界：ds 四捨五入兩位剛好 2.00 但未滿 2 的里（規則用未四捨五入值） */
K.forEach((k) => { const d = R[k].ds; if (d < 2 && Math.round(d * 100) / 100 >= 2 && R[k].s22 < avg22) console.log('  注意：' + nm(k) + ' ds=' + d + '（顯示 +2.00 但未達 2）'); });

/* ---------- E ---------- */
console.log('\n[E] 總覽（範圍加總）');
const exp = {
  '*': { s22: '3.08', s26: '4.21', v22: 8774, v26: 12936, t22: '67.99', t26: '71.83' },
  大安: { s22: '2.96', s26: '3.64', v22: 4313, v26: 5707, t22: '67.63', t26: '70.61', up: 41, dn: 12 },
  文山: { s22: '3.20', s26: '4.80', v22: 4461, v26: 7229, t22: '68.37', t26: '73.14', up: 43, dn: 0 }
};
['大安', '文山', '*'].forEach((g) => {
  const a = { v22: 0, e22: 0, v26: 0, e26: 0, c22: 0, el22: 0, c26: 0, el26: 0, up: 0, dn: 0, n: 0 };
  K.forEach((k) => {
    if (g !== '*' && k.split('|')[0] !== g) return;
    const r = R[k];
    ['v22', 'e22', 'v26', 'e26', 'c22', 'el22', 'c26', 'el26'].forEach((x) => { a[x] += r[x]; });
    if (r.ds > 0) a.up++; else if (r.ds < 0) a.dn++;
    a.n++;
  });
  const s22 = a.v22 / a.e22 * 100, s26 = a.v26 / a.e26 * 100, t22 = a.c22 / a.el22 * 100, t26 = a.c26 / a.el26 * 100;
  console.log('  ' + (g === '*' ? '全選區' : g) + '（' + a.n + ' 里）：得票 ' + fN(a.v22) + ' → ' + fN(a.v26) + '（' + sv(a.v26 - a.v22) + ' 票）；得票率 ' + f2(s22) + '% → ' + f2(s26) + '%（' + sg(s26 - s22) + ' 百分點）；升 ' + a.up + ' 里、降 ' + a.dn + ' 里；投票率 ' + f2(t22) + '% → ' + f2(t26) + '%');
  const e = exp[g];
  ok(f2(s22) === e.s22 && f2(s26) === e.s26, g + ' 得票率不符');
  ok(a.v22 === e.v22 && a.v26 === e.v26, g + ' 得票數不符');
  ok(f2(t22) === e.t22 && f2(t26) === e.t26, g + ' 投票率不符');
  if (e.up != null) ok(a.up === e.up && a.dn === e.dn, g + ' 升降里數不符');
  if (g === '*') {
    const T = S.meta.totals;
    ok(a.v22 === T.v22 && a.e22 === T.e22 && a.v26 === T.v26 && a.e26 === T.e26 && a.c22 === T.c22 && a.el22 === T.el22 && a.c26 === T.c26 && a.el26 === T.el26, '全選區加總與 meta.totals 不符');
  }
});

/* ---------- F ---------- */
console.log('\n[F] 內部視角（staff=1）');
const self = C.cands.findIndex((c) => c.self);
const first = {}, bins = [0, 0, 0, 0, 0], BIN = (r) => (r <= 3 ? 0 : r <= 6 ? 1 : r <= 9 ? 2 : r <= 11 ? 3 : 4);
let ties = 0, n22min = 99, n22max = 0;
K.forEach((k) => {
  const row = C.rows[k];
  ok(row && row.length === 13, k + ' 議員列不是 13 組');
  const mx = Math.max.apply(null, row.map((x) => x[0]));
  const top = row.map((x, i) => (x[0] === mx ? i : -1)).filter((i) => i >= 0);
  if (top.length > 1) { ties++; console.log('  本里第一名並列：' + nm(k) + ' ' + top.map((i) => C.cands[i].name).join('、')); }
  first[top[0]] = (first[top[0]] || 0) + 1;
  const r26 = 1 + row.filter((x) => x[0] > row[self][0]).length;
  bins[BIN(r26)]++;
  const has22 = row.filter((x) => x[1] != null).length;
  n22min = Math.min(n22min, has22); n22max = Math.max(n22max, has22);
});
console.log('  本里第一名（2026 本里得票最高；並列 ' + ties + ' 里）：');
C.cands.forEach((c, i) => console.log('    ' + c.name + '（' + c.party + '）' + (first[i] || 0) + ' 里'));
console.log('  self 本里名次（2026，13 人）：1–3 名 ' + bins[0] + '、4–6 名 ' + bins[1] + '、7–9 名 ' + bins[2] + '、10–11 名 ' + bins[3] + '、12–13 名 ' + bins[4] + ' 里');
console.log('  2022 有票數者每里 ' + n22min + '–' + n22max + ' 人（基準）');
ok(bins.reduce((a, b) => a + b, 0) === 96, '名次分級加總不是 96');

console.log(bad ? '\n共 ' + bad + ' 項不符' : '\n全部相符');
process.exitCode = bad ? 1 : 0;

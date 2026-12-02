/* v74：靜態檢查用（只讀 council-votes.json／sw-votes.json，不寫任何檔）。
   用法：node tools/v74-check.js
   1) 13 位當選議員：96 里加總 vs t26／t22，以及大安／文山 vs d26／d22
   2) 新進（2022 未參選本選區）人數；self 筆數
   3) rows key 與 sw-votes.json 是否完全一致；每列是否 13 組
   4) 範圍得票率（範圍總得票÷範圍總有效票）供對照畫面
   self 那位印本名。 */
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'council-votes.json'));
const S = require(path.join(root, 'sw-votes.json'));
const pct = (a, b) => (Math.round(a / b * 100 * 100) / 100).toFixed(2);
const nm = (c) => c.name;

const keys = Object.keys(C.rows), sk = Object.keys(S.rows);
const miss = sk.filter((k) => !C.rows[k]), extra = keys.filter((k) => !S.rows[k]);
console.log('rows：council', keys.length, '里｜sw-votes', sk.length, '里｜缺', miss.length, miss.join(','), '｜多', extra.length, extra.join(','));
let badLen = 0;
keys.forEach((k) => { if (!Array.isArray(C.rows[k]) || C.rows[k].length !== C.cands.length) { badLen++; console.log('列長不對', k); } });
console.log('cands', C.cands.length, '人｜self', C.cands.filter((c) => c.self).length, '人｜列長不對', badLen);

const E = { 大安: { e22: 0, e26: 0 }, 文山: { e22: 0, e26: 0 }, 全選區: { e22: 0, e26: 0 } };
sk.forEach((k) => {
  const d = k.split('|')[0], r = S.rows[k];
  [d, '全選區'].forEach((g) => { E[g].e22 += r.e22; E[g].e26 += r.e26; });
});
console.log('有效票加總', JSON.stringify(E));

let fresh = 0, bad = 0;
C.cands.forEach((c, i) => {
  const s = { 大安: { v22: 0, v26: 0, n22: 0 }, 文山: { v22: 0, v26: 0, n22: 0 } };
  keys.forEach((k) => {
    const d = k.split('|')[0], x = C.rows[k][i];
    s[d].v26 += x[0];
    if (x[1] != null) { s[d].v22 += x[1]; s[d].n22++; }
  });
  const sum26 = s.大安.v26 + s.文山.v26, sum22 = s.大安.v22 + s.文山.v22;
  const isNew = c.t22 == null;
  if (isNew) fresh++;
  const ok26 = sum26 === c.t26 && s.大安.v26 === c.d26.大安 && s.文山.v26 === c.d26.文山;
  const ok22 = isNew ? (s.大安.n22 + s.文山.n22 === 0) : (sum22 === c.t22 && s.大安.v22 === c.d22.大安 && s.文山.v22 === c.d22.文山);
  if (!ok26 || !ok22) bad++;
  console.log(
    String(i + 1).padStart(2), nm(c).padEnd(4, '　'), c.party.padEnd(5, '　'),
    '2026 加總', sum26, 't26', c.t26, ok26 ? 'OK' : '不符', '（大安', s.大安.v26, '/', c.d26.大安, '文山', s.文山.v26, '/', c.d26.文山, '）',
    isNew ? '｜2022 未參選（新進）' + (ok22 ? ' OK：96 里 v22 全為 null' : ' 不符：有非 null v22') :
      '｜2022 加總 ' + sum22 + ' t22 ' + c.t22 + (ok22 ? ' OK' : ' 不符') + '（大安 ' + s.大安.v22 + '/' + c.d22.大安 + ' 文山 ' + s.文山.v22 + '/' + c.d22.文山 + '）',
    '｜全選區得票率', isNew ? '—' : pct(sum22, E.全選區.e22) + '%', '→', pct(sum26, E.全選區.e26) + '%'
  );
});
console.log('新進（2022 未參選本選區）', fresh, '人｜加總不符', bad, '人');

/* self 與 sw-votes.json（self 得票）逐里一致性 */
const si = C.cands.findIndex((c) => c.self);
let selfBad = 0;
sk.forEach((k) => { const x = C.rows[k] && C.rows[k][si], r = S.rows[k]; if (!x || x[0] !== r.v26 || x[1] !== r.v22) selfBad++; });
console.log('self council-votes vs sw-votes 逐里不一致', selfBad, '里');

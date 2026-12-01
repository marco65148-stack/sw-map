/* v73：靜態檢查用（只讀 sw-votes.json／v53.js，不寫任何檔）。
   用法：node tools/v73-check.js
   1) 以真實加總算範圍基準（得票率＝總得票÷總有效票；投票率＝總投票數÷總選舉人數）
   2) 檢查 96 里升降方向與數字一致
   3) 列出 v53.js 里長欄位筆數 */
const path = require('path');
const root = path.join(__dirname, '..');
const d = require(path.join(root, 'sw-votes.json'));
const pct = (a, b) => (Math.round(a / b * 100 * 100) / 100).toFixed(2);

const agg = {};
for (const k in d.rows) {
  const r = d.rows[k], dd = k.split('|')[0];
  for (const g of [dd, '全選區']) {
    const a = agg[g] || (agg[g] = { n: 0, v22: 0, e22: 0, v26: 0, e26: 0, c22: 0, el22: 0, c26: 0, el26: 0 });
    for (const f of ['v22', 'e22', 'v26', 'e26', 'c22', 'el22', 'c26', 'el26']) a[f] += r[f];
    a.n++;
  }
}
for (const g in agg) {
  const a = agg[g];
  console.log(g, a.n + ' 里', '得票率', pct(a.v22, a.e22), '→', pct(a.v26, a.e26), '投票率', pct(a.c22, a.el22), '→', pct(a.c26, a.el26), JSON.stringify(a));
}
const T = d.meta.totals;
console.log('meta.totals', JSON.stringify(T));

let up = 0, dn = 0, fl = 0, tup = 0, tdn = 0, bad = 0, tmin = 1e9, tmax = 0, smax = 0;
for (const k in d.rows) {
  const r = d.rows[k];
  if (r.s26 > r.s22) up++; else if (r.s26 < r.s22) dn++; else fl++;
  if (r.t26 > r.t22) tup++; else if (r.t26 < r.t22) tdn++;
  const want = r.s26 > r.s22 ? '↑' : r.s26 < r.s22 ? '↓' : '＝';
  if (want !== r.as) { bad++; console.log('as 不一致', k, r.as, want); }
  if ((r.v26 > r.v22 ? '↑' : r.v26 < r.v22 ? '↓' : '＝') !== r.av) { bad++; console.log('av 不一致', k); }
  if ((r.t26 > r.t22 ? '↑' : r.t26 < r.t22 ? '↓' : '＝') !== r.at) { bad++; console.log('at 不一致', k, r.at); }
  if (Math.abs(r.t22 - r.c22 / r.el22 * 100) > 1e-6 || Math.abs(r.t26 - r.c26 / r.el26 * 100) > 1e-6) console.log('t 定義不一致', k);
  if (Math.abs(r.s22 - r.v22 / r.e22 * 100) > 1e-6 || Math.abs(r.s26 - r.v26 / r.e26 * 100) > 1e-6) console.log('s 定義不一致', k);
  tmin = Math.min(tmin, r.t22, r.t26); tmax = Math.max(tmax, r.t22, r.t26); smax = Math.max(smax, r.s22, r.s26);
}
console.log('得票率 升', up, '降', dn, '平', fl, '｜投票率 升', tup, '降', tdn, '｜方向不一致', bad);
console.log('投票率範圍', tmin.toFixed(2), tmax.toFixed(2), '得票率最大', smax.toFixed(2));
for (const k of ['大安|光明里', '文山|老泉里', '大安|黎和里']) {
  const r = d.rows[k];
  console.log(k, r.v22 + '票/' + pct(r.v22, r.e22) + '%', '→', r.v26 + '票/' + pct(r.v26, r.e26) + '%', '投票率', pct(r.c22, r.el22), '→', pct(r.c26, r.el26), r.as, r.av, r.at);
}

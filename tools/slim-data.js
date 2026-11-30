#!/usr/bin/env node
/* v68：把 data.json 精簡成主地圖實際用到的鍵（V 里界、CV 拜票路口）。
   index.html 只讀 D.V 與 D.CV；S／R／RD（停靠點、路線）自 v64 起已不再使用。
   用法：
     node tools/slim-data.js            # 只列出各鍵大小，不寫檔
     node tools/slim-data.js --write    # 覆寫 data.json（只留 KEEP 內的鍵）
   不影響 today.json（今明行程另外讀，格式與流程不變）。
   註：v68 實際產出的 data.json 是用位元組切片（只留原檔 V 與 CV 兩段原始位元組，未重新序列化）做的，
   內容與本腳本 --write 的結果等價（同樣兩個鍵、同樣的值）；本腳本留作日後重做／檢查用。 */
'use strict';
const fs = require('fs');
const path = require('path');
const KEEP = ['V', 'CV'];
const f = path.join(__dirname, '..', 'data.json');
const raw = fs.readFileSync(f);
const d = JSON.parse(raw);
console.log('data.json 目前', raw.length, 'bytes');
for (const k of Object.keys(d)) {
  console.log(' ', KEEP.includes(k) ? '保留' : '移除', k, Buffer.byteLength(JSON.stringify(d[k])), 'bytes');
}
const out = {};
for (const k of KEEP) {
  if (!(k in d)) { console.error('缺少必要鍵', k); process.exit(2); }
  out[k] = d[k];
}
if (!Array.isArray(out.V.features) || out.V.features.length !== 96) { console.error('V 里界不是 96 里'); process.exit(2); }
if (!Array.isArray(out.CV) || out.CV.length !== 22) { console.error('CV 不是 22 處'); process.exit(2); }
const txt = JSON.stringify(out);
console.log('精簡後', Buffer.byteLength(txt), 'bytes');
if (process.argv.includes('--write')) {
  fs.writeFileSync(f, txt);
  console.log('已寫入', f);
}

// 题库自检：每个内容、每档难度随机生成若干道题，检查答案、选项和讲解。
// 用法：node tests/check-generators.js [每档题数，默认 500]
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const start = html.indexOf('<script>\n{');
const stop = html.indexOf('/* ---------- 数据：孩子档案');
if (start < 0 || stop < 0) { console.error('找不到题库代码'); process.exit(1); }
const code = html.slice(start + '<script>\n{'.length, stop);
const N = +process.argv[2] || 500;
const run = new Function(code + '; return { SUBJ, setGR, ic, UNITS, unitSet };');
const { SUBJ, setGR, ic, UNITS, unitSet } = run();
let bad = 0, total = 0, G = 4;
const fail = (msg, k, t, L, q) => { bad++; if (bad <= 30) console.log(`✗ ${msg} [${k}/${t.id}/年级${G}/难度${L}]`, JSON.stringify({ q: q.q, a: q.a, opts: q.opts }).slice(0, 200)); };
for (const k in SUBJ) for (const t of SUBJ[k].t) for (G of t.g) for (const L of [1, 2, 3]) for (let i = 0; i < N; i++) {
  let q;
  setGR(G);
  try { q = t.gen(L); } catch (e) { bad++; console.log(`✗ 出题出错 [${k}/${t.id}/难度${L}]`, e.message); break; }
  total++;
  const text = (q.ex || '') + q.q + q.a + (q.opts || []).join();
  if (/undefined|NaN/.test(text)) fail('含 undefined/NaN', k, t, L, q);
  if (!q.ex && q.t !== 'write') fail('缺少讲解', k, t, L, q);
  if (q.t === 'num') {
    if (!/^\d{1,3}$/.test(q.a)) fail('数字答案格式不对', k, t, L, q);
    const m = q.q.replace(/<[^>]+>/g, '').match(/^([\d +−×()]+)= $/);
    if (m && eval(m[1].replace(/−/g, '-').replace(/×/g, '*')) != +q.a) fail('算式答案错误', k, t, L, q);
  } else if (q.t === 'choice') {
    if (q.pic) for (const o of q.opts) { const svg = ic(o); if (/undefined|NaN/.test(svg) || svg.length < 120) fail('图片画不出来: ' + o, k, t, L, q); }
    if (G === 0 && q.opts.length > 3) fail('小班选项太多', k, t, L, q);
    if (!q.opts.includes(q.a)) fail('正确答案不在选项里', k, t, L, q);
    if (q.opts.length < 2) fail('选项太少', k, t, L, q);
    if (new Set(q.opts).size !== q.opts.length) fail('选项重复', k, t, L, q);
  } else if (q.t === 'type') { if (!q.a || !q.lang) fail('拼写题缺字段', k, t, L, q); }
  else if (q.t === 'speak') { if (!q.text) fail('朗读题缺原文', k, t, L, q); }
  else if (q.t === 'write') { if (!q.q.includes('□')) fail('写字题缺方框', k, t, L, q); }
  else if (q.t === 'clockset') { if (!(q.h >= 1 && q.h <= 12 && q.m % 5 === 0 && q.m < 60)) fail('拨钟题时间不对', k, t, L, q); }
  else if (q.t === 'ruler') { if (!(+q.a === q.s + q.n && +q.a <= 10 && q.n >= 1)) fail('画线段题长度不对', k, t, L, q); }
  else if (q.t === 'order') { if (!q.alts.includes(q.a) || q.words.join('') === q.a || [...q.words].sort().join() !== [...q.a.match(/./gu)].length && false) fail('连词成句数据不对', k, t, L, q); const w = q.words.slice().sort().join('|'); if (!q.alts.every(s => s.length === q.words.join('').length)) fail('连词成句备选答案长度不对', k, t, L, q); }
  else if (q.t === 'sort') { const ok = q.items.length === q.key.length && new Set(q.items).size === q.items.length && q.bins.length >= 2 && q.key.every(b => b >= 0 && b < q.bins.length) && q.bins.every((b, i) => q.key.includes(i)); if (!ok) fail('分类题数据不对', k, t, L, q); }
  else fail('未知题型 ' + q.t, k, t, L, q);
}
// 单元同步练：每个单元生成一整套，检查题数和层次
setGR(4);
for (let u = 0; u < UNITS.length; u++) for (let i = 0; i < Math.max(20, N / 10); i++) {
  let S; try { S = unitSet(u); } catch (e) { bad++; console.log(`✗ 单元同步练出错 第${u + 1}单元`, e.message); break; }
  total += S.length;
  if (S.length !== 14) { bad++; if (bad <= 30) console.log(`✗ 第${u + 1}单元只出了 ${S.length} 题`); }
  for (const q of S) { if (!q.lay || !q.ex) { bad++; if (bad <= 30) console.log(`✗ 第${u + 1}单元题目缺层次或讲解`, q.q); } if (/undefined|NaN/.test(q.q + q.a + q.ex + (q.opts || []).join())) { bad++; if (bad <= 30) console.log(`✗ 第${u + 1}单元含 undefined`, q.q.slice(0, 80)); } if (q.t === 'choice' && !q.opts.includes(q.a)) { bad++; console.log('✗ 单元题答案不在选项里', q.q.slice(0, 60)); } }
}
console.log(`检查了 ${total} 道题，发现 ${bad} 个问题。`);
process.exit(bad ? 1 : 0);

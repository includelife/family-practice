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
const run = new Function(code + '; return { SUBJ, setGR, ic, NUNITS, mUnitSet, CNU, cnUnitSet, EXAMS, buildExam, genExam, setSem, MSEM, unitsFor, semExam, CSEM, cunitsFor, cnSemExam, setStd, topicsFor, setSubj: x => { subj = x; } };');
const { SUBJ, setGR, ic, NUNITS, mUnitSet, CNU, cnUnitSet, EXAMS, buildExam, genExam, setSem, MSEM, unitsFor, semExam, CSEM, cunitsFor, cnSemExam, setStd, topicsFor, setSubj } = run();
const NUM = /^(-?\d{1,9}(\.\d{1,4})?|\d{1,4}\/\d{1,4})$/;
// 内容检查：不雅词、选项里不能有第二个正确答案、判断题对错要均衡
const RUDE = /\b(cum|cums|fuck\w*|shit\w*|ass|tit|tits|dick|cock|piss|slut|whore|bitch|bastard|damn|hell|sex|porn|crap|fag|con|pute|merde|cul|bite)\b|操你|傻逼/i;
const judge = { '√': 0, '×': 0 };
const rude = q => { const m = RUDE.exec([q.q, q.a, ...(q.opts || []), q.ex].join(' ').replace(/<[^>]+>/g, ' ')); return m ? '出现不合适的词 ' + m[0] : ''; };
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const numBad = q => { if (!NUM.test(q.a)) return '数字答案格式不对'; if (q.a.includes('/')) { const [n, d] = q.a.split('/').map(Number); if (gcd(n, d) !== 1 || d === 1) return '分数不是最简'; } for (const ch of ['.', '/', '-']) if (q.a.includes(ch) && !(q.kb || []).includes(ch)) return '键盘缺少 ' + ch; return ''; };
const CH = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'chars.json'), 'utf8'));
let bad = 0, total = 0, G = 4;
const fail = (msg, k, t, L, q) => { bad++; if (bad <= 30) console.log(`✗ ${msg} [${k}/${t.id}/年级${G}/难度${L}]`, JSON.stringify({ q: q.q, a: q.a, opts: q.opts }).slice(0, 200)); };
for (const k in SUBJ) for (const t of SUBJ[k].t) for (G of t.g) for (const L of [1, 2, 3]) for (let i = 0; i < N; i++) {
  let q;
  setGR(G); if (t.s) setSem(t.s);
  try { q = t.gen(L); } catch (e) { bad++; console.log(`✗ 出题出错 [${k}/${t.id}/难度${L}]`, e.message); break; }
  { const m = rude(q); if (m) fail(m, k, t, L, q); }
  total++;
  const text = (q.ex || '') + q.q + q.a + (q.opts || []).join();
  if (/undefined|NaN/.test(text)) fail('含 undefined/NaN', k, t, L, q);
  if (!q.ex && q.t !== 'write') fail('缺少讲解', k, t, L, q);
  if (q.t === 'num') {
    { const m = numBad(q); if (m) fail(m, k, t, L, q); }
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
// 单元同步练和期中、期末测试
setGR(4); setSem(1);
const chk = (q, where) => {
  total++;
  const t = q.q + q.a + (q.ex || '') + (q.opts || []).join();
  const bad1 = m => { bad++; if (bad <= 40) console.log('✗ ' + where + ' ' + m, String(q.q).replace(/<[^>]+>/g, ' ').slice(0, 90), '|', q.a); };
  if (/undefined|NaN|null/.test(t)) bad1('含 undefined/NaN');
  if (!q.ex && q.t !== 'write') bad1('缺少讲解');
  { const m = rude(q); if (m) bad1(m); }
  if (q.a in judge) judge[q.a]++;
  if (q.t === 'choice' && (!q.opts.includes(q.a) || q.opts.length < 2 || new Set(q.opts).size !== q.opts.length)) bad1('选项不对');
  if (q.t === 'write' && !CH[q.a]) bad1('写字题缺笔画数据 ' + q.a);
  if (q.t === 'num') { const m = numBad(q); if (m) bad1(m); }
};
const reps = Math.max(20, N / 10);
for (let u = 0; u < NUNITS.length; u++) for (let i = 0; i < reps; i++) { let S; try { S = mUnitSet(u); } catch (e) { bad++; console.log('✗ 数学单元出错', u + 1, e.message); break; } if (S.length !== 14) { bad++; console.log('✗ 数学第' + (u + 1) + '单元题数', S.length); } S.forEach(q => { if (!q.lay) { bad++; } chk(q, '数学第' + (u + 1) + '单元'); }); }
for (let u = 0; u < CNU.length; u++) for (let i = 0; i < reps; i++) { let S; try { S = cnUnitSet(u); } catch (e) { bad++; console.log('✗ 语文单元出错', u + 1, e.message); break; } if (S.length !== 14) { bad++; console.log('✗ 语文第' + (u + 1) + '单元题数', S.length); } S.forEach(q => chk(q, '语文第' + (u + 1) + '单元')); }
for (const k in EXAMS) for (let i = 0; i < reps; i++) { let S; try { S = buildExam(k); } catch (e) { bad++; console.log('✗ 试卷出错', k, e.message); break; }
  const want = EXAMS[k].sec.reduce((a, s) => a + s[2], 0), pts = S.reduce((a, q) => a + q.pts, 0);
  if (S.length !== want || pts !== 100) { bad++; if (bad <= 40) console.log(`✗ ${k} 题数 ${S.length}/${want}，总分 ${pts}`); }
  S.forEach(q => chk(q, k)); }
// 一至六年级每个学期的单元练和期中、期末
for (const key in MSEM) { const [g, sm] = key.split('-').map(Number); setGR(g); setSem(sm); setSubj('math'); const UL = unitsFor(g, sm);
  for (let u = 0; u < UL.length; u++) for (let i = 0; i < reps; i++) { let S; try { S = mUnitSet(u, UL); } catch (e) { bad++; console.log('✗ 学期单元出错', key, UL[u][0], e.message); break; } if (S.length < 10) { bad++; console.log('✗ 学期单元题太少', key, UL[u][0], S.length); } S.forEach(q => chk(q, key + ' ' + UL[u][0])); }
  if (g === 4 && sm === 1) continue;
  for (const fin of [false, true]) for (let i = 0; i < reps; i++) { let S; try { S = semExam(fin); } catch (e) { bad++; console.log('✗ 学期测试出错', key, fin, e.message); break; }
    const pts = S.reduce((a, q) => a + q.pts, 0); if (S.length < 30 || pts !== 100) { bad++; if (bad <= 40) console.log(`✗ ${key} ${fin ? '期末' : '期中'} 题数 ${S.length} 总分 ${pts}`); }
    S.forEach(q => chk(q, key + (fin ? '期末' : '期中'))); } }
// 语文一至六年级每个学期
for (const key in CSEM) { const [g, sm] = key.split('-').map(Number); setGR(g); setSem(sm); setSubj('cn'); const UL = cunitsFor(g, sm);
  UL.forEach(U => { if (!U.rd || U.rd[1].length < 3) { bad++; console.log('✗ 阅读题不足', key, U.name); } U.xz.forEach(x => { if (x[2].split(' ').length !== [...x[1]].length) { bad++; console.log('✗ 拼音音节数不对', key, x[1], x[2]); } }); (U.gs || []).forEach(P => P[2].forEach(l => { if (/[，。]/.test(l)) { bad++; console.log('✗ 古诗句含标点', P[0]); } })); });
  for (let u = 0; u < UL.length; u++) for (let i = 0; i < reps; i++) { let S; try { S = cnUnitSet(u, UL); } catch (e) { bad++; console.log('✗ 语文学期单元出错', key, UL[u].name, e.message); break; } if (S.length !== 14) { bad++; console.log('✗ 语文学期单元题数', key, UL[u].name, S.length); } S.forEach(q => chk(q, key + ' ' + UL[u].name)); }
  for (const fin of [false, true]) for (let i = 0; i < reps; i++) { let S; try { S = cnSemExam(fin); } catch (e) { bad++; console.log('✗ 语文学期测试出错', key, e.message); break; }
    const pts = S.reduce((a, q) => a + q.pts, 0); if (S.length < 33 || pts !== 100) { bad++; if (bad <= 40) console.log(`✗ 语文 ${key} ${fin ? '期末' : '期中'} 题数 ${S.length} 总分 ${pts}`); }
    S.forEach(q => chk(q, key + (fin ? '语文期末' : '语文期中'))); } }
setSem(1);
// 每个科目、每个年级的综合测试：题数对、总分 100、拼写题已改成选择题
for (const sj of Object.keys(SUBJ)) for (let g = 0; g <= 8; g++) for (let i = 0; i < 5; i++) {
  setGR(g); setSubj(sj); let S; try { S = genExam(); } catch (e) { bad++; console.log('✗ 综合测试出错', sj, g, e.message); break; }
  const pts = S.reduce((a, q) => a + q.pts, 0), want = g <= 2 ? 10 : 20;
  if (S.length !== want || Math.round(pts) !== 100) { bad++; if (bad <= 40) console.log(`✗ 综合测试 ${sj} ${g}年级 题数 ${S.length}/${want} 总分 ${pts}`); }
  S.forEach(q => { if (q.t === 'type') { bad++; console.log('✗ 测试里还有拼写题', sj, g); } chk(q, `综合测试 ${sj}/${g}`); });
}
// 美国学校英语、法国学校法语的综合测试
for (const [sj, sd] of [['en', 'us'], ['fr', 'fr']]) for (let g = 1; g <= 8; g++) for (let i = 0; i < 5; i++) {
  setGR(g); setSubj(sj); setStd(sj, sd); let S; try { S = genExam(); } catch (e) { bad++; console.log('✗ 标准测试出错', sj, g, e.message); break; }
  const pts = S.reduce((a, q) => a + q.pts, 0), want = g <= 2 ? 10 : 20;
  if (S.length !== want || Math.round(pts) !== 100) { bad++; if (bad <= 40) console.log(`✗ ${sd} ${sj} ${g}年级 题数 ${S.length}/${want} 总分 ${pts}`); }
  S.forEach(q => chk(q, `${sd}/${g}`)); setStd(sj, 'cn'); }
// 一年级上册只出本学期的内容；每个内容的题要够多，免得几次就背下来
setGR(3); setSem(1); for (const k of ['math', 'cn']) for (const t of SUBJ[k].t.filter(t => t.g.includes(3))) if (!t.s && !t.mix && topicsFor(k, 3).T.includes(t)) { bad++; console.log('✗ 一年级上册出现没学过的内容', t.name); }
for (const k of ['cn', 'sci', 'en', 'fr']) for (const t of SUBJ[k].t.filter(t => Math.min(...t.g) >= 3)) { setGR(t.g[0]); if (t.s) setSem(t.s); const S = new Set(); for (let i = 0; i < 500; i++) { const q = t.gen(1 + i % 3); S.add(q.q + q.a); } if (S.size < 9) { bad++; console.log('✗ 题太少', k, t.id, t.name, S.size); } }
// 写字表里的每个字都要有笔画数据
for (const U of CNU) for (const x of U.xz) if (!CH[x[0]]) { bad++; console.log('✗ 缺笔画数据', x[0]); }
{ const n = judge['√'] + judge['×'], r = judge['√'] / n; console.log(`判断题 ${n} 道，答案是√的占 ${(r * 100).toFixed(0)}%`); if (r < .4 || r > .6) { bad++; console.log('✗ 判断题对错不均衡'); } }
console.log(`检查了 ${total} 道题，发现 ${bad} 个问题。`);
process.exit(bad ? 1 : 0);

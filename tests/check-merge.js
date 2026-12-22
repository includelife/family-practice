// 多设备合并的检查：node tests/check-merge.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');
const a = html.indexOf('const h53='), b = html.indexOf('/* 把合并结果放进正在用的数据里');
const { mergeDB, h53 } = new Function('let DB={};' + html.slice(a, b) + ';return {mergeDB,h53}')();
const now = Date.now(), cp = x => JSON.parse(JSON.stringify(x)), L = (n, title) => ({ ts: now + n, title: title || 'r' + n, d: 'x' });
const P = (n, p) => ({ ts: now + n, p, why: 'w' });
const base = () => ({ v: 4, ts: 1, kids: [{ id: 'k1', name: '乐乐', grade: 4, cid: 'c1' }], cur: null, data: { k1: { m: { a: [1] }, book: {}, log: [L(1)], tasks: [{ id: 't1' }], pts: { t: 5, log: [P(1, 5)], q: [] } } } });
const T = { }, t = (n, f) => T[n] = f;
t('两台设备各做一次，两条都在', () => { const C = base(), D = base(); C.data.k1.log.push(L(2)); C.data.k1.pts.log.push(P(2, 3)); C.data.k1.pts.t = 8; D.data.k1.log.push(L(3)); D.data.k1.pts.log.push(P(3, 4)); D.data.k1.pts.t = 9; D.data.k1.pts.q = [P(3, 4)];
  const N = mergeDB(C, D); assert.deepEqual(N.data.k1.log.map(e => e.title), ['r1', 'r2', 'r3']); assert.equal(N.data.k1.pts.t, 12); assert.equal(N.data.k1.pts.q.length, 1); });
t('重复合并结果不变', () => { const C = base(), D = base(); D.data.k1.log.push(L(3)); D.data.k1.pts.log.push(P(3, 4)); D.data.k1.pts.t = 9; const N = mergeDB(C, D), M = mergeDB(N, N); assert.deepEqual(M, N); });
t('一台新加的孩子不会被另一台删掉', () => { const C = base(), D = base(); C.kids.push({ id: 'k2', name: 'B', grade: 3 }); C.data.k2 = cp(base().data.k1); assert.equal(mergeDB(C, D).kids.length, 2); assert.equal(mergeDB(D, C).kids.length, 2); });
t('删掉的孩子不会回来', () => { const C = base(), D = base(); D.kids = []; D.data = {}; D.gone = { kk1: now }; assert.equal(mergeDB(C, D).kids.length, 0); assert.equal(mergeDB(D, C).kids.length, 0); });
t('删掉的单条记录、任务不会回来', () => { const C = base(), D = base(); D.data.k1.log = []; D.data.k1.tasks = []; D.gone = { ['lk1:' + (now + 1)]: now + 2, tt1: now }; const N = mergeDB(C, D); assert.equal(N.data.k1.log.length, 0); assert.equal(N.data.k1.tasks.length, 0); });
t('清空后，旧记录不回来，新记录保留', () => { const C = base(), D = base(); Object.assign(D.data.k1, { log: [], m: {}, pts: { t: 0, log: [], q: [] }, clr: { log: now + 5, pts: now + 5 } }); C.data.k1.log.push(L(9)); C.data.k1.pts.log.push(P(9, 2)); C.data.k1.pts.t = 7;
  const N = mergeDB(C, D); assert.deepEqual(N.data.k1.log.map(e => e.title), ['r9']); assert.equal(N.data.k1.pts.t, 2); assert.deepEqual(N.data.k1.m, {}); });
t('错题毕业后不会回来，再做错会回来', () => { const C = base(), D = base(); C.data.k1.book = { q: { q: 1, added: now, u: now } }; D.data.k1.bdel = { [h53('q')]: now + 5 }; assert.deepEqual(mergeDB(C, D).data.k1.book, {}); C.data.k1.book.q.u = now + 9; assert.ok(mergeDB(C, D).data.k1.book.q); });
t('档案以最后修改的为准，编号不变', () => { const C = base(), D = base(); D.kids[0] = { ...D.kids[0], name: '新', u: now, cid: 'zz' }; const K = mergeDB(C, D).kids[0]; assert.equal(K.name, '新'); assert.equal(K.cid, 'c1'); });
t('从备份恢复的一份优先', () => { const C = base(), D = base(); C.gone = { kk1: now }; C.data.k1.log.push(L(2)); D.data.k1.re = now + 5; const N = mergeDB(C, D); assert.equal(N.kids.length, 1); assert.equal(N.data.k1.log.length, 1); });
t('空设备登录，拿回全部数据', () => { const N = mergeDB(base(), { v: 4, ts: 9, kids: [], cur: null, data: {} }); assert.equal(N.data.k1.log.length, 1); assert.equal(N.data.k1.pts.t, 5); });
let bad = 0; for (const n in T) try { T[n](); console.log('✓ ' + n); } catch (e) { bad++; console.log('✗ ' + n, e.message); }
process.exit(bad ? 1 : 0);

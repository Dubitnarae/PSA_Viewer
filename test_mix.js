// 혼합 예측 계산 자체 점검: node test_mix.js
const fs = require('fs');
const src = fs.readFileSync(require("path").join(__dirname, "index.html"), 'utf8');
const grab = n => { const i = src.indexOf(`function ${n}(`); let d = 0, j = src.indexOf('{', i); for (; ; j++) { if (src[j] === '{') d++; if (src[j] === '}' && !--d) break; } return src.slice(i, j + 1); };
eval(['underAt', 'fractions', 'unionGrid', 'qOnGrid', 'mixQ', 'toDist', 'dAt', 'dRes', 'volFrac', 'optimizeMix', 'corrOn', 'fixQ', 'avgDist', 'sieveTable', 'userRows', 'sizParse', 'parseCuts'].map(grab).join('\n'));
const assert = require('assert');
// lognormal powders on a log grid
const x = Array.from({ length: 101 }, (_, i) => 0.1 * 10 ** (i * 0.04));
const erf = z => { const t = 1 / (1 + 0.3275911 * Math.abs(z)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z); return z >= 0 ? y : -y; };
const ln = (med, s) => ({ x, Q: x.map(d => 50 * (1 + erf(Math.log(d / med) / (s * Math.SQRT2)))) });
const A = ln(10, 0.4), B = ln(60, 0.3);
// 1) identical powders → mixture equals the powder
const g = unionGrid([A, A]); const same = dRes({ x: g, Q: mixQ([qOnGrid(A, g), qOnGrid(A, g)], [0.3, 0.7]) });
assert(Math.abs(same.D50 - 10) < 0.1, same.D50);
// 2) inverse recovers a known 35/65 mix from its D50 + D10
const G = unionGrid([A, B]), Qs = [qOnGrid(A, G), qOnGrid(B, G)];
const tgt = dRes({ x: G, Q: mixQ(Qs, [0.35, 0.65]) });
const obj = w => { const d = { x: G, Q: mixQ(Qs, w) }; return ((dAt(d, 50) / tgt.D50 - 1) * 100) ** 2 + ((dAt(d, 10) / tgt.D10 - 1) * 100) ** 2; };
let best = optimizeMix([1, 1], obj);
assert(Math.abs(best.w[0] - 0.35) < 0.005, best.w);
// 3) stock cap respected: A ≤ 20%
best = optimizeMix([0.2, 1], obj);
assert(best.w[0] <= 0.2 + 1e-9 && Math.abs(best.w[0] + best.w[1] - 1) < 1e-9, best.w);
// 4) density: 50/50 by mass, rho 1 vs 3 → volume 75/25
assert(Math.abs(volFrac([0.5, 0.5], [1, 3])[0] - 0.75) < 1e-9);
assert(volFrac([0.5, 0.5], [1, undefined])[0] === 0.5);
// 5) 3 powders, fraction target
const C = ln(30, 0.2), G3 = unionGrid([A, B, C]), Q3 = [A, B, C].map(d => qOnGrid(d, G3));
const t3 = fractions({ x: G3, Q: mixQ(Q3, [0.2, 0.3, 0.5]) }, [15, 45]);
const t0 = performance.now();
best = optimizeMix([1, 1, 1], w => fractions({ x: G3, Q: mixQ(Q3, w) }, [15, 45]).reduce((a, v, i) => a + (v - t3[i]) ** 2, 0));
assert(best.v < 0.01, best);
// 6) 보정: 실측(=예측보다 굵은 혼합분말)으로 기록 1건 저장하면 같은 혼합의 보정 예측이 실측과 같아짐
const pred = { x: G, Q: mixQ(Qs, [0.35, 0.65]) }, meas = ln(14, 0.45), Gm = unionGrid([pred, meas]);
const rec = { x: Gm, dQ: Gm.map(d => underAt(meas, d) - underAt(pred, d)) };
const fixed = { x: G, Q: fixQ(pred.Q, corrOn(G, [rec])) };
assert(Math.abs(dAt(fixed, 50) / dAt(meas, 50) - 1) < 0.01, [dAt(fixed, 50), dAt(meas, 50)]);
assert(fixed.Q.every((v, i) => v >= 0 && v <= 100 && (!i || v >= fixed.Q[i - 1])));
assert(fixQ(pred.Q, null) === pred.Q);
// 7) 평균 기록: 같은 분포 둘의 평균은 그대로, A·B 평균은 50:50 혼합과 같음
assert(Math.abs(dAt(avgDist([A, A]), 50) - 10) < 0.1);
assert(Math.abs(dAt(avgDist([A, B]), 50) - dAt({ x: G, Q: mixQ(Qs, [0.5, 0.5]) }, 50)) < 1e-6);
// 8) 체 표: 통과는 체가 작을수록 줄고, 체 위 합 + 받침 = 100
const sv = [[106, 140], [53, 270], [25, 500]], st = sieveTable(B, sv);
assert(st[0][0] >= st[1][0] && st[1][0] >= st[2][0]);
assert(Math.abs(st.reduce((a, r) => a + r[1], 0) + st[2][0] - 100) < 1e-9);
// 8) 사용자 입경: 구간 % 합 = 마지막 입경의 누적 %, D50 입경에서 누적 50 %
const ur = userRows(A, [5, 10, 20]);
assert(Math.abs(ur[1][2] - 50) < 0.5 && Math.abs(ur.reduce((a, r) => a + r[1], 0) - ur[2][2]) < 1e-9, ur);
// .siz 읽기: 빈 줄·글자 줄은 건너뜀, 순서 정렬·중복 제거는 parseCuts
const sp = sizParse('53\r\n\r\n10\nUser sizes\n106.5\n');
assert.deepStrictEqual(sp, { v: [53, 10, 106.5], bad: ['User sizes'] });
assert.deepStrictEqual(parseCuts(sp.v.join(','), 100), [10, 53, 106.5]);
// 공식 .siz (IN718.siz 그대로): 첫 줄 구간 개수는 빼고 읽고, 다시 쓰면 원본과 같음
eval(src.match(/const sizText = .*/)[0].replace('const ', 'var '));
const in718 = '  3\r\n0.02000000\r\n15.00000000\r\n53.00000000\r\n2000.00000000\r\n';
assert.deepStrictEqual(sizParse(in718).v, [0.02, 15, 53, 2000]);
assert.strictEqual(sizText(sizParse(in718).v), in718);
// 자동 생성: 공식 Default.siz(0.02–2000, 100구간) 앞부분과 같은 등비 간격
eval(src.match(/const genSizes = .*/)[0].replace('const ', 'var '));
const gs = genSizes(0.02, 2000, 100);
assert(gs.length === 101 && gs[1] === 0.02244037 && gs[2] === 0.02517851 && gs[100] === 2000, gs.slice(0, 3));
console.log('ok', best.w.map(v => v.toFixed(3)), (performance.now() - t0).toFixed(0) + 'ms');

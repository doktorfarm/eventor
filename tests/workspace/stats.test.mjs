// Silnik statystyczny: wartości referencyjne (tablice rozkładów, przykłady podręcznikowe)
// oraz tożsamości matematyczne między testami.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../public/workspace/assets/lib/stats.mjs';

const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} ≠ ${b} (±${tol})`);

test('rozkład normalny: Φ(1,96) = 0,975, Φ(0) = 0,5', () => {
  near(S.normCdf(1.959964), 0.975, 1e-7);
  near(S.normCdf(0), 0.5, 1e-12);
  near(S.normCdf(-2.575829), 0.005, 1e-7);
  near(S.normInv(0.975), 1.959964, 1e-5);
});

test('rozkład t: wartości krytyczne z tablic dają p = 0,05 (dwustronnie)', () => {
  for (const [t, df] of [[12.706205, 1], [2.228139, 10], [2.085963, 20], [2.042272, 30], [1.983972, 100]]) near(S.tTwoSided(t, df), 0.05, 2e-6, `t=${t} df=${df}`);
  near(S.tInv(0.975, 10), 2.228139, 1e-5);
  near(S.tTwoSided(0, 7), 1, 1e-12);
});

test('rozkład chi-kwadrat i F: wartości krytyczne dają p = 0,05', () => {
  for (const [x, k] of [[3.841459, 1], [5.991465, 2], [7.814728, 3], [18.307038, 10]]) near(1 - S.chi2Cdf(x, k), 0.05, 2e-6, `chi2=${x} df=${k}`);
  for (const [f, d1, d2] of [[4.964603, 1, 10], [3.885294, 2, 12], [3.098391, 3, 20], [2.866081, 4, 20]]) near(1 - S.fCdf(f, d1, d2), 0.05, 2e-6, `F=${f} (${d1},${d2})`);
});

test('statystyki opisowe i kwantyle (typ 7 jak w R)', () => {
  near(S.mean([1, 2, 3, 4]), 2.5, 1e-12);
  near(S.sd([2, 4, 4, 4, 5, 5, 7, 9]), 2.13809, 1e-5);
  near(S.quantile([1, 2, 3, 4], 0.25), 1.75, 1e-12);
  near(S.median([5, 1, 3]), 3, 1e-12);
});

test('przedział Wilsona dla 50/100 i przedział dla średniej', () => {
  const w = S.wilsonCI(50, 100); near(w.lower, 0.4038, 1e-4); near(w.upper, 0.5962, 1e-4);
  const m = S.meanCI([1, 2, 3, 4, 5]); near(m.lower, 1.0367, 1e-4); near(m.upper, 4.9633, 1e-4);
});

test('chi-kwadrat 2×2: statystyka i p zgodne z rozkładem normalnym (df = 1)', () => {
  const r = S.chiSquare([[10, 20], [30, 40]]);
  near(r.chi2, 0.793651, 1e-6);
  near(r.p, 2 * (1 - S.normCdf(Math.sqrt(r.chi2))), 1e-9);
  near(r.p, 0.3730, 1e-4);
});

test('dokładny test Fishera: przykłady podręcznikowe', () => {
  near(S.fisher2x2(3, 1, 1, 3).p, 34 / 70, 1e-9);            // „lady tasting tea”
  near(S.fisher2x2(1, 9, 11, 3).p, 0.002759, 1e-5);           // klasyczny przykład 1/9 vs 11/3
});

test('OR i RR z przedziałami ufności (metoda logarytmiczna)', () => {
  const o = S.oddsRatio(10, 20, 30, 40);
  near(o.or, 2 / 3, 1e-12); near(o.ci[0], 0.27253, 1e-4); near(o.ci[1], 1.63090, 1e-4); // ln(2/3) ± 1,96·√(1/10+1/20+1/30+1/40)
  const r = S.riskRatio(10, 20, 30, 40); near(r.rr, (10 / 30) / (30 / 70), 1e-12);
});

test('tożsamości: ANOVA 2 grup = t Studenta², Welch = Student przy równych n i wariancjach', () => {
  const a = [5.1, 4.9, 6.2, 5.8, 6.0, 5.5], b = [6.8, 7.1, 6.4, 7.5, 6.9, 7.2];
  const t = S.studentT(a, b), f = S.anovaOneWay([a, b]);
  near(f.F, t.t ** 2, 1e-9); near(f.p, t.p, 1e-9);
  const c = [1, 2, 3, 4, 5], d = [3, 4, 5, 6, 7];
  near(S.welchT(c, d).t, S.studentT(c, d).t, 1e-12); near(S.welchT(c, d).p, S.studentT(c, d).p, 1e-9);
});

test('tożsamość: Kruskal–Wallis dla 2 grup = (z Manna–Whitneya bez poprawki)²', () => {
  const a = [1.2, 3.4, 2.2, 5.1, 4.0, 2.2], b = [6.3, 4.4, 7.1, 5.5, 8.0, 6.6, 2.2];
  const kw = S.kruskalWallis([a, b]), mw = S.mannWhitney(a, b, { continuity: false });
  near(kw.H, mw.z ** 2, 1e-9); near(kw.p, mw.p, 1e-9);
});

test('Mann–Whitney: pełne rozdzielenie grup daje U = 0', () => {
  const r = S.mannWhitney([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]);
  assert.equal(r.U, 0); assert.ok(r.p < 0.02);
});

test('korelacje: t Pearsona, przedział Fishera, Spearman monotoniczny = 1', () => {
  const x = [1, 2, 3, 4, 5, 6, 7, 8], y = [2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1];
  const p = S.pearson(x, y);
  near(p.t, p.r * Math.sqrt(6 / (1 - p.r ** 2)), 1e-9); assert.ok(p.ci[0] < p.r && p.r < p.ci[1]);
  near(S.spearman([1, 2, 3, 4, 5], [1, 4, 9, 16, 25]).rho, 1, 1e-12);
});

test('poprawki na wielokrotne porównania', () => {
  const ps = [0.01, 0.04, 0.03, 0.005];
  assert.deepEqual(S.bonferroni(ps).map(p => +p.toFixed(3)), [0.04, 0.16, 0.12, 0.02]);
  assert.deepEqual(S.holm(ps).map(p => +p.toFixed(3)), [0.03, 0.06, 0.06, 0.02]);
  assert.deepEqual(S.benjaminiHochberg(ps).map(p => +p.toFixed(3)), [0.02, 0.04, 0.04, 0.02]);
});

test('formatowanie p: 0,049 nie staje się „0,05”', () => {
  assert.equal(S.fmtP(0.049), 'p = 0,049');
  assert.equal(S.fmtP(0.0004), 'p < 0,001');
  assert.equal(S.fmtP(0.5), 'p = 0,500');
});

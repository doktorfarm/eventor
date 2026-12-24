// Silnik statystyczny – testy z wartościami p i przedziałami ufności, liczone deterministycznie.
// Wspólny dla przeglądarki (analiza bez zapisu) i testów. Bez zależności zewnętrznych.
// Funkcje specjalne wg Numerical Recipes (lgamma Lanczosa, niepełne funkcje beta i gamma).

/* ================= Funkcje specjalne i rozkłady ================= */
export function lgamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
function betacf(a, b, x) {
  const MAXIT = 300, EPS = 3e-15, FPMIN = 1e-300;
  let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN; d = 1 / d; let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
// Regularyzowana niepełna funkcja beta I_x(a, b)
export function ibeta(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
// Regularyzowana dolna niepełna funkcja gamma P(a, x)
export function gammaP(a, x) {
  if (x <= 0) return 0;
  const gln = lgamma(a);
  if (x < a + 1) {
    let ap = a, sum = 1 / a, del = sum;
    for (let n = 0; n < 1000; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 3e-16) break; }
    return sum * Math.exp(-x + a * Math.log(x) - gln);
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-16) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
}
export const normCdf = z => 0.5 * (1 + Math.sign(z) * gammaP(0.5, z * z / 2));
export const chi2Cdf = (x, k) => gammaP(k / 2, x / 2);
export const fCdf = (f, d1, d2) => f <= 0 ? 0 : ibeta(d1 * f / (d1 * f + d2), d1 / 2, d2 / 2);
export function tCdf(t, df) { const p = 0.5 * ibeta(df / (df + t * t), df / 2, 0.5); return t > 0 ? 1 - p : p; }
export const tTwoSided = (t, df) => ibeta(df / (df + t * t), df / 2, 0.5);
export function normInv(p) { // bisekcja na normCdf – wystarczająco dokładne dla CI
  let lo = -40, hi = 40; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (normCdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2;
}
export function tInv(p, df) {
  let lo = -1e4, hi = 1e4; for (let i = 0; i < 300; i++) { const m = (lo + hi) / 2; if (tCdf(m, df) < p) lo = m; else hi = m; } return (lo + hi) / 2;
}

/* ================= Statystyki opisowe ================= */
const num = a => a.map(Number).filter(Number.isFinite);
export const mean = a => { a = num(a); return a.reduce((s, x) => s + x, 0) / a.length; };
export const variance = a => { a = num(a); const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };
export const sd = a => Math.sqrt(variance(a));
export function quantile(a, q) { // typ 7 (domyślny w R)
  const s = num(a).sort((x, y) => x - y), h = (s.length - 1) * q, lo = Math.floor(h);
  return s[lo] + (h - lo) * ((s[lo + 1] ?? s[lo]) - s[lo]);
}
export const median = a => quantile(a, 0.5);
export function describe(a) {
  const v = num(a), n = v.length;
  if (!n) return { n: 0 };
  return { n, mean: mean(v), sd: n > 1 ? sd(v) : null, median: median(v), q1: quantile(v, 0.25), q3: quantile(v, 0.75), min: Math.min(...v), max: Math.max(...v) };
}
export function meanCI(a, conf = 0.95) {
  const v = num(a), n = v.length, m = mean(v), se = sd(v) / Math.sqrt(n), t = tInv(1 - (1 - conf) / 2, n - 1);
  return { mean: m, lower: m - t * se, upper: m + t * se };
}
export function wilsonCI(x, n, conf = 0.95) {
  const z = normInv(1 - (1 - conf) / 2), p = x / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return { p, lower: Math.max(0, c - h), upper: Math.min(1, c + h) };
}
// Rangi średnie z korektą wiązań; zwraca też sumę (t³ − t) do poprawek
export function ranks(values) {
  const idx = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(values.length); let ties = 0;
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1, t = j - i + 1; if (t > 1) ties += t ** 3 - t;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1;
  }
  return { r, ties };
}

/* ================= Testy dwóch grup ================= */
export function welchT(a, b) {
  a = num(a); b = num(b);
  const va = variance(a) / a.length, vb = variance(b) / b.length, se = Math.sqrt(va + vb);
  const diff = mean(a) - mean(b), t = diff / se;
  const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1));
  const q = tInv(0.975, df);
  return { test: 'Test t Welcha', t, df, p: tTwoSided(t, df), diff, ci: [diff - q * se, diff + q * se] };
}
export function studentT(a, b) {
  a = num(a); b = num(b);
  const n1 = a.length, n2 = b.length, sp2 = ((n1 - 1) * variance(a) + (n2 - 1) * variance(b)) / (n1 + n2 - 2);
  const se = Math.sqrt(sp2 * (1 / n1 + 1 / n2)), diff = mean(a) - mean(b), t = diff / se, df = n1 + n2 - 2, q = tInv(0.975, df);
  return { test: 'Test t Studenta', t, df, p: tTwoSided(t, df), diff, ci: [diff - q * se, diff + q * se] };
}
export function pairedT(a, b) {
  const d = a.map((x, i) => +x - +b[i]).filter(Number.isFinite), n = d.length, m = mean(d), se = sd(d) / Math.sqrt(n), t = m / se, q = tInv(0.975, n - 1);
  return { test: 'Test t dla prób zależnych', t, df: n - 1, p: tTwoSided(t, n - 1), diff: m, ci: [m - q * se, m + q * se] };
}
export function mannWhitney(a, b, { continuity = true } = {}) {
  a = num(a); b = num(b);
  const n1 = a.length, n2 = b.length, N = n1 + n2, { r, ties } = ranks([...a, ...b]);
  const R1 = r.slice(0, n1).reduce((s, x) => s + x, 0), U1 = R1 - n1 * (n1 + 1) / 2, U = Math.min(U1, n1 * n2 - U1);
  const mu = n1 * n2 / 2, sigma = Math.sqrt(n1 * n2 / 12 * ((N + 1) - ties / (N * (N - 1))));
  const cc = continuity ? 0.5 : 0, z = Math.sign(U1 - mu) * Math.max(0, Math.abs(U1 - mu) - cc) / sigma;
  return { test: 'Test U Manna–Whitneya (przybliżenie normalne)', U: U1, Umin: U, z, p: Math.min(1, 2 * (1 - normCdf(Math.abs(z)))), r: Math.abs(z) / Math.sqrt(N) };
}

/* ================= Tabele liczności ================= */
export function chiSquare(table, { yates = false } = {}) {
  const R = table.length, C = table[0].length, rs = table.map(r => r.reduce((s, x) => s + x, 0)), cs = table[0].map((_, j) => table.reduce((s, r) => s + r[j], 0)), N = rs.reduce((s, x) => s + x, 0);
  let chi2 = 0, low = 0, minE = Infinity;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const e = rs[i] * cs[j] / N; minE = Math.min(minE, e); if (e < 5) low++;
    const d = Math.abs(table[i][j] - e) - (yates && R === 2 && C === 2 ? 0.5 : 0);
    chi2 += Math.max(0, d) ** 2 / e;
  }
  const df = (R - 1) * (C - 1);
  return { test: 'Test chi-kwadrat' + (yates ? ' z poprawką Yatesa' : ''), chi2, df, p: 1 - chi2Cdf(chi2, df), minExpected: minE, lowExpectedShare: low / (R * C), cramersV: Math.sqrt(chi2 / (N * (Math.min(R, C) - 1))) };
}
const lfact = n => lgamma(n + 1);
export function fisher2x2(a, b, c, d) {
  const r1 = a + b, r2 = c + d, c1 = a + c, N = r1 + r2;
  const prob = x => Math.exp(lfact(r1) + lfact(r2) + lfact(c1) + lfact(N - c1) - lfact(N) - lfact(x) - lfact(r1 - x) - lfact(c1 - x) - lfact(r2 - c1 + x));
  const pObs = prob(a), lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
  let p = 0; for (let x = lo; x <= hi; x++) { const px = prob(x); if (px <= pObs * (1 + 1e-7)) p += px; }
  return { test: 'Dokładny test Fishera', p: Math.min(1, p) };
}
function zeroFix(a, b, c, d) { return [a, b, c, d].some(v => v === 0) ? [a + 0.5, b + 0.5, c + 0.5, d + 0.5] : [a, b, c, d]; }
export function oddsRatio(a, b, c, d, conf = 0.95) { // a,b = narażeni z/bez zdarzenia; c,d = nienarażeni z/bez
  const [A, B, C, D] = zeroFix(a, b, c, d), or = A * D / (B * C), se = Math.sqrt(1 / A + 1 / B + 1 / C + 1 / D), z = normInv(1 - (1 - conf) / 2);
  return { or, ci: [Math.exp(Math.log(or) - z * se), Math.exp(Math.log(or) + z * se)] };
}
export function riskRatio(a, b, c, d, conf = 0.95) {
  const [A, B, C, D] = zeroFix(a, b, c, d), rr = (A / (A + B)) / (C / (C + D)), se = Math.sqrt(1 / A - 1 / (A + B) + 1 / C - 1 / (C + D)), z = normInv(1 - (1 - conf) / 2);
  return { rr, ci: [Math.exp(Math.log(rr) - z * se), Math.exp(Math.log(rr) + z * se)] };
}

/* ================= Wiele grup ================= */
export function anovaOneWay(groups) {
  const gs = groups.map(num).filter(g => g.length), all = gs.flat(), N = all.length, k = gs.length, gm = mean(all);
  const ssb = gs.reduce((s, g) => s + g.length * (mean(g) - gm) ** 2, 0), ssw = gs.reduce((s, g) => s + g.reduce((t, x) => t + (x - mean(g)) ** 2, 0), 0);
  const df1 = k - 1, df2 = N - k, F = (ssb / df1) / (ssw / df2);
  return { test: 'Jednoczynnikowa ANOVA', F, df1, df2, p: 1 - fCdf(F, df1, df2), eta2: ssb / (ssb + ssw) };
}
export function kruskalWallis(groups) {
  const gs = groups.map(num).filter(g => g.length), all = gs.flat(), N = all.length, { r, ties } = ranks(all);
  let off = 0, H = 0;
  for (const g of gs) { const R = r.slice(off, off + g.length).reduce((s, x) => s + x, 0); H += R * R / g.length; off += g.length; }
  H = 12 / (N * (N + 1)) * H - 3 * (N + 1);
  const corr = 1 - ties / (N ** 3 - N); if (corr > 0) H /= corr;
  const df = gs.length - 1;
  return { test: 'Test Kruskala–Wallisa', H, df, p: 1 - chi2Cdf(H, df), epsilon2: H / ((N * N - 1) / (N + 1)) };
}

/* ================= Korelacje ================= */
export function pearson(x, y) {
  const pairs = x.map((v, i) => [+v, +y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)), n = pairs.length;
  const mx = mean(pairs.map(p => p[0])), my = mean(pairs.map(p => p[1]));
  let sxy = 0, sxx = 0, syy = 0; for (const [a, b] of pairs) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; }
  const r = sxy / Math.sqrt(sxx * syy), df = n - 2, t = r * Math.sqrt(df / (1 - r * r));
  const zr = Math.atanh(Math.max(-0.999999, Math.min(0.999999, r))), se = 1 / Math.sqrt(n - 3), q = normInv(0.975);
  return { test: 'Korelacja Pearsona', r, n, t, df, p: Math.abs(r) >= 1 ? 0 : tTwoSided(t, df), ci: n > 3 ? [Math.tanh(zr - q * se), Math.tanh(zr + q * se)] : null };
}
export function spearman(x, y) {
  const pairs = x.map((v, i) => [+v, +y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const res = pearson(ranks(pairs.map(p => p[0])).r, ranks(pairs.map(p => p[1])).r);
  return { ...res, test: 'Korelacja rang Spearmana', rho: res.r };
}

/* ================= Poprawki na wielokrotne porównania ================= */
export const bonferroni = ps => ps.map(p => Math.min(1, p * ps.length));
export function holm(ps) {
  const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out;
}
export function benjaminiHochberg(ps) {
  const m = ps.length, o = ps.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]), out = new Array(m); let run = 1;
  o.forEach(([p, i], k) => { run = Math.min(run, p * m / (m - k)); out[i] = Math.min(1, run); }); return out;
}

/* ================= Formatowanie wg zwyczajów publikacyjnych ================= */
export function fmtP(p) {
  if (!Number.isFinite(p)) return '—';
  if (p < 0.001) return 'p < 0,001';
  // zawsze 3 miejsca – zaokrąglenie 0,049 do „0,05” zafałszowałoby wynik na granicy istotności
  return 'p = ' + p.toFixed(3).replace('.', ',');
}

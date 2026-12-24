// Liczebność próby – wzory zamknięte, liczone deterministycznie (AI nigdy nie liczy tych wartości).
// Wzory: Fleiss (dwie proporcje), z-przybliżenie dla dwóch średnich, Cochran (szacowanie częstości),
// transformacja Fishera (korelacja). Wynik zaokrąglany w górę i powiększany o odsetek utraty obserwacji.

// Odwrotna dystrybuanta rozkładu normalnego – algorytm Acklama (błąd względny < 1,2e-9).
export function qnorm(p) {
  if (!(p > 0 && p < 1)) throw new RangeError('p musi być w (0, 1)');
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425, hi = 1 - lo;
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > hi) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

const inRange = (v, lo, hi, name) => { if (!(Number.isFinite(v) && v > lo && v < hi)) throw new RangeError(`${name} musi być w przedziale (${lo}; ${hi})`); };
function common({ alpha = 0.05, power = 0.8, sides = 2 }) {
  inRange(alpha, 0, 0.5, 'alpha'); inRange(power, 0.5, 1, 'moc');
  return { za: qnorm(1 - alpha / (sides === 1 ? 1 : 2)), zb: qnorm(power) };
}
const inflate = (n, dropout = 0) => { inRange(dropout + 1e-12, 0, 0.9, 'utrata'); return Math.ceil(Math.ceil(n) / (1 - dropout)); };

export function twoProportions({ p1, p2, alpha, power, sides, dropout = 0, ratio = 1 }) {
  inRange(p1, 0, 1, 'p1'); inRange(p2, 0, 1, 'p2');
  if (p1 === p2) throw new RangeError('p1 i p2 muszą się różnić');
  const { za, zb } = common({ alpha, power, sides });
  const k = ratio; // n2 = k * n1
  const pbar = (p1 + k * p2) / (1 + k);
  const n1 = (za * Math.sqrt(pbar * (1 - pbar) * (1 + 1 / k)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2) / k)) ** 2 / (p1 - p2) ** 2;
  const g1 = inflate(n1, dropout), g2 = inflate(n1 * k, dropout);
  return { method: 'Dwie proporcje (Fleiss, bez poprawki na ciągłość)', perGroup: [g1, g2], total: g1 + g2, raw: n1 };
}

export function twoMeans({ delta, sd, alpha, power, sides, dropout = 0, ratio = 1 }) {
  if (!(delta > 0) || !(sd > 0)) throw new RangeError('różnica i SD muszą być dodatnie');
  const { za, zb } = common({ alpha, power, sides });
  const k = ratio;
  const n1 = (1 + 1 / k) * (za + zb) ** 2 * sd ** 2 / delta ** 2;
  const g1 = inflate(n1, dropout), g2 = inflate(n1 * k, dropout);
  return { method: 'Dwie średnie (przybliżenie normalne)', perGroup: [g1, g2], total: g1 + g2, raw: n1, effectSize: +(delta / sd).toFixed(3) };
}

export function proportionPrecision({ p, margin, alpha = 0.05, population, dropout = 0 }) {
  inRange(p, 0, 1, 'p'); inRange(margin, 0, 0.5, 'margines błędu');
  const z = qnorm(1 - alpha / 2);
  let n = z ** 2 * p * (1 - p) / margin ** 2;
  if (population > 0) n = n / (1 + (n - 1) / population);
  const t = inflate(n, dropout);
  return { method: 'Szacowanie częstości z zadaną precyzją (Cochran)' + (population > 0 ? ' z poprawką na populację skończoną' : ''), total: t, raw: n };
}

export function correlation({ r, alpha, power, sides, dropout = 0 }) {
  inRange(Math.abs(r), 0, 1, '|r|');
  const { za, zb } = common({ alpha, power, sides });
  const C = 0.5 * Math.log((1 + Math.abs(r)) / (1 - Math.abs(r)));
  const n = ((za + zb) / C) ** 2 + 3;
  const t = inflate(n, dropout);
  return { method: 'Korelacja (transformacja Fishera)', total: t, raw: n };
}

// Przypadek–kontrola: z ekspozycji w grupie kontrolnej i oczekiwanego OR wyznaczamy p1 i liczymy dwie proporcje.
export function caseControl({ p0, or, alpha, power, sides, dropout = 0, ratio = 1 }) {
  inRange(p0, 0, 1, 'ekspozycja w grupie kontrolnej');
  if (!(or > 0) || or === 1) throw new RangeError('OR musi być dodatni i różny od 1');
  const p1 = or * p0 / (1 + p0 * (or - 1));
  const res = twoProportions({ p1, p2: p0, alpha, power, sides, dropout, ratio });
  return { ...res, method: 'Przypadek–kontrola (OR → dwie proporcje, Fleiss)', exposureCases: +p1.toFixed(4) };
}

export const DESIGNS = { two_proportions: twoProportions, two_means: twoMeans, proportion_precision: proportionPrecision, correlation, case_control: caseControl };

export function calcSampleSize(input) {
  const fn = DESIGNS[input?.design];
  if (!fn) throw new RangeError('Nieznany schemat: ' + input?.design);
  const p = input.params || {};
  const out = fn(p);
  return { design: input.design, assumptions: { alpha: p.alpha ?? 0.05, power: p.power ?? 0.8, sides: p.sides ?? 2, dropout: p.dropout ?? 0, ...p }, ...out, raw: +out.raw.toFixed(2) };
}

// Zbiór danych wczytany z szablonu – wyłącznie w pamięci przeglądarki.
// Dopasowanie kolumn do projektu, blokada danych identyfikujących, typowanie, kontrola jakości,
// Tabela 1 i wykonanie planu analizy. Funkcje czyste – testowane w Node.

import { piiProblem, slugify, ID_VARIABLE } from './variables.mjs';
import * as S from './stats.mjs';

/* ================= Dane identyfikujące w komórkach ================= */
export function isPesel(s) {
  const d = String(s).replace(/\s/g, '');
  if (!/^\d{11}$/.test(d)) return false;
  const w = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const sum = w.reduce((a, x, i) => a + x * +d[i], 0);
  const month = +d.slice(2, 4) % 20;
  return (10 - (sum % 10)) % 10 === +d[10] && month >= 1 && month <= 12;
}
// Telefon: tylko komórka tekstowa, która w całości jest numerem (nie zwykła liczba z kolumny liczbowej).
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/, PHONE_CELL = /^\s*(?:\+48[\s-]?)?\d{3}[\s-]\d{3}[\s-]\d{3}\s*$/;
export function piiScan(headers, rows) {
  const problems = [];
  headers.forEach((h, j) => { const msg = piiProblem(h); if (msg && slugify(h) !== ID_VARIABLE.name) problems.push({ column: h, row: 1, reason: msg }); });
  rows.forEach((r, i) => r.forEach((v, j) => {
    const s = String(v ?? '');
    if (!s) return;
    if (isPesel(s)) problems.push({ column: headers[j], row: i + 2, reason: 'Wartość wygląda na numer PESEL.' });
    else if (EMAIL.test(s)) problems.push({ column: headers[j], row: i + 2, reason: 'Wartość wygląda na adres e-mail.' });
    else if (typeof v === 'string' && PHONE_CELL.test(s)) problems.push({ column: headers[j], row: i + 2, reason: 'Wartość wygląda na numer telefonu.' });
  }));
  return problems.slice(0, 50);
}

/* ================= Dopasowanie kolumn do projektu ================= */
export function matchColumns(headers, variables) {
  const all = [ID_VARIABLE, ...variables.filter(v => v.role !== 'id')];
  const norm = headers.map(h => slugify(h));
  const map = {}, used = new Set();
  all.forEach(v => { const j = norm.findIndex((n, k) => !used.has(k) && (n === v.name || n === slugify(v.label))); if (j >= 0) { map[v.name] = j; used.add(j); } });
  return { map, missing: all.filter(v => map[v.name] === undefined).map(v => v.name), extra: headers.filter((_, j) => !used.has(j)) };
}

/* ================= Typowanie wartości ================= */
const YES = /^(tak|t|yes|y|1|true|prawda)$/i, NO = /^(nie|n|no|0|false|fałsz)$/i;
function toNumber(v) { if (typeof v === 'number') return v; const s = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'); return s === '' ? null : (Number.isFinite(+s) ? +s : NaN); }
function toDate(v) {
  if (v instanceof Date) return v;
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)); // numer seryjny Excela
  const s = String(v ?? '').trim(); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = s.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/); if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return NaN;
}
function coerceValue(v, variable) {
  const raw = v === undefined || v === null || (typeof v === 'string' && !v.trim()) ? null : v;
  if (raw === null) return { value: null };
  if (variable.type === 'integer' || variable.type === 'number') {
    const n = toNumber(raw);
    if (!Number.isFinite(n)) return { value: null, error: `„${raw}” nie jest liczbą` };
    if (variable.type === 'integer' && !Number.isInteger(n)) return { value: n, error: `${n} nie jest liczbą całkowitą` };
    if (variable.min !== null && variable.min !== undefined && n < variable.min) return { value: n, error: `${n} < minimum ${variable.min}` };
    if (variable.max !== null && variable.max !== undefined && n > variable.max) return { value: n, error: `${n} > maksimum ${variable.max}` };
    return { value: n };
  }
  if (variable.type === 'binary') { const s = String(raw).trim(); if (YES.test(s)) return { value: 'Tak' }; if (NO.test(s)) return { value: 'Nie' }; return { value: null, error: `„${raw}” – oczekiwano Tak / Nie` }; }
  if (variable.type === 'categorical') {
    const s = String(raw).trim(), hit = variable.options.find(o => o.toLowerCase() === s.toLowerCase());
    return hit ? { value: hit } : { value: null, error: `„${raw}” spoza listy (${variable.options.join(', ')})` };
  }
  if (variable.type === 'date') { const d = toDate(raw); if (!(d instanceof Date) || isNaN(d)) return { value: null, error: `„${raw}” nie jest datą` }; if (d > new Date()) return { value: d, error: 'data z przyszłości' }; return { value: d }; }
  return { value: String(raw).trim() };
}

/* Buduje zbiór: kolumny typowane wg projektu + raport jakości (numery wierszy jak w Excelu). */
export function buildDataset(headers, rows, variables) {
  const { map, missing, extra } = matchColumns(headers, variables);
  const vars = [ID_VARIABLE, ...variables.filter(v => v.role !== 'id')].filter(v => map[v.name] !== undefined);
  const dataRows = rows.filter(r => r.some(c => c !== null && c !== undefined && String(c).trim() !== ''));
  const cols = {}, issues = [];
  vars.forEach(v => {
    cols[v.name] = dataRows.map((r, i) => {
      const { value, error } = coerceValue(r[map[v.name]], v);
      if (error) issues.push({ row: rows.indexOf(r) + 2, column: v.name, kind: 'wartość', message: error });
      else if (value === null && v.required) issues.push({ row: rows.indexOf(r) + 2, column: v.name, kind: 'brak', message: 'brak wymaganej wartości' });
      return value;
    });
  });
  const ids = cols[ID_VARIABLE.name] || [], seen = new Map();
  ids.forEach((id, i) => { if (!id) return; if (seen.has(id)) issues.push({ row: rows.indexOf(dataRows[i]) + 2, column: ID_VARIABLE.name, kind: 'duplikat', message: `kod „${id}” powtarza się (wiersz ${seen.get(id)})` }); else seen.set(id, rows.indexOf(dataRows[i]) + 2); });
  const completeness = vars.map(v => ({ name: v.name, label: v.label, n: cols[v.name].filter(x => x !== null && x !== undefined).length, missing: cols[v.name].filter(x => x === null || x === undefined).length }));
  return { n: dataRows.length, vars, cols, issues, missing, extra, completeness };
}

/* ================= Tabela 1 ================= */
const fmt = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '—';
const suppressCount = (n, on) => on && n > 0 && n < 5 ? '<5' : String(n);
function skew(a) { const m = S.mean(a), s = S.sd(a), n = a.length; return n > 2 && s > 0 ? a.reduce((t, x) => t + ((x - m) / s) ** 3, 0) * n / ((n - 1) * (n - 2)) : 0; }
const looksNormal = a => a.length >= 30 ? Math.abs(skew(a)) < 1 : Math.abs(skew(a)) < 0.5;

export function table1(ds, groupVar, { suppress = false } = {}) {
  const g = groupVar ? ds.vars.find(v => v.name === groupVar) : null;
  const levels = g ? (g.type === 'binary' ? ['Tak', 'Nie'] : g.options) : [];
  const idx = lvl => ds.cols[g.name].map((x, i) => x === lvl ? i : -1).filter(i => i >= 0);
  const groups = g ? levels.map(l => ({ label: l, idx: idx(l) })).filter(x => x.idx.length) : [];
  const head = ['Zmienna', `Ogółem (n = ${ds.n})`, ...groups.map(x => `${g.label}: ${x.label} (n = ${suppressCount(x.idx.length, suppress)})`), ...(groups.length >= 2 ? ['p'] : [])];
  const rows = [];
  ds.vars.filter(v => v.role !== 'id' && v !== g && ['integer', 'number', 'binary', 'categorical'].includes(v.type)).forEach(v => {
    const col = ds.cols[v.name];
    if (v.type === 'integer' || v.type === 'number') {
      const all = col.filter(Number.isFinite), normal = looksNormal(all);
      const cell = a => { if (!a.length) return '—'; const d = S.describe(a); return normal ? `${fmt(d.mean)} ± ${fmt(d.sd)}` : `${fmt(d.median)} (${fmt(d.q1)}–${fmt(d.q3)})`; };
      const parts = groups.map(x => x.idx.map(i => col[i]).filter(Number.isFinite));
      let p = null, test = '';
      if (parts.length === 2 && parts.every(a => a.length > 1)) { const r = normal ? S.welchT(parts[0], parts[1]) : S.mannWhitney(parts[0], parts[1]); p = r.p; test = r.test; }
      if (parts.length > 2 && parts.every(a => a.length > 1)) { const r = normal ? S.anovaOneWay(parts) : S.kruskalWallis(parts); p = r.p; test = r.test; }
      rows.push({ label: `${v.label}${v.unit ? ` [${v.unit}]` : ''}, ${normal ? 'średnia ± SD' : 'mediana (IQR)'}`, cells: [cell(all), ...parts.map(cell)], p, test });
    } else {
      const lv = v.type === 'binary' ? ['Tak'] : v.options;
      const counts = arr => lv.map(l => arr.filter(x => x === l).length);
      const allVals = col.filter(x => x !== null);
      const parts = groups.map(x => x.idx.map(i => col[i]).filter(y => y !== null));
      let p = null, test = '';
      if (parts.length >= 2) {
        const full = v.type === 'binary' ? ['Tak', 'Nie'] : v.options;
        const table = parts.map(a => full.map(l => a.filter(x => x === l).length)).filter(r => r.some(Boolean));
        const keep = full.map((_, j) => table.some(r => r[j] > 0));
        const t = table.map(r => r.filter((_, j) => keep[j]));
        if (t.length >= 2 && t[0].length >= 2) {
          const chi = S.chiSquare(t);
          if (t.length === 2 && t[0].length === 2 && chi.minExpected < 5) { p = S.fisher2x2(t[0][0], t[0][1], t[1][0], t[1][1]).p; test = 'Dokładny test Fishera'; }
          else { p = chi.p; test = chi.test; }
        }
      }
      const pct = (c, n) => n ? `${suppressCount(c, suppress)} (${fmt(c / n * 100)}%)` : '—';
      if (v.type === 'binary') rows.push({ label: `${v.label}, n (%)`, cells: [pct(counts(allVals)[0], allVals.length), ...parts.map(a => pct(counts(a)[0], a.length))], p, test });
      else { rows.push({ label: `${v.label}, n (%)`, cells: ['', ...parts.map(() => '')], p, test }); lv.forEach((l, k) => rows.push({ label: `   ${l}`, cells: [pct(counts(allVals)[k], allVals.length), ...parts.map(a => pct(counts(a)[k], a.length))], p: undefined, sub: true })); }
    }
  });
  return { head, rows, group: g?.name || null };
}

/* ================= Wykonanie planu analizy ================= */
export function runPlan(ds, sapRows, { suppress = false } = {}) {
  const V = name => ds.vars.find(v => v.name === name);
  return (sapRows || []).filter(r => r.aim !== 'Opis grupy' && r.outcome).map(r => {
    const out = V(r.outcome), exp = V(r.exposure);
    const base = { aim: r.aim, outcome: r.outcome, outcomeLabel: out?.label || r.outcome, exposure: r.exposure, exposureLabel: exp?.label || r.exposure, planned: r.primary };
    if (!out) return { ...base, status: 'missing', message: `Brak kolumny „${r.outcome}” w pliku.` };
    if (r.exposure && !exp) return { ...base, status: 'missing', message: `Brak kolumny „${r.exposure}” w pliku.` };
    const unsupported = /Kaplana|Coxa|regresja|Metaanaliza|Opis kliniczny/i.test(r.primary);
    const y = ds.cols[out.name], x = exp ? ds.cols[exp.name] : null;
    const notes = [];
    if (unsupported) notes.push(`Zaplanowana metoda (${r.primary}) wymaga programu statystycznego (R, jamovi). Poniżej analiza pomocnicza bez uwzględnienia ${/Kaplana|Coxa/.test(r.primary) ? 'czasu obserwacji' : 'czynników zakłócających'}.`);
    if (!exp) return { ...base, status: unsupported ? 'unsupported' : 'ok', notes, result: describeOnly(out, y, suppress) };
    const isN = v => v.type === 'integer' || v.type === 'number', isC = v => v.type === 'binary' || v.type === 'categorical';
    const levels = v => v.type === 'binary' ? ['Tak', 'Nie'] : v.options;
    let result;
    if (isN(out) && isC(exp)) {
      const parts = levels(exp).map(l => ({ l, a: y.filter((_, i) => x[i] === l && Number.isFinite(y[i])) })).filter(p => p.a.length);
      const normal = parts.every(p => looksNormal(p.a));
      if (parts.length === 2) {
        const t = S.welchT(parts[0].a, parts[1].a), u = S.mannWhitney(parts[0].a, parts[1].a);
        result = { main: normal ? t : u, other: normal ? u : t, groups: parts.map(p => ({ label: p.l, n: p.a.length, ...S.describe(p.a) })), effect: `różnica średnich ${fmt(t.diff, 2)} (95% CI ${fmt(t.ci[0], 2)} do ${fmt(t.ci[1], 2)})` };
        if (!normal) notes.push('Rozkład odbiega od normalnego – wynikiem głównym jest test nieparametryczny.');
      } else if (parts.length > 2) {
        const a = S.anovaOneWay(parts.map(p => p.a)), k = S.kruskalWallis(parts.map(p => p.a));
        result = { main: normal ? a : k, other: normal ? k : a, groups: parts.map(p => ({ label: p.l, n: p.a.length, ...S.describe(p.a) })), effect: normal ? `η² = ${fmt(a.eta2, 3)}` : `ε² = ${fmt(k.epsilon2, 3)}` };
      }
    } else if (isC(out) && isC(exp)) {
      const rl = levels(exp), cl = levels(out);
      const t = rl.map(a => cl.map(b => y.filter((v, i) => v === b && x[i] === a).length)).filter(r => r.some(Boolean));
      if (t.length >= 2) {
        const chi = S.chiSquare(t), small = chi.minExpected < 5;
        let main = chi, effect = `V Craméra = ${fmt(chi.cramersV, 3)}`;
        if (t.length === 2 && t[0].length === 2) {
          const f = S.fisher2x2(t[0][0], t[0][1], t[1][0], t[1][1]);
          if (small) { main = f; notes.push('Liczności oczekiwane < 5 – zastosowano dokładny test Fishera.'); }
          const or = S.oddsRatio(t[0][0], t[0][1], t[1][0], t[1][1]), rr = S.riskRatio(t[0][0], t[0][1], t[1][0], t[1][1]);
          effect = `OR = ${fmt(or.or, 2)} (95% CI ${fmt(or.ci[0], 2)}–${fmt(or.ci[1], 2)}); RR = ${fmt(rr.rr, 2)} (95% CI ${fmt(rr.ci[0], 2)}–${fmt(rr.ci[1], 2)}) dla „${cl[0]}” w grupie „${rl[0]}” vs „${rl[1]}”`;
        } else if (small) notes.push(`${Math.round(chi.lowExpectedShare * 100)}% komórek ma liczność oczekiwaną < 5 – wynik chi-kwadrat interpretuj ostrożnie.`);
        result = { main, table: { rows: rl.slice(0, t.length), cols: cl, counts: t.map(r => r.map(c => suppressCount(c, suppress))) }, effect };
      }
    } else if (isN(out) && isN(exp)) {
      const pr = S.pearson(x, y), sp = S.spearman(x, y), normal = looksNormal(x.filter(Number.isFinite)) && looksNormal(y.filter(Number.isFinite));
      result = { main: normal ? pr : sp, other: normal ? sp : pr, effect: `${normal ? 'r' : 'ρ'} = ${fmt(normal ? pr.r : sp.rho, 2)}${(normal ? pr : sp).ci ? ` (95% CI ${fmt((normal ? pr : sp).ci[0], 2)} do ${fmt((normal ? pr : sp).ci[1], 2)})` : ''}` };
    } else if (isC(out) && isN(exp)) {
      const parts = levels(out).map(l => ({ l, a: x.filter((_, i) => y[i] === l && Number.isFinite(x[i])) })).filter(p => p.a.length);
      if (parts.length === 2) { const u = S.mannWhitney(parts[0].a, parts[1].a); result = { main: u, groups: parts.map(p => ({ label: p.l, n: p.a.length, ...S.describe(p.a) })), effect: 'porównanie rozkładów zmiennej ciągłej między grupami wyniku' }; }
    }
    if (!result) return { ...base, status: 'missing', notes, message: 'Za mało danych w grupach, aby wykonać test.' };
    return { ...base, status: unsupported ? 'unsupported' : 'ok', notes, result };
  });
}
function describeOnly(v, col, suppress) {
  if (v.type === 'integer' || v.type === 'number') { const a = col.filter(Number.isFinite); return { describe: S.describe(a), ci: a.length > 1 ? S.meanCI(a) : null }; }
  const vals = col.filter(x => x !== null), lv = v.type === 'binary' ? ['Tak', 'Nie'] : v.options;
  return { freq: lv.map(l => { const c = vals.filter(x => x === l).length; return { label: l, n: suppressCount(c, suppress), pct: vals.length ? c / vals.length : 0, ci: vals.length ? S.wilsonCI(c, vals.length) : null }; }), total: vals.length };
}

export const statLine = r => {
  if (!r) return '';
  const m = r;
  const stat = m.t !== undefined ? `t(${fmt(m.df, 1)}) = ${fmt(m.t, 2)}` : m.U !== undefined ? `U = ${fmt(m.U, 1)}, z = ${fmt(m.z, 2)}` : m.chi2 !== undefined ? `χ²(${m.df}) = ${fmt(m.chi2, 2)}` : m.F !== undefined ? `F(${m.df1}, ${m.df2}) = ${fmt(m.F, 2)}` : m.H !== undefined ? `H(${m.df}) = ${fmt(m.H, 2)}` : m.r !== undefined ? `r = ${fmt(m.r, 2)}` : '';
  return [m.test, stat, S.fmtP(m.p)].filter(Boolean).join(' · ');
};

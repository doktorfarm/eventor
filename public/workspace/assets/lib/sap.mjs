// Plan analizy statystycznej (SAP) – dobór testów do typu badania, zmiennych i hipotez.
// Reguły deterministyczne (bez AI), zgodne z typowymi zaleceniami dla prac medycznych.

const isNum = v => v && (v.type === 'integer' || v.type === 'number');
const isCat = v => v && (v.type === 'categorical' || v.type === 'binary');
const groupsOf = v => v?.type === 'binary' ? 2 : v?.type === 'categorical' ? (v.options?.length || 0) : 0;
const isTime = v => isNum(v) && /czas|time|follow|obserwac/i.test(`${v.name} ${v.label}`);

// Okno obserwacji wyniku zapisane w opisie („do 30 dni”, „w ciągu 3 lat”) → liczba dni.
// Przy krótkim stałym oknie (≤ 90 dni, np. powikłania 30-dniowe) obserwacja jest zwykle pełna,
// więc właściwa jest analiza odsetków (chi-kwadrat, regresja logistyczna), a nie analiza przeżycia.
export const SHORT_WINDOW_DAYS = 90;
const UNIT_DAYS = [[/^(godz|h$|hour)/i, 1 / 24], [/^(d|dni|dzie|dob|dób|day)/i, 1], [/^(tyg|week|wk)/i, 7], [/^(mies|mc|month)/i, 30.4], [/^(lat|rok|year|r$)/i, 365.25]];
export function windowDays(text) {
  const m = String(text || '').match(/(\d+(?:[.,]\d+)?)\s*-?\s*(godz\w*|h\b|dni|dnia|dzień|dzien|dob\w*|dób|days?|tyg\w*|weeks?|mies\w*|mc\b|months?|lat\w*|rok\w*|years?)/i);
  if (!m) return null;
  const u = UNIT_DAYS.find(([re]) => re.test(m[2]));
  return u ? Number(m[1].replace(',', '.')) * u[1] : null;
}
const outcomeWindow = (out, design) => windowDays(`${out.label || ''} ${out.definition || ''}`) ?? windowDays(design?.pico?.T) ?? windowDays(design?.primary);

export const MISSING = { complete: 'analiza kompletnych przypadków (bez imputacji)', mi: 'wielokrotna imputacja (MICE) z analizą wrażliwości na kompletnych przypadkach' };
export const CORRECTIONS = { none: 'bez poprawki (jedna hipoteza główna)', holm: 'poprawka Holma dla analiz drugorzędowych', bh: 'kontrola FDR metodą Benjaminiego–Hochberga', bonferroni: 'poprawka Bonferroniego' };
export const SOFTWARE = { app: 'Publication Workspace (moduł analizy)', r: 'R (wersja 4.x)', jamovi: 'jamovi', spss: 'IBM SPSS Statistics', statistica: 'Statistica' };

export function defaultSettings() { return { alpha: 0.05, sides: 2, missing: 'complete', correction: 'holm', software: 'r' }; }

// Analiza jednej pary ekspozycja → wynik
function analysisFor(exp, out, { confounders = [], study = '', time = null, design = null }) {
  const adj = confounders.length ? confounders.map(c => c.name).join(', ') : null;
  const k = groupsOf(exp);
  const base = { outcome: out.name, exposure: exp?.name || '', primary: '', alternative: '', adjusted: '', effect: '', notes: '' };
  const win = time && out.type === 'binary' ? outcomeWindow(out, design) : null;
  const shortWindow = win !== null && win <= SHORT_WINDOW_DAYS;
  if (time && isCat(out) && out.type === 'binary' && !shortWindow) {
    return { ...base, primary: 'Krzywe Kaplana–Meiera z testem log-rank', alternative: 'Test Gehana–Breslowa–Wilcoxona przy krzyżujących się krzywych', adjusted: `Regresja proporcjonalnego hazardu Coxa${adj ? ` (zmienne: ${adj})` : ''}; sprawdzenie założenia proporcjonalności (reszty Schoenfelda)`, effect: 'HR z 95% CI; mediana czasu do zdarzenia', notes: `Czas: ${time.name}; zdarzenie: ${out.name}; obserwacje bez zdarzenia cenzurowane.` };
  }
  if (isCat(out)) {
    if (k >= 2 || !exp) return {
      ...base, primary: k === 2 && out.type === 'binary' ? 'Test chi-kwadrat Pearsona' : 'Test chi-kwadrat Pearsona (tabela r × c)', alternative: 'Dokładny test Fishera, gdy liczności oczekiwane < 5',
      adjusted: out.type === 'binary' ? `Regresja logistyczna${adj ? ` (zmienne: ${adj})` : ''}` : (adj ? `Regresja logistyczna wielomianowa (zmienne: ${adj})` : ''),
      effect: out.type === 'binary' && k === 2 ? (study === 'case_control' ? 'OR z 95% CI' : study.startsWith('cohort') ? 'RR i OR z 95% CI' : 'OR z 95% CI') : 'V Craméra; odsetki z 95% CI',
      notes: shortWindow ? `Wynik oceniany w stałym oknie ${Math.round(win)} ${Math.round(win) === 1 ? 'dnia' : 'dni'} – przy pełnej obserwacji wszystkich chorych analizowane są odsetki. Jeśli część chorych ma obserwację krótszą niż okno (utrata z obserwacji), rozważ analizę przeżycia (Kaplan–Meier, regresja Coxa).` : '',
    };
    if (isNum(exp)) return { ...base, primary: 'Regresja logistyczna (jedna zmienna)', alternative: 'Test U Manna–Whitneya dla zmiennej ciągłej między grupami wyniku', adjusted: `Regresja logistyczna${adj ? ` (zmienne: ${adj})` : ''}`, effect: 'OR na jednostkę (lub na SD) z 95% CI' };
  }
  if (isNum(out)) {
    if (k === 2) return { ...base, primary: 'Test t Welcha', alternative: 'Test U Manna–Whitneya (rozkład odbiegający od normalnego)', adjusted: adj ? `Regresja liniowa (zmienne: ${adj})` : '', effect: 'Różnica średnich z 95% CI (lub różnica median)' };
    if (k > 2) return { ...base, primary: 'Jednoczynnikowa ANOVA (z testem post-hoc Tukeya)', alternative: 'Test Kruskala–Wallisa z porównaniami Dunna', adjusted: adj ? `Regresja liniowa (zmienne: ${adj})` : '', effect: 'η² / ε² oraz różnice średnich z 95% CI' };
    if (isNum(exp)) return { ...base, primary: 'Korelacja Pearsona', alternative: 'Korelacja rang Spearmana', adjusted: adj ? `Regresja liniowa (zmienne: ${adj})` : '', effect: 'r (ρ) z 95% CI' };
    return { ...base, primary: 'Statystyki opisowe: średnia ± SD lub mediana (IQR)', alternative: '', effect: '95% CI dla średniej' };
  }
  return { ...base, primary: 'Opis jakościowy', notes: 'Zmienna tekstowa – nie podlega testom statystycznym.' };
}

export function suggestPlan(design) {
  const vars = design?.variables || [], study = design?.studyType || '';
  const exposures = vars.filter(v => v.role === 'exposure'), outcomes = vars.filter(v => v.role === 'outcome'), confounders = vars.filter(v => v.role === 'confounder');
  const rows = [];
  const add = (r, aim) => rows.push({ id: 'a' + Math.random().toString(36).slice(2, 8), aim, ...r });

  if (study === 'case_report' || study === 'case_series') {
    add({ outcome: '', exposure: '', primary: 'Opis kliniczny przypadku zgodnie z CARE (oś czasu, diagnostyka, leczenie, wynik)', alternative: '', adjusted: '', effect: study === 'case_series' ? 'Liczności i odsetki; mediana (zakres) dla zmiennych ciągłych' : '', notes: 'Bez testów statystycznych – charakter opisowy.' }, 'Opis przypadku');
    return { settings: defaultSettings(), rows, warnings: [] };
  }
  if (study === 'sys_review' || study === 'scoping') {
    add({ outcome: outcomes[0]?.name || '', exposure: exposures[0]?.name || '', primary: study === 'scoping' ? 'Mapowanie i synteza narracyjna (tabele i wykresy charakterystyk badań)' : 'Metaanaliza efektów losowych (metoda REML) przy ≥ 3 porównywalnych badaniach', alternative: 'Synteza narracyjna (SWiM) przy dużej heterogeniczności', adjusted: study === 'scoping' ? '' : 'Analizy podgrup i wrażliwości; ocena błędu publikacji (wykres lejkowy, test Eggera) przy ≥ 10 badaniach', effect: study === 'scoping' ? 'Liczności badań w kategoriach' : 'Zbiorczy OR/RR/MD z 95% CI; heterogeniczność I² i τ²', notes: 'Ocena ryzyka błędu: RoB 2 (RCT), ROBINS-I lub NOS (obserwacyjne).' }, 'Synteza wyników');
    return { settings: defaultSettings(), rows, warnings: [] };
  }

  const warnings = [];
  if (!outcomes.length) warnings.push('Brak zmiennej wyniku – dodaj ją w zakładce „Zmienne (CRF)”.');
  if (!exposures.length && !study.startsWith('survey') && study !== 'cross_sectional') warnings.push('Brak zmiennej ekspozycji – plan obejmie tylko statystyki opisowe.');

  add({ outcome: '', exposure: exposures[0]?.name || '', primary: 'Charakterystyka badanej grupy (Tabela 1)', alternative: '', adjusted: '', effect: 'Średnia ± SD lub mediana (IQR) dla zmiennych ciągłych; n (%) dla kategorii', notes: exposures[0] ? `W podziale na grupy: ${exposures[0].name}.` : '' }, 'Opis grupy');

  const time = study.startsWith('cohort') ? outcomes.find(isTime) : null;
  const mainOutcomes = outcomes.filter(o => o !== time);
  if (study.startsWith('survey') || (study === 'cross_sectional' && !exposures.length)) {
    mainOutcomes.forEach(o => add({ outcome: o.name, exposure: '', primary: isCat(o) ? 'Odsetek z 95% przedziałem ufności (metoda Wilsona)' : 'Średnia ± SD / mediana (IQR) z 95% CI', alternative: '', adjusted: '', effect: '', notes: '' }, 'Częstość / poziom wyniku'));
  }
  mainOutcomes.forEach((o, i) => {
    const exp = exposures[0];
    if (!exp && (study.startsWith('survey') || study === 'cross_sectional')) return;
    add(analysisFor(exp, o, { confounders, study, time, design }), i === 0 ? 'Hipoteza główna' : 'Analiza drugorzędowa');
  });
  exposures.slice(1).forEach(e => mainOutcomes[0] && add(analysisFor(e, mainOutcomes[0], { confounders, study }), 'Analiza drugorzędowa'));
  const settings = defaultSettings();
  if (rows.filter(r => r.aim === 'Analiza drugorzędowa').length === 0) settings.correction = 'none';
  return { settings, rows, warnings };
}

// Akapit „Analiza statystyczna” do protokołu – składany z planu, bez AI.
export function protocolText(plan, design) {
  const s = plan.settings, rows = plan.rows || [];
  const alpha = String(s.alpha).replace('.', ',');
  // W tekście do protokołu czytelne nazwy zmiennych zamiast kodów kolumn.
  const labels = new Map((design?.variables || []).map(v => [v.name, v.label]));
  const L = n => n ? `„${labels.get(n) || n}”` : '';
  const relabel = t => String(t || '').replace(/\b[a-z][a-z0-9_]{2,}\b/g, w => labels.has(w) ? `„${labels.get(w)}”` : w);
  const parts = [];
  const desc = rows.find(r => r.aim === 'Opis grupy');
  if (desc) parts.push(`Zmienne ciągłe zostaną przedstawione jako średnia ± odchylenie standardowe lub mediana z rozstępem międzykwartylowym, w zależności od rozkładu ocenianego wizualnie (histogram, wykres kwantyl–kwantyl) i testem Shapiro–Wilka; zmienne jakościowe jako liczność i odsetek.${desc.exposure ? ` Charakterystyka zostanie przedstawiona w podziale na grupy wyznaczone przez zmienną ${L(desc.exposure)}.` : ''}`);
  rows.filter(r => r.aim !== 'Opis grupy').forEach(r => {
    const target = r.outcome ? `Dla zmiennej ${L(r.outcome)}${r.exposure ? ` w zależności od ${L(r.exposure)}` : ''}` : r.aim;
    let t = `${target} (${r.aim.toLowerCase()}) planowana analiza: ${r.primary.charAt(0).toLowerCase() + r.primary.slice(1)}`;
    if (r.alternative) t += `; alternatywnie ${r.alternative.charAt(0).toLowerCase() + r.alternative.slice(1)}`;
    t += '.';
    if (r.adjusted) t += ` Analiza skorygowana: ${relabel(r.adjusted.charAt(0).toLowerCase() + r.adjusted.slice(1))}.`;
    if (r.effect) t += ` Miara efektu: ${r.effect}.`;
    if (r.notes) t += ` ${relabel(r.notes)}`;
    parts.push(t);
  });
  parts.push(`Za istotne statystycznie zostaną uznane wyniki z wartością p < ${alpha} (testy ${s.sides === 1 ? 'jedno' : 'dwu'}stronne). Braki danych: ${MISSING[s.missing] || s.missing}. Wielokrotne porównania: ${CORRECTIONS[s.correction] || s.correction}. Obliczenia zostaną wykonane w programie ${SOFTWARE[s.software] || s.software}.`);
  if (design?.sampleSize?.total) parts.push(`Wielkość próby oszacowano na ${design.sampleSize.total} (${design.sampleSize.method.toLowerCase()}).`);
  return parts.join('\n\n');
}

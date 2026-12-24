// Dobór testów do zmiennych i typu badania.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestPlan, protocolText, windowDays } from '../../public/workspace/assets/lib/sap.mjs';

const v = (name, type, role, extra = {}) => ({ name, label: name, type, role, options: type === 'binary' ? ['Tak', 'Nie'] : [], min: null, max: null, ...extra });

test('kohorta: binarna ekspozycja + zdarzenie + czas obserwacji → Kaplan–Meier, log-rank, Cox', () => {
  const plan = suggestPlan({ studyType: 'cohort_retro', variables: [v('ki67_wysokie', 'binary', 'exposure'), v('nawrot', 'binary', 'outcome'), v('czas_obserwacji', 'number', 'outcome'), v('wiek', 'integer', 'confounder')] });
  const main = plan.rows.find(r => r.aim === 'Hipoteza główna');
  assert.match(main.primary, /Kaplana–Meiera/); assert.match(main.adjusted, /Coxa.*wiek/); assert.match(main.effect, /HR/);
  assert.equal(plan.rows[0].aim, 'Opis grupy');
});

test('wynik ciągły: 2 grupy → t Welcha / Mann–Whitney; ≥ 3 grupy → ANOVA / Kruskal–Wallis; ciągła ekspozycja → Pearson / Spearman', () => {
  const two = suggestPlan({ studyType: 'cross_sectional', variables: [v('grupa', 'binary', 'exposure'), v('crp', 'number', 'outcome')] }).rows.find(r => r.outcome === 'crp');
  assert.match(two.primary, /Welcha/); assert.match(two.alternative, /Manna–Whitneya/);
  const three = suggestPlan({ studyType: 'cross_sectional', variables: [v('stadium', 'categorical', 'exposure', { options: ['I', 'II', 'III'] }), v('crp', 'number', 'outcome')] }).rows.find(r => r.outcome === 'crp');
  assert.match(three.primary, /ANOVA/); assert.match(three.alternative, /Kruskala–Wallisa/);
  const cont = suggestPlan({ studyType: 'cross_sectional', variables: [v('bmi', 'number', 'exposure'), v('crp', 'number', 'outcome')] }).rows.find(r => r.outcome === 'crp');
  assert.match(cont.primary, /Pearsona/); assert.match(cont.alternative, /Spearmana/);
});

test('przypadek–kontrola: chi-kwadrat / Fisher, OR, regresja logistyczna z czynnikami zakłócającymi', () => {
  const r = suggestPlan({ studyType: 'case_control', variables: [v('cukrzyca', 'binary', 'exposure'), v('zakazenie', 'binary', 'outcome'), v('bmi', 'number', 'confounder')] }).rows.find(r => r.aim === 'Hipoteza główna');
  assert.match(r.primary, /chi-kwadrat/); assert.match(r.alternative, /Fishera/); assert.equal(r.effect, 'OR z 95% CI'); assert.match(r.adjusted, /logistyczna.*bmi/);
});

test('ankieta: odsetki z przedziałem Wilsona; opis przypadku i przegląd – bez testów / metaanaliza', () => {
  const s = suggestPlan({ studyType: 'survey_web', variables: [v('wypalenie', 'binary', 'outcome')] });
  assert.ok(s.rows.some(r => /Wilsona/.test(r.primary)));
  assert.match(suggestPlan({ studyType: 'case_report', variables: [] }).rows[0].notes, /Bez testów/);
  assert.match(suggestPlan({ studyType: 'sys_review', variables: [] }).rows[0].primary, /Metaanaliza/);
});

test('ostrzeżenia, gdy brak wyniku; tekst do protokołu zawiera α, braki danych i program', () => {
  const p = suggestPlan({ studyType: 'cohort_retro', variables: [v('ekspozycja', 'binary', 'exposure')] });
  assert.ok(p.warnings.some(w => /wyniku/.test(w)));
  const full = suggestPlan({ studyType: 'case_control', variables: [v('cukrzyca', 'binary', 'exposure'), v('zakazenie', 'binary', 'outcome')] });
  const txt = protocolText(full, { sampleSize: { total: 300, method: 'Przypadek–kontrola' } });
  assert.match(txt, /p < 0,05/); assert.match(txt, /kompletnych przypadków/); assert.match(txt, /R \(wersja 4\.x\)/); assert.match(txt, /300/);
  assert.equal(full.settings.correction, 'none');
});

test('okno obserwacji: zamiana opisu na dni', () => {
  assert.equal(windowDays('powikłania do 30 dni'), 30);
  assert.equal(windowDays('30-dniowa śmiertelność'), 30);
  assert.equal(windowDays('w ciągu 48 h'), 2);
  assert.equal(windowDays('6 tygodni'), 42);
  assert.ok(Math.abs(windowDays('nawrót w ciągu 3 lat') - 1095.75) < 1e-9);
  assert.equal(windowDays('CRP > 10 mg/l'), null);
});

test('kohorta: wynik w krótkim stałym oknie (30 dni) → chi-kwadrat i regresja logistyczna, nie Kaplan–Meier', () => {
  const vars = [v('otylosc', 'binary', 'exposure'), { ...v('powiklania', 'binary', 'outcome'), label: 'powikłania pooperacyjne do 30 dni' }, v('czas_obserwacji', 'number', 'outcome'), v('wiek', 'integer', 'confounder')];
  const main = suggestPlan({ studyType: 'cohort_retro', variables: vars }).rows.find(r => r.aim === 'Hipoteza główna');
  assert.equal(main.primary, 'Test chi-kwadrat Pearsona');
  assert.match(main.adjusted, /Regresja logistyczna.*wiek/);
  assert.match(main.effect, /RR i OR/);
  assert.match(main.notes, /stałym oknie 30 dni/);
  // okno tylko w ramie czasowej PICO
  const viaPico = suggestPlan({ studyType: 'cohort_retro', pico: { T: '30 dni' }, variables: [v('otylosc', 'binary', 'exposure'), v('powiklania', 'binary', 'outcome'), v('czas_obserwacji', 'number', 'outcome')] }).rows.find(r => r.aim === 'Hipoteza główna');
  assert.equal(viaPico.primary, 'Test chi-kwadrat Pearsona');
});

test('kohorta: długie okno (3 lata) z czasem obserwacji → nadal analiza przeżycia', () => {
  const main = suggestPlan({ studyType: 'cohort_retro', pico: { T: '3 lata' }, variables: [v('ki67', 'binary', 'exposure'), { ...v('nawrot', 'binary', 'outcome'), label: 'nawrót w ciągu 3 lat' }, v('czas_obserwacji', 'number', 'outcome')] }).rows.find(r => r.aim === 'Hipoteza główna');
  assert.match(main.primary, /Kaplana–Meiera/);
});

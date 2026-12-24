// Zbiór danych z szablonu: PESEL z sumą kontrolną, dopasowanie kolumn, typowanie, jakość, Tabela 1, plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isPesel, piiScan, matchColumns, buildDataset, table1, runPlan, statLine } from '../../public/workspace/assets/lib/dataset.mjs';
import * as S from '../../public/workspace/assets/lib/stats.mjs';
import { normalizeVariable } from '../../public/workspace/assets/lib/variables.mjs';

const V = [
  { label: 'Wiek', type: 'integer', role: 'descriptive', min: 18, max: 100, required: true },
  { label: 'Płeć', type: 'categorical', role: 'descriptive', options: ['Kobieta', 'Mężczyzna'] },
  { label: 'Ki-67 wysokie', type: 'binary', role: 'exposure' },
  { label: 'Nawrót', type: 'binary', role: 'outcome' },
  { label: 'CRP', type: 'number', role: 'outcome', unit: 'mg/l' },
].map(v => normalizeVariable(v).variable);
const HEAD = ['kod_pacjenta', 'wiek', 'plec', 'ki_67_wysokie', 'nawrot', 'crp'];

test('PESEL: suma kontrolna (prawdziwy wzór) i odrzucanie przypadkowych 11 cyfr', () => {
  assert.equal(isPesel('44051401359'), true);       // przykładowy PESEL z dokumentacji (poprawna suma kontrolna)
  assert.equal(isPesel('44051401358'), false);      // zła cyfra kontrolna
  assert.equal(isPesel('12345678901'), false);
  assert.equal(isPesel('4405140135'), false);
});

test('blokada danych identyfikujących: nagłówek i komórki', () => {
  const p = piiScan(['kod_pacjenta', 'nazwisko', 'uwagi'], [['A1', 'Kowalski', 'tel. 600 100 200'], ['A2', 'x', '44051401359'], ['A3', '', 'a@b.pl']]);
  assert.ok(p.some(x => x.column === 'nazwisko' && x.row === 1));
  assert.ok(p.some(x => x.row === 3 && /PESEL/.test(x.reason)));
  assert.ok(p.some(x => x.row === 4 && /e-mail/.test(x.reason)));
  assert.equal(piiScan(HEAD, [['A1', 64, 'Kobieta', 'Tak', 'Nie', 12.5]]).length, 0, 'zwykłe dane bez alarmu');
});

test('dopasowanie kolumn po nazwie lub opisie; brakujące i nadmiarowe', () => {
  const m = matchColumns(['Kod pacjenta', 'Wiek', 'nawrot', 'dodatkowa'], V);
  assert.equal(m.map.wiek, 1); assert.equal(m.map.kod_pacjenta, 0);
  assert.ok(m.missing.includes('plec')); assert.deepEqual(m.extra, ['dodatkowa']);
});

test('typowanie i kontrola jakości: zakres, lista, Tak/Nie, duplikaty, braki wymagane', () => {
  const rows = [['P1', 64, 'kobieta', 'tak', '1', '12,5'], ['P2', 150, 'K', 'Nie', 0, 3], ['P1', '', 'Mężczyzna', 'x', 'nie', 'abc'], [null, null, null, null, null, null]];
  const ds = buildDataset(HEAD, rows, V);
  assert.equal(ds.n, 3);
  assert.equal(ds.cols.plec[0], 'Kobieta'); assert.equal(ds.cols.nawrot[0], 'Tak'); assert.equal(ds.cols.crp[0], 12.5);
  const has = (row, col, re) => ds.issues.some(i => i.row === row && i.column === col && re.test(i.message));
  assert.ok(has(3, 'wiek', /maksimum 100/)); assert.ok(has(3, 'plec', /spoza listy/));
  assert.ok(has(4, 'wiek', /brak wymaganej/)); assert.ok(has(4, 'ki_67_wysokie', /Tak \/ Nie/)); assert.ok(has(4, 'crp', /nie jest liczbą/));
  assert.ok(has(4, 'kod_pacjenta', /powtarza się \(wiersz 2\)/));
});

// Zbiór testowy: 40 osób, wyraźna różnica CRP i nawrotów między grupami
function sample() {
  const rows = [];
  for (let i = 0; i < 40; i++) {
    const hi = i < 20;
    rows.push([`P${i}`, 50 + (i % 30), i % 2 ? 'Kobieta' : 'Mężczyzna', hi ? 'Tak' : 'Nie', (hi ? i % 4 !== 0 : i % 5 === 0) ? 'Tak' : 'Nie', (hi ? 20 : 10) + (i % 7)]);
  }
  return buildDataset(HEAD, rows, V);
}

test('Tabela 1: liczności, procenty, p zgodne z silnikiem; ukrywanie liczności < 5', () => {
  const ds = sample(), t = table1(ds, 'ki_67_wysokie');
  assert.equal(t.head.length, 5);
  const crp = t.rows.find(r => r.label.startsWith('CRP'));
  const a = ds.cols.crp.filter((_, i) => ds.cols.ki_67_wysokie[i] === 'Tak'), b = ds.cols.crp.filter((_, i) => ds.cols.ki_67_wysokie[i] === 'Nie');
  const expected = crp.label.includes('średnia') ? S.welchT(a, b).p : S.mannWhitney(a, b).p;
  assert.ok(Math.abs(crp.p - expected) < 1e-12);
  const nav = t.rows.find(r => r.label.startsWith('Nawrót'));
  assert.match(nav.cells[1], /^15 \(75,0%\)$/);
  const small = table1(ds, 'ki_67_wysokie', { suppress: true }).rows.find(r => r.label.startsWith('Nawrót'));
  assert.match(small.cells[2], /^<5 /);
});

test('wykonanie planu: t/Mann–Whitney dla CRP, chi-kwadrat/Fisher z OR i RR dla nawrotu, metody spoza silnika oznaczone', () => {
  const ds = sample();
  const res = runPlan(ds, [
    { aim: 'Hipoteza główna', outcome: 'nawrot', exposure: 'ki_67_wysokie', primary: 'Test chi-kwadrat Pearsona' },
    { aim: 'Analiza drugorzędowa', outcome: 'crp', exposure: 'ki_67_wysokie', primary: 'Test t Welcha' },
    { aim: 'Analiza drugorzędowa', outcome: 'nawrot', exposure: 'ki_67_wysokie', primary: 'Krzywe Kaplana–Meiera z testem log-rank' },
    { aim: 'Analiza drugorzędowa', outcome: 'nieistnieje', exposure: 'ki_67_wysokie', primary: 'x' },
  ]);
  assert.equal(res[0].status, 'ok'); assert.match(res[0].result.effect, /OR = .*RR = /); assert.ok(res[0].result.main.p < 0.01);
  assert.equal(res[1].status, 'ok'); assert.ok(res[1].result.main.p < 0.001); assert.match(statLine(res[1].result.main), /p < 0,001/);
  assert.equal(res[2].status, 'unsupported'); assert.match(res[2].notes[0], /R, jamovi/);
  assert.equal(res[3].status, 'missing');
});

// Zmienne CRF, szablon Excel i słownik REDCap.
import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { slugify, piiProblem, normalizeVariable, suggestVariables, toRedcapCsv } from '../../public/workspace/assets/lib/variables.mjs';
import { buildWorkbook } from '../../server/workspace/export.mjs';

const VARS = [
  { label: 'Wiek', type: 'integer', role: 'descriptive', unit: 'lata', min: 18, max: 100, required: true },
  { label: 'Płeć', type: 'categorical', role: 'descriptive', options: ['Kobieta', 'Mężczyzna'] },
  { label: 'Ki-67 wysoka ekspresja', type: 'binary', role: 'exposure' },
  { label: 'Data operacji', type: 'date', role: 'descriptive' },
];

test('slugify: polskie znaki, bezpieczna nazwa REDCap', () => {
  assert.equal(slugify('Stopień zaawansowania'), 'stopien_zaawansowania');
  assert.equal(slugify('Ki-67 (%)'), 'ki_67');
  assert.equal(slugify('3 miesiące'), 'v_3_miesiace');
  assert.ok(slugify('Bardzo długa nazwa zmiennej opisującej coś ważnego').length <= 26);
});

test('blokada danych identyfikujących w nazwach zmiennych', () => {
  for (const n of ['Imię', 'Nazwisko', 'PESEL', 'Adres zamieszkania', 'Telefon', 'Data urodzenia', 'Nr historii choroby']) assert.ok(piiProblem(n), n);
  for (const n of ['Wiek', 'Płeć', 'Data operacji', 'Stopień zaawansowania']) assert.equal(piiProblem(n), null, n);
  assert.match(normalizeVariable({ label: 'Data urodzenia', type: 'date' }).errors[0], /wiek/);
});

test('walidacja: kategorie, zakresy, duplikaty', () => {
  assert.ok(normalizeVariable({ label: 'Grupa', type: 'categorical', options: 'A' }).errors.length);
  assert.ok(normalizeVariable({ label: 'Wiek', type: 'integer', min: 50, max: 10 }).errors.length);
  const a = normalizeVariable({ label: 'Wiek', type: 'integer' }).variable;
  assert.ok(normalizeVariable({ label: 'Wiek', type: 'integer' }, [a]).errors.some(e => /już istnieje/.test(e)));
  assert.deepEqual(normalizeVariable({ label: 'Palenie', type: 'binary' }).variable.options, ['Tak', 'Nie']);
});

test('podpowiedzi zmiennych zależą od typu badania i nie zawierają danych osobowych', () => {
  const cohort = suggestVariables({ studyType: 'cohort_retro', pico: { I: 'wysoka ekspresja Ki-67', O: 'nawrót w 3 lata' } });
  assert.ok(cohort.some(v => v.role === 'exposure' && /Ki-67/.test(v.label)));
  assert.ok(cohort.some(v => v.label === 'Czas obserwacji'));
  for (const t of ['cohort_retro', 'survey_web', 'case_report', 'sys_review', 'case_control'])
    suggestVariables({ studyType: t, pico: {} }).forEach(v => assert.equal(normalizeVariable(v).errors.length, 0, `${t}: ${v.label}`));
});

test('słownik REDCap: nagłówek, kod jako pierwsza kolumna, typy pól', () => {
  const vars = VARS.map(v => normalizeVariable(v).variable);
  const lines = toRedcapCsv(vars, 'Kohorta Ki-67').trim().split('\r\n');
  assert.match(lines[0], /^Variable \/ Field Name,Form Name/);
  assert.match(lines[1], /^kod_pacjenta,kohorta_ki_67,,text,/);
  assert.match(lines.find(l => l.startsWith('wiek,')), /,integer,18,100,,,y,/);
  assert.match(lines.find(l => l.startsWith('plec,')), /,radio,.*"1, Kobieta \| 2, Mężczyzna"/);
  assert.match(lines.find(l => l.startsWith('ki_67_wysoka_ekspresja,')), /,yesno,/);
  assert.match(lines.find(l => l.startsWith('data_operacji,')), /,date_ymd,/);
});

test('szablon Excel: arkusze, kolumny, listy rozwijane, zakresy', async () => {
  const buf = await buildWorkbook({ projectName: 'Ki-67', studyType: 'Kohortowe', guideline: 'STROBE', variables: VARS });
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  assert.deepEqual(wb.worksheets.map(w => w.name), ['Dane', 'Słownik danych', 'Instrukcja']);
  const ws = wb.getWorksheet('Dane');
  assert.deepEqual(ws.getRow(1).values.slice(1), ['kod_pacjenta', 'wiek', 'plec', 'ki_67_wysoka_ekspresja', 'data_operacji']);
  const dvAge = ws.getCell('B2').dataValidation, dvSex = ws.getCell('C5').dataValidation, dvId = ws.getCell('A2').dataValidation;
  assert.equal(dvAge.type, 'whole'); assert.deepEqual(dvAge.formulae.map(Number), [18, 100]);
  assert.equal(dvSex.type, 'list'); assert.equal(dvSex.formulae[0], '"Kobieta,Mężczyzna"');
  assert.equal(dvId.type, 'textLength');
  assert.equal(wb.getWorksheet('Słownik danych').rowCount, 6);
});

test('szablon Excel odrzuca kolumny z danymi osobowymi', async () => {
  await assert.rejects(() => buildWorkbook({ variables: [{ label: 'PESEL', type: 'text' }] }), /PESEL|urzędowe/);
});

test('slugify: długie nazwy bez słów funkcyjnych i bez zawieszonego „do” na końcu', () => {
  assert.equal(slugify('powikłania pooperacyjne do 30 dni'), 'powiklania_pooperacyjne_30');
  assert.equal(slugify('nawrót choroby w ciągu 3 lat'), 'nawrot_choroby_3_lat');
  assert.equal(slugify('czas do wypisu'), 'czas_do_wypisu', 'krótkie nazwy bez zmian');
  for (const l of ['zakażenie miejsca operowanego w ciągu 30 dni od zabiegu', 'odsetek chorych z powikłaniami i do reoperacji']) {
    const s = slugify(l); assert.ok(s.length <= 26, s); assert.doesNotMatch(s, /_(do|w|z|i|od|na|po)$/, s);
  }
});

test('podpowiedzi zmiennych dopasowane do dziedziny', () => {
  const names = d => suggestVariables(d).map(v => slugify(v.label));
  const chole = names({ studyType: 'cohort_retro', question: 'Czy otyłość wiąże się z powikłaniami po cholecystektomii laparoskopowej?', pico: { I: 'otyłość (BMI ≥ 30)', O: 'powikłania pooperacyjne do 30 dni' } });
  assert.ok(chole.includes('klasa_asa') && chole.includes('bmi'));
  const bmi = suggestVariables({ studyType: 'cohort_retro', pico: { I: 'otyłość (BMI ≥ 30)', O: 'powikłania do 30 dni' }, question: 'cholecystektomia' }).find(v => v.label === 'BMI');
  assert.equal(bmi.role, 'descriptive', 'BMI nie jest czynnikiem zakłócającym, gdy definiuje ekspozycję');
  assert.ok(!chole.includes('stopien_zaawansowania'), 'bez onkologii w chirurgii');
  assert.ok(!chole.includes('czas_obserwacji'), 'wynik 30-dniowy – bez czasu obserwacji');
  const onco = names({ studyType: 'cohort_retro', pico: { P: 'chorzy z gruczolakorakiem jelita grubego', O: 'nawrót w ciągu 3 lat' } });
  assert.ok(onco.includes('stopien_zaawansowania') && onco.includes('czas_obserwacji'));
  const cardio = names({ studyType: 'case_control', pico: { P: 'chorzy po zawale serca' } });
  assert.ok(cardio.includes('nadcisnienie_tetnicze') && !cardio.includes('stopien_zaawansowania'));
  const other = names({ studyType: 'cross_sectional', pico: { P: 'studenci medycyny', O: 'jakość snu' } });
  assert.ok(other.includes('palenie_tytoniu') && !other.includes('stopien_zaawansowania'));
});

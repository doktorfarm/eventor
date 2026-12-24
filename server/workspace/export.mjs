// Szablon Excel „bezpieczny z założenia”: kolumna kodu zamiast danych osobowych, listy rozwijane,
// zakresy wartości, słownik danych i instrukcja. Plik zawiera tylko definicje – bez danych pacjentów.

import ExcelJS from 'exceljs';
import { TYPES, ROLES, ID_VARIABLE, normalizeVariable, piiProblem } from '../../public/workspace/assets/lib/variables.mjs';

const MAX_ROWS = 2000; // wiersze z walidacją
const colLetter = n => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

export function cleanVariables(list) {
  if (!Array.isArray(list)) throw Object.assign(new Error('Brak listy zmiennych.'), { status: 400 });
  if (list.length > 200) throw Object.assign(new Error('Za dużo zmiennych (maks. 200).'), { status: 400 });
  const out = [];
  for (const raw of list) {
    if (raw?.role === 'id') continue;
    const pii = piiProblem(raw?.name) || piiProblem(raw?.label);
    if (pii) throw Object.assign(new Error(`Zmienna „${raw?.label || raw?.name}”: ${pii}`), { status: 400 });
    const { variable, errors } = normalizeVariable(raw, out);
    if (errors.length) throw Object.assign(new Error(`Zmienna „${raw?.label || raw?.name}”: ${errors[0]}`), { status: 400 });
    out.push(variable);
  }
  return [ID_VARIABLE, ...out];
}

export async function buildWorkbook({ projectName = 'Projekt', studyType = '', guideline = '', variables }) {
  const vars = cleanVariables(variables);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Publication Workspace'; wb.created = new Date();
  const blue = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2257E6' } };
  const pale = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF1FF' } };

  /* Arkusz „Dane” */
  const ws = wb.addWorksheet('Dane', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  ws.columns = vars.map(v => ({ header: v.name, key: v.name, width: Math.max(14, Math.min(40, v.name.length + 4)) }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } }; head.fill = blue; head.height = 22;
  vars.forEach((v, i) => {
    const L = colLetter(i), cell = ws.getCell(`${L}1`);
    cell.note = `${v.label}${v.unit ? ` [${v.unit}]` : ''}\n${TYPES[v.type]}${v.definition ? '\n' + v.definition : ''}`;
    let dv = null;
    const prompt = { showInputMessage: true, promptTitle: v.label.slice(0, 32), prompt: [TYPES[v.type], v.unit, v.missing && `Brak: ${v.missing}`].filter(Boolean).join(' · ').slice(0, 250) };
    const err = { showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Nieprawidłowa wartość' };
    if (v.type === 'categorical' || v.type === 'binary') {
      const list = v.options.map(o => o.replace(/[",]/g, ' ')).join(',');
      if (list.length <= 250) dv = { type: 'list', allowBlank: !v.required, formulae: [`"${list}"`], ...prompt, ...err, error: 'Wybierz wartość z listy.' };
    } else if (v.type === 'integer' || v.type === 'number') {
      const t = v.type === 'integer' ? 'whole' : 'decimal';
      if (v.min !== null && v.max !== null) dv = { type: t, operator: 'between', allowBlank: true, formulae: [v.min, v.max], ...prompt, ...err, error: `Wartość od ${v.min} do ${v.max}.` };
      else if (v.min !== null) dv = { type: t, operator: 'greaterThanOrEqual', allowBlank: true, formulae: [v.min], ...prompt, ...err, error: `Wartość co najmniej ${v.min}.` };
      else dv = { type: t, operator: 'greaterThanOrEqual', allowBlank: true, formulae: [-1e12], ...prompt, ...err, error: 'Wpisz liczbę.' };
    } else if (v.type === 'date') {
      dv = { type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(1900, 0, 1)], ...prompt, ...err, error: 'Wpisz datę (RRRR-MM-DD).' };
      ws.getColumn(i + 1).numFmt = 'yyyy-mm-dd';
    } else if (v.role === 'id') {
      dv = { type: 'textLength', operator: 'lessThanOrEqual', allowBlank: false, formulae: [20], ...prompt, ...err, error: 'Kod pacjenta: maks. 20 znaków, bez imienia i nazwiska.' };
    }
    if (dv) ws.dataValidations.add(`${L}2:${L}${MAX_ROWS + 1}`, dv);
  });

  /* Arkusz „Słownik danych” */
  const dict = wb.addWorksheet('Słownik danych', { views: [{ state: 'frozen', ySplit: 1 }] });
  dict.columns = [
    { header: 'Kolumna', key: 'name', width: 24 }, { header: 'Opis', key: 'label', width: 32 }, { header: 'Typ', key: 'type', width: 18 },
    { header: 'Jednostka', key: 'unit', width: 12 }, { header: 'Zakres / wartości', key: 'range', width: 30 }, { header: 'Rola', key: 'role', width: 22 },
    { header: 'Definicja', key: 'definition', width: 45 }, { header: 'Skąd wziąć (źródło)', key: 'source', width: 32 }, { header: 'Gdy brak danych', key: 'missing', width: 28 }, { header: 'Wymagana', key: 'required', width: 10 },
  ];
  dict.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }; dict.getRow(1).fill = blue;
  vars.forEach(v => dict.addRow({
    name: v.name, label: v.label, type: TYPES[v.type], unit: v.unit, role: ROLES[v.role],
    range: v.options.length ? v.options.join(' / ') : (v.min !== null || v.max !== null) ? `${v.min ?? '…'} – ${v.max ?? '…'}` : '',
    definition: v.definition, source: v.source, missing: v.missing, required: v.required ? 'tak' : '',
  }));
  dict.eachRow((r, i) => { r.alignment = { vertical: 'top', wrapText: true }; if (i > 1 && i % 2 === 0) r.fill = pale; });

  /* Arkusz „Instrukcja” */
  const ins = wb.addWorksheet('Instrukcja');
  ins.getColumn(1).width = 110;
  const lines = [
    [`Szablon zbierania danych: ${projectName}`, true],
    [`${studyType ? 'Typ badania: ' + studyType : ''}${guideline ? ' · Wytyczne: ' + guideline : ''}`, false],
    ['', false],
    ['Zasady ochrony danych pacjentów', true],
    ['1. Plik przechowuj wyłącznie na komputerze szpitalnym lub uczelnianym, zgodnie z zasadami jednostki. Nie wysyłaj go e-mailem ani nie kopiuj na prywatne nośniki.', false],
    ['2. W pliku nie wpisuj imion, nazwisk, numeru PESEL, adresów, telefonów ani numerów historii choroby. Każdy pacjent ma kod (kolumna kod_pacjenta).', false],
    ['3. Listę kodów (kod ↔ pacjent) przechowuje osobno lekarz prowadzący lub opiekun badania – nigdy w tym pliku.', false],
    ['4. Zamiast daty urodzenia wpisuj wiek w latach. Daty zdarzeń wpisuj tylko wtedy, gdy są potrzebne do analizy.', false],
    ['5. Przed rozpoczęciem zbierania danych upewnij się, że badanie ma zgodę komisji bioetycznej.', false],
    ['', false],
    ['Jak wypełniać', true],
    ['• Jeden wiersz = jeden pacjent. Nie zmieniaj nazw kolumn w arkuszu „Dane”.', false],
    ['• Wartości wybieraj z list rozwijanych; Excel odrzuci liczby spoza zakresu.', false],
    ['• Definicje zmiennych i zasady postępowania przy brakach danych są w arkuszu „Słownik danych”.', false],
    ['• Brak danych: pozostaw komórkę pustą (nie wpisuj „brak”, „-” ani 0).', false],
    ['', false],
    [`Wygenerowano w Publication Workspace: ${new Date().toLocaleDateString('pl-PL')}`, false],
  ];
  lines.forEach(([t, bold]) => { const r = ins.addRow([t]); r.font = { bold, size: bold ? 13 : 11, color: bold ? { argb: 'FF0E1A3B' } : undefined }; r.alignment = { wrapText: true }; });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

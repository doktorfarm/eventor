// Zmienne formularza CRF – wspólne dla przeglądarki, serwera (eksport Excel) i testów.
// Projekt zmiennych nie zawiera danych pacjentów – tylko ich definicje.

import { windowDays, SHORT_WINDOW_DAYS } from './sap.mjs';

export const TYPES = {
  integer: 'Liczba całkowita', number: 'Liczba', categorical: 'Kategoria (lista)', binary: 'Tak / nie', date: 'Data', text: 'Tekst',
};
export const ROLES = {
  id: 'Kod pacjenta', exposure: 'Ekspozycja / interwencja', outcome: 'Wynik', confounder: 'Czynnik zakłócający', descriptive: 'Opisowa',
};

// Nazwy kolumn, które wskazywałyby na dane identyfikujące – szablon nie może ich zawierać.
const PII_RULES = [
  [/^(imie|imiona|first_?name|name)$/, 'Zamiast imienia użyj kodu pacjenta.'],
  [/^(nazwisko|surname|last_?name)$/, 'Zamiast nazwiska użyj kodu pacjenta.'],
  [/pesel|nr_?dowodu|paszport|nr_?ubezpieczenia/, 'Identyfikatory urzędowe nie mogą trafić do szablonu – lista kodów zostaje u lekarza prowadzącego.'],
  [/adres|ulica|kod_?pocztowy|miejscowosc/, 'Adres identyfikuje pacjenta – pomiń go albo użyj kategorii (np. wieś / miasto).'],
  [/telefon|phone|e_?mail/, 'Dane kontaktowe nie mogą trafić do szablonu.'],
  [/data_?urodzenia|birth/, 'Zamiast daty urodzenia zbieraj wiek w latach.'],
  [/nr_?historii|numer_?historii|nr_?ksiegi|mrn/, 'Numer historii choroby identyfikuje pacjenta – zostaje w szpitalu, w liście kodów.'],
];

// Słowa pomijane przy skracaniu długich nazw („powikłania do 30 dni” → powiklania_30_dni)
const STOP = new Set(['do', 'w', 'we', 'z', 'ze', 'i', 'oraz', 'na', 'po', 'od', 'przy', 'dla', 'ciagu', 'lub', 'u', 'o', 'a', 'of', 'the', 'in', 'within', 'and', 'or', 'at', 'to']);
export function slugify(label) {
  const map = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };
  let s = String(label || '').toLowerCase().replace(/[ąćęłńóśźż]/g, c => map[c]).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!/^[a-z]/.test(s)) s = 'v_' + s;
  if (s.length <= 26) return s;
  // REDCap zaleca ≤ 26 znaków: najpierw usuwamy słowa funkcyjne, potem skracamy na granicy słowa
  // i nie zostawiamy na końcu zawieszonego „do”, „w” itp.
  const words = s.split('_'), kept = words.filter((w, i) => i === 0 || !STOP.has(w));
  s = kept.join('_');
  if (s.length > 26) {
    const out = [];
    for (const w of kept) { if ([...out, w].join('_').length > 26) break; out.push(w); }
    s = out.length && out.join('_').length >= 8 ? out.join('_') : s.slice(0, 26);
  }
  const parts = s.split('_'); while (parts.length > 1 && STOP.has(parts.at(-1))) parts.pop();
  return parts.join('_').replace(/_+$/, '');
}

export function piiProblem(nameOrLabel) {
  const s = slugify(nameOrLabel);
  for (const [re, msg] of PII_RULES) if (re.test(s)) return msg;
  return null;
}

// Sprawdza i porządkuje definicję zmiennej. Zwraca { variable, errors }.
export function normalizeVariable(v, existing = []) {
  const errors = [];
  const label = String(v.label || '').trim();
  const name = slugify(v.name || label);
  if (!label) errors.push('Podaj nazwę zmiennej.');
  if (!TYPES[v.type]) errors.push('Wybierz typ zmiennej.');
  const pii = piiProblem(name) || piiProblem(label);
  if (pii && v.role !== 'id') errors.push(pii);
  if (existing.some(e => e.name === name && e.id !== v.id)) errors.push(`Zmienna „${name}” już istnieje.`);
  const options = v.type === 'categorical' ? (Array.isArray(v.options) ? v.options : String(v.options || '').split(/\n|;/)).map(o => String(o).trim()).filter(Boolean) : v.type === 'binary' ? ['Tak', 'Nie'] : [];
  if (v.type === 'categorical' && options.length < 2) errors.push('Kategoria potrzebuje co najmniej dwóch opcji.');
  const num = x => (x === '' || x === null || x === undefined || !Number.isFinite(+x)) ? null : +x;
  const min = ['integer', 'number'].includes(v.type) ? num(v.min) : null, max = ['integer', 'number'].includes(v.type) ? num(v.max) : null;
  if (min !== null && max !== null && min >= max) errors.push('Wartość minimalna musi być mniejsza od maksymalnej.');
  return {
    errors,
    variable: {
      id: v.id || 'v' + Math.random().toString(36).slice(2, 9), name, label, type: v.type, role: ROLES[v.role] ? v.role : 'descriptive',
      unit: String(v.unit || '').trim().slice(0, 30), min, max, options, required: !!v.required,
      definition: String(v.definition || '').trim().slice(0, 500), source: String(v.source || '').trim().slice(0, 300), missing: String(v.missing || '').trim().slice(0, 200),
    },
  };
}

export const ID_VARIABLE = { id: 'v_id', name: 'kod_pacjenta', label: 'Kod pacjenta', type: 'text', role: 'id', unit: '', min: null, max: null, options: [], required: true, definition: 'Pseudonim nadany przez badacza (np. CRC-001). Lista kodów zostaje u lekarza prowadzącego, nigdy w tym pliku.', source: 'Nadawany przy ekstrakcji', missing: 'Nie dotyczy – wymagane' };

// Podpowiedzi zmiennych z typu badania i pytania PICO – deterministycznie, bez AI.
export function suggestVariables(design) {
  const p = design?.pico || {}, t = design?.studyType || '';
  const base = [
    { label: 'Wiek', type: 'integer', role: 'descriptive', unit: 'lata', min: 0, max: 120, required: true, definition: 'Wiek w chwili rozpoznania / włączenia', missing: 'Pozostaw puste' },
    { label: 'Płeć', type: 'categorical', role: 'descriptive', options: ['Kobieta', 'Mężczyzna'], required: true, missing: 'Pozostaw puste' },
  ];
  if (t.startsWith('survey')) return [...base,
    { label: 'Staż pracy', type: 'integer', role: 'descriptive', unit: 'lata', min: 0, max: 50 },
    { label: p.I ? p.I.slice(0, 60) : 'Ekspozycja', type: 'binary', role: 'exposure', definition: p.I || '' },
    { label: p.O ? p.O.slice(0, 60) : 'Wynik kwestionariusza', type: 'number', role: 'outcome', definition: p.O || '', missing: 'Kwestionariusz niekompletny – oznacz brak' },
  ];
  if (t.startsWith('case_report') || t.startsWith('case_series')) return [...base,
    { label: 'Data pierwszych objawów (miesiąc i rok)', type: 'date', role: 'descriptive', definition: 'Dokładna data tylko, jeśli niezbędna – rozważ podanie miesiąca' },
    { label: 'Rozpoznanie końcowe', type: 'text', role: 'outcome' },
    { label: 'Leczenie', type: 'text', role: 'exposure' },
  ];
  if (t === 'sys_review' || t === 'scoping') return [
    { label: 'Pierwszy autor i rok', type: 'text', role: 'descriptive', required: true },
    { label: 'Typ badania włączonego', type: 'categorical', role: 'descriptive', options: ['RCT', 'Kohortowe', 'Przypadek–kontrola', 'Przekrojowe', 'Inne'] },
    { label: 'Liczebność próby', type: 'integer', role: 'descriptive', min: 1 },
    { label: p.I ? p.I.slice(0, 60) : 'Interwencja', type: 'text', role: 'exposure' },
    { label: p.O ? p.O.slice(0, 60) : 'Wynik', type: 'text', role: 'outcome' },
    { label: 'Ryzyko błędu systematycznego', type: 'categorical', role: 'descriptive', options: ['Niskie', 'Umiarkowane', 'Wysokie', 'Niejasne'] },
  ];
  // Zmienne zakłócające dobrane do dziedziny (z pytania, PICO i nazwy projektu), zamiast zawsze onkologicznych
  const text = [design?.question, design?.name, design?.area, p.P, p.I, p.C, p.O].filter(Boolean).join(' ').toLowerCase();
  const domain = /rak|raka|nowotw|gruczolak|chłoniak|białacz|guz|przerzut|onkolog|cancer|carcinoma|tumou?r|ki-67|czerniak|mięsak/.test(text) ? 'onco'
    : /operac|zabieg|resekc|cholecyst|laparoskop|chirurg|pooperac|appendekt|przepuklin|endoprotez|amputac|surg/.test(text) ? 'surgery'
    : /zawał|serc|kardio|nadciśn|migotan|niewydoln|wieńc|udar|miażdż|cardi/.test(text) ? 'cardio' : 'general';
  const CONF = {
    onco: [
      { label: 'Stopień zaawansowania', type: 'categorical', role: 'confounder', options: ['I', 'II', 'III', 'IV'], definition: 'Wg klasyfikacji TNM / AJCC (podaj wydanie)' },
      { label: 'Stopień złośliwości histologicznej', type: 'categorical', role: 'confounder', options: ['G1', 'G2', 'G3'] },
    ],
    surgery: [
      { label: 'Klasa ASA', type: 'categorical', role: 'confounder', options: ['I', 'II', 'III', 'IV', 'V'], definition: 'Ocena anestezjologiczna przed zabiegiem' },
      { label: 'Tryb zabiegu', type: 'categorical', role: 'confounder', options: ['Planowy', 'Pilny'] },
      { label: 'Czas operacji', type: 'integer', role: 'confounder', unit: 'min', min: 0, max: 1440 },
    ],
    cardio: [
      { label: 'Nadciśnienie tętnicze', type: 'binary', role: 'confounder' },
      { label: 'Cukrzyca', type: 'binary', role: 'confounder' },
      { label: 'LVEF (frakcja wyrzutowa)', type: 'integer', role: 'confounder', unit: '%', min: 5, max: 90 },
    ],
    general: [{ label: 'Palenie tytoniu', type: 'binary', role: 'confounder', definition: 'Obecne palenie w chwili włączenia' }],
  }[domain];
  // BMI: gdy ekspozycja jest zdefiniowana przez BMI (np. otyłość), korekta o BMI byłaby nadmierna – wtedy tylko opisowo
  const bmiIsExposure = /bmi|otył|nadwag|masa ciała/i.test(p.I || '');
  const extra = /bmi|otył|masa ciała/.test(text) || domain === 'surgery' ? [{ label: 'BMI', type: 'number', role: bmiIsExposure ? 'descriptive' : 'confounder', unit: 'kg/m²', min: 10, max: 80, ...(bmiIsExposure ? { definition: 'Opisowo – ekspozycja jest zdefiniowana przez BMI, więc nie koryguj o tę zmienną' } : {}) }] : [];
  // Czas obserwacji tylko przy długim oknie – przy wyniku 30-dniowym obserwacja jest zwykle pełna
  const win = windowDays(p.O) ?? windowDays(p.T);
  const needsTime = t.startsWith('cohort') && !(win !== null && win <= SHORT_WINDOW_DAYS);
  return [...base,
    { label: p.I ? p.I.slice(0, 60) : 'Ekspozycja', type: 'binary', role: 'exposure', required: true, definition: p.I || 'Zdefiniuj ekspozycję', source: 'Dokumentacja / wynik badania', missing: 'Wyklucz z analizy głównej' },
    { label: p.O ? p.O.slice(0, 60) : 'Wynik', type: 'binary', role: 'outcome', required: true, definition: p.O || 'Zdefiniuj punkt końcowy', source: 'Dokumentacja kontrolna', missing: 'Oznacz utratę z obserwacji' },
    ...(needsTime ? [{ label: 'Czas obserwacji', type: 'number', role: 'outcome', unit: 'miesiące', min: 0, max: 600, definition: 'Od daty włączenia do zdarzenia lub ostatniej kontroli' }] : []),
    ...CONF, ...extra,
    { label: 'Choroby współistniejące (Charlson)', type: 'integer', role: 'confounder', min: 0, max: 37 },
  ];
}

/* ---------- Słownik danych REDCap (CSV) ---------- */
const REDCAP_HEADER = ['Variable / Field Name', 'Form Name', 'Section Header', 'Field Type', 'Field Label', 'Choices, Calculations, OR Slider Labels', 'Field Note', 'Text Validation Type OR Show Slider Number', 'Text Validation Min', 'Text Validation Max', 'Identifier?', 'Branching Logic (Show field only if...)', 'Required Field?', 'Custom Alignment', 'Question Number (surveys only)', 'Matrix Group Name', 'Matrix Ranking?', 'Field Annotation'];
const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function toRedcapCsv(variables, formName = 'crf') {
  const form = slugify(formName) || 'crf';
  const vars = [ID_VARIABLE, ...variables.filter(v => v.role !== 'id')];
  const rows = vars.map(v => {
    let type = 'text', choices = '', validation = '', min = '', max = '';
    if (v.type === 'integer' || v.type === 'number') { validation = v.type; min = v.min ?? ''; max = v.max ?? ''; }
    if (v.type === 'date') validation = 'date_ymd';
    if (v.type === 'categorical') { type = 'radio'; choices = v.options.map((o, i) => `${i + 1}, ${o.replace(/[|,]/g, ' ')}`).join(' | '); }
    if (v.type === 'binary') type = 'yesno';
    if (v.type === 'text' && v.role !== 'id') type = 'notes';
    const note = [v.unit, v.definition].filter(Boolean).join(' · ');
    return [v.name, form, '', type, v.label, choices, note, validation, min, max, '', '', v.required ? 'y' : '', '', '', '', '', ''];
  });
  return [REDCAP_HEADER, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

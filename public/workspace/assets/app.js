/* Publication Workspace – moduł Eventora. Logowanie i motyw daje Eventor (host.js), projekty zostają w tej przeglądarce. */
'use strict';

/* ================= Narzędzia ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// W wersji demo identyfikatory są stałe (kolejne numery), żeby odświeżenie strony i linki do projektu działały.
const DEMO_IDS = new URLSearchParams(location.search).has('demo');
let uidSeq = 0;
const uid = p => p + '-' + (DEMO_IDS ? 'demo' + (++uidSeq).toString(36) : Math.random().toString(36).slice(2, 9));
const nowIso = () => new Date().toISOString();
const fmtDate = iso => { const d = new Date(iso); return d.toLocaleDateString('pl-PL') + ' ' + d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); };
const fmtDay = iso => new Date(iso).toLocaleDateString('pl-PL');
const round = (x, d = 1) => Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : '—';
const plural = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c;

const ICONS = {
  logo: '<circle cx="12" cy="12" r="2.6"/><circle cx="12" cy="4.2" r="1.9"/><circle cx="5" cy="17.5" r="1.9"/><circle cx="19" cy="17.5" r="1.9"/><circle cx="5" cy="7" r="1.3"/><circle cx="19" cy="7" r="1.3"/><path d="M12 6.1v3.3M10 13.6l-3.4 2.7M14 13.6l3.4 2.7M6.1 7.8l3.8 2.8M17.9 7.8l-3.8 2.8"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  folder: '<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2h7.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  folderOpen: '<path d="M3 7.5V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v2"/><path d="M3 18 5.4 10.8A1.2 1.2 0 0 1 6.5 10H21l-2.6 8.2a1.2 1.2 0 0 1-1.1.8H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-3.5-5.8"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M3 20h18"/>',
  doc: '<path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  book: '<path d="M4 5a1 1 0 0 1 1-1h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5a1 1 0 0 1-1-1zM20 5a1 1 0 0 0-1-1h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5a1 1 0 0 0 1-1z"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.6 3.2 7.9 7.5 9 4.3-1.1 7.5-4.4 7.5-9V6z"/>',
  shieldCheck: '<path d="M12 3 4.5 6v6c0 4.6 3.2 7.9 7.5 9 4.3-1.1 7.5-4.4 7.5-9V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
  clipboard: '<rect x="5.5" y="4.5" width="13" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 11h6M9 15h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  cloudOff: '<path d="m3 3 18 18M6.3 8.5A4.6 4.6 0 0 0 7 17.6h10.2M20.6 15.4A3.8 3.8 0 0 0 17.4 10a6 6 0 0 0-8-4.2"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20.5 20.5-4.8-4.8"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16.2 9.6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12.5A2 2 0 0 0 8.5 21h7a2 2 0 0 0 2-1.5L18.5 7M9 7V4.5h6V7"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  alert: '<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.5h.01"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevRight: '<path d="m9 6 6 6-6 6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="m3 3 18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  flask: '<path d="M9 3h6M10 3v6.2L4.6 18.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L14 9.2V3"/><path d="M7 15h10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  file: '<path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3v6h6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  wifiOff: '<path d="m3 3 18 18M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.4-2.5M19 12.9a10 10 0 0 0-2.2-1.6M2 9.3a15 15 0 0 1 4.3-2.7M22 9.3A15 15 0 0 0 11 5.1M12 20h.01"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M19 4h-9M14 20H5M15 4 9 20"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  heading: '<path d="M6 4v16M18 4v16M6 12h12"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  wand: '<path d="m4 20 11-11M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.3L21 13l-1.3.7L19 15l-.7-1.3L17 13l1.3-.7z"/>',
  book2: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  more: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14.5 8.5l2 2"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

function toast(msg, warn = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (warn ? ' warn' : '');
  t.innerHTML = icon(warn ? 'alert' : 'checkCircle') + `<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.3s'; setTimeout(() => t.remove(), 300); }, 2800);
}

function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ================= Magazyn danych (localStorage) ================= */
const DEMO = new URLSearchParams(location.search).has('demo');
if (DEMO) document.documentElement.classList.add('demo');
// v2: narzędzie do projektowania badań (SPEC.md). Moduły pracy na danych pacjentów są ukryte.
const FEATURES = { patientData: false };
const VAULT = 'pw.vault.' + (HOST?.user.uid || 'demo');   // osobny, zaszyfrowany zapis dla każdego konta Eventora
const KDF_ITER = 600000;         // PBKDF2-SHA256 dla kopii zapasowych, zalecenie OWASP
let db, vaultKey = null;

const bytesToB64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function decryptVault(v, key) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(v.iv) }, key, b64ToBytes(v.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function writeVault() {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, new TextEncoder().encode(JSON.stringify(db)));
  localStorage.setItem(VAULT, JSON.stringify({ format: 'pw-vault', v: 2, alg: 'AES-GCM-256', iv: bytesToB64(iv), data: bytesToB64(ct), updated: nowIso() }));
}

let saving = null, saveAgain = false;
function save() {
  if (DEMO || !vaultKey) return;
  if (saving) { saveAgain = true; return; }
  saving = writeVault().catch(() => toast('Nie udało się zapisać danych lokalnie', true)).finally(() => { saving = null; if (saveAgain) { saveAgain = false; save(); } });
}
function normalizeDb(d) {
  d.settings ||= {}; d.settings.ai ||= { enabled: false, sent: 0, lang: 'pl' };
  ['projects', 'publications', 'protocols', 'cases', 'analyses', 'audit', 'tests'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  return sanitizeDb(d);
}
const emptyDb = () => ({ version: 2, user: null, account: null, projects: [], cases: [], publications: [], datasets: [], protocols: [], analyses: [], tests: [], audit: [], settings: { autoMask: true, lastBackup: null, ai: { enabled: false, sent: 0, lang: 'pl' } } });
function audit(action, object = '') {
  db.audit.unshift({ id: uid('a'), at: nowIso(), user: db.user?.name || 'Badacz', action, object });
  db.audit = db.audit.slice(0, 500);
}
const project = id => db.projects.find(p => p.id === id);
const casesOf = pid => db.cases.filter(c => c.projectId === pid);

/* Anonimizacja: wykrywa i maskuje identyfikatory bezpośrednie */
const PESEL_RE = /\b\d{11}\b/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const PHONE_RE = /(\+48[\s-]?)?\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/g;
const FORBIDDEN_COLS = ['imie', 'imię', 'nazwisko', 'name', 'surname', 'pesel', 'adres', 'address', 'telefon', 'phone', 'email', 'e-mail', 'data_urodzenia', 'birthdate', 'dob', 'nr_dokumentu'];
function maskText(s) {
  return String(s ?? '').replace(PESEL_RE, '[PESEL usunięty]').replace(EMAIL_RE, '[e-mail usunięty]').replace(PHONE_RE, '[tel. usunięty]');
}
function hasIdentifiers(s) { s = String(s ?? ''); return new RegExp(PESEL_RE.source).test(s) || new RegExp(EMAIL_RE.source).test(s) || new RegExp(PHONE_RE.source).test(s); }

/* ================= Dane przykładowe ================= */
function seed() {
  let s = 20241112;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const day = (dAgo, h = 10) => { const d = new Date(); d.setDate(d.getDate() - dAgo); d.setHours(h, Math.floor(rnd() * 59)); return d.toISOString(); };

  const projects = [
    { name: 'CRC Adenocarcinoma Biomarker Study', prefix: 'CRC', n: 24, status: 'Aktywny', dx: ['Gruczolakorak jelita grubego'], tissue: 'Jelito grube', ethics: true, d: 0, c: 70 },
    { name: 'Liver Metastasis Molecular Profiling', prefix: 'LMP', n: 18, status: 'Aktywny', dx: ['Przerzut raka jelita do wątroby'], tissue: 'Wątroba', ethics: true, d: 1, c: 64 },
    { name: 'FFPE Tissue Sequencing Validation', prefix: 'FFPE', n: 11, status: 'Aktywny', dx: ['Gruczolakorak', 'Rak płaskonabłonkowy'], tissue: 'Materiał FFPE', ethics: true, d: 2, c: 58 },
    { name: 'Rare Tumor Case Series', prefix: 'RTS', n: 9, status: 'W trakcie', dx: ['GIST', 'Guz neuroendokrynny', 'Mięsak'], tissue: 'Różne', ethics: false, d: 3, c: 45 },
    { name: 'Colorectal Biopsy Cohort', prefix: 'CBC', n: 23, status: 'Wstrzymany', dx: ['Gruczolak', 'Gruczolakorak jelita grubego'], tissue: 'Jelito grube', ethics: true, d: 5, c: 90 },
    { name: 'Gastric Cancer HER2 Evaluation', prefix: 'GHE', n: 16, status: 'Aktywny', dx: ['Gruczolakorak żołądka'], tissue: 'Żołądek', ethics: true, d: 7, c: 12 },
    { name: 'Lung Adenocarcinoma PD-L1 Cohort', prefix: 'LPD', n: 14, status: 'W trakcie', dx: ['Gruczolakorak płuca'], tissue: 'Płuco', ethics: true, d: 9, c: 9 },
    { name: 'Pancreatic NET Archive Review', prefix: 'PNA', n: 11, status: 'Aktywny', dx: ['Guz neuroendokrynny trzustki'], tissue: 'Trzustka', ethics: true, d: 12, c: 40 },
  ].map(p => ({
    id: uid('p'), name: p.name, prefix: p.prefix, status: p.status, ethics: p.ethics, tissue: p.tissue, dx: p.dx, n: p.n, d: p.d,
    description: 'Projekt badawczy prowadzony lokalnie. Dane pacjentów zanonimizowane zgodnie z RODO.',
    lead: db?.user?.name || 'Badacz', created: day(p.c), updated: day(p.d, 9 + p.d % 8),
  }));

  const cases = [];
  projects.forEach((p, pi) => {
    for (let i = 1; i <= p.n; i++) {
      const stage = pick(['I', 'II', 'II', 'III', 'III', 'IV']);
      const stageIdx = ['I', 'II', 'III', 'IV'].indexOf(stage);
      cases.push({
        id: uid('c'), projectId: p.id, code: `${p.prefix}-${String(i).padStart(3, '0')}`,
        age: Math.round(42 + rnd() * 40), sex: rnd() > 0.46 ? 'M' : 'K', diagnosis: pick(p.dx),
        stage, grade: pick(['G1', 'G2', 'G2', 'G3']),
        marker: round(8 + stageIdx * 14 + rnd() * 22, 1), tissue: p.tissue,
        notes: '', created: day(p.d + 1 + Math.floor(rnd() * (pi < 3 ? 22 : 30))),
      });
    }
    delete p.n; delete p.dx; delete p.d;
  });

  const [p1, p2, p3] = projects;
  const pubs = [
    {
      id: uid('pub'), projectId: p1.id, title: 'Ekspresja Ki-67 jako czynnik prognostyczny w gruczolakoraku jelita grubego', authors: 'A. Kowalska, A. Nowak, M. Wiśniewska', journal: 'Polish Journal of Pathology', status: 'Szkic', updated: day(0, 9),
      sections: {
        wstep: '<p>Rak jelita grubego pozostaje jednym z najczęstszych nowotworów złośliwych w Polsce. Ocena aktywności proliferacyjnej guza może wspierać stratyfikację ryzyka.</p>',
        metody: '<p>Do analizy włączono zanonimizowane przypadki z lokalnej bazy. Ekspresję Ki-67 oceniano półilościowo w preparatach FFPE.</p>',
        wyniki: '', dyskusja: '', wnioski: '',
      },
    },
    {
      id: uid('pub'), projectId: p2.id, title: 'Profil molekularny przerzutów raka jelita grubego do wątroby – seria przypadków', authors: 'A. Kowalska, P. Zieliński', journal: 'Virchows Archiv', status: 'Recenzja wewnętrzna', updated: day(2, 14),
      sections: { wstep: '<p>Przerzuty do wątroby występują u około połowy chorych na raka jelita grubego.</p>', metody: '<p>Retrospektywna analiza 18 przypadków.</p>', wyniki: '<p>Wyniki opisano w tabeli 1.</p>', dyskusja: '<p>Uzyskane dane są zgodne z literaturą.</p>', wnioski: '' },
    },
  ];

  [[2, 'Walidacja sekwencjonowania materiału FFPE – porównanie z tkanką świeżą', 'Szkic', 4], [3, 'Rzadkie nowotwory przewodu pokarmowego – seria 9 przypadków', 'Szkic', 6], [5, 'Ocena HER2 w raku żołądka: zgodność IHC i ISH', 'Szkic', 8], [6, 'Ekspresja PD-L1 w gruczolakoraku płuca – doświadczenia jednego ośrodka', 'Recenzja wewnętrzna', 11]]
    .forEach(([pi, title, status, d]) => pubs.push({ id: uid('pub'), projectId: projects[pi].id, title, authors: 'A. Kowalska i wsp.', journal: '', status, created: day(d + 3), updated: day(d, 13), sections: { wstep: '<p>Szkic wstępu do uzupełnienia.</p>', metody: '', wyniki: '', dyskusja: '', wnioski: '' } }));

  const datasets = [
    { id: uid('ds'), name: 'crc_biomarkers_2024.csv', projectId: p1.id, rows: 24, source: 'Import CSV', removed: ['imie', 'nazwisko', 'pesel'], masked: 3, at: day(20) },
    { id: uid('ds'), name: 'liver_mets_profiling.csv', projectId: p2.id, rows: 18, source: 'Import CSV', removed: ['pesel', 'data_urodzenia'], masked: 0, at: day(18) },
    { id: uid('ds'), name: 'ffpe_validation_batch1.csv', projectId: p3.id, rows: 11, source: 'Import CSV', removed: [], masked: 0, at: day(12) },
  ];

  const protocols = [
    { id: uid('pr'), name: 'Protokół oceny Ki-67 (IHC)', projectId: p1.id, version: '1.2', items: [['Akceptacja komisji bioetycznej', true], ['Kryteria włączenia i wyłączenia', true], ['Standaryzacja barwienia IHC', true], ['Ocena przez dwóch patologów', false], ['Plan analizy statystycznej', false]] },
    { id: uid('pr'), name: 'Protokół sekwencjonowania FFPE', projectId: p3.id, version: '0.9', items: [['Kontrola jakości DNA', true], ['Panel genów zatwierdzony', true], ['Walidacja z materiałem świeżym', false], ['Raport zgodności', false]] },
    { id: uid('pr'), name: 'Protokół serii przypadków rzadkich', projectId: projects[3].id, version: '0.3', items: [['Wniosek do komisji bioetycznej', false], ['Formularz zgłoszenia przypadku', true], ['Zasady anonimizacji zdjęć', false]] },
  ].map(p => ({ ...p, items: p.items.map(([t, d]) => ({ id: uid('i'), text: t, done: d })), updated: day(5) }));

  const data = {
    version: 1, user: null, account: null,
    projects, cases, publications: pubs, datasets, protocols, analyses: [], tests: [], audit: [],
    settings: { autoMask: true, lastBackup: null, ai: { enabled: false, sent: 0, lang: 'pl' } },
  };
  // przykładowe analizy
  db = data;
  const types = ['marker', 'stage', 'desc', 'grade', 'dx'];
  for (let i = 0; i < 27; i++) { const a = computeAnalysis(projects[i % 8].id, types[(i * 3 + Math.floor(i / 8)) % 5]); a.created = day(Math.round(i * 1.9) + 1, 8 + i % 9); data.analyses.push(a); }
  [['Utworzono projekt', p1.name, 30], ['Zaimportowano zbiór danych', 'crc_biomarkers_2024.csv', 20], ['Zamaskowano identyfikatory (3)', 'crc_biomarkers_2024.csv', 20], ['Uruchomiono analizę', 'Marker wg stopnia – ' + p1.name, 2], ['Zaktualizowano publikację', pubs[0].title, 0]]
    .forEach(([a, o, d]) => data.audit.push({ id: uid('a'), at: day(d), user: db?.user?.name || 'Badacz', action: a, object: o }));
  data.audit.sort((a, b) => b.at.localeCompare(a.at));
  return data;
}


/* ================= Dane przykładowe v2: projekty badań (bez danych pacjentów) ================= */
function seedV2() {
  const day = (dAgo, h = 10) => { const d = new Date(); d.setDate(d.getDate() - dAgo); d.setHours(h, (dAgo * 17) % 60); return d.toISOString(); };
  const tl = rows => rows.map(([name, start, dur]) => ({ id: uid('t'), name, start, dur }));
  const mk = (o, d) => ({ id: uid('p'), prefix: '', tissue: '', lead: db?.user?.name || 'Badacz', ethics: false, description: '', status: 'Aktywny', created: day(o.c), updated: day(o.u, 9 + o.u % 8), name: o.name, area: o.area, ...o.extra, design: d });
  const projects = [
    mk({ name: 'Ki-67 jako czynnik prognostyczny w gruczolakoraku jelita grubego', area: 'Patomorfologia', c: 40, u: 0, extra: { ethics: true, description: 'Praca magisterska – analiza retrospektywna dokumentacji Kliniki Chirurgii.' } }, {
      framework: 'PECO', pico: { P: 'chorzy operowani z powodu gruczolakoraka jelita grubego w latach 2018–2023', I: 'wysoka ekspresja Ki-67 (≥ 30%)', C: 'niska ekspresja Ki-67 (< 30%)', O: 'nawrót choroby w ciągu 3 lat', T: '3 lata obserwacji' },
      question: 'Czy u chorych operowanych z powodu gruczolakoraka jelita grubego wysoka ekspresja Ki-67 wiąże się z częstszym nawrotem choroby w ciągu 3 lat?', hypothesis: 'Wysoka ekspresja Ki-67 wiąże się z większym ryzykiem nawrotu w ciągu 3 lat.', primary: 'Nawrót choroby w ciągu 3 lat od operacji', secondary: 'Przeżycie całkowite\nStopień zaawansowania w chwili rozpoznania',
      finer: { F: true, I: true, E: true }, wizard: { result: 'cohort_retro' }, studyType: 'cohort_retro', guideline: 'STROBE',
      sampleSize: null, variables: [], sap: [], timeline: tl([['Protokół i zgoda komisji bioetycznej', 0, 2], ['Ekstrakcja danych do szablonu', 2, 3], ['Kontrola jakości danych', 5, 1], ['Analiza statystyczna', 6, 1], ['Pisanie i recenzja wewnętrzna', 7, 2]]),
    }),
    mk({ name: 'Wypalenie zawodowe wśród lekarzy rezydentów – badanie ankietowe', area: 'Zdrowie publiczne', c: 25, u: 2 }, {
      framework: 'PEO', pico: { P: 'lekarze rezydenci w Polsce', I: 'tygodniowy czas pracy powyżej 60 godzin', C: '', O: 'wypalenie zawodowe mierzone kwestionariuszem MBI', T: '' },
      question: 'Jaka jest częstość wypalenia zawodowego wśród lekarzy rezydentów w Polsce i czy wiąże się ona z czasem pracy?', hypothesis: '', primary: 'Odsetek rezydentów z wysokim wskaźnikiem wyczerpania emocjonalnego (MBI)', secondary: '',
      finer: { F: true, I: true, N: true }, wizard: { result: 'survey_web' }, studyType: 'survey_web', guideline: 'CHERRIES',
      sampleSize: null, variables: [], sap: [], timeline: tl([['Projekt kwestionariusza', 0, 1], ['Pilotaż', 1, 1], ['Zgoda komisji', 1, 2], ['Zbieranie odpowiedzi', 3, 2], ['Analiza', 5, 1], ['Pisanie', 6, 2]]),
    }),
    mk({ name: 'Guz Krukenberga u 34-letniej pacjentki – opis przypadku', area: 'Ginekologia onkologiczna', c: 14, u: 4, extra: { status: 'W trakcie' } }, {
      framework: 'PEO', pico: { P: '34-letnia pacjentka', I: 'obustronne guzy jajników o pochodzeniu żołądkowym', C: '', O: 'przebieg diagnostyki i leczenia', T: '' },
      question: '', hypothesis: '', primary: '', secondary: '', finer: {}, wizard: { result: 'case_report' }, studyType: 'case_report', guideline: 'CARE', sampleSize: null, variables: [], sap: [], timeline: [],
    }),
    mk({ name: 'Prehabilitacja przed resekcją jelita grubego – przegląd systematyczny', area: 'Chirurgia', c: 9, u: 6, extra: { status: 'W trakcie' } }, {
      framework: 'PICO', pico: { P: 'dorośli przed planową resekcją jelita grubego', I: 'prehabilitacja (wysiłek, żywienie, wsparcie psychologiczne)', C: 'standardowe przygotowanie', O: 'powikłania pooperacyjne w ciągu 30 dni', T: '' },
      question: '', hypothesis: '', primary: '', secondary: '', finer: {}, wizard: {}, studyType: null, guideline: null, sampleSize: null, variables: [], sap: [], timeline: [],
    }),
    mk({ name: 'Czynniki ryzyka zakażenia miejsca operowanego – przypadek–kontrola', area: 'Chirurgia ogólna', c: 5, u: 9, extra: { status: 'Wstrzymany' } }, {
      framework: 'PECO', pico: { P: 'chorzy po operacjach brzusznych', I: 'cukrzyca', C: 'brak cukrzycy', O: 'zakażenie miejsca operowanego', T: '' },
      question: '', hypothesis: '', primary: '', secondary: '', finer: {}, wizard: {}, studyType: 'case_control', guideline: 'STROBE', sampleSize: null, variables: [], sap: [], timeline: [],
    }),
  ];
  const [p1, p2] = projects;
  const pubs = [
    { id: uid('pub'), projectId: p1.id, title: 'Protokół: Ki-67 a nawrót gruczolakoraka jelita grubego – badanie kohortowe retrospektywne', authors: 'A. Kowalska, opiekun: dr hab. A. Nowak', journal: '', status: 'Szkic', created: day(3), updated: day(0, 9), docType: 'protocol', sections: { ...emptySections('protocol'), wprowadzenie: '<p>Rak jelita grubego pozostaje jednym z najczęstszych nowotworów złośliwych w Polsce. Ocena aktywności proliferacyjnej guza może wspierać stratyfikację ryzyka nawrotu.</p>' } },
    { id: uid('pub'), projectId: p2.id, title: 'Wniosek do komisji bioetycznej: badanie ankietowe wypalenia zawodowego rezydentów', authors: 'A. Kowalska', journal: '', status: 'Szkic', created: day(5), updated: day(2, 14), docType: 'bioethics', sections: emptySections('bioethics') },
  ];
  const protocols = [
    { id: uid('pr'), name: 'Lista kontrolna STROBE – badanie kohortowe', projectId: p1.id, version: '1.0', updated: day(3), items: ['Tytuł i streszczenie wskazują typ badania', 'Kontekst i cele', 'Projekt badania, miejsce, okres', 'Uczestnicy: kryteria włączenia', 'Zmienne: definicje ekspozycji i wyników', 'Źródła danych i pomiary', 'Błędy systematyczne', 'Liczebność próby', 'Metody statystyczne'].map((t, i) => ({ id: uid('i'), text: t, done: i < 4 })) },
    { id: uid('pr'), name: 'Lista kontrolna CHERRIES – ankieta internetowa', projectId: p2.id, version: '1.0', updated: day(6), items: ['Opis projektu i grupy docelowej', 'Zgoda komisji i świadoma zgoda', 'Ochrona danych', 'Rozwój i pilotaż kwestionariusza', 'Rekrutacja i kontakt', 'Zapobieganie wielokrotnym odpowiedziom', 'Odsetek odpowiedzi'].map((t, i) => ({ id: uid('i'), text: t, done: i < 2 })) },
  ];
  const data = { version: 2, user: null, account: null, projects, cases: [], publications: pubs, datasets: [], protocols, analyses: [], tests: [], audit: [], settings: { autoMask: true, lastBackup: null, ai: { enabled: false, sent: 0, lang: 'pl' } } };
  [['Utworzono projekt', p1.name, 40], ['Wybrano typ badania: Badanie kohortowe retrospektywne', p1.name, 30], ['Utworzono projekt', p2.name, 25], ['Zaktualizowano dokument', pubs[0].title, 0]]
    .forEach(([a, o, d]) => data.audit.push({ id: uid('a'), at: day(d), user: db?.user?.name || 'Badacz', action: a, object: o }));
  data.audit.sort((a, b) => b.at.localeCompare(a.at));
  return data;
}

/* ================= Statystyka i analizy ================= */
const STAT = {
  mean: a => a.reduce((s, x) => s + x, 0) / a.length,
  sd: a => { if (a.length < 2) return 0; const m = STAT.mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); },
  median: a => { const b = [...a].sort((x, y) => x - y), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; },
};
const ANALYSIS_TYPES = {
  desc: 'Statystyki opisowe kohorty (wiek, płeć)',
  stage: 'Rozkład stopnia zaawansowania',
  grade: 'Rozkład stopnia złośliwości (G)',
  marker: 'Poziom markera (%) wg stopnia zaawansowania',
  dx: 'Rozkład rozpoznań',
};
function computeAnalysis(projectId, type) {
  const p = project(projectId), cs = casesOf(projectId);
  const a = { id: uid('an'), projectId, type, title: ANALYSIS_TYPES[type], created: nowIso(), n: cs.length, labels: [], values: [], unit: 'n', table: { head: [], rows: [] }, summary: '' };
  if (!cs.length) { a.summary = 'Brak przypadków w projekcie – dodaj przypadki, aby uruchomić analizę.'; return a; }
  const count = (key, order) => { const m = {}; (order || []).forEach(k => m[k] = 0); cs.forEach(c => m[c[key]] = (m[c[key]] || 0) + 1); return m; };
  if (type === 'desc') {
    const ages = cs.map(c => +c.age).filter(Number.isFinite);
    const groups = { '<50': 0, '50–59': 0, '60–69': 0, '70–79': 0, '80+': 0 };
    ages.forEach(x => groups[x < 50 ? '<50' : x < 60 ? '50–59' : x < 70 ? '60–69' : x < 80 ? '70–79' : '80+']++);
    a.labels = Object.keys(groups); a.values = Object.values(groups);
    const sx = count('sex', ['K', 'M']);
    a.table = { head: ['Parametr', 'Wartość'], rows: [['Liczba przypadków', cs.length], ['Wiek – średnia ± SD', `${round(STAT.mean(ages))} ± ${round(STAT.sd(ages))} lat`], ['Wiek – mediana (min–max)', `${round(STAT.median(ages))} (${Math.min(...ages)}–${Math.max(...ages)})`], ['Kobiety', `${sx.K} (${round(sx.K / cs.length * 100)}%)`], ['Mężczyźni', `${sx.M} (${round(sx.M / cs.length * 100)}%)`]] };
    a.summary = `Kohorta obejmuje ${cs.length} ${plural(cs.length, 'przypadek', 'przypadki', 'przypadków')}; średni wiek ${round(STAT.mean(ages))} ± ${round(STAT.sd(ages))} lat, ${round(sx.M / cs.length * 100)}% stanowią mężczyźni.`;
    a.chartTitle = 'Rozkład wieku (liczba przypadków)';
  } else if (type === 'stage' || type === 'grade' || type === 'dx') {
    const key = { stage: 'stage', grade: 'grade', dx: 'diagnosis' }[type];
    const m = count(key, type === 'stage' ? ['I', 'II', 'III', 'IV'] : type === 'grade' ? ['G1', 'G2', 'G3'] : null);
    a.labels = Object.keys(m).map(k => type === 'stage' ? 'Stopień ' + k : k); a.values = Object.values(m);
    a.table = { head: ['Kategoria', 'n', '%'], rows: a.labels.map((l, i) => [l, a.values[i], round(a.values[i] / cs.length * 100) + '%']) };
    const top = a.values.indexOf(Math.max(...a.values));
    a.summary = `Najliczniejszą grupą jest „${a.labels[top]}” – ${a.values[top]} z ${cs.length} przypadków (${round(a.values[top] / cs.length * 100)}%).`;
    a.chartTitle = a.title;
  } else if (type === 'marker') {
    const st = ['I', 'II', 'III', 'IV'];
    const rows = st.map(s => { const v = cs.filter(c => c.stage === s).map(c => +c.marker).filter(Number.isFinite); return [s, v]; });
    a.labels = st.map(s => 'Stopień ' + s); a.values = rows.map(([, v]) => v.length ? round(STAT.mean(v)) : 0); a.unit = '%';
    a.table = { head: ['Stopień', 'n', 'Średnia ± SD', 'Mediana'], rows: rows.map(([s, v]) => [s, v.length, v.length ? `${round(STAT.mean(v))} ± ${round(STAT.sd(v))}` : '—', v.length ? round(STAT.median(v)) : '—']) };
    // korelacja Spearmana (przybliżona – rangi stopnia vs marker)
    const pairs = cs.map(c => [st.indexOf(c.stage) + 1, +c.marker]).filter(p => p[0] > 0 && Number.isFinite(p[1]));
    const rho = spearman(pairs.map(p => p[0]), pairs.map(p => p[1]));
    a.summary = `Średni poziom markera rośnie wraz ze stopniem zaawansowania (od ${a.values.find(v => v) ?? 0}% do ${a.values[3]}%). Współczynnik korelacji Spearmana ρ = ${round(rho, 2)} (n = ${pairs.length}).`;
    a.chartTitle = 'Średni poziom markera (%) wg stopnia zaawansowania';
  }
  return a;
}
function spearman(x, y) {
  const rank = arr => { const idx = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = Array(arr.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; } return r; };
  if (x.length < 3) return NaN;
  const rx = rank(x), ry = rank(y), mx = STAT.mean(rx), my = STAT.mean(ry);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < rx.length; i++) { num += (rx[i] - mx) * (ry[i] - my); dx += (rx[i] - mx) ** 2; dy += (ry[i] - my) ** 2; }
  return num / Math.sqrt(dx * dy);
}

/* ================= Wykresy SVG ================= */
function barChart(labels, values, { unit = '', color = '#2257e6', h = 240 } = {}) {
  const w = 560, pad = { l: 40, r: 12, t: 18, b: 42 };
  const max = Math.max(1, ...values) * 1.15, iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const bw = iw / labels.length;
  let grid = '', bars = '';
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ih - (ih * i / 4), v = max * i / 4;
    grid += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".12"/><text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".55">${round(v, v < 10 ? 1 : 0)}</text>`;
  }
  labels.forEach((l, i) => {
    const bh = ih * values[i] / max, x = pad.l + i * bw + bw * 0.2, y = pad.t + ih - bh;
    bars += `<rect x="${x}" y="${y}" width="${bw * 0.6}" height="${Math.max(bh, 0)}" rx="5" fill="${color}"><title>${esc(l)}: ${values[i]}${unit}</title></rect>
      <text x="${x + bw * 0.3}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">${values[i]}${unit === '%' ? '%' : ''}</text>
      <text x="${x + bw * 0.3}" y="${h - pad.b + 18}" text-anchor="middle" font-size="11.5" fill="currentColor" fill-opacity=".7">${esc(l.length > 16 ? l.slice(0, 15) + '…' : l)}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" role="img" style="color:inherit">${grid}${bars}</svg>`;
}
function donut(pct, size = 150, color = 'var(--green)') {
  const r = size / 2 - 12, c = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="14"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${c * pct / 100} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="50%" text-anchor="middle" dy=".35em" font-size="30" font-weight="800" fill="var(--text)" font-family="Inter">${pct}%</text></svg>`;
}

/* ================= Modal ================= */
function modal({ title, body, submit = 'Zapisz', onSubmit, danger = false, wide = false, cancel = 'Anuluj' }) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<form class="modal" style="${wide ? 'max-width:720px' : ''}" novalidate>
    <div class="modal-h"><h3>${esc(title)}</h3><button type="button" class="btn btn-ghost btn-icon" data-close aria-label="Zamknij">${icon('x')}</button></div>
    <div class="modal-b">${body}</div>
    <div class="modal-f">${cancel ? `<button type="button" class="btn btn-ghost" data-close>${esc(cancel)}</button>` : ''}${submit ? `<button class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(submit)}</button>` : ''}</div>
  </form>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  const form = $('form', bg);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const res = onSubmit ? await onSubmit(data, form) : true;
    if (res !== false) close();
  });
  document.body.appendChild(bg);
  setTimeout(() => $('input:not([type=hidden]),select,textarea', form)?.focus(), 30);
  return { el: bg, form, close };
}
const projectOptions = (sel = '') => db.projects.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');

/* Zapis istnieje, ale nie da się go odczytać (np. przeglądarka usunęła klucz). Niczego nie nadpisujemy bez zgody. */
function renderLocked(reason) {
  $('#root').innerHTML = `<main class="ws-locked"><div class="card card-b"><h2>Nie udało się otworzyć Twoich projektów</h2><p>${esc(reason)}</p>
    ${localStorage.getItem(VAULT) ? '<p class="muted">Możesz zacząć od pustej przestrzeni, a potem przywrócić kopię zapasową w Ustawieniach.</p><button class="btn btn-danger" id="wsReset">Zacznij od nowa</button>' : ''}</div></main>`;
  $('#wsReset')?.addEventListener('click', () => modal({ title: 'Zacząć od nowa?', submit: 'Usuń i zacznij od nowa', danger: true, body: '<p style="margin-top:0">Nieczytelny zapis zostanie trwale usunięty z tej przeglądarki.</p>', onSubmit: () => { localStorage.removeItem(VAULT); boot(); } }));
}

/* ================= Szkielet ================= */
const NAV = (FEATURES.patientData ? [
  ['start', 'home', 'Start'], ['projekty', 'folder', 'Projekty'], ['przypadki', 'users', 'Przypadki'], ['analizy', 'chart', 'Analizy'],
  ['publikacje', 'doc', 'Publikacje'], ['zbiory', 'db', 'Zbiory danych'], ['protokoly', 'book', 'Protokoły'],
] : [
  ['start', 'home', 'Start'], ['projekty', 'folder', 'Projekty badań'], ['literatura', 'book2', 'Literatura'], ['kalkulator', 'chart', 'Liczebność próby'],
  ['publikacje', 'doc', 'Dokumenty'], ['protokoly', 'book', 'Listy kontrolne'],
]);
function renderShell() {
  $('#root').innerHTML = `
  <div class="shell"><div class="main">
    <header class="topbar" id="topbar">
      <nav class="nav" id="nav" aria-label="Publication Workspace">${NAV.map(([k, i, l]) => `<a href="#/${k}" data-k="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>
      <button class="top-btn" id="moreBtn" aria-label="Ustawienia i zgodność" title="Ustawienia i zgodność">${icon('gear')}</button>
    </header>
    <div class="crumbs" id="crumbs"></div>
    <main class="view" id="view"></main>
  </div></div>`;
  $('#moreBtn').onclick = e => popMenu(e.currentTarget, [
    { icon: 'gear', label: 'Ustawienia i kopie', run: () => location.hash = '#/ustawienia' },
    { icon: 'shieldCheck', label: 'Centrum zgodności', run: () => location.hash = '#/zgodnosc' },
    { icon: 'clipboard', label: 'Dziennik audytu', run: () => location.hash = '#/audyt' },
  ]);
}
const state = { q: '', filterProject: '' };

/* ================= Router ================= */
function route() {
  if (!db?.user) return;
  if (!$('#view')) renderShell();
  const [, k = 'start', id] = location.hash.split('/');
  $$('#nav a').forEach(a => { const on = a.dataset.k === k; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  $('#crumbs').innerHTML = '';
  const views = { start: vStart, projekty: id ? () => (typeof vDesign === 'function' && !FEATURES.patientData ? vDesign(id) : vProject(id)) : vProjects, publikacje: id ? () => vEditor(id) : vPublications, protokoly: vProtocols, zgodnosc: vCompliance, audyt: vAudit, ustawienia: vSettings,
    ...(typeof vCalculator === 'function' ? { kalkulator: vCalculator, literatura: vLiterature } : {}),
    ...(FEATURES.patientData ? { przypadki: vCases, analizy: vAnalyses, zbiory: vDatasets } : {}) };
  (views[k] || vStart)();
  const v = $('#view'); v.classList.remove('anim'); void v.offsetWidth; v.classList.add('anim');
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
const view = html => { $$('#view .hero-helix').forEach(e => e._art?.destroy()); $$('.pop').forEach(p => p.remove()); $('#view').innerHTML = html; };
const statusBadge = s => `<span class="badge ${{ 'Aktywny': 'b-green', 'W trakcie': 'b-blue', 'Wstrzymany': 'b-gray', 'Zakończony': 'b-gray' }[s] || 'b-gray'}">${esc(s)}</span>`;
const pubBadge = s => `<span class="badge ${{ 'Szkic': 'b-amber', 'Recenzja wewnętrzna': 'b-blue', 'Wysłana': 'b-purple', 'Opublikowana': 'b-green' }[s] || 'b-gray'}">${esc(s)}</span>`;
const lastActivity = p => [p.updated, ...db.publications.filter(x => x.projectId === p.id).map(x => x.updated), ...casesOf(p.id).map(c => c.created)].sort().pop();
const touch = pid => { const p = project(pid); if (p) p.updated = nowIso(); };

/* ================= Asystent AI (wariant hybrydowy) =================
   Statystykę liczy aplikacja lokalnie. Do AI trafiają WYŁĄCZNIE wyniki zbiorcze (tabele, n, opis),
   zawsze po podglądzie i zgodzie użytkownika. Tekst z AI jest oznaczany do weryfikacji. */
const AI = { status: null };
async function aiStatus(force = false) {
  if (AI.status && !force) return AI.status;
  if (DEMO) return (AI.status = { available: false, reason: 'Podgląd demonstracyjny – asystent działa w uruchomionej aplikacji.' });
  try { const r = await apiFetch('/api/ai/status', { cache: 'no-store' }); if (!r.ok) throw new Error(); AI.status = await r.json(); }
  catch (e) { AI.status = { available: false, reason: 'Serwer AI nie odpowiada. Spróbuj ponownie za chwilę.' }; }
  return AI.status;
}
const aiFields = a => ({ title: a.title, chartTitle: a.chartTitle || '', n: a.n, table: a.table, summary: a.summary });
function aiPayload(analyses, extra = {}) {
  const p = project(analyses[0]?.projectId);
  return { projectTitle: p?.name || '', material: p?.tissue || '', language: db.settings.ai.lang, ...extra, analyses: analyses.map(aiFields) };
}
const aiHTML = (text, model) => text.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map(t => `<p class="ai-text" data-ai="${esc(model)}">${esc(t)}</p>`).join('');

/* Pełny przepływ: kontrola → podgląd → wysłanie → wynik do zatwierdzenia */
async function aiRun(task, payload, { title, onInsert, insertLabel }) {
  if (!db.settings.ai.enabled) {
    return modal({ title: 'Asystent AI jest wyłączony', submit: 'Przejdź do ustawień', body: `<p class="muted" style="margin-top:0">Asystent AI jest domyślnie wyłączony. Włącz go w Ustawieniach – zobaczysz tam dokładnie, jakie dane mogą zostać wysłane.</p>`, onSubmit: () => { location.hash = '#/ustawienia'; } });
  }
  const st = await aiStatus(true);
  if (!st.available) return modal({ title: 'Asystent AI niedostępny', submit: null, body: `<p class="muted" style="margin-top:0">${esc(st.reason)}</p>` });
  const json = JSON.stringify(payload, null, 2);
  if (hasIdentifiers(json)) return toast('Wykryto możliwe dane identyfikujące – nic nie zostało wysłane', true);
  modal({
    title, submit: 'Wyślij dane zbiorcze do AI', wide: true,
    body: `<div class="ai-badges"><span class="badge b-green">${icon('shieldCheck')} 0 rekordów pacjentów</span><span class="badge b-blue">Wyniki zbiorcze: ${payload.analyses.length} ${plural(payload.analyses.length, 'analiza', 'analizy', 'analiz')}</span><span class="badge b-gray">${(new Blob([json]).size / 1024).toFixed(1)} KB</span></div>
      <p class="hint" style="margin:10px 0 8px">Tylko poniższe dane zostaną wysłane do modelu ${esc(st.model || '')}. Wyniki statystyczne policzyła aplikacja – AI jedynie je opisze.</p>
      <pre class="ai-pre">${esc(json)}</pre>`,
    onSubmit: async (_, form) => {
      const btn = $('button:not([data-close])', form.querySelector('.modal-f'));
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> AI pisze…';
      try {
        const r = await apiFetch('/api/ai/' + task, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const out = await r.json();
        if (!r.ok) throw new Error(out.error || 'Błąd asystenta AI');
        db.settings.ai.sent++; audit('Wysłano dane zbiorcze do asystenta AI', `${task} · ${payload.analyses.length} analiz`); save();
        setTimeout(() => aiResult(out, { onInsert, insertLabel }), 0);
      } catch (e) { btn.disabled = false; btn.textContent = 'Spróbuj ponownie'; toast(e.message, true); return false; }
    },
  });
}
function aiResult(out, { onInsert, insertLabel }) {
  const m = modal({
    title: 'Propozycja asystenta AI', submit: insertLabel || 'Wstaw', wide: true,
    body: `<div class="ai-note">${icon('alert')} Tekst wygenerowany przez AI (${esc(out.model)}). Sprawdź liczby i sformułowania – po wstawieniu fragment będzie oznaczony do weryfikacji.${out.truncated ? ' Odpowiedź została ucięta.' : ''}</div>
      <div class="ai-out" contenteditable="true" id="aiOut">${aiHTML(out.text, out.model)}</div>
      <button type="button" class="btn btn-ghost btn-sm mt" id="aiCopy">${icon('clipboard')} Kopiuj tekst</button>`,
    onSubmit: () => { onInsert($('#aiOut').innerHTML); },
  });
  $('#aiCopy').onclick = () => { navigator.clipboard?.writeText($('#aiOut').innerText).then(() => toast('Skopiowano')); };
}
function aiForAnalysis(a) {
  const pubs = db.publications.filter(x => x.projectId === a.projectId);
  aiRun('results', aiPayload([a], { figure: 1 }), {
    title: 'Opisz wynik z AI', insertLabel: pubs.length ? 'Wstaw do „Wyniki”' : 'Utwórz publikację i wstaw',
    onInsert: html => {
      let pub = pubs[0];
      if (!pub) { pub = { id: uid('pub'), projectId: a.projectId, title: 'Szkic: ' + project(a.projectId).name, authors: db.user.name, journal: '', status: 'Szkic', created: nowIso(), updated: nowIso(), sections: Object.fromEntries(SECTIONS.map(([k]) => [k, ''])) }; db.publications.unshift(pub); }
      const n = (pub.sections.wyniki.match(/<figure/g) || []).length + 1;
      pub.sections.wyniki += analysisFigureHTML(a, n).replace(/<p>[^<]*<\/p>$/, '') + html;
      pub.updated = nowIso(); audit('Wstawiono tekst AI do publikacji (do weryfikacji)', pub.title); save();
      toast('Wstawiono – fragment oznaczony do weryfikacji'); location.hash = '#/publikacje/' + pub.id;
    },
  });
}


/* ================= Moduł naukowy (PubMed · ClinicalTrials.gov · weryfikacja źródeł) =================
   Odpowiedniki wtyczek naukowych. Dane pochodzą bezpośrednio z baz NLM/NIH i Crossref (deterministycznie),
   a do usług zewnętrznych trafiają tylko frazy wyszukiwania i identyfikatory publikacji. */
async function sci(path, opts) {
  if (DEMO) throw new Error('Wyszukiwanie działa po zalogowaniu do Eventora.');
  let r;
  try { r = await apiFetch('/api/science/' + path, opts); } catch (e) { throw new Error('Serwer nie odpowiada. Spróbuj ponownie za chwilę.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || 'Błąd wyszukiwania');
  return out;
}
const sciPubmed = (q, max = 8) => sci(`pubmed?q=${encodeURIComponent(q)}&max=${max}`);
const sciTrials = (q, max = 8) => sci(`trials?q=${encodeURIComponent(q)}&max=${max}`);
const refParas = p => { const d = document.createElement('div'); d.innerHTML = p.sections.bibliografia || ''; return { d, ps: [...d.querySelectorAll('p')].filter(x => x.textContent.trim()) }; };
const refStats = p => { const { ps } = refParas(p); return { n: ps.length, ok: ps.filter(x => x.dataset.ref === 'verified').length, bad: ps.filter(x => ['mismatch', 'not_found'].includes(x.dataset.ref)).length }; };
async function verifyRefs(p) {
  const { d, ps } = refParas(p);
  if (!ps.length) return { n: 0, ok: 0, bad: 0, unknown: 0 };
  const { results } = await sci('verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refs: ps.map((x, i) => ({ id: String(i), text: x.textContent })) }) });
  let ok = 0, bad = 0, unknown = 0;
  results.forEach(r => {
    const el = ps[+r.id]; if (!el) return;
    el.dataset.ref = r.status;
    if (r.found) el.title = `${r.source}: ${r.found.title} (${r.found.journal || ''} ${r.found.year || ''})`; else el.removeAttribute('title');
    r.status === 'verified' ? ok++ : r.status === 'no_id' ? unknown++ : bad++;
  });
  p.sections.bibliografia = d.innerHTML; p.updated = nowIso();
  audit(`Zweryfikowano piśmiennictwo: ${ok} potwierdzonych, ${bad} błędnych, ${unknown} bez PMID/DOI`, p.title); save();
  return { n: ps.length, ok, bad, unknown, results };
}
function addReference(p, item) {
  const { ps } = refParas(p);
  const dup = ps.findIndex(x => x.textContent.includes('PMID: ' + item.pmid));
  if (dup >= 0) return dup + 1;
  const n = ps.length + 1;
  p.sections.bibliografia += `<p data-ref="verified" data-pmid="${esc(item.pmid)}" title="PubMed: ${esc(item.title)}">${n}. ${esc(item.citation)}</p>`;
  p.updated = nowIso(); audit('Dodano źródło z PubMed', 'PMID ' + item.pmid);
  const pr = project(p.projectId); if (pr && typeof addToLibrary === 'function') addToLibrary(pr, [item], 'dodane w edytorze');
  save();
  return n;
}
const trialStatus = s => ({ RECRUITING: ['b-green', 'Rekrutuje'], ACTIVE_NOT_RECRUITING: ['b-blue', 'Aktywne'], COMPLETED: ['b-gray', 'Zakończone'], NOT_YET_RECRUITING: ['b-purple', 'Planowane'], TERMINATED: ['b-red', 'Przerwane'], WITHDRAWN: ['b-red', 'Wycofane'], ENROLLING_BY_INVITATION: ['b-blue', 'Na zaproszenie'], SUSPENDED: ['b-amber', 'Wstrzymane'] }[s] || ['b-gray', s || '—']);
const trialHTML = t => { const [c, l] = trialStatus(t.status); return `<li class="sci-item"><a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(t.title)}</b></a><div class="meta"><span class="badge ${c}">${l}</span><span>${esc(t.nct)}</span><span>${esc(t.phase)}</span>${t.enrollment != null ? `<span>n = ${t.enrollment}</span>` : ''}${t.start ? `<span>start ${esc(t.start)}</span>` : ''}</div></li>`; };
function sciSearchUI(root, { placeholder, value = '', run, render, empty }) {
  root.innerHTML = `<form class="sci-form"><div class="input-icon">${icon('search')}<input class="input" placeholder="${esc(placeholder)}" value="${esc(value)}"></div><button class="btn btn-outline btn-sm">Szukaj</button></form><div class="sci-meta hint"></div><ul class="sci-list"></ul>`;
  const form = $('form', root), list = $('.sci-list', root), meta = $('.sci-meta', root);
  form.onsubmit = async e => {
    e.preventDefault(); const q = $('input', form).value.trim(); if (!q) return;
    if (hasIdentifiers(q)) return toast('Fraza wygląda na dane identyfikujące – nie wysłano', true);
    list.innerHTML = '<li class="hint"><span class="spin spin-p"></span> Szukam…</li>'; meta.textContent = '';
    try { const out = await run(q); meta.textContent = out.items.length ? `Wyniki: ${out.items.length} z ${out.total.toLocaleString('pl-PL')}` : ''; list.innerHTML = out.items.length ? out.items.map(render).join('') : `<li class="hint">${empty}</li>`; root.dispatchEvent(new CustomEvent('results', { detail: out })); }
    catch (err) { list.innerHTML = `<li class="hint" style="color:var(--red)">${esc(err.message)}</li>`; }
  };
  return { list };
}

/* Recenzja „Reviewer #2” z etykietami twierdzenie–dowód (tekst manuskryptu tylko na wyraźne zlecenie) */
async function aiReview(p) {
  if (!db.settings.ai.enabled) return aiRun('results', { analyses: [] }, {});
  const st = await aiStatus(true);
  if (!st.available) return modal({ title: 'Asystent AI niedostępny', submit: null, body: `<p class="muted" style="margin-top:0">${esc(st.reason)}</p>` });
  const sections = secsOf(p).map(([k, l]) => ({ name: l, text: maskText(textOf(p.sections[k])) })).filter(x => x.text);
  if (!sections.length) return toast('Szkic jest pusty – nie ma czego recenzować', true);
  const payload = { title: maskText(p.title), language: db.settings.ai.lang, sections };
  const json = JSON.stringify(payload);
  if (hasIdentifiers(json)) return toast('Wykryto możliwe dane identyfikujące w tekście – recenzja nie została wysłana', true);
  const words = sections.reduce((n, x) => n + x.text.split(/\s+/).length, 0);
  modal({
    title: 'Recenzja jak Reviewer #2', submit: 'Wyślij tekst do recenzji', wide: true,
    body: `<div class="ai-badges"><span class="badge b-green">${icon('shieldCheck')} 0 rekordów pacjentów</span><span class="badge b-amber">Tekst manuskryptu: ${words} słów</span><span class="badge b-gray">${(new Blob([json]).size / 1024).toFixed(1)} KB</span></div>
      <p class="hint" style="margin:10px 0 8px">Do recenzji trafi treść szkicu (bez rycin i tabel, z zamaskowanymi identyfikatorami). Model oznaczy twierdzenia jako [DANE], [ŹRÓDŁO], [BRAK DOWODU] lub [NADINTERPRETACJA] i wypisze uwagi recenzenta.</p>
      <pre class="ai-pre">${esc(sections.map(x => '## ' + x.name + '\n' + x.text).join('\n\n'))}</pre>`,
    onSubmit: async (_, form) => {
      const btn = $('button:not([data-close])', form.querySelector('.modal-f'));
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Recenzent czyta…';
      try {
        const r = await apiFetch('/api/ai/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const out = await r.json(); if (!r.ok) throw new Error(out.error || 'Błąd recenzji');
        db.settings.ai.sent++; audit('Wysłano szkic do recenzji AI', p.title); save();
        setTimeout(() => {
          const html = fmtAgentText(out.text).replace(/\[(DANE|ŹRÓDŁO|BRAK DOWODU|NADINTERPRETACJA)\]/g, (m, t) => `<span class="claim c-${{ 'DANE': 'ok', 'ŹRÓDŁO': 'src', 'BRAK DOWODU': 'no', 'NADINTERPRETACJA': 'over' }[t]}">${t}</span>`);
          const m = modal({ title: 'Recenzja szkicu', submit: null, wide: true, body: `<div class="ai-note">${icon('alert')} Recenzja wygenerowana przez AI (${esc(out.model)}) – traktuj ją jak opinię do rozważenia, nie jak werdykt.</div><div class="review">${html}</div><button type="button" class="btn btn-ghost btn-sm mt" id="revCopy">${icon('clipboard')} Kopiuj recenzję</button>` });
          $('#revCopy').onclick = () => navigator.clipboard?.writeText(out.text).then(() => toast('Skopiowano'));
        }, 0);
      } catch (e) { btn.disabled = false; btn.textContent = 'Spróbuj ponownie'; toast(e.message, true); return false; }
    },
  });
}

/* ================= Agent publikacji =================
   Pętla narzędzi: serwer rozmawia z modelem, a narzędzia wykonują się TUTAJ, na lokalnych danych.
   Każde narzędzie zwraca wyłącznie wyniki zbiorcze. Zasady pracy agenta pochodzą z subagenta
   Claude Code `publication-author` (.claude/agents) – bez zmyślonych liczb i cytowań. */
const hasUserText = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('figure,table,.ai-text,.ai-ok').forEach(x => x.remove()); return d.textContent.trim().length > 0; };
function agentOverview(p) {
  const pr = project(p.projectId), cs = casesOf(pr.id), desc = computeAnalysis(pr.id, 'desc');
  const dx = {}; cs.forEach(c => dx[c.diagnosis] = (dx[c.diagnosis] || 0) + 1);
  return {
    dokument: { rodzaj: docLabel(p), klucz_rodzaju: docTypeOf(p) },
    biblioteka_projektu: (pr.evidence || []).length,
    publikacja: { tytul: p.title, czasopismo: p.journal || null, sekcje: Object.fromEntries(secsOf(p).map(([k, l]) => [k, { nazwa: l, slowa: wordsOf(p.sections[k]), ryciny: (p.sections[k].match(/<figure/g) || []).length, tekst_autora: hasUserText(p.sections[k]) }])) },
    projekt: { nazwa: pr.name, opis: pr.description || '', dziedzina: pr.area || '', material: pr.tissue || '', zgoda_bioetyczna: !!pr.ethics, liczba_przypadkow: cs.length, rozpoznania: dx },
    projekt_badania: pr.design ? { schemat: pr.design.framework, pico: pr.design.pico, pytanie: pr.design.question, hipoteza: pr.design.hypothesis, punkt_koncowy: pr.design.primary, drugorzedowe: pr.design.secondary, typ_badania: pr.design.studyType ? (STUDY[pr.design.studyType]?.name || pr.design.studyType) : null, wytyczne: pr.design.guideline, liczebnosc: pr.design.sampleSize ? { wynik: pr.design.sampleSize.total, metoda: pr.design.sampleSize.method, opis: sampleSentence(pr.design.sampleSize) } : null, harmonogram: pr.design.timeline?.map(t => `${t.name}: mies. ${t.start + 1}–${t.start + t.dur}`) } : null,
    ...(FEATURES.patientData ? { kohorta: { tabela: desc.table.rows, opis: desc.summary }, dostepne_analizy: ANALYSIS_TYPES, istniejace_analizy: db.analyses.filter(a => a.projectId === pr.id).slice(-12).map(a => ({ analysis_id: a.id, typ: a.type, tytul: a.title, n: a.n })) } : {}),
    zmienne_crf: (pr.design?.variables || []).map(v => ({ nazwa: v.label, rola: v.role, typ: v.type, definicja: v.definition || '' })),
    plan_analizy: (pr.design?.sap || []).map(r => ({ cel: r.aim, metoda: r.primary, alternatywa: r.alternative, skorygowana: r.adjusted, efekt: r.effect })),
  };
}
const AGENT_TOOLS = {
  get_project_overview: p => agentOverview(p),
  run_analysis: (p, { type }) => {
    if (!ANALYSIS_TYPES[type]) throw new Error('Nieznany typ analizy: ' + type);
    const a = computeAnalysis(p.projectId, type); db.analyses.push(a); touch(p.projectId); audit('Agent uruchomił analizę', a.title);
    return { analysis_id: a.id, tytul: a.title, n: a.n, tabela: a.table, opis: a.summary, tytul_ryciny: a.chartTitle || a.title };
  },
  insert_figure: (p, { analysis_id }) => {
    const a = db.analyses.find(x => x.id === analysis_id && x.projectId === p.projectId);
    if (!a) throw new Error('Nie znaleziono analizy ' + analysis_id + ' w tym projekcie.');
    const n = (p.sections.wyniki.match(/<figure/g) || []).length + 1;
    p.sections.wyniki += analysisFigureHTML(a, n).replace(/<p>[^<]*<\/p>$/, '');
    return { rycina: n, informacja: `Wstawiono Rycinę ${n} i tabelę („${a.chartTitle || a.title}”) na końcu sekcji Wyniki.` };
  },
  write_section: (p, { section, mode, text }) => {
    if (!secsOf(p).some(([k]) => k === section)) throw new Error(`Nieznana sekcja „${section}”. Dostępne: ${secsOf(p).map(([k]) => k).join(', ')}`);
    const clean = maskText(text);
    let note = '';
    if (mode === 'replace' && !hasUserText(p.sections[section])) {
      const d = document.createElement('div'); d.innerHTML = p.sections[section]; d.querySelectorAll('.ai-text,.ai-ok').forEach(x => x.remove());
      p.sections[section] = d.innerHTML + aiHTML(clean, 'agent');
    } else {
      if (mode === 'replace') note = ' Sekcja zawiera tekst autora – zgodnie z zasadami dopisano tekst na końcu zamiast zastępować.';
      p.sections[section] += aiHTML(clean, 'agent');
    }
    return { zapisano: section, slowa_w_sekcji: wordsOf(p.sections[section]), informacja: 'Tekst oznaczono jako „AI · do sprawdzenia”.' + note + (clean !== text ? ' Zamaskowano możliwe dane identyfikujące.' : '') };
  },
  propose_title: (p, { title }) => {
    const t = maskText(String(title).trim()).slice(0, 300);
    const working = !p.title.trim() || p.title.trim().split(/\s+/).length < 6 || /^(szkic|nowa publikacja|tytuł roboczy)/i.test(p.title.trim());
    if (working) { p.title = t; return { ustawiono: true, tytul: t }; }
    p.titleSuggestion = t; return { ustawiono: false, informacja: 'Autor ma własny tytuł – zachowano go, a propozycję pokazano autorowi.' };
  },
  set_title: (p, { title }) => { p.title = maskText(String(title).trim()).slice(0, 300); return { tytul: p.title }; },
  get_checklist: p => { const c = citationCheck(p); return { lista: pubChecks(p).map(([punkt, ok]) => ({ punkt, spelniony: !!ok })), odnosniki: { brak_pozycji_dla: c.missing, pozycje_bez_odnosnika: c.uncited } }; },
  search_pubmed: async (p, { query, max }) => { const out = await sciPubmed(query, Math.max(1, Math.min(10, max || 6))); return { wszystkich: out.total, publikacje: out.items.map(i => ({ pmid: i.pmid, tytul: i.title, czasopismo: i.journal, rok: i.year, doi: i.doi, typ: i.types, opis_bibliograficzny: i.citation })) }; },
  search_clinical_trials: async (p, { query }) => { const out = await sciTrials(query, 6); return { wszystkich: out.total, badania: out.items.map(t => ({ nct: t.nct, tytul: t.title, status: t.status, faza: t.phase, liczebnosc: t.enrollment, start: t.start, url: t.url })) }; },
  verify_references: async p => { const r = await verifyRefs(p); return { pozycji: r.n, potwierdzone: r.ok, bledne: r.bad, bez_identyfikatora: r.unknown, szczegoly: (r.results || []).map(x => ({ pozycja: +x.id + 1, status: x.status, tytul_w_bazie: x.found?.title || null })) }; },
};
const AGENT_LABEL = {
  get_project_overview: () => ['folder', 'Sprawdza stan projektu i szkicu'],
  run_analysis: i => ['chart', 'Uruchamia analizę: ' + (ANALYSIS_TYPES[i.type] || i.type)],
  insert_figure: () => ['doc', 'Wstawia rycinę i tabelę do „Wyniki”'],
  write_section: i => ['edit', `Pisze sekcję: ${ALL_SECTION_LABELS[i.section] || i.section}`],
  set_title: i => ['sparkle', 'Ustawia tytuł: „' + String(i.title).slice(0, 70) + '”'],
  propose_title: i => ['sparkle', 'Proponuje tytuł: „' + String(i.title).slice(0, 70) + '”'],
  get_project_overview: () => ['folder', 'Sprawdza stan projektu i dokumentu'],
  get_checklist: () => ['checkCircle', 'Sprawdza listę kontrolną'],
  search_pubmed: i => ['book2', 'Szuka w PubMed: ' + i.query],
  search_clinical_trials: i => ['flask', 'Szuka w ClinicalTrials.gov: ' + i.query],
  verify_references: () => ['shieldCheck', 'Weryfikuje piśmiennictwo (PubMed/Crossref)'],
};
const fmtAgentText = t => esc(t).split(/\n\s*\n/).map(b => /^\s*- /m.test(b) ? '<ul>' + b.split('\n').filter(l => l.trim()).map(l => `<li>${l.replace(/^\s*-\s*/, '')}</li>`).join('') + '</ul>' : `<p>${b.replace(/\n/g, '<br>')}</p>`).join('');

async function agentStart(p) {
  if (!db.settings.ai.enabled) return aiRun('results', { analyses: [] }, {});
  const st = await aiStatus(true);
  if (!st.available) return modal({ title: 'Agent niedostępny', submit: null, body: `<p class="muted" style="margin-top:0">${esc(st.reason)}</p>` });
  if ($('#agent')) return toast('Agent już pracuje nad szkicem', true);
  const overview = agentOverview(p), json = JSON.stringify(overview, null, 2);
  if (hasIdentifiers(json)) return toast('Wykryto możliwe dane identyfikujące – agent nie został uruchomiony', true);
  modal({
    title: 'Agent publikacji', submit: 'Uruchom agenta', wide: true,
    body: `<p class="muted" style="margin-top:0">Agent przygotuje szkic w strukturze IMRaD: uruchomi potrzebne analizy, wstawi ryciny, napisze sekcje i sprawdzi listę kontrolną. Zasady: żadnych zmyślonych liczb ani cytowań, tekst autora nigdy nie jest usuwany, każdy fragment AI jest oznaczony do sprawdzenia.</p>
      <div class="field"><label>Cel (opcjonalnie)</label><textarea class="input" name="goal" rows="2" placeholder="np. Artykuł oryginalny do Polish Journal of Pathology, nacisk na Ki-67 jako czynnik prognostyczny"></textarea></div>
      <div class="grid2"><div class="field"><label>Język</label><select class="input" name="language"><option value="pl" ${db.settings.ai.lang === 'pl' ? 'selected' : ''}>Polski</option><option value="en" ${db.settings.ai.lang === 'en' ? 'selected' : ''}>Angielski</option></select></div>
      <div class="field"><label>Literatura</label><label class="check" style="height:42px"><input type="checkbox" name="literature" checked> PubMed, ClinicalTrials.gov i weryfikacja źródeł</label></div></div>
      <div class="ai-badges"><span class="badge b-green">${icon('shieldCheck')} 0 rekordów pacjentów</span><span class="badge b-blue">Tylko wyniki zbiorcze</span><span class="badge b-gray">Limit: 24 kroki</span></div>
      ${(project(p.projectId)?.evidence || []).length ? `<div class="ai-note" style="background:var(--green-50)">${icon('book2')} Biblioteka projektu: ${(project(p.projectId).evidence).length} ${plural((project(p.projectId).evidence).length, 'źródło', 'źródła', 'źródeł')} – agent użyje ich bez ponownego wyszukiwania (mniej tokenów).</div>` : ''}
      <p class="hint" style="margin:10px 0 8px">Na start agent dostanie poniższy stan projektu. W trakcie pracy może prosić aplikację o kolejne wyniki zbiorcze – każde wywołanie zobaczysz w panelu agenta. Do PubMed i ClinicalTrials.gov trafiają tylko ogólne frazy tematyczne, a każde cytowanie pochodzi bezpośrednio z PubMed.</p>
      <pre class="ai-pre">${esc(json)}</pre>`,
    onSubmit: d => { const pr = project(p.projectId); setTimeout(() => agentLoop(p, { goal: d.goal, language: d.language, literature: d.literature === 'on', journal: p.journal, overview, docType: docTypeOf(p), sections: secsOf(p).map(([k, l]) => ({ key: k, label: l })), library: (pr?.evidence || []).slice(0, 40).map(e => ({ pmid: e.pmid, citation: e.citation, use: e.use || '' })) }), 0); },
  });
}

async function agentLoop(p, kick) {
  const ui = agentDrawer(p);
  const ctl = { stopped: false, abort: null, sessionId: null };
  ui.onStop = () => { ctl.stopped = true; ctl.abort?.abort(); if (ctl.sessionId) apiFetch('/api/agent/stop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: ctl.sessionId }) }); ui.finish('stopped'); audit('Zatrzymano agenta publikacji', p.title); save(); };
  audit('Uruchomiono agenta publikacji', p.title); db.settings.ai.sent++; save();
  const post = async (path, body) => {
    ctl.abort = new AbortController();
    const r = await apiFetch('/api/agent/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.abort.signal });
    const out = await r.json(); if (!r.ok) throw new Error(out.error || 'Błąd agenta'); return out;
  };
  try {
    ui.thinking('Agent planuje pracę…');
    let res = await post('start', kick);
    for (let guard = 0; guard < 40 && !ctl.stopped; guard++) {
      ctl.sessionId = res.sessionId;
      ui.meta(res);
      (res.steps || []).forEach(([ic, t]) => ui.step(ic, t));
      if (res.evidence?.length) { const pr = project(p.projectId); const n = pr ? addToLibrary(pr, res.evidence, 'znalezione przez agenta') : 0; if (n) { ui.step('book2', `Zapisano ${n} ${plural(n, 'źródło', 'źródła', 'źródeł')} w bibliotece projektu`); save(); } }
      if (res.status !== 'tool_use') { ui.finish(res.status === 'done' ? 'done' : 'error', res.texts.join('\n\n') || res.error, res); break; }
      if (res.texts.length) ui.note(res.texts.join('\n\n'));
      const results = [];
      for (const c of res.calls) {
        const [ic, label] = (AGENT_LABEL[c.name] || (() => ['sparkle', c.name]))(c.input || {});
        let content, is_error = false;
        try { if (!AGENT_TOOLS[c.name]) throw new Error('Nieznane narzędzie'); ui.thinking(label + '…'); content = JSON.stringify(await AGENT_TOOLS[c.name](p, c.input || {})); ui.step(ic, label); }
        catch (e) { content = 'Błąd: ' + e.message; is_error = true; ui.step('alert', label + ' – ' + e.message, true); }
        if (hasIdentifiers(content)) { content = 'Wynik zablokowany: wykryto możliwe dane identyfikujące.'; is_error = true; }
        results.push({ tool_use_id: c.id, content, is_error });
      }
      p.updated = nowIso(); save(); ui.refreshEditor();
      if (ctl.stopped) break;
      ui.thinking('Agent pracuje…');
      res = await post('continue', { sessionId: res.sessionId, results });
    }
    if (!ctl.stopped) audit('Agent publikacji zakończył pracę', p.title);
  } catch (e) {
    if (!ctl.stopped) { ui.finish('error', e.message); audit('Błąd agenta publikacji', e.message); }
  }
  p.updated = nowIso(); save(); ui.refreshEditor();
}

const fmtUsd = v => (v || 0) < 0.01 ? (v || 0).toFixed(4).replace('.', ',') + ' $' : (v || 0).toFixed(2).replace('.', ',') + ' $';
const modelName = m => String(m || '').replace('claude-', '').replace(/-(\d)-(\d)$/, ' $1.$2').replace(/^./, c => c.toUpperCase());
function costTable(u) {
  const rows = Object.entries(u.byRole || {});
  if (!rows.length) return '';
  const label = { orchestrator: 'Kierownik', librarian: 'Bibliotekarz', methodologist: 'Metodolog', reviewer: 'Recenzent', writer: 'Redaktor' };
  return `<table class="ag-cost"><thead><tr><th>Agent</th><th>Model</th><th>Cache</th><th>Koszt</th></tr></thead><tbody>${rows.map(([r, x]) => {
    const prompt = x.input + x.cacheRead + x.cacheWrite; const hit = prompt ? Math.round(x.cacheRead / prompt * 100) : 0;
    return `<tr><td>${label[r] || r}</td><td>${esc(modelName(x.model))}</td><td>${hit}%</td><td>${fmtUsd(x.usd)}</td></tr>`;
  }).join('')}<tr class="sum"><td colspan="3">Razem</td><td>${fmtUsd(u.usd)}</td></tr></tbody></table>`;
}

function agentDrawer(p) {
  const el = document.createElement('aside');
  el.className = 'agent-drawer'; el.id = 'agent';
  el.innerHTML = `<div class="ag-h"><span class="stat-ico ic-purple">${icon('wand')}</span><div style="min-width:0"><b>Agent publikacji</b><small id="agSt">Pracuje nad: ${esc(p.title)}</small></div>
    <button class="btn btn-ghost btn-sm" id="agStop">Zatrzymaj</button><button class="btn btn-ghost btn-icon btn-sm hidden" id="agClose" aria-label="Zamknij">${icon('x')}</button></div>
    <div class="ag-meta" id="agMeta"></div><ol class="ag-steps" id="agSteps"></ol><div class="ag-f" id="agF"></div>`;
  document.body.appendChild(el);
  const steps = $('#agSteps', el);
  const clearThinking = () => $$('.ag-think', steps).forEach(x => x.remove());
  const add = html => { clearThinking(); steps.insertAdjacentHTML('beforeend', html); steps.scrollTop = steps.scrollHeight; };
  const ui = {
    onStop: null,
    thinking: t => add(`<li class="ag-think"><span class="spin spin-p"></span><span>${esc(t)}</span></li>`),
    step: (ic, t, err) => add(`<li class="${err ? 'err' : ''}">${icon(ic)}<span>${esc(t)}</span></li>`),
    note: t => add(`<li class="ag-note">${fmtAgentText(t)}</li>`),
    meta: r => { ui.lastUsage = r.usage; $('#agMeta', el).innerHTML = `<span>Krok ${r.turns}/${r.maxTurns}</span><span>${fmtUsd(r.usage.usd)} z ${fmtUsd(r.usage.limitUsd)}</span><span>Agenci: ${Object.keys(r.usage.byRole || {}).length}</span>`; },
    refreshEditor: () => { if (!location.hash.includes(p.id)) return; secsOf(p).forEach(([k]) => { const r = $(`.rte[data-k="${k}"]`); if (r && document.activeElement !== r && r.innerHTML !== p.sections[k]) r.innerHTML = p.sections[k]; }); const t = $('#title'); if (t && document.activeElement !== t && t.value !== p.title) { t.value = p.title; t.dispatchEvent(new Event('fit')); } window._edRefresh?.(); },
    finish: (state, text, res) => {
      clearThinking();
      const map = { done: ['checkCircle', 'Szkic gotowy – sprawdź fragmenty oznaczone „AI”'], stopped: ['x', 'Zatrzymano – zapisane zmiany zostają w szkicu'], error: ['alert', 'Agent przerwał pracę'] };
      $('#agSt', el).textContent = map[state][1];
      el.classList.add('ag-' + state);
      $('#agStop', el).classList.add('hidden'); $('#agClose', el).classList.remove('hidden');
      const cost = ui.lastUsage ? costTable(ui.lastUsage) : '';
      const sug = p.titleSuggestion ? `<div class="ag-sug"><b>Propozycja tytułu</b><p>${esc(p.titleSuggestion)}</p><button class="btn btn-outline btn-sm" id="agUseTitle">Użyj tego tytułu</button></div>` : '';
      $('#agF', el).innerHTML = `<div class="ag-final">${icon(map[state][0])}<div>${text ? fmtAgentText(text) : ''}${res?.truncated ? '<p class="hint">Odpowiedź została ucięta.</p>' : ''}${sug}${cost}</div></div>`;
      $('#agUseTitle', el)?.addEventListener('click', e => { p.title = p.titleSuggestion; delete p.titleSuggestion; save(); audit('Przyjęto tytuł zaproponowany przez agenta', p.title); ui.refreshEditor(); e.target.replaceWith(Object.assign(document.createElement('span'), { className: 'badge b-green', textContent: 'Tytuł ustawiony' })); });
      if (state === 'done') toast('Agent przygotował szkic publikacji');
    },
  };
  $('#agStop', el).onclick = () => ui.onStop?.();
  $('#agClose', el).onclick = () => el.remove();
  return ui;
}

/* ================= Widok: Start (wg projektu) ================= */
function vStart() {
  const recent = [...db.projects].sort((a, b) => lastActivity(b).localeCompare(lastActivity(a))).slice(0, 5);
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const inMonth = arr => arr.filter(d => d && new Date(d) >= m0).length;
  const first = db.projects[0] ? '#/projekty/' + db.projects[0].id : '#/projekty';
  const steps = [['folder', 'Pytanie badawcze', 'Zdefiniuj populację, ekspozycję i wynik (PICO)', first + '/pytanie'], ['flask', 'Typ badania', 'Kreator dobierze schemat i wytyczne', first + '/typ'], ['chart', 'Próba i plan', 'Policz liczebność i zaplanuj analizę', first + '/proba'], ['doc', 'Dokumenty', 'Protokół, wniosek bioetyczny, plan pracy', '#/publikacje']];
  const designs = db.projects.map(p => typeof designProgress === 'function' ? designProgress(p) : { done: 0, total: 7 });
  const stats = [['folder', 'ic-blue', db.projects.filter(p => p.status !== 'Zakończony').length, 'Aktywne projekty', inMonth(db.projects.map(p => p.created))], ['flask', 'ic-green', db.projects.filter(p => p.design?.studyType).length, 'Z wybranym typem badania', inMonth(db.projects.filter(p => p.design?.studyType).map(p => p.updated))], ['chart', 'ic-purple', designs.filter(d => d.done === d.total).length + ' / ' + db.projects.length, 'Projekty gotowe w 100%', 0], ['doc', 'ic-orange', db.publications.filter(p => p.status !== 'Opublikowana').length, 'Dokumenty w przygotowaniu', inMonth(db.publications.map(p => p.created || p.updated))]];
  const quick = [['plus', 'ic-blue', 'Nowy projekt badania', 'Zacznij od pytania badawczego', 'new'], ['chart', 'ic-green', 'Policz liczebność próby', 'Kalkulator ze wzorów, bez AI', '#/kalkulator'], ['book2', 'ic-purple', 'Szukaj literatury', 'PubMed i ClinicalTrials.gov', '#/literatura'], ['edit', 'ic-orange', 'Kontynuuj dokument', 'Protokół, wniosek, plan pracy', db.publications[0] ? '#/publikacje/' + db.publications[0].id : '#/publikacje']];
  view(`
  <section class="dash-hero">
    <div class="hero-art" aria-hidden="true"><div class="hero-helix" id="heroHelix"></div></div>
    <div class="hero-text">
      <h1>Witamy w<br>Publication <span class="accent">Workspace</span></h1>
      <p>Zaprojektuj badanie krok po kroku: od pytania badawczego, przez typ badania i liczebność próby, po protokół i wniosek do komisji bioetycznej.</p>
      <div class="actions"><button class="btn btn-primary btn-lg" id="newProj"><span class="plus-c">${icon('plus')}</span> Nowy projekt</button><a class="btn btn-outline btn-lg" href="#/projekty">${icon('folderOpen')} Otwórz projekt</a><button class="btn btn-ghost btn-lg" id="howItWorks">${icon('sparkle')} Jak to działa?</button></div>
    </div>
    <div class="card steps stagger">
      ${steps.map(([ic, t, d, h], i) => `${i ? `<span class="step-arrow" style="--i:${i}">${icon('arrowRight')}</span>` : ''}<a class="step" href="${h}" style="--i:${i}"><span class="step-ico">${icon(ic)}<span class="n">${i + 1}</span></span><div style="min-width:0"><b>${i + 1}. ${t}</b><span class="d">${d}</span></div></a>`).join('')}
    </div>
  </section>
  <section class="stats">
    ${stats.map(([i, c, v, l, n]) => `<div class="card stat lift"><span class="stat-ico ${c}">${icon(i)}</span><div><b class="num" ${typeof v === 'number' ? `data-count="${v}"` : ''}>${v}</b><span>${l}</span><small>+${n} w tym miesiącu</small></div></div>`).join('')}
  </section>
  <section class="cols">
    <div class="card">
      <div class="card-h"><h3>Ostatnie projekty</h3><a href="#/projekty" class="link">Zobacz wszystkie projekty ${icon('arrowRight')}</a></div>
      <div class="table-wrap">${projectsTable(recent, true)}</div>
    </div>
    <div class="card">
      <div class="card-h"><h3>Szybki start</h3></div>
      <div class="quick">${quick.map(([i, c, b, s, h]) => `<a href="${h === 'new' ? '#' : h}" ${h === 'new' ? 'data-new' : ''}><span class="stat-ico ${c}">${icon(i)}</span><div><b>${b}</b><span>${s}</span></div>${icon('chevRight', 'chev')}</a>`).join('')}</div>
    </div>
  </section>
  <section class="card ws-links"><h3>Dalej w Eventorze</h3>
    ${[['search', 'grants', 'Znajdź grant na badanie'], ['calendar', 'reservations', 'Zarezerwuj salę lub aparaturę'], ['book', 'research-publications', 'Badania i Publikacje']].map(([i, m, l]) => `<button class="btn btn-outline" data-host="${m}">${icon(i)} ${l}</button>`).join('')}
  </section>
  <section class="card feat-strip">
    ${[['monitor', 'var(--primary)', 'Zapis w tej przeglądarce', 'Projekty nie są wysyłane do bazy Eventora'], ['shieldCheck', 'var(--green)', 'Dane zanonimizowane', 'Domyślnie anonimizujemy dane pacjentów'], ['lock', 'var(--purple)', 'Prywatne i bezpieczne', 'Zapis jest zaszyfrowany i osobny dla każdego konta'], ['cloudOff', 'var(--primary)', 'Bez danych pacjentów', 'Dane pacjentów nie trafiają do usług zewnętrznych']].map(([i, c, b, s]) => `<div><span class="feat-ico" style="color:${c}">${icon(i)}</span><div><b>${b}</b>${s}</div></div>`).join('')}
  </section>`);
  drawClinical($('#heroHelix'));
  $('#newProj').onclick = () => projectModal();
  $$('[data-new]').forEach(a => a.onclick = e => { e.preventDefault(); projectModal(); });
  countUp();
  bindProjectRows();
  $('#howItWorks')?.addEventListener('click', () => showOnboarding(true));
  if (typeof showOnboarding === 'function') setTimeout(() => { if (location.hash.startsWith('#/start')) showOnboarding(); }, 500);
}
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now(), dur = 1100;
    const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  });
}
function popMenu(anchor, items, align = 'right') {
  $$('.pop').forEach(p => p.remove());
  const r = anchor.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'pop';
  m.innerHTML = items.map(it => it === '-' ? '<hr>' : it.header ? `<div class="pop-h">${it.header}</div>` : `<button class="${it.danger ? 'danger' : ''}">${icon(it.icon)}${esc(it.label)}</button>`).join('');
  document.body.appendChild(m);
  const w = m.offsetWidth;
  m.style.top = Math.min(r.bottom + 8, innerHeight - m.offsetHeight - 8) + 'px';
  m.style.left = Math.max(8, align === 'right' ? r.right - w : r.left) + 'px';
  const acts = items.filter(it => it !== '-' && !it.header);
  $$('button', m).forEach((b, i) => b.onclick = e => { e.stopPropagation(); close(); acts[i].run(); });
  anchor.classList.add('open');
  const close = () => { m.remove(); anchor.classList.remove('open'); document.removeEventListener('pointerdown', outside, true); removeEventListener('scroll', close, true); };
  const outside = e => { if (!m.contains(e.target) && !anchor.contains(e.target)) close(); };
  setTimeout(() => { document.addEventListener('pointerdown', outside, true); addEventListener('scroll', close, true); });
}
function projectsTable(list, compact = false) {
  if (!list.length) return `<div class="empty">${icon('folder')}<div>Brak projektów. Utwórz pierwszy projekt.</div></div>`;
  return `<table class="t"><thead><tr><th>Nazwa projektu</th><th>${FEATURES.patientData ? 'Liczba przypadków' : 'Typ badania'}</th><th>Ostatnia aktywność</th>${compact ? '' : '<th>Bioetyka</th>'}<th>Status</th><th style="width:40px"></th></tr></thead><tbody>
    ${list.map(p => `<tr class="click" data-pid="${p.id}"><td><span class="name">${icon('folder')}${esc(p.name)}</span></td><td class="${FEATURES.patientData ? 'num' : 'muted'}">${FEATURES.patientData ? casesOf(p.id).length : esc(typeof studyName === 'function' ? studyName(p) : '—')}</td><td class="muted num">${fmtDate(lastActivity(p))}</td>${compact ? '' : `<td>${p.ethics ? '<span class="badge b-green">Zgoda</span>' : '<span class="badge b-amber">Brak</span>'}</td>`}<td>${statusBadge(p.status)}</td><td><button class="kebab" data-keb="${p.id}" aria-label="Akcje">${icon('more')}</button></td></tr>`).join('')}
  </tbody></table>`;
}
const bindProjectRows = () => {
  $$('[data-pid]').forEach(r => r.onclick = () => location.hash = '#/projekty/' + r.dataset.pid);
  $$('[data-keb]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const p = project(b.dataset.keb);
    popMenu(b, [{ icon: 'folderOpen', label: 'Otwórz projekt', run: () => location.hash = '#/projekty/' + p.id }, { icon: 'edit', label: 'Edytuj', run: () => projectModal(p) }, ...(FEATURES.patientData ? [{ icon: 'play', label: 'Uruchom analizę', run: () => { state.anProject = p.id; location.hash = '#/analizy'; } }] : [{ icon: 'chart', label: 'Liczebność próby', run: () => location.hash = '#/projekty/' + p.id + '/proba' }]), { icon: 'doc', label: 'Nowa publikacja', run: () => pubModal(p.id) }]);
  });
};

function projectModal(p = null) {
  modal({
    title: p ? 'Edytuj projekt' : 'Nowy projekt badania', submit: p ? 'Zapisz zmiany' : 'Utwórz projekt',
    body: `<div class="field"><label>Nazwa projektu</label><input class="input" name="name" value="${esc(p?.name || '')}" placeholder="np. Ki-67 w raku jelita grubego" required></div>
      <div class="grid2">${FEATURES.patientData ? `<div class="field"><label>Prefiks kodów przypadków</label><input class="input" name="prefix" value="${esc(p?.prefix || '')}" placeholder="np. CRC" maxlength="6" required></div>` : `<div class="field"><label>Dziedzina</label><input class="input" name="area" value="${esc(p?.area || '')}" placeholder="np. Kardiologia"></div>`}
      <div class="field"><label>Status</label><select class="input" name="status">${['Aktywny', 'W trakcie', 'Wstrzymany', 'Zakończony'].map(s => `<option ${p?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      ${FEATURES.patientData ? `<div class="field"><label>Rodzaj materiału / tkanki</label><input class="input" name="tissue" value="${esc(p?.tissue || '')}" placeholder="np. Jelito grube"></div>` : ''}
      <div class="field"><label>Opis i cel badania</label><textarea class="input" name="description" placeholder="Hipoteza, cel publikacji, zakres…">${esc(p?.description || '')}</textarea></div>
      <label class="check"><input type="checkbox" name="ethics" ${p?.ethics ? 'checked' : ''}> Uzyskano zgodę komisji bioetycznej</label>`,
    onSubmit: d => {
      if (!d.name.trim() || (FEATURES.patientData && !d.prefix?.trim())) { toast(FEATURES.patientData ? 'Uzupełnij nazwę i prefiks' : 'Podaj nazwę projektu', true); return false; }
      d.prefix = (d.prefix || '').trim() || d.name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(); d.tissue = d.tissue || p?.tissue || '';
      if (p) { Object.assign(p, { name: d.name.trim(), prefix: d.prefix.trim().toUpperCase(), status: d.status, tissue: d.tissue, area: d.area ?? p.area, description: d.description, ethics: d.ethics === 'on', updated: nowIso() }); audit('Zaktualizowano projekt', p.name); }
      else { const np = { id: uid('p'), name: d.name.trim(), prefix: d.prefix.trim().toUpperCase(), status: d.status, tissue: d.tissue, area: d.area || '', description: d.description, ethics: d.ethics === 'on', lead: db.user.name, created: nowIso(), updated: nowIso() }; db.projects.unshift(np); audit('Utworzono projekt', np.name); save(); toast('Utworzono projekt'); location.hash = '#/projekty/' + np.id + (FEATURES.patientData ? '' : '/pytanie'); return; }
      save(); toast('Zapisano'); route();
    },
  });
}

/* ================= Widok: Projekty ================= */
function vProjects() {
  view(`<div class="page-head"><div><h1>Projekty</h1><p>Projekty publikacji prowadzone lokalnie na tym urządzeniu.</p></div><div class="actions"><button class="btn btn-primary" id="np">${icon('plus')} Nowy projekt</button></div></div>
  <div class="card"><div class="toolbar"><div class="input-icon">${icon('search')}<input class="input" id="pq" placeholder="Filtruj projekty…"></div>
    <select class="input" id="ps"><option value="">Wszystkie statusy</option>${['Aktywny', 'W trakcie', 'Wstrzymany', 'Zakończony'].map(s => `<option>${s}</option>`).join('')}</select></div>
  <div class="table-wrap" id="ptable"></div></div>`);
  const draw = () => {
    const q = $('#pq').value.toLowerCase(), s = $('#ps').value;
    $('#ptable').innerHTML = projectsTable(db.projects.filter(p => (!q || p.name.toLowerCase().includes(q)) && (!s || p.status === s)));
    bindProjectRows();
  };
  $('#pq').oninput = draw; $('#ps').onchange = draw; $('#np').onclick = () => projectModal(); draw();
}
function vProject(id) {
  const p = project(id);
  if (!p) return view(`<div class="empty">${icon('folder')}<div>Nie znaleziono projektu.</div><a href="#/projekty" class="btn btn-outline mt">Wróć do projektów</a></div>`);
  $('#crumbs').innerHTML = `<a href="#/start">Start</a>${icon('chevRight')}<a href="#/projekty">Projekty</a>${icon('chevRight')}<b>${esc(p.name)}</b>`;
  const cs = casesOf(id), ans = db.analyses.filter(a => a.projectId === id), pubs = db.publications.filter(x => x.projectId === id), prs = db.protocols.filter(x => x.projectId === id);
  view(`<div class="page-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${statusBadge(p.status)} ${p.ethics ? '<span class="badge b-green">' + icon('check') + ' Zgoda bioetyczna</span>' : '<span class="badge b-amber">' + icon('alert') + ' Brak zgody bioetycznej</span>'}</div><h1>${esc(p.name)}</h1><p>${esc(p.description || '')}</p></div>
    <div class="actions"><button class="btn btn-ghost" id="ed">${icon('edit')} Edytuj</button><button class="btn btn-ghost" id="del" style="color:var(--red)">${icon('trash')} Usuń</button><button class="btn btn-outline" id="addc">${icon('plus')} Dodaj przypadek</button><button class="btn btn-primary" id="run">${icon('play')} Uruchom analizę</button></div></div>
  <section class="stats">
    ${[['users', 'ic-green', cs.length, 'Przypadki'], ['chart', 'ic-purple', ans.length, 'Analizy'], ['doc', 'ic-orange', pubs.length, 'Publikacje'], ['book', 'ic-blue', prs.length, 'Protokoły']].map(([i, c, v, l]) => `<div class="card stat"><span class="stat-ico ${c}">${icon(i)}</span><div><b>${v}</b><span>${l}</span></div></div>`).join('')}
  </section>
  <section class="cols">
    <div class="card"><div class="card-h"><h3>Przypadki projektu</h3><a class="btn btn-ghost btn-sm" href="#/przypadki" id="allc">Zarządzaj ${icon('arrowRight')}</a></div><div class="table-wrap">${casesTable(cs.slice(0, 10), false)}</div>${cs.length > 10 ? `<div class="hint" style="padding:12px 16px">+ ${cs.length - 10} kolejnych przypadków</div>` : ''}</div>
    <div>
      <div class="card mb"><div class="card-h"><h3>Szczegóły</h3></div><div class="card-b"><dl class="kv"><dt>Prefiks</dt><dd>${esc(p.prefix)}</dd><dt>Materiał</dt><dd>${esc(p.tissue || '—')}</dd><dt>Kierownik</dt><dd>${esc(p.lead || '—')}</dd><dt>Utworzono</dt><dd>${fmtDay(p.created)}</dd><dt>Aktywność</dt><dd>${fmtDate(lastActivity(p))}</dd></dl></div></div>
      <div class="card mb"><div class="card-h"><h3>${icon('flask')} Badania kliniczne</h3><a class="hint" href="https://clinicaltrials.gov" target="_blank" rel="noopener noreferrer">ClinicalTrials.gov</a></div><div class="card-b" id="ctSearch"></div></div>
      <div class="card"><div class="card-h"><h3>Publikacje</h3><button class="btn btn-ghost btn-sm" id="npub">${icon('plus')} Nowa</button></div><div class="quick">${pubs.map(x => `<a href="#/publikacje/${x.id}"><span class="stat-ico ic-orange">${icon('doc')}</span><div><b>${esc(x.title)}</b><span>${x.status}</span></div>${icon('chevRight', 'chev')}</a>`).join('') || '<div class="empty">Brak publikacji</div>'}</div></div>
    </div>
  </section>`);
  $('#ed').onclick = () => projectModal(p);
  $('#addc').onclick = () => caseModal(id);
  $('#run').onclick = () => { state.anProject = id; location.hash = '#/analizy'; };
  $('#allc').onclick = () => { state.filterProject = id; };
  $('#npub').onclick = () => pubModal(id);
  sciSearchUI($('#ctSearch'), { placeholder: 'Temat po angielsku, np. colorectal cancer', value: p.name.replace(/\b(study|cohort|series|validation|review|archive)\b/gi, '').replace(/\s+/g, ' ').trim(), run: q => sciTrials(q, 6), render: trialHTML, empty: 'Brak badań dla tej frazy.' });
  $('#del').onclick = () => modal({ title: 'Usunąć projekt?', submit: 'Usuń trwale', danger: true, body: `<p style="margin-top:0">Projekt <b>${esc(p.name)}</b> oraz ${cs.length} przypadków, ${ans.length} analiz i ${pubs.length} publikacji zostaną usunięte z tego urządzenia. Tej operacji nie można cofnąć.</p>`,
    onSubmit: () => { db.projects = db.projects.filter(x => x.id !== id); db.cases = db.cases.filter(c => c.projectId !== id); db.analyses = db.analyses.filter(a => a.projectId !== id); db.publications = db.publications.filter(x => x.projectId !== id); db.protocols = db.protocols.filter(x => x.projectId !== id); db.datasets = db.datasets.filter(x => x.projectId !== id); audit('Usunięto projekt', p.name); save(); toast('Projekt usunięty'); location.hash = '#/projekty'; } });
  bindCaseRows();
}

/* ================= Widok: Przypadki ================= */
function casesTable(list, showProject = true) {
  if (!list.length) return `<div class="empty">${icon('users')}<div>Brak przypadków spełniających kryteria.</div></div>`;
  return `<table class="t"><thead><tr><th>Kod</th>${showProject ? '<th>Projekt</th>' : ''}<th>Wiek</th><th>Płeć</th><th>Rozpoznanie</th><th>Stopień</th><th>G</th><th>Marker %</th><th></th></tr></thead><tbody>
    ${list.map(c => `<tr><td><b>${esc(c.code)}</b></td>${showProject ? `<td class="muted">${esc(project(c.projectId)?.name || '—')}</td>` : ''}<td class="num">${esc(c.age)}</td><td>${esc(c.sex)}</td><td>${esc(c.diagnosis)}</td><td>${esc(c.stage)}</td><td>${esc(c.grade)}</td><td class="num">${esc(c.marker)}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn btn-ghost btn-icon btn-sm" data-edit="${c.id}" title="Edytuj">${icon('edit')}</button><button class="btn btn-ghost btn-icon btn-sm" data-delc="${c.id}" title="Usuń">${icon('trash')}</button></td></tr>`).join('')}
  </tbody></table>`;
}
function bindCaseRows() {
  $$('[data-edit]').forEach(b => b.onclick = () => { const c = db.cases.find(x => x.id === b.dataset.edit); caseModal(c.projectId, c); });
  $$('[data-delc]').forEach(b => b.onclick = () => { const c = db.cases.find(x => x.id === b.dataset.delc); modal({ title: 'Usunąć przypadek?', submit: 'Usuń', danger: true, body: `<p style="margin-top:0">Przypadek <b>${esc(c.code)}</b> zostanie usunięty.</p>`, onSubmit: () => { db.cases = db.cases.filter(x => x.id !== c.id); touch(c.projectId); audit('Usunięto przypadek', c.code); save(); toast('Usunięto przypadek'); route(); } }); });
}
function caseModal(pid, c = null) {
  const p = project(pid) || db.projects[0];
  if (!p) return toast('Najpierw utwórz projekt', true);
  const next = `${p.prefix}-${String(casesOf(p.id).length + 1).padStart(3, '0')}`;
  modal({
    title: c ? 'Edytuj przypadek ' + c.code : 'Dodaj przypadek', submit: c ? 'Zapisz' : 'Dodaj przypadek',
    body: `<div class="field"><label>Projekt</label><select class="input" name="projectId" ${c ? 'disabled' : ''}>${projectOptions(p.id)}</select></div>
      <div class="grid2"><div class="field"><label>Kod przypadku (pseudonim)</label><input class="input" name="code" value="${esc(c?.code || next)}" required></div>
      <div class="field"><label>Wiek (lata)</label><input class="input" name="age" type="number" min="0" max="120" value="${esc(c?.age ?? '')}" required></div></div>
      <div class="grid2"><div class="field"><label>Płeć</label><select class="input" name="sex">${['K', 'M'].map(s => `<option ${c?.sex === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label>Rozpoznanie</label><input class="input" name="diagnosis" value="${esc(c?.diagnosis || '')}" placeholder="np. Gruczolakorak" required></div></div>
      <div class="grid2"><div class="field"><label>Stopień zaawansowania</label><select class="input" name="stage">${['I', 'II', 'III', 'IV'].map(s => `<option ${c?.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label>Stopień złośliwości</label><select class="input" name="grade">${['G1', 'G2', 'G3'].map(s => `<option ${c?.grade === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      <div class="field"><label>Marker (%)</label><input class="input" name="marker" type="number" step="0.1" min="0" max="100" value="${esc(c?.marker ?? '')}"></div>
      <div class="field"><label>Uwagi</label><textarea class="input" name="notes" placeholder="Bez danych identyfikujących pacjenta">${esc(c?.notes || '')}</textarea><span class="hint">${icon('shieldCheck')} PESEL, e-maile i numery telefonów są automatycznie maskowane.</span></div>`,
    onSubmit: d => {
      if (!d.code.trim() || d.age === '' || !d.diagnosis.trim()) { toast('Uzupełnij wymagane pola', true); return false; }
      let masked = 0;
      ['code', 'diagnosis', 'notes'].forEach(k => { if (hasIdentifiers(d[k])) { masked++; d[k] = maskText(d[k]); } });
      const rec = { code: d.code.trim(), age: +d.age, sex: d.sex, diagnosis: d.diagnosis.trim(), stage: d.stage, grade: d.grade, marker: d.marker === '' ? '' : +d.marker, notes: d.notes, tissue: p.tissue };
      if (c) { Object.assign(c, rec); touch(c.projectId); audit('Zaktualizowano przypadek', c.code); }
      else { const pidSel = d.projectId || p.id; db.cases.push({ id: uid('c'), projectId: pidSel, created: nowIso(), ...rec, tissue: project(pidSel).tissue }); touch(pidSel); audit('Dodano przypadek', rec.code); }
      if (masked) { audit(`Zamaskowano identyfikatory (${masked})`, rec.code); toast('Wykryto i zamaskowano dane identyfikujące', true); } else toast(c ? 'Zapisano przypadek' : 'Dodano przypadek');
      save(); route();
    },
  });
}
function vCases() {
  view(`<div class="page-head"><div><h1>Przypadki</h1><p>Zanonimizowane przypadki kliniczne powiązane z projektami.</p></div>
    <div class="actions"><button class="btn btn-ghost" id="tpl">${icon('download')} Szablon CSV</button><button class="btn btn-outline" id="imp">${icon('upload')} Importuj CSV</button><button class="btn btn-primary" id="addc">${icon('plus')} Dodaj przypadek</button></div></div>
  <div class="card"><div class="toolbar"><div class="input-icon">${icon('search')}<input class="input" id="cq" placeholder="Szukaj kodu, rozpoznania…" value="${esc(state.q)}"></div>
    <select class="input" id="cp"><option value="">Wszystkie projekty</option>${projectOptions(state.filterProject)}</select>
    <select class="input" id="cst"><option value="">Każdy stopień</option>${['I', 'II', 'III', 'IV'].map(s => `<option>${s}</option>`).join('')}</select>
    <span class="hint" id="ccount" style="margin-left:auto"></span><button class="btn btn-ghost btn-sm" id="exp">${icon('download')} Eksport CSV</button></div>
  <div class="table-wrap" id="ctable"></div></div>`);
  const filtered = () => {
    const q = $('#cq').value.toLowerCase(), pid = $('#cp').value, st = $('#cst').value;
    return db.cases.filter(c => (!pid || c.projectId === pid) && (!st || c.stage === st) && (!q || (c.code + ' ' + c.diagnosis + ' ' + (project(c.projectId)?.name || '')).toLowerCase().includes(q)));
  };
  const draw = () => { const l = filtered(); state.q = $('#cq').value; state.filterProject = $('#cp').value; $('#ctable').innerHTML = casesTable(l); $('#ccount').textContent = `${l.length} ${plural(l.length, 'przypadek', 'przypadki', 'przypadków')}`; bindCaseRows(); };
  $('#cq').oninput = draw; $('#cp').onchange = draw; $('#cst').onchange = draw;
  $('#addc').onclick = () => caseModal($('#cp').value || db.projects[0]?.id);
  $('#tpl').onclick = () => download('szablon_przypadkow.csv', 'kod,wiek,plec,rozpoznanie,stopien,grade,ki67,uwagi\nCRC-101,64,M,Gruczolakorak,III,G2,38.5,\n');
  $('#exp').onclick = () => { const l = filtered(); download('przypadki_' + new Date().toISOString().slice(0, 10) + '.csv', toCSV([['kod', 'projekt', 'wiek', 'plec', 'rozpoznanie', 'stopien', 'grade', 'ki67'], ...l.map(c => [c.code, project(c.projectId)?.name, c.age, c.sex, c.diagnosis, c.stage, c.grade, c.marker])]), 'text/csv'); audit('Wyeksportowano przypadki (CSV)', l.length + ' rekordów'); save(); };
  $('#imp').onclick = importModal;
  draw();
}

/* CSV */
function parseCSV(text) {
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const toCSV = rows => rows.map(r => r.map(v => { v = String(v ?? ''); return /[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\n');
const COLMAP = { kod: 'code', code: 'code', id: 'code', wiek: 'age', age: 'age', plec: 'sex', płeć: 'sex', sex: 'sex', rozpoznanie: 'diagnosis', diagnosis: 'diagnosis', stopien: 'stage', stopień: 'stage', stage: 'stage', grade: 'grade', g: 'grade', ki67: 'marker', 'ki-67': 'marker', marker: 'marker', uwagi: 'notes', notes: 'notes' };
function importModal() {
  if (!db.projects.length) return toast('Najpierw utwórz projekt', true);
  const m = modal({
    title: 'Import przypadków z CSV', submit: 'Importuj',
    body: `<div class="field"><label>Projekt docelowy</label><select class="input" name="projectId">${projectOptions(state.filterProject || db.projects[0].id)}</select></div>
      <div class="field"><label>Plik CSV</label><input class="input" type="file" name="file" accept=".csv,text/csv" style="padding-top:9px" required></div>
      <div class="summary">${icon('shieldCheck')} <b>Anonimizacja przy imporcie:</b> kolumny z danymi identyfikującymi (imię, nazwisko, PESEL, adres, telefon, e-mail, data urodzenia) są usuwane, a pozostałe pola skanowane i maskowane. Plik nie opuszcza tego urządzenia.</div>
      <div id="impPreview" class="mt"></div>`,
    onSubmit: async (d, form) => {
      const f = form.file.files[0];
      if (!f) { toast('Wybierz plik CSV', true); return false; }
      const rows = parseCSV(await f.text());
      if (rows.length < 2) { toast('Plik nie zawiera danych', true); return false; }
      const head = rows[0].map(h => h.trim().toLowerCase());
      const removed = head.filter(h => FORBIDDEN_COLS.includes(h));
      const p = project(d.projectId); let masked = 0, added = 0;
      rows.slice(1).forEach((r, idx) => {
        const rec = { id: uid('c'), projectId: p.id, created: nowIso(), tissue: p.tissue, code: '', age: '', sex: '', diagnosis: '', stage: '', grade: '', marker: '', notes: '' };
        head.forEach((h, i) => { const k = COLMAP[h]; if (!k || FORBIDDEN_COLS.includes(h)) return; let v = (r[i] ?? '').trim(); if (hasIdentifiers(v)) { masked++; v = maskText(v); } rec[k] = v; });
        if (!rec.code || hasIdentifiers(rec.code)) rec.code = `${p.prefix}-${String(casesOf(p.id).length + 1).padStart(3, '0')}`;
        rec.age = rec.age === '' ? '' : +rec.age; rec.marker = rec.marker === '' ? '' : +String(rec.marker).replace(',', '.');
        rec.sex = /^(k|f|kobieta|female)/i.test(rec.sex) ? 'K' : /^(m|mężczyzna|male)/i.test(rec.sex) ? 'M' : rec.sex;
        rec.stage = String(rec.stage).replace(/^(stopień|stage)\s*/i, '').toUpperCase();
        db.cases.push(rec); added++;
      });
      db.datasets.unshift({ id: uid('ds'), name: f.name, projectId: p.id, rows: added, source: 'Import CSV', removed, masked, at: nowIso() });
      touch(p.id); audit('Zaimportowano zbiór danych', `${f.name} (${added} rekordów)`);
      if (removed.length || masked) audit(`Anonimizacja: usunięto ${removed.length} kolumn, zamaskowano ${masked} wartości`, f.name);
      save(); toast(`Zaimportowano ${added} przypadków` + (removed.length || masked ? ' – dane zanonimizowane' : '')); route();
    },
  });
  m.form.file.onchange = async () => {
    const f = m.form.file.files[0]; if (!f) return;
    const rows = parseCSV(await f.text()), head = rows[0] || [];
    const bad = head.filter(h => FORBIDDEN_COLS.includes(h.trim().toLowerCase()));
    $('#impPreview').innerHTML = `<div class="hint"><b>${rows.length - 1}</b> wierszy · kolumny: ${head.map(h => FORBIDDEN_COLS.includes(h.trim().toLowerCase()) ? `<span class="badge b-red">${esc(h)} – zostanie usunięta</span>` : `<span class="badge b-gray">${esc(h)}</span>`).join(' ')}</div>${bad.length ? '' : '<div class="hint mt">Nie wykryto kolumn identyfikujących.</div>'}`;
  };
}

/* ================= Widok: Analizy ================= */
function vAnalyses() {
  const sel = state.anProject || db.projects[0]?.id || '';
  view(`<div class="page-head"><div><h1>Analizy</h1><p>Statystyki obliczane lokalnie na zanonimizowanych danych projektu.</p></div></div>
  <div class="card mb"><div class="card-b"><div class="row" style="flex-wrap:wrap;align-items:flex-end">
    <div class="field" style="flex:1;min-width:220px;margin:0"><label>Projekt</label><select class="input" id="ap">${projectOptions(sel)}</select></div>
    <div class="field" style="flex:1;min-width:260px;margin:0"><label>Rodzaj analizy</label><select class="input" id="at">${Object.entries(ANALYSIS_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
    <button class="btn btn-primary" id="arun" style="height:42px">${icon('play')} Uruchom analizę</button></div></div></div>
  <div id="alist">${db.analyses.length ? [...db.analyses].sort((a, b) => b.created.localeCompare(a.created)).map(analysisCard).join('') : `<div class="card empty">${icon('chart')}<div>Nie uruchomiono jeszcze żadnej analizy.</div></div>`}</div>`);
  state.anProject = null;
  $('#arun').onclick = () => {
    const pid = $('#ap').value; if (!pid) return toast('Wybierz projekt', true);
    const a = computeAnalysis(pid, $('#at').value);
    db.analyses.push(a); touch(pid); audit('Uruchomiono analizę', a.title + ' – ' + project(pid).name); save(); toast('Analiza zakończona'); route();
  };
  bindAnalysisCards();
}
function analysisCard(a) {
  const p = project(a.projectId);
  return `<div class="card analysis"><div class="card-h"><div><h3>${esc(a.title)}</h3><div class="meta" style="margin-top:4px"><span>${icon('folder')}${esc(p?.name || '—')}</span><span>${icon('users')} n = ${a.n}</span><span>${icon('calendar')}${fmtDate(a.created)}</span></div></div>
    <div class="actions"><button class="btn btn-ai btn-sm" data-aian="${a.id}">${icon('wand')} Opisz z AI</button><button class="btn btn-outline btn-sm" data-ins="${a.id}">${icon('doc')} Wstaw do publikacji</button><button class="btn btn-ghost btn-sm" data-csv="${a.id}">${icon('download')} CSV</button><button class="btn btn-ghost btn-icon btn-sm" data-dela="${a.id}" title="Usuń">${icon('trash')}</button></div></div>
    <div class="card-b">${a.values.length ? `<div class="an-grid"><div class="chart"><div class="hint" style="margin-bottom:6px">${esc(a.chartTitle || '')}</div>${barChart(a.labels, a.values, { unit: a.unit === '%' ? '%' : '' })}</div><div>${htmlTable(a.table)}</div></div>` : ''}<div class="summary">${icon('sparkle')} ${esc(a.summary)}</div></div></div>`;
}
const htmlTable = t => `<div class="table-wrap"><table class="t"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td class="num">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function bindAnalysisCards() {
  $$('[data-dela]').forEach(b => b.onclick = () => { db.analyses = db.analyses.filter(a => a.id !== b.dataset.dela); audit('Usunięto analizę'); save(); route(); });
  $$('[data-csv]').forEach(b => b.onclick = () => { const a = db.analyses.find(x => x.id === b.dataset.csv); download(`analiza_${a.type}.csv`, toCSV([a.table.head, ...a.table.rows]), 'text/csv'); });
  $$('[data-ins]').forEach(b => b.onclick = () => insertAnalysisModal(db.analyses.find(x => x.id === b.dataset.ins)));
  $$('[data-aian]').forEach(b => b.onclick = () => aiForAnalysis(db.analyses.find(x => x.id === b.dataset.aian)));
}
function analysisFigureHTML(a, num) {
  return `<figure class="pub-fig" contenteditable="false">${barChart(a.labels, a.values, { unit: a.unit === '%' ? '%' : '' })}<figcaption><b>Rycina ${num}.</b> ${esc(a.chartTitle || a.title)} (n = ${a.n}).</figcaption></figure>
    <table><thead><tr>${a.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${a.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><p>${esc(a.summary)}</p>`;
}
function insertAnalysisModal(a) {
  const pubs = db.publications;
  if (!pubs.length) return toast('Najpierw utwórz publikację', true);
  const def = pubs.find(p => p.projectId === a.projectId) || pubs[0];
  modal({ title: 'Wstaw wynik do publikacji', submit: 'Wstaw do sekcji „Wyniki”',
    body: `<div class="field"><label>Publikacja</label><select class="input" name="pub">${pubs.map(p => `<option value="${p.id}" ${p.id === def.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></div><p class="hint">Do sekcji Wyniki zostanie dodana rycina, tabela i automatyczny opis wyniku.</p>`,
    onSubmit: d => { const p = db.publications.find(x => x.id === d.pub); const n = (p.sections.wyniki.match(/<figure/g) || []).length + 1; p.sections.wyniki += analysisFigureHTML(a, n); p.updated = nowIso(); audit('Wstawiono wynik analizy do publikacji', p.title); save(); toast('Wstawiono do publikacji'); location.hash = '#/publikacje/' + p.id; } });
}

/* ================= Widok: Publikacje ================= */
const SECTIONS = [['wstep', 'Wstęp'], ['metody', 'Materiał i metody'], ['wyniki', 'Wyniki'], ['dyskusja', 'Dyskusja'], ['wnioski', 'Wnioski'], ['bibliografia', 'Piśmiennictwo']];
const DOC_TYPES = {
  protocol: { label: 'Protokół badania', sections: [['streszczenie', 'Streszczenie'], ['wprowadzenie', 'Wprowadzenie i uzasadnienie'], ['cele', 'Cele, pytanie badawcze i hipotezy'], ['metody', 'Projekt badania i metody'], ['zmienne', 'Zmienne i zbieranie danych'], ['liczebnosc', 'Liczebność próby'], ['analiza', 'Analiza statystyczna'], ['etyka', 'Etyka i ochrona danych'], ['harmonogram', 'Harmonogram'], ['bibliografia', 'Piśmiennictwo']] },
  bioethics: { label: 'Wniosek do komisji bioetycznej', sections: [['cel', 'Cel i uzasadnienie badania'], ['charakter', 'Charakter badania'], ['uczestnicy', 'Uczestnicy i kryteria doboru'], ['procedury', 'Procedury i źródła danych'], ['ryzyko', 'Ryzyko, korzyści i obciążenia'], ['dane', 'Ochrona danych osobowych'], ['zgoda', 'Zgoda uczestników'], ['zespol', 'Badacze, ośrodek i finansowanie'], ['zalaczniki', 'Załączniki'], ['bibliografia', 'Piśmiennictwo']] },
  thesis: { label: 'Plan pracy dyplomowej', sections: [['temat', 'Temat i uzasadnienie'], ['cel', 'Cel pracy, pytania i hipotezy'], ['teoria', 'Część teoretyczna – plan rozdziałów'], ['metodologia', 'Część badawcza – metodologia'], ['harmonogram', 'Harmonogram'], ['bibliografia', 'Piśmiennictwo wstępne']] },
  grant: { label: 'Wniosek grantowy (struktura wzorowana na NCN)', sections: [['cel', 'Cel naukowy projektu'], ['znaczenie', 'Znaczenie projektu i stan wiedzy'], ['koncepcja', 'Koncepcja i plan badań'], ['metodyka', 'Metodyka badań'], ['ryzyka', 'Analiza ryzyka'], ['budzet', 'Uzasadnienie kosztów'], ['bibliografia', 'Piśmiennictwo']] },
  article: { label: 'Artykuł (IMRaD)', sections: SECTIONS },
};
const DOC_LEGACY = { 'Protokół badania': 'protocol', 'Wniosek do komisji bioetycznej': 'bioethics', 'Plan pracy dyplomowej': 'thesis', 'Wniosek grantowy': 'grant', 'Artykuł': 'article' };
const ALL_SECTION_LABELS = Object.fromEntries(Object.values(DOC_TYPES).flatMap(t => t.sections));
const docTypeOf = p => DOC_TYPES[p.docType] ? p.docType : (DOC_LEGACY[p.docType] || 'article');
const docLabel = p => DOC_TYPES[docTypeOf(p)].label;
// Sekcje szablonu + sekcje spoza szablonu, które mają treść (np. po zmianie rodzaju dokumentu) – nic nie ginie.
function secsOf(p) {
  const tpl = DOC_TYPES[docTypeOf(p)].sections, known = new Set(tpl.map(([k]) => k));
  const extra = Object.keys(p.sections || {}).filter(k => !known.has(k) && textOfHtml(p.sections[k]).trim()).map(k => [k, ALL_SECTION_LABELS[k] || k]);
  return [...tpl, ...extra];
}
/* Oczyszczanie HTML (B5): lista dozwolonych znaczników i atrybutów. Parsowanie przez DOMParser jest bezwładne –
   nic się nie wykonuje ani nie ładuje. Używane dla treści dokumentów z pamięci i z przywracanych kopii. */
const SAFE_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUP', 'SUB', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'SPAN', 'DIV', 'A', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CAPTION', 'FIGURE', 'FIGCAPTION', 'HR',
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'defs', 'linearGradient', 'stop']);
const SAFE_ATTRS = new Set(['class', 'colspan', 'rowspan', 'href', 'title', 'data-ai', 'data-k', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'transform', 'text-anchor', 'dominant-baseline', 'font-size', 'font-weight', 'offset', 'stop-color', 'id', 'xmlns', 'role', 'aria-label', 'preserveAspectRatio']);
const DROP_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'BASE', 'foreignObject', 'use', 'image', 'animate', 'set', 'animateTransform', 'IMG', 'VIDEO', 'AUDIO', 'SOURCE']);
function sanitizeHTML(html) {
  if (!html || typeof html !== 'string') return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const clean = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 8) return n.remove();                                  // komentarze
    if (n.nodeType !== 1) return;
    const tag = n.namespaceURI === 'http://www.w3.org/2000/svg' ? n.localName : n.tagName;
    if (DROP_WITH_CONTENT.has(tag) || DROP_WITH_CONTENT.has(n.tagName)) return n.remove();
    if (!SAFE_TAGS.has(tag)) { clean(n); n.replaceWith(...n.childNodes); return; } // nieznany znacznik: zostaw treść
    [...n.attributes].forEach(a => {
      const name = a.name, v = a.value.trim();
      if (!SAFE_ATTRS.has(name)) return n.removeAttribute(name);
      if (name === 'href' && !/^(https?:|mailto:|#)/i.test(v)) return n.removeAttribute(name);
      if (/url\s*\(|javascript:/i.test(v)) n.removeAttribute(name);
    });
    if (n.tagName === 'A') { n.setAttribute('rel', 'noopener noreferrer'); n.setAttribute('target', '_blank'); }
    clean(n);
  });
  clean(doc.body);
  return doc.body.innerHTML;
}
function sanitizeDb(d) {
  (d.publications || []).forEach(p => { if (p.sections && typeof p.sections === 'object') for (const k of Object.keys(p.sections)) p.sections[k] = sanitizeHTML(String(p.sections[k] ?? '')); });
  return d;
}
const textOfHtml = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body.textContent;
const emptySections = type => Object.fromEntries(DOC_TYPES[type].sections.map(([k]) => [k, '']));
/* HTML sekcji → proste bloki dla eksportu DOCX (tylko tekst i tabele, bez HTML) */
function htmlToBlocks(html) {
  const root = new DOMParser().parseFromString(`<body>${sanitizeHTML(html)}</body>`, 'text/html').body;
  const out = [];
  const runsOf = (node, f = {}) => {
    const runs = [];
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' '); if (t) runs.push({ text: t, ...f }); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (tag === 'BR') { runs.push({ text: '\n', ...f }); return; }
      if (/^(UL|OL|TABLE|FIGURE|SVG)$/.test(tag) || n.classList.contains('ai-ok')) return;
      runs.push(...runsOf(n, { ...f, b: f.b || /^(B|STRONG)$/.test(tag), i: f.i || /^(I|EM)$/.test(tag), u: f.u || tag === 'U', sup: f.sup || tag === 'SUP', sub: f.sub || tag === 'SUB' }));
    });
    return runs;
  };
  const trim = runs => { if (runs[0]) runs[0].text = runs[0].text.replace(/^\s+/, ''); if (runs.at(-1)) runs.at(-1).text = runs.at(-1).text.replace(/\s+$/, ''); return runs.filter(r => r.text); };
  const walk = parent => parent.childNodes.forEach(n => {
    if (n.nodeType === 3) { if (n.textContent.trim()) out.push({ type: 'p', runs: [{ text: n.textContent.trim() }] }); return; }
    if (n.nodeType !== 1 || n.classList.contains('ai-ok')) return;
    const tag = n.tagName;
    if (/^H[1-6]$/.test(tag)) out.push({ type: 'h', level: tag === 'H4' || tag === 'H5' || tag === 'H6' ? 3 : 2, text: n.textContent.trim() });
    else if (tag === 'UL' || tag === 'OL') [...n.children].filter(li => li.tagName === 'LI').forEach((li, i) => out.push({ type: 'li', ordered: tag === 'OL', n: i + 1, runs: trim(runsOf(li)), ai: n.classList.contains('ai-text') }));
    else if (tag === 'TABLE') out.push({ type: 'table', header: !!n.tHead || !!n.querySelector('th'), rows: [...n.rows].map(r => [...r.cells].map(c => c.textContent.trim())) });
    else if (tag === 'FIGURE') { const t = n.querySelector('table'); if (t) out.push({ type: 'table', header: true, rows: [...t.rows].map(r => [...r.cells].map(c => c.textContent.trim())) }); out.push({ type: 'caption', text: n.querySelector('figcaption')?.textContent.trim() || 'Rycina – dostępna w eksporcie HTML' }); }
    else if (tag === 'DIV' || tag === 'SECTION' || tag === 'BLOCKQUOTE') walk(n);
    else { const runs = trim(runsOf(n)); if (runs.length) out.push({ type: 'p', runs, ai: n.classList.contains('ai-text') }); }
  });
  walk(root);
  return out;
}
const normPub = p => { p.sections ||= {}; p.docType = docTypeOf(p); secsOf(p).forEach(([k]) => { if (typeof p.sections[k] !== 'string') p.sections[k] = ''; }); return p; };
const textOf = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('figure,table').forEach(x => x.remove()); return d.textContent.trim(); };
const wordsOf = html => textOf(html).split(/\s+/).filter(Boolean).length;
const pubProgress = p => normPub(p) && secsOf(p).filter(([k]) => wordsOf(p.sections[k]) >= 15 || /<figure/.test(p.sections[k])).length;
function pubModal(pid = '', type = 'protocol') {
  if (!db.projects.length) return toast('Najpierw utwórz projekt', true);
  modal({ title: 'Nowy dokument', submit: 'Utwórz dokument',
    body: `<div class="field"><label>Rodzaj dokumentu</label><select class="input" name="docType">${Object.entries(DOC_TYPES).map(([k, t]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></div>
      <div class="field"><label>Projekt</label><select class="input" name="projectId">${projectOptions(pid)}</select></div>
      <div class="field"><label>Tytuł roboczy</label><input class="input" name="title" placeholder="Zostaw puste – aplikacja nada tytuł z rodzaju i projektu"></div>
      <div class="grid2"><div class="field"><label>Autorzy</label><input class="input" name="authors" value="${esc(db.user.name)}"></div><div class="field"><label>Czasopismo / instytucja</label><input class="input" name="journal" placeholder="np. Komisja Bioetyczna UM"></div></div>
      <label class="check"><input type="checkbox" name="fill" checked> Wypełnij danymi z projektu (pytanie, typ badania, zmienne, próba, plan analizy, harmonogram)</label>
      <label class="check mt"><input type="checkbox" name="agent"> ${icon('wand')} Po utworzeniu uruchom agenta (AI) do uzupełnienia reszty</label>`,
    onSubmit: d => {
      const p = project(d.projectId), t = DOC_TYPES[d.docType] ? d.docType : 'protocol';
      const np = { id: uid('pub'), projectId: p.id, docType: t, title: d.title.trim() || `${DOC_TYPES[t].label.replace(/ \(.*\)$/, '')}: ${p.name}`, authors: d.authors, journal: d.journal, status: 'Szkic', created: nowIso(), updated: nowIso(), sections: emptySections(t) };
      if (d.fill === 'on' && typeof fillFromProject === 'function') fillFromProject(np, p);
      db.publications.unshift(np); touch(p.id); audit(`Utworzono dokument (${DOC_TYPES[t].label})`, np.title); save();
      if (d.agent === 'on') state.autoAgent = np.id; location.hash = '#/publikacje/' + np.id;
    } });
}
function vPublications() {
  view(`<div class="page-head"><div><h1>Dokumenty</h1><p>Protokoły, wnioski do komisji bioetycznej, plany prac dyplomowych, wnioski grantowe i artykuły.</p></div><div class="actions"><button class="btn btn-primary" id="np">${icon('plus')} Nowy dokument</button></div></div>
  <div class="cols-3">${db.publications.map(p => { const pr = pubProgress(p); return `<a class="card pub-card" href="#/publikacje/${p.id}" style="color:inherit"><div class="row" style="justify-content:space-between">${pubBadge(p.status)}<span class="hint">${fmtDate(p.updated)}</span></div><span class="badge b-blue" style="align-self:flex-start">${esc(docLabel(p))}</span><h3>${esc(p.title)}</h3><div class="meta"><span>${icon('folder')}${esc(project(p.projectId)?.name || '—')}</span></div><div><div class="row" style="justify-content:space-between;font-size:12px;margin-bottom:6px"><span class="muted">Sekcje: ${pr}/${secsOf(p).length}</span><span class="muted">${secsOf(p).reduce((s, [k]) => s + wordsOf(p.sections[k]), 0)} słów</span></div><div class="progress"><i style="width:${pr / secsOf(p).length * 100}%"></i></div></div></a>`; }).join('') || `<div class="card empty" style="grid-column:1/-1">${icon('doc')}<div>Brak publikacji.</div></div>`}</div>`);
  $('#np').onclick = () => pubModal();
}
/* Odnośniki [1], [2,3], [4–6] w tekście muszą mieć pozycję w piśmiennictwie, a każda pozycja – odnośnik. */
function citationCheck(p) {
  const cited = new Set();
  secsOf(p).filter(([k]) => k !== 'bibliografia').forEach(([k]) => {
    for (const m of textOf(p.sections[k] || '').matchAll(/\[(\d+(?:\s*[,;–-]\s*\d+)*)\]/g)) {
      m[1].split(/[,;]/).forEach(part => { const [a, b] = part.split(/[–-]/).map(x => parseInt(x, 10)); if (b && b >= a && b - a < 50) for (let i = a; i <= b; i++) cited.add(i); else if (a) cited.add(a); });
    }
  });
  const entries = refParas(p).ps.length;
  const missing = [...cited].filter(n => n > entries || n < 1).sort((a, b) => a - b);
  const uncited = Array.from({ length: entries }, (_, i) => i + 1).filter(n => !cited.has(n));
  return { cited: cited.size, entries, missing, uncited, ok: !missing.length && !uncited.length };
}
function pubChecks(p) {
  return [
      ['Tytuł zawiera min. 6 słów', p.title.split(/\s+/).length >= 6],
      ['Podano autorów', !!p.authors.trim()],
      ...secsOf(p).map(([k, l]) => [`Sekcja „${l}” uzupełniona`, wordsOf(p.sections[k]) >= 15 || /<figure/.test(p.sections[k])]),
      ...(docTypeOf(p) === 'article' ? [
        ['Wyniki zawierają rycinę lub tabelę', /<figure|<table/.test(p.sections.wyniki || '')],
        ['Informacja o zgodzie bioetycznej', /bioetyczn/i.test(textOf(p.sections.metody)) && !/\[Uzupełnij/.test(p.sections.metody || '')],
      ] : [['Uzupełniono wszystkie znaczniki [Uzupełnij: …]', !secsOf(p).some(([k]) => /\[Uzupełnij/.test(p.sections[k] || ''))]]),
      ['Brak danych identyfikujących', !secsOf(p).some(([k]) => hasIdentifiers(textOf(p.sections[k])))],
      ['Odnośniki [n] zgodne z piśmiennictwem', (() => { const c = citationCheck(p); return c.entries > 0 && c.ok; })()],
      ['Piśmiennictwo zweryfikowane (PubMed/DOI)', (() => { const r = refStats(p); return r.n > 0 && r.ok === r.n; })()],
      ['Fragmenty AI sprawdzone', !secsOf(p).some(([k]) => /class="ai-text"/.test(p.sections[k]))],
  ];
}
function vEditor(id) {
  const p = id === 'first' ? db.publications[0] : db.publications.find(x => x.id === id);
  if (!p) return view(`<div class="empty">Nie znaleziono publikacji. <a href="#/publikacje">Wróć</a></div>`);
  normPub(p);
  $('#crumbs').innerHTML = `<a href="#/start">Start</a>${icon('chevRight')}<a href="#/publikacje">Publikacje</a>${icon('chevRight')}<b>${esc(p.title)}</b>`;
  const proj = project(p.projectId), ans = db.analyses.filter(a => a.projectId === p.projectId);
  view(`<div class="page-head" style="margin-bottom:16px"><div class="row" style="gap:10px">${pubBadge(p.status)}<span class="badge b-blue">${esc(docLabel(p))}</span><span class="saved" id="saved">${icon('check')} Zapisano w przeglądarce</span></div>
    <div class="actions">${typeof fillFromProject === 'function' && proj ? `<button class="btn btn-outline" id="fillProj">${icon('sparkle')} Wypełnij z projektu</button>` : ''}<button class="btn btn-primary" id="exDocx">${icon('download')} DOCX</button><button class="btn btn-ghost" id="exMd">${icon('download')} Markdown</button><button class="btn btn-ghost" id="exHtml">${icon('download')} HTML</button><button class="btn btn-outline" id="toEventor" title="Otwiera formularz w module Badania i Publikacje">${icon('arrowRight')} Dodaj do Eventora</button><button class="btn btn-outline" id="print">${icon('file')} Drukuj / PDF</button><button class="btn btn-ghost" id="delp" style="color:var(--red)">${icon('trash')}</button></div></div>
  <div class="editor">
    <div class="card sec-nav-wrap" style="position:sticky;top:86px"><div class="card-b sec-nav" style="padding:10px">${secsOf(p).map(([k, l]) => `<a href="#sec-${k}" data-sec="${k}">${l}<span class="st" data-st="${k}"></span></a>`).join('')}</div></div>
    <div class="card">
      <div class="fmt"><button data-cmd="bold" title="Pogrubienie">${icon('bold')}</button><button data-cmd="italic" title="Kursywa">${icon('italic')}</button><button data-cmd="insertUnorderedList" title="Lista">${icon('list')}</button><button data-cmd="formatBlock" data-arg="h3" title="Nagłówek">${icon('heading')}</button><span class="sep"></span><button data-cmd="removeFormat">Wyczyść</button><span style="margin-left:auto" class="hint" id="wc"></span></div>
      <div class="doc">
        <textarea class="doc-title" id="title" rows="1" aria-label="Tytuł">${esc(p.title)}</textarea>
        <input class="doc-authors" id="authors" value="${esc(p.authors)}" placeholder="Autorzy" aria-label="Autorzy">
        ${secsOf(p).map(([k, l], i) => `<section id="sec-${k}" style="margin-bottom:26px"><h2>${i + 1}. ${l} <small data-w="${k}"></small></h2><div class="rte" contenteditable="true" data-k="${k}" data-ph="Zacznij pisać sekcję „${l}”…">${p.sections[k] || ''}</div></section>`).join('')}
      </div>
    </div>
    <div class="side-panel">
      <div class="card"><div class="card-h"><h3>Szczegóły</h3></div><div class="card-b">
        <div class="field"><label>Status</label><select class="input" id="status">${['Szkic', 'Recenzja wewnętrzna', 'Wysłana', 'Opublikowana'].map(s => `<option ${p.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label>Czasopismo</label><input class="input" id="journal" value="${esc(p.journal || '')}"></div>
        <dl class="kv"><dt>Projekt</dt><dd><a href="#/projekty/${proj?.id}">${esc(proj?.name || '—')}</a></dd><dt>Przypadki</dt><dd>${proj ? casesOf(proj.id).length : 0}</dd></dl></div></div>
      <div class="card"><div class="card-h"><h3>Lista kontrolna</h3><span class="badge b-blue" id="score"></span></div><div class="card-b"><ul class="check-list" id="checks"></ul></div></div>
      <div class="card ai-card"><div class="card-h"><h3>${icon('wand')} Asystent AI</h3><span class="badge b-purple" id="aiCount"></span></div><div class="card-b" style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-ai" id="agentBtn">${icon('wand')} Agent: uzupełnij dokument</button>
        ${FEATURES.patientData && docTypeOf(p) === 'article' ? `<button class="btn btn-outline" id="aiRes" ${ans.length ? '' : 'disabled'}>${icon('wand')} Opisz wyniki analiz</button>
        <button class="btn btn-outline" id="aiDisc" ${ans.length ? '' : 'disabled'}>${icon('sparkle')} Zaproponuj „Dyskusję”</button>` : ''}
        <button class="btn btn-outline" id="aiReview">${icon('clipboard')} Recenzja jak Reviewer #2</button>
        <button class="btn btn-ghost btn-sm" id="aiVerify">${icon('check')} Oznacz fragmenty AI jako sprawdzone</button>
        <p class="hint" style="margin:0">Agent korzysta z projektu (pytanie, zmienne, próba, plan) i biblioteki źródeł. Danych pacjentów nie widzi – stan projektu zobaczysz przed startem.</p></div></div>
      <div class="card"><div class="card-h"><h3>${icon('book2')} Literatura · PubMed</h3><span class="badge b-gray" id="refBadge"></span></div><div class="card-b">
        <div id="pmSearch"></div>
        <button class="btn btn-ghost btn-sm" id="refVerify" style="margin-top:8px">${icon('shieldCheck')} Sprawdź piśmiennictwo</button>
      </div></div>
      <div class="card"><div class="card-h"><h3>Wyniki analiz</h3><a href="#/analizy" class="btn btn-ghost btn-sm">${icon('plus')}</a></div><div class="quick">${ans.map(a => `<a href="#" data-insa="${a.id}"><span class="stat-ico ic-purple">${icon('chart')}</span><div><b>${esc(a.title)}</b><span>Wstaw do „Wyniki” · n = ${a.n}</span></div>${icon('plus', 'chev')}</a>`).join('') || '<div class="empty" style="padding:20px">Brak analiz dla tego projektu</div>'}</div></div>
    </div>
  </div>`);

  let timer;
  const refresh = () => {
    let total = 0;
    secsOf(p).forEach(([k]) => { const w = wordsOf(p.sections[k]); total += w; $(`[data-w="${k}"]`).textContent = w ? w + ' słów' : ''; $(`[data-st="${k}"]`).classList.toggle('ok', w >= 15 || /<figure/.test(p.sections[k])); });
    $('#wc').textContent = total + ' słów';
    const checks = pubChecks(p);
    const ok = checks.filter(c => c[1]).length;
    $('#score').textContent = `${ok}/${checks.length}`;
    const nAi = secsOf(p).reduce((c, [k]) => c + (p.sections[k].match(/class="ai-text"/g) || []).length, 0);
    $('#aiCount').textContent = nAi ? `${nAi} do sprawdzenia` : 'gotowy';
    const rs = refStats(p); $('#refBadge').textContent = rs.n ? `${rs.ok}/${rs.n} zweryfikowanych` : 'brak pozycji'; $('#refBadge').className = 'badge ' + (rs.n && rs.ok === rs.n ? 'b-green' : rs.bad ? 'b-red' : 'b-gray');
    $('#checks').innerHTML = checks.map(([t, v]) => `<li>${icon(v ? 'checkCircle' : 'alert', v ? 'ok' : 'no')}<span class="${v ? '' : 'muted'}">${t}</span></li>`).join('');
  };
  const persist = () => {
    $('#saved').innerHTML = icon('edit') + ' Zapisywanie…';
    clearTimeout(timer);
    timer = setTimeout(() => { p.updated = nowIso(); save(); $('#saved').innerHTML = icon('check') + ' Zapisano w przeglądarce ' + new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); }, 500);
    refresh();
  };
  $$('.rte').forEach(el => el.addEventListener('input', () => { p.sections[el.dataset.k] = el.innerHTML; persist(); }));
  $$('.rte').forEach(el => el.addEventListener('focus', () => { $$('.sec-nav a').forEach(a => a.classList.toggle('active', a.dataset.sec === el.dataset.k)); }));
  $$('.rte').forEach(el => el.addEventListener('paste', e => { e.preventDefault(); const t = maskText(e.clipboardData.getData('text/plain')); if (t !== e.clipboardData.getData('text/plain')) toast('Zamaskowano dane identyfikujące we wklejonym tekście', true); document.execCommand('insertText', false, t); }));
  const fit = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
  fit($('#title'));
  $('#title').addEventListener('fit', e => fit(e.target));
  $('#title').oninput = e => { p.title = e.target.value.replace(/\n/g, ' '); fit(e.target); persist(); };
  $('#authors').oninput = e => { p.authors = e.target.value; persist(); };
  $('#journal').oninput = e => { p.journal = e.target.value; persist(); };
  $('#status').onchange = e => { p.status = e.target.value; audit('Zmieniono status publikacji na „' + p.status + '”', p.title); persist(); };
  $$('[data-cmd]').forEach(b => b.onmousedown = e => { e.preventDefault(); document.execCommand(b.dataset.cmd, false, b.dataset.arg || null); const el = document.activeElement.closest?.('.rte'); if (el) { p.sections[el.dataset.k] = el.innerHTML; persist(); } });
  $$('.sec-nav a').forEach(a => a.onclick = e => { e.preventDefault(); $('#sec-' + a.dataset.sec).scrollIntoView({ behavior: 'smooth', block: 'start' }); $(`.rte[data-k="${a.dataset.sec}"]`).focus(); });
  $$('[data-insa]').forEach(b => b.onclick = e => { e.preventDefault(); const a = db.analyses.find(x => x.id === b.dataset.insa); const n = (p.sections.wyniki.match(/<figure/g) || []).length + 1; p.sections.wyniki += analysisFigureHTML(a, n); $('.rte[data-k="wyniki"]').innerHTML = p.sections.wyniki; audit('Wstawiono wynik analizy do publikacji', p.title); persist(); toast('Wstawiono rycinę ' + n); $('#sec-wyniki').scrollIntoView({ behavior: 'smooth' }); });
  const fullHTML = () => `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(p.title)}</title><style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7;color:#111}h1{font-size:26px;line-height:1.3}h2{font-size:19px;margin-top:32px}.a{color:#555}figure{margin:20px 0;border:1px solid #ddd;padding:12px;border-radius:8px}svg{max-width:100%;height:auto;color:#222}figcaption{font-size:13px;color:#444}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #ccc;padding:5px 8px;text-align:left}.ai-text,.ai-ok{border-left:3px solid #7a3be6;padding-left:10px}</style></head><body><h1>${esc(p.title)}</h1><p class="a">${esc(p.authors)}${p.journal ? ' · ' + esc(p.journal) : ''}</p>${secsOf(p).map(([k, l], i) => `<h2>${i + 1}. ${l}</h2>${p.sections[k] || '<p><i>[sekcja do uzupełnienia]</i></p>'}`).join('')}<hr>${secsOf(p).some(([k]) => /class="ai-(text|ok)"/.test(p.sections[k])) ? '<p style="font-size:12px;color:#777">Fragmenty oznaczone fioletową linią przygotowano z pomocą narzędzia AI i zweryfikowano przez autorów.</p>' : ''}<p style="font-size:12px;color:#777">Wygenerowano lokalnie w Publication Workspace · ${new Date().toLocaleString('pl-PL')}</p></body></html>`;
  const slug = p.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  $('#exDocx').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const body = { title: p.title, subtitle: docLabel(p) + (proj ? ' · ' + proj.name : ''), authors: p.authors || '', sections: secsOf(p).map(([k, l]) => ({ heading: l, blocks: htmlToBlocks(p.sections[k]) })) };
      const r = await apiFetch('/api/export/docx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Nie udało się utworzyć pliku DOCX. Spróbuj ponownie za chwilę.');
      download(slug + '.docx', await r.blob()); audit('Wyeksportowano dokument (DOCX)', p.title); save(); toast('Pobrano plik DOCX');
    } catch (err) { toast(err.message, true); } finally { b.disabled = false; }
  };
  $('#exHtml').onclick = () => { download(slug + '.html', fullHTML(), 'text/html'); audit('Wyeksportowano publikację (HTML)', p.title); save(); };
  $('#exMd').onclick = () => {
    const md = `# ${p.title}\n\n_${p.authors}_\n\n` + secsOf(p).map(([k, l], i) => { const d = document.createElement('div'); d.innerHTML = p.sections[k]; d.querySelectorAll('figure').forEach(f => f.replaceWith('\n\n> ' + (f.querySelector('figcaption')?.textContent || 'Rycina') + '\n\n')); d.querySelectorAll('table').forEach(t => { const rows = [...t.rows].map(r => '| ' + [...r.cells].map(c => c.textContent).join(' | ') + ' |'); if (rows.length) rows.splice(1, 0, '|' + ' --- |'.repeat(t.rows[0].cells.length)); t.replaceWith('\n\n' + rows.join('\n') + '\n\n'); }); d.querySelectorAll('p,li,h3').forEach(x => x.append('\n\n')); return `## ${i + 1}. ${l}\n\n${d.textContent.trim()}\n`; }).join('\n');
    download(slug + '.md', md, 'text/markdown'); audit('Wyeksportowano publikację (Markdown)', p.title); save();
  };
  $('#toEventor').onclick = () => { save(); HOST?.addPublication({ title: p.title, authors: p.authors || '', journal: p.journal || '' }); };
  $('#print').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('Zezwól na wyskakujące okna, aby drukować', true); w.document.write(fullHTML()); w.document.close(); setTimeout(() => w.print(), 300); };
  $('#delp').onclick = () => modal({ title: 'Usunąć publikację?', submit: 'Usuń', danger: true, body: `<p style="margin-top:0">„${esc(p.title)}” zostanie trwale usunięta z tego urządzenia.</p>`, onSubmit: () => { db.publications = db.publications.filter(x => x.id !== p.id); audit('Usunięto publikację', p.title); save(); location.hash = '#/publikacje'; } });
  const latest = [...ans].sort((x, y) => y.created.localeCompare(x.created)).slice(0, 4);
  const addTo = (k, html) => { p.sections[k] += html; $(`.rte[data-k="${k}"]`).innerHTML = p.sections[k]; audit('Wstawiono tekst AI do publikacji (do weryfikacji)', p.title); persist(); $('#sec-' + k).scrollIntoView({ behavior: 'smooth' }); toast('Wstawiono – fragment oznaczony do weryfikacji'); };
  $('#agentBtn').onclick = () => agentStart(p);
  $('#fillProj')?.addEventListener('click', () => {
    const n = fillFromProject(p, proj);
    if (!n) return toast('Wszystkie sekcje mają już treść – nic nie nadpisano');
    p.updated = nowIso(); audit(`Wypełniono ${n} sekcji danymi z projektu`, p.title); save(); toast(`Wypełniono ${n} ${plural(n, 'sekcję', 'sekcje', 'sekcji')} danymi z projektu`); route();
  });
  $('#aiReview').onclick = () => aiReview(p);
  const pm = sciSearchUI($('#pmSearch'), { placeholder: 'np. Ki-67 colorectal prognosis', value: '', run: q => sciPubmed(q, 8), empty: 'Brak wyników w PubMed.',
    render: i => `<li class="sci-item"><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(i.title)}</b></a><div class="meta"><span>${esc(i.journal)} ${esc(i.year)}</span><span>PMID ${esc(i.pmid)}</span></div><button class="btn btn-ghost btn-sm" data-addref="${esc(i.pmid)}">${icon('plus')} Dodaj do piśmiennictwa</button></li>` });
  let pmItems = [];
  $('#pmSearch').addEventListener('results', e => { pmItems = e.detail.items; });
  pm.list.addEventListener('click', e => {
    const b = e.target.closest('[data-addref]'); if (!b) return;
    const it = pmItems.find(x => x.pmid === b.dataset.addref); const n = addReference(p, it);
    $('.rte[data-k="bibliografia"]').innerHTML = p.sections.bibliografia; refresh();
    navigator.clipboard?.writeText(`[${n}]`).catch(() => { });
    b.outerHTML = `<span class="badge b-green">${icon('check')} Pozycja [${n}] – odnośnik skopiowany</span>`;
  });
  $('#refVerify').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin spin-p"></span> Sprawdzam w PubMed i Crossref…';
    try { const r = await verifyRefs(p); $('.rte[data-k="bibliografia"]').innerHTML = p.sections.bibliografia; refresh(); toast(r.n ? `Potwierdzone: ${r.ok}/${r.n}` + (r.bad ? ` · błędne: ${r.bad}` : '') + (r.unknown ? ` · bez PMID/DOI: ${r.unknown}` : '') : 'Sekcja Piśmiennictwo jest pusta', !!(r.bad || r.unknown)); }
    catch (err) { toast(err.message, true); }
    b.disabled = false; b.innerHTML = `${icon('shieldCheck')} Sprawdź piśmiennictwo`;
  };
  window._edRefresh = refresh;
  if (state.autoAgent === p.id) { state.autoAgent = null; setTimeout(() => agentStart(p), 450); }
  if ($('#aiRes')) $('#aiRes').onclick = () => aiRun('results', aiPayload(latest, { projectTitle: p.title, figure: (p.sections.wyniki.match(/<figure/g) || []).length || 1 }), { title: 'Opisz wyniki z AI', insertLabel: 'Wstaw do „Wyniki”', onInsert: html => addTo('wyniki', html) });
  if ($('#aiDisc')) $('#aiDisc').onclick = () => aiRun('discussion', aiPayload(latest, { projectTitle: p.title }), { title: 'Zaproponuj „Dyskusję” z AI', insertLabel: 'Wstaw do „Dyskusja”', onInsert: html => addTo('dyskusja', html) });
  $('#aiVerify').onclick = () => { let n = 0; secsOf(p).forEach(([k]) => { p.sections[k] = p.sections[k].replace(/class="ai-text"/g, () => (n++, 'class="ai-ok"')); $(`.rte[data-k="${k}"]`).innerHTML = p.sections[k]; }); if (!n) return toast('Brak fragmentów AI do oznaczenia'); audit(`Oznaczono ${n} fragmentów AI jako sprawdzone`, p.title); persist(); toast(`Oznaczono ${n} ${plural(n, 'fragment', 'fragmenty', 'fragmentów')} jako sprawdzone`); };
  refresh();
}

/* ================= Widok: Zbiory danych ================= */
function vDatasets() {
  view(`<div class="page-head"><div><h1>Zbiory danych</h1><p>Rejestr zaimportowanych plików wraz z raportem anonimizacji.</p></div><div class="actions"><button class="btn btn-primary" id="imp">${icon('upload')} Importuj CSV</button></div></div>
  <div class="card"><div class="table-wrap">${db.datasets.length ? `<table class="t"><thead><tr><th>Plik</th><th>Projekt</th><th>Rekordy</th><th>Źródło</th><th>Anonimizacja</th><th>Data importu</th></tr></thead><tbody>
    ${db.datasets.map(d => `<tr><td><span class="name">${icon('db')}${esc(d.name)}</span></td><td class="muted">${esc(project(d.projectId)?.name || '—')}</td><td class="num">${d.rows}</td><td>${esc(d.source)}</td><td><div class="tag-list">${d.removed.length ? `<span class="badge b-amber" title="${esc(d.removed.join(', '))}">Usunięto kolumny: ${d.removed.length}</span>` : ''}${d.masked ? `<span class="badge b-purple">Zamaskowano: ${d.masked}</span>` : ''}<span class="badge b-green">${icon('check')} Zanonimizowany</span></div></td><td class="muted">${fmtDate(d.at)}</td></tr>`).join('')}
  </tbody></table>` : `<div class="empty">${icon('db')}<div>Brak zaimportowanych zbiorów.</div></div>`}</div></div>`);
  $('#imp').onclick = importModal;
}

/* ================= Widok: Protokoły ================= */
function vProtocols() {
  view(`<div class="page-head"><div><h1>Protokoły</h1><p>Protokoły badawcze i listy kontrolne procedur.</p></div><div class="actions"><button class="btn btn-primary" id="npr">${icon('plus')} Nowy protokół</button></div></div>
  <div class="cols-3">${db.protocols.map(pr => { const done = pr.items.filter(i => i.done).length; return `<div class="card proto"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3>${esc(pr.name)}</h3><div class="hint">${esc(project(pr.projectId)?.name || '—')} · wersja ${esc(pr.version)}</div></div><button class="btn btn-ghost btn-icon btn-sm" data-delpr="${pr.id}">${icon('trash')}</button></div>
    <div class="row mt" style="gap:10px"><div class="progress" style="flex:1"><i style="width:${pr.items.length ? done / pr.items.length * 100 : 0}%;background:${done === pr.items.length ? 'var(--green)' : 'var(--primary)'}"></i></div><span class="hint">${done}/${pr.items.length}</span></div>
    <ul>${pr.items.map(i => `<li class="${i.done ? 'done' : ''}"><label><input type="checkbox" data-pr="${pr.id}" data-item="${i.id}" ${i.done ? 'checked' : ''}><span>${esc(i.text)}</span></label></li>`).join('')}</ul></div>`; }).join('') || `<div class="card empty" style="grid-column:1/-1">${icon('book')}<div>Brak protokołów.</div></div>`}</div>`);
  $$('[data-item]').forEach(cb => cb.onchange = () => { const pr = db.protocols.find(x => x.id === cb.dataset.pr), it = pr.items.find(i => i.id === cb.dataset.item); it.done = cb.checked; pr.updated = nowIso(); audit((cb.checked ? 'Odhaczono' : 'Cofnięto') + ' punkt protokołu: ' + it.text, pr.name); save(); route(); });
  $$('[data-delpr]').forEach(b => b.onclick = () => { const pr = db.protocols.find(x => x.id === b.dataset.delpr); modal({ title: 'Usunąć protokół?', submit: 'Usuń', danger: true, body: `<p style="margin-top:0">${esc(pr.name)}</p>`, onSubmit: () => { db.protocols = db.protocols.filter(x => x.id !== pr.id); audit('Usunięto protokół', pr.name); save(); route(); } }); });
  $('#npr').onclick = () => { if (!db.projects.length) return toast('Najpierw utwórz projekt', true); modal({ title: 'Nowy protokół', submit: 'Utwórz',
    body: `<div class="field"><label>Nazwa</label><input class="input" name="name" required></div><div class="grid2"><div class="field"><label>Projekt</label><select class="input" name="projectId">${projectOptions()}</select></div><div class="field"><label>Wersja</label><input class="input" name="version" value="1.0"></div></div>
      <div class="field"><label>Punkty kontrolne (jeden w wierszu)</label><textarea class="input" name="items" rows="5">Zgoda komisji bioetycznej\nKryteria włączenia i wyłączenia\nPlan analizy statystycznej\nProcedura anonimizacji</textarea></div>`,
    onSubmit: d => { if (!d.name.trim()) return false; db.protocols.unshift({ id: uid('pr'), name: d.name.trim(), projectId: d.projectId, version: d.version, updated: nowIso(), items: d.items.split('\n').map(t => t.trim()).filter(Boolean).map(t => ({ id: uid('i'), text: t, done: false })) }); audit('Utworzono protokół', d.name); save(); route(); } }); };
}

/* ================= Widok: Zgodność ================= */
function runChecks() {
  const idCases = db.cases.filter(c => hasIdentifiers(c.code) || hasIdentifiers(c.notes) || hasIdentifiers(c.diagnosis));
  // Przeglądy systematyczne i scoping nie wymagają zgody komisji bioetycznej (analiza opublikowanych badań)
  const noEthics = db.projects.filter(p => !p.ethics && p.status !== 'Zakończony' && !['sys_review', 'scoping'].includes(p.design?.studyType));
  const lastBackup = db.settings.lastBackup ? (Date.now() - new Date(db.settings.lastBackup)) / 864e5 : Infinity;
  const pubIds = db.publications.filter(p => secsOf(p).some(([k]) => hasIdentifiers(textOf(p.sections[k]))));
  const ext = performance.getEntriesByType('resource').filter(r => !r.name.startsWith(location.origin));
  return [
    { k: 'local', t: 'Przetwarzanie lokalne', d: 'Projekty zapisywane wyłącznie na tym urządzeniu, w postaci zaszyfrowanej.', ok: true, info: 'localStorage (szyfrogram)' },
    { k: 'net', t: 'Dane pacjentów nie opuszczają urządzenia', d: ext.length ? `Wykryto ${ext.length} żądań do zewnętrznych hostów.` : 'Rekordy pacjentów są przetwarzane wyłącznie lokalnie.', ok: ext.length === 0 },
    { k: 'ai', t: 'Asystent AI – tylko dane zbiorcze', d: db.settings.ai.enabled ? `Włączony. Wysłano ${db.settings.ai.sent} zapytań, każde po podglądzie i bez rekordów pacjentów.` : 'Wyłączony – żadne dane nie są wysyłane do AI.', ok: true },
    { k: 'anon', t: 'Anonimizacja przypadków', d: idCases.length ? `${idCases.length} przypadków zawiera możliwe dane identyfikujące.` : `Przeskanowano ${db.cases.length} przypadków – brak PESEL, e-maili i telefonów.`, ok: idCases.length === 0, fix: idCases.length ? 'mask' : null },
    { k: 'pub', t: 'Manuskrypty bez danych osobowych', d: pubIds.length ? `${pubIds.length} publikacji zawiera możliwe identyfikatory.` : 'Treść publikacji nie zawiera identyfikatorów bezpośrednich.', ok: pubIds.length === 0 },
    { k: 'ethics', t: 'Zgody komisji bioetycznej', d: noEthics.length ? `Przed zbieraniem danych potrzebna zgoda: ${noEthics.map(p => p.name).join(', ')}.` : 'Wszystkie aktywne projekty wymagające zgody ją mają.', ok: noEthics.length === 0, warn: true },
    { k: 'backup', t: 'Kopia zapasowa (≤ 7 dni)', d: Number.isFinite(lastBackup) ? `Ostatnia kopia: ${fmtDate(db.settings.lastBackup)}.` : 'Nie wykonano jeszcze kopii zapasowej.', ok: lastBackup <= 7, warn: true, fix: 'backup' },
    { k: 'auth', t: 'Szyfrowany zapis', d: vaultKey ? 'Dane zaszyfrowane AES-GCM-256 kluczem tej przeglądarki, osobnym dla każdego konta Eventora.' : 'Dane nie są zaszyfrowane.', ok: !!vaultKey },
    { k: 'audit', t: 'Rejestr audytu aktywny', d: `${db.audit.length} zdarzeń w dzienniku.`, ok: true },
  ];
}
function vCompliance() {
  const checks = runChecks(), ok = checks.filter(c => c.ok).length, pct = Math.round(ok / checks.length * 100);
  view(`<div class="page-head"><div><h1>Centrum testów i zgodności</h1><p>Weryfikacja ochrony danych (RODO), anonimizacji i dobrych praktyk badawczych.</p></div><div class="actions"><button class="btn btn-primary" id="runT">${icon('play')} Uruchom testy</button></div></div>
  <div class="banner-ok"><span class="stat-ico ic-green">${icon('shieldCheck')}</span><div><h3>Projekty są zapisane tylko w tej przeglądarce</h3><p>Na serwer Eventora trafia treść dokumentu przy eksporcie DOCX, definicje zmiennych przy tworzeniu szablonu Excel, frazy wyszukiwania i to, co zatwierdzisz do wysłania do AI. Dane pacjentów nie są wysyłane.</p></div></div>
  <section class="cols">
    <div class="card"><div class="card-h"><h3>Testy zgodności</h3><span class="hint">${ok} z ${checks.length} zaliczonych</span></div>
      ${checks.map(c => `<div class="test-row"><span class="stat-ico ${c.ok ? 'ic-green' : c.warn ? 'ic-amber' : 'ic-red'}" style="width:38px;height:38px">${icon(c.ok ? 'checkCircle' : 'alert')}</span><div><b>${c.t}</b><span>${esc(c.d)}</span></div>${c.fix && !c.ok ? `<button class="btn btn-outline btn-sm" data-fix="${c.fix}" style="margin-left:auto">Napraw</button>` : ''}<span class="badge ${c.ok ? 'b-green' : c.warn ? 'b-amber' : 'b-red'}" ${c.fix && !c.ok ? 'style="margin-left:8px"' : ''}>${c.ok ? 'Zaliczony' : c.warn ? 'Ostrzeżenie' : 'Niezaliczony'}</span></div>`).join('')}
    </div>
    <div>
      <div class="card mb"><div class="card-h"><h3>Podsumowanie zgodności</h3></div><div class="donut-wrap">${donut(pct, 160, pct >= 85 ? 'var(--green)' : pct >= 60 ? 'var(--amber)' : 'var(--red)')}<b>${pct >= 85 ? 'Wysoki poziom zgodności' : pct >= 60 ? 'Wymaga uwagi' : 'Niski poziom zgodności'}</b><span class="hint">RODO · anonimizacja · dobre praktyki</span></div></div>
      <div class="card"><div class="card-h"><h3>Historia testów</h3></div><div class="table-wrap">${db.tests.length ? `<table class="t"><tbody>${db.tests.slice(0, 6).map(t => `<tr><td class="muted">${fmtDate(t.at)}</td><td class="num"><b>${t.pct}%</b></td><td><span class="badge ${t.pct >= 85 ? 'b-green' : 'b-amber'}">${t.ok}/${t.total}</span></td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:20px">Uruchom testy, aby zapisać wynik.</div>'}</div></div>
    </div>
  </section>`);
  $('#runT').onclick = () => { db.tests.unshift({ at: nowIso(), pct, ok, total: checks.length }); audit('Uruchomiono testy zgodności', pct + '%'); save(); toast(`Testy zakończone: ${pct}% zgodności`); route(); };
  $$('[data-fix]').forEach(b => b.onclick = () => {
    if (b.dataset.fix === 'mask') { let n = 0; db.cases.forEach(c => ['code', 'notes', 'diagnosis'].forEach(k => { if (hasIdentifiers(c[k])) { c[k] = maskText(c[k]); n++; } })); audit(`Zamaskowano identyfikatory (${n})`, 'Przypadki'); save(); toast('Zamaskowano ' + n + ' wartości'); route(); }
    if (b.dataset.fix === 'backup') location.hash = '#/ustawienia';
  });
}

/* ================= Widok: Audyt ================= */
function vAudit() {
  view(`<div class="page-head"><div><h1>Dziennik audytu</h1><p>Niezmienialny rejestr operacji wykonywanych w aplikacji.</p></div><div class="actions"><button class="btn btn-outline" id="expA">${icon('download')} Eksport CSV</button></div></div>
  <div class="card"><div class="toolbar"><div class="input-icon">${icon('search')}<input class="input" id="aq" placeholder="Filtruj zdarzenia…"></div><span class="hint" id="acount" style="margin-left:auto"></span></div><div class="table-wrap" id="atable"></div></div>`);
  const draw = () => {
    const q = $('#aq').value.toLowerCase(), l = db.audit.filter(a => !q || (a.action + a.object + a.user).toLowerCase().includes(q));
    $('#acount').textContent = l.length + ' zdarzeń';
    $('#atable').innerHTML = l.length ? `<table class="t"><thead><tr><th>Czas</th><th>Użytkownik</th><th>Operacja</th><th>Obiekt</th></tr></thead><tbody>${l.slice(0, 200).map(a => `<tr><td class="muted" style="white-space:nowrap">${fmtDate(a.at)}</td><td>${esc(a.user)}</td><td><b>${esc(a.action)}</b></td><td class="muted">${esc(a.object)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">Brak zdarzeń</div>`;
  };
  $('#aq').oninput = draw; draw();
  $('#expA').onclick = () => download('audyt.csv', toCSV([['czas', 'uzytkownik', 'operacja', 'obiekt'], ...db.audit.map(a => [a.at, a.user, a.action, a.object])]), 'text/csv');
}

/* ================= Widok: Ustawienia + szyfrowane kopie ================= */
async function deriveKey(pass, salt, iterations = 250000) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function encryptBackup(pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, KDF_ITER);
  const data = new TextEncoder().encode(JSON.stringify({ ...db, user: null }));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  // kodowanie base64 w kawałkach (duże zbiory)
  const bytes = new Uint8Array(ct); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return JSON.stringify({ format: 'pw-encrypted-backup', v: 2, alg: `AES-GCM-256/PBKDF2-SHA256-${KDF_ITER / 1000}k`, iterations: KDF_ITER, salt: b64(salt), iv: b64(iv), data: btoa(bin) });
}
async function decryptBackup(obj, pass) {
  const key = await deriveKey(pass, unb64(obj.salt), obj.iterations || 250000);   // kopie v1: 250 000 iteracji
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(obj.iv) }, key, unb64(obj.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
function vSettings() {
  const u = db.user, size = new Blob([localStorage.getItem(VAULT) || '']).size;
  view(`<div class="page-head"><div><h1>Ustawienia</h1><p>Konto, kopie zapasowe i asystent AI.</p></div></div>
  <section class="cols-3" style="grid-template-columns:1fr 1fr">
    <div class="card"><div class="card-h"><h3>Konto</h3></div><div class="card-b">
      <p style="margin-top:0"><b>${esc(u.name)}</b><br><span class="muted">${esc(db.account?.email || '')}</span></p>
      <p class="hint">Konto, motyw i wylogowanie są wspólne z Eventorem. Projekty z tej przestrzeni zapisują się tylko w tej przeglądarce: na innym komputerze przywrócisz je z kopii zapasowej.</p>
    </div></div>
    <div class="card"><div class="card-h"><h3>Kopia zapasowa</h3><span class="hint">${(size / 1024).toFixed(1)} KB danych</span></div><div class="card-b">
      <p class="muted" style="margin-top:0">Kopia jest szyfrowana algorytmem AES-256-GCM z kluczem wyprowadzonym z hasła (PBKDF2, 600 000 iteracji). Plik zapisujesz samodzielnie – nic nie trafia do chmury.</p>
      <p class="hint">Ostatnia kopia: ${db.settings.lastBackup ? fmtDate(db.settings.lastBackup) : 'nigdy'}</p>
      <div class="actions"><button class="btn btn-primary" id="bkEnc">${icon('lock')} Zaszyfrowana kopia</button><button class="btn btn-ghost" id="bkPlain">${icon('download')} Kopia JSON</button><button class="btn btn-outline" id="bkRestore">${icon('upload')} Przywróć</button></div>
    </div></div>
    <div class="card" style="grid-column:1/-1"><div class="card-h"><h3>${icon('wand')} Asystent AI</h3><span class="badge b-gray" id="aiSt">sprawdzam…</span></div><div class="card-b">
      <div class="ai-set">
        <div>
          <label class="check" style="font-weight:600;font-size:14px"><input type="checkbox" id="aiOn" ${db.settings.ai.enabled ? 'checked' : ''}> Włącz asystenta AI</label>
          <p class="muted">Asystent pisze akapity do „Wyników” i „Dyskusji” na podstawie statystyk policzonych lokalnie przez aplikację. Każde wysłanie wymaga Twojego potwierdzenia po podglądzie danych.</p>
          <div class="field" style="max-width:240px"><label>Język tekstów AI</label><select class="input" id="aiLang"><option value="pl">Polski</option><option value="en">Angielski</option></select></div>
          <p class="hint">Wysłane zapytania: <b>${db.settings.ai.sent}</b> · każde zapisane w dzienniku audytu.</p>
        </div>
        <div class="ai-flow">
          <div><b>${icon('monitor')} Zostaje na urządzeniu</b><span>Rekordy pacjentów, kody przypadków, notatki, pliki CSV. Treść manuskryptu – chyba że zlecisz recenzję AI.</span></div>
          <div><b>${icon('wand')} Może trafić do AI</b><span>Tytuł projektu, rodzaj materiału, tabele wyników zbiorczych, liczebność n, opis wyniku; tekst szkicu tylko przy recenzji – zawsze po podglądzie.</span></div>
          <div><b>${icon('book2')} Do PubMed i ClinicalTrials.gov</b><span>Wyłącznie frazy wyszukiwania i identyfikatory publikacji (PMID/DOI) – bez użycia AI.</span></div>
        </div>
      </div>
    </div></div>
    <div class="card" style="grid-column:1/-1"><div class="card-h"><h3>${icon('chart')} Zespół agentów i koszty AI</h3><span class="badge b-gray" id="costBadge">ładowanie…</span></div><div class="card-b" id="costBody"><p class="hint">Dane z lokalnej księgi zużycia serwera (bez treści zapytań).</p></div></div>
    <div class="card" style="border-color:var(--red-50)"><div class="card-h"><h3 style="color:var(--red)">Strefa niebezpieczna</h3></div><div class="card-b">
      <p class="muted" style="margin-top:0">Wczytanie danych przykładowych usuwa wszystkie projekty, przypadki i publikacje z tego urządzenia. Konto w Eventorze pozostaje.</p>
      <button class="btn btn-danger" id="reset">${icon('trash')} Wczytaj dane przykładowe</button>
    </div></div>
  </section>`);
  const stamp = new Date().toISOString().slice(0, 10);
  $('#bkPlain').onclick = () => { download(`publication-workspace-${stamp}.json`, JSON.stringify({ ...db, user: null }, null, 1), 'application/json'); db.settings.lastBackup = nowIso(); audit('Wykonano kopię zapasową (niezaszyfrowaną)'); save(); route(); toast('Pobrano kopię – przechowuj ją bezpiecznie', true); };
  $('#bkEnc').onclick = () => {
    if (!crypto.subtle) return toast('Szyfrowanie wymaga bezpiecznego kontekstu (https)', true);
    modal({ title: 'Zaszyfrowana kopia zapasowa', submit: 'Zaszyfruj i pobierz',
      body: `<div class="field"><label>Hasło do kopii</label><input class="input" type="password" name="p1" autocomplete="new-password"></div><div class="field"><label>Powtórz hasło</label><input class="input" type="password" name="p2" autocomplete="new-password"></div><p class="hint">Bez tego hasła odtworzenie kopii nie będzie możliwe.</p>`,
      onSubmit: async d => { if (d.p1.length < 10) { toast('Hasło musi mieć min. 10 znaków', true); return false; } if (d.p1 !== d.p2) { toast('Hasła nie są zgodne', true); return false; } download(`publication-workspace-${stamp}.pwbackup`, await encryptBackup(d.p1), 'application/json'); db.settings.lastBackup = nowIso(); audit('Wykonano zaszyfrowaną kopię zapasową'); save(); toast('Pobrano zaszyfrowaną kopię'); route(); } });
  };
  $('#bkRestore').onclick = () => modal({ title: 'Przywróć z kopii', submit: 'Przywróć',
    body: `<div class="field"><label>Plik kopii (.pwbackup lub .json)</label><input class="input" type="file" name="file" accept=".pwbackup,.json,application/json" style="padding-top:9px"></div><div class="field"><label>Hasło (dla kopii zaszyfrowanej)</label><input class="input" type="password" name="pass"></div><p class="hint">Bieżące dane zostaną zastąpione zawartością kopii.</p>`,
    onSubmit: async (d, form) => {
      const f = form.file.files[0]; if (!f) { toast('Wybierz plik', true); return false; }
      try {
        let obj = JSON.parse(await f.text());
        if (obj.format === 'pw-encrypted-backup') obj = await decryptBackup(obj, d.pass);
        if (!Array.isArray(obj.projects) || !Array.isArray(obj.cases)) throw new Error('format');
        const cur = db.user, lastB = [db.settings?.lastBackup, obj.settings?.lastBackup].filter(Boolean).sort().pop() || nowIso(); db = sanitizeDb(obj); db.user = cur; db.settings ||= {}; db.settings.lastBackup = lastB; db.settings = db.settings || { lastBackup: null }; db.tests = db.tests || []; db.audit = db.audit || [];
        audit('Przywrócono dane z kopii', f.name); save(); toast('Przywrócono dane'); route();
      } catch (e) { toast('Nie udało się odczytać kopii – sprawdź plik i hasło', true); return false; }
    } });
  (async () => {
    const body = $('#costBody'), badge = $('#costBadge'); if (!body) return;
    try {
      const r = await apiFetch('/api/ai/usage', { cache: 'no-store' }); if (!r.ok) throw new Error();
      const u = await r.json();
      const pct = Math.min(100, Math.round(u.usd / u.budget.monthlyUsd * 100));
      badge.textContent = `${fmtUsd(u.usd)} / ${fmtUsd(u.budget.monthlyUsd)} w ${u.month}`; badge.className = 'badge ' + (pct >= 85 ? 'b-red' : pct >= 50 ? 'b-amber' : 'b-green');
      const roleUsd = k => u.byRole?.[k]?.usd || 0;
      body.innerHTML = `<div class="progress" style="margin-bottom:14px"><i style="width:${pct}%;background:${pct >= 85 ? 'var(--red)' : 'var(--primary)'}"></i></div>
        <table class="ag-cost wide"><thead><tr><th>Rola</th><th>Model</th><th>Wysiłek</th><th>Zapytania</th><th>Koszt w miesiącu</th></tr></thead><tbody>
        ${Object.entries(u.roles).map(([k, r]) => `<tr><td>${r.label}</td><td>${esc(modelName(r.model))}</td><td>${r.effort}</td><td>${u.byRole?.[k]?.requests || 0}</td><td>${fmtUsd(roleUsd(k))}</td></tr>`).join('')}
        </tbody></table>
        <p class="hint" style="margin-top:12px">Limit na jeden przebieg agenta: ${fmtUsd(u.budget.sessionUsd)} · limit kroków: ${u.budget.maxTurns}. Modele, wysiłek i limity zmienisz zmiennymi środowiskowymi serwera (np. <code>PW_MONTHLY_BUDGET_USD</code>, <code>PW_MODEL_LIBRARIAN</code>).</p>`;
    } catch (e) { badge.textContent = 'niedostępne'; body.innerHTML = '<p class="hint">Księga kosztów jest chwilowo niedostępna.</p>'; }
  })();
  $('#aiLang').value = db.settings.ai.lang;
  $('#aiLang').onchange = e => { db.settings.ai.lang = e.target.value; save(); };
  $('#aiOn').onchange = e => { db.settings.ai.enabled = e.target.checked; audit(e.target.checked ? 'Włączono asystenta AI' : 'Wyłączono asystenta AI'); save(); toast(e.target.checked ? 'Asystent AI włączony' : 'Asystent AI wyłączony'); };
  aiStatus(true).then(st => { const el = $('#aiSt'); if (!el) return; el.className = 'badge ' + (st.available ? 'b-green' : 'b-amber'); el.textContent = st.available ? 'Serwer AI gotowy · ' + st.model : 'Niedostępny'; if (!st.available) el.title = st.reason; if (!st.available) el.insertAdjacentHTML('afterend', ''); const card = el.closest('.card'); if (!st.available) card.querySelector('.card-b').insertAdjacentHTML('afterbegin', `<div class="ai-note" style="margin-bottom:14px">${icon('alert')} ${esc(st.reason)}</div>`); });
  $('#reset').onclick = () => modal({ title: 'Wczytać dane przykładowe?', submit: 'Usuń i wczytaj', danger: true, body: '<p style="margin-top:0">Wszystkie obecne dane zostaną usunięte. Zalecamy wcześniej wykonać kopię zapasową.</p>',
    onSubmit: () => { const acc = db.account, cur = db.user; db = seedV2(); db.settings.onboarded = true; db.account = acc; db.user = cur; audit('Wczytano dane przykładowe'); save(); toast('Wczytano dane przykładowe'); location.hash = '#/start'; route(); } });
}

/* ================= Start ================= */
async function boot() {
  if (!HOST && !DEMO) return;                                  // host.js przenosi do Eventora
  if (DEMO) { db = seedV2(); db.user = { name: 'Badacz', role: 'Badacz' }; }
  else {
    const saved = localStorage.getItem(VAULT);
    try {
      if (!crypto.subtle) throw new Error('Szyfrowanie wymaga bezpiecznego połączenia (https).');
      vaultKey = await deviceKey(HOST.user.uid, !saved);
      db = normalizeDb(saved ? await decryptVault(JSON.parse(saved), vaultKey) : emptyDb());
    } catch (e) { vaultKey = null; return renderLocked(e.name === 'Error' ? e.message : 'Zapis w tej przeglądarce jest uszkodzony albo brakuje do niego klucza.'); }
    db.account = { name: HOST.user.name, email: HOST.user.email }; db.user = { ...db.account, role: 'Badacz' };
  }
  if (!location.hash) history.replaceState(null, '', '#/start');
  renderShell(); route();
}
addEventListener('DOMContentLoaded', boot);

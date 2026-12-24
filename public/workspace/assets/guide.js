/* Przewodnik po przepływie pracy: trzy etapy (projekt → dane w Excelu → analiza i dokumenty),
   podpowiedź „Następny krok”, instrukcja zbierania danych i wprowadzenie po pierwszym logowaniu. */

const NO_DATASET = { case_report: 'case', case_series: 'case', sys_review: 'review', scoping: 'review' };
const STEP_HELP = {
  pytanie: ['Sformułuj pytanie badawcze', 'Uzupełnij schemat PICO / PECO, pytanie i wynik główny.'],
  typ: ['Wybierz typ badania', 'Kreator dobierze schemat badania i wytyczne raportowania (STROBE, CARE, CHERRIES, PRISMA-P).'],
  zmienne: ['Zdefiniuj zmienne', 'Ustal, co zbierasz o każdym pacjencie (min. 3 zmienne). Zmienne staną się kolumnami arkusza danych.'],
  proba: ['Policz liczebność próby', 'Wpisz założenia z literatury lub pilotażu i zapisz wynik w projekcie.'],
  plan: ['Utwórz plan analizy', 'Aplikacja dobierze testy do typu zmiennych – to wejdzie do protokołu.'],
  harmonogram: ['Ułóż harmonogram', 'Wczytaj szablon etapów dla typu badania i dopasuj miesiące.'],
  dokumenty: ['Przygotuj dokumenty', 'Utwórz protokół lub wniosek do komisji bioetycznej – zostaną wypełnione danymi z projektu.'],
};
const DESIGN_ORDER = ['pytanie', 'typ', 'zmienne', 'proba', 'plan', 'harmonogram', 'dokumenty'];
// Element do kliknięcia, gdy użytkownik jest już na zakładce następnego kroku
const STEP_TARGET = {
  pytanie: ['[data-pico]:placeholder-shown, #q:placeholder-shown, #pe:placeholder-shown, [data-pico]', 'Uzupełnij podświetlone pole'],
  typ: ['#dsBody .card', 'Odpowiedz na pytania kreatora albo wybierz typ z listy'],
  zmienne: ['#vSug', 'Kliknij „Podpowiedz zmienne” albo „Dodaj zmienną”'],
  proba: ['#ssSave', 'Sprawdź założenia i kliknij „Zapisz w projekcie”'],
  plan: ['#sapGen', 'Kliknij „Zaproponuj plan z projektu”'],
  harmonogram: ['#tlTpl, #tlAdd', 'Wczytaj szablon etapów albo dodaj etap'],
  dokumenty: ['[data-dt="protocol"]', 'Wybierz „Protokół badania” albo inny dokument'],
};
const currentTab = () => (location.hash.replace(/\?.*$/, '').split('/')[3] || 'pytanie');
function pointAt(selector) {
  const el = document.querySelector(selector); if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('gd-pulse'); void el.offsetWidth; el.classList.add('gd-pulse');
  setTimeout(() => el.classList.remove('gd-pulse'), 2600);
  if (el.matches('input, textarea')) setTimeout(() => el.focus({ preventScroll: true }), 400);
  return true;
}

function guideState(p) {
  const pr = designProgress(p), kind = NO_DATASET[p.design?.studyType] || 'data';
  const missing = DESIGN_ORDER.find(k => !pr.steps[k]);
  const phase = missing ? 1 : p.design?.results ? 3 : 2;
  return { pr, kind, missing, phase };
}
function guideNext(p, s) {
  const base = `#/projekty/${p.id}/`;
  if (s.phase === 1) {
    const [t, d] = STEP_HELP[s.missing];
    // Już na właściwej zakładce: zamiast linku do niej samej – wskaż, co kliknąć
    if (currentTab() === s.missing) return { title: t, text: `${d} ${STEP_TARGET[s.missing][1]}.`, actions: [['#point:' + s.missing, 'Pokaż, gdzie kliknąć', 'btn-primary']] };
    return { title: t, text: d, actions: [[base + s.missing, `Przejdź: ${t.toLowerCase()}`, 'btn-primary']] };
  }
  if (s.phase === 2) {
    if (s.kind === 'case') return { title: 'Zbierz dokumentację przypadku', text: 'Uzyskaj pisemną zgodę pacjenta na publikację, zbierz dane do osi czasu (objawy, diagnostyka, leczenie, wynik) – bez danych identyfikujących. Potem uzupełnij dokument w edytorze.', actions: [[base + 'dokumenty', 'Otwórz dokumenty', 'btn-primary']] };
    if (s.kind === 'review') return { title: 'Przeszukaj bazy i wyodrębnij dane', text: 'Zarejestruj protokół (np. PROSPERO), przeszukaj bazy według strategii, a dane z badań wpisuj do arkusza ekstrakcji. Badania – nie pacjenci – są tu jednostką analizy.', actions: [['#/literatura', 'Szukaj literatury', 'btn-primary'], [base + 'dokumenty', 'Dokumenty', 'btn-outline']] };
    return { title: 'Zbieraj dane w Excelu – poza aplikacją', text: 'Pobierz szablon i wpisuj pacjentów pod kodami (np. CH-001), bez nazwisk i PESEL. Plik trzymaj w miejscu wskazanym przez szpital. Gdy skończysz, wczytaj go w zakładce Analiza danych.', actions: [[base + 'zmienne', 'Pobierz szablon Excel', 'btn-primary'], [base + 'analiza', 'Mam dane – analizuj', 'btn-outline']] };
  }
  return { title: 'Opisz wyniki w dokumencie', text: 'Wyniki zbiorcze są zapisane w projekcie. Wstaw je do protokołu lub pracy i pobierz plik DOCX.', actions: [[base + 'analiza', 'Wstaw wyniki do dokumentu', 'btn-primary'], [base + 'dokumenty', 'Dokumenty', 'btn-outline']] };
}
function guidePhases(kind) {
  return [
    ['flask', 'Zaprojektuj badanie', 'w aplikacji'],
    kind === 'case' ? ['clipboard', 'Zbierz dokumentację', 'zgoda pacjenta'] : kind === 'review' ? ['book2', 'Przeszukaj literaturę', 'arkusz ekstrakcji'] : ['table', 'Zbierz dane', 'w Excelu, poza aplikacją'],
    kind === 'data' ? ['chart', 'Analizuj i opisz', 'analiza bez zapisu, DOCX'] : ['doc', 'Opisz i wyślij', 'dokumenty, DOCX'],
  ];
}

function guideHTML(p) {
  if (db.settings?.guideHidden) return `<button class="btn btn-ghost btn-sm gd-show" id="gdShow">${icon('sparkle')} Pokaż przewodnik</button>`;
  const s = guideState(p), n = guideNext(p, s);
  return `<div class="card gd">
    <ol class="gd-phases">${guidePhases(s.kind).map(([ic, t, d], i) => `<li class="${i + 1 < s.phase ? 'done' : i + 1 === s.phase ? 'on' : ''}"><span class="gd-ico">${i + 1 < s.phase ? icon('check') : icon(ic)}</span><div><b>${i + 1}. ${t}</b><span>${d}</span></div></li>`).join('')}</ol>
    <div class="gd-next"><div><span class="gd-kicker">Następny krok${s.phase === 1 ? ` · ${s.pr.done}/${s.pr.total}` : ''}</span><b>${esc(n.title)}</b><p>${esc(n.text)}</p></div>
      <div class="gd-act">${n.actions.map(([h, l, c]) => `<a class="btn ${c} btn-sm" href="${h}">${esc(l)}${c === 'btn-primary' ? ' ' + icon('arrowRight') : ''}</a>`).join('')}<button class="btn btn-ghost btn-icon btn-sm" id="gdHide" title="Ukryj przewodnik" aria-label="Ukryj przewodnik">${icon('x')}</button></div></div>
  </div>`;
}
function renderGuide(p) {
  const el = document.getElementById('dsGuide'); if (!el) return;
  el.innerHTML = guideHTML(p);
  $('#gdHide', el)?.addEventListener('click', () => { db.settings.guideHidden = true; save(); renderGuide(p); });
  $$('a[href^="#point:"]', el).forEach(a => a.addEventListener('click', e => { e.preventDefault(); const k = a.getAttribute('href').slice(7); if (!pointAt(STEP_TARGET[k][0])) toast(STEP_TARGET[k][1]); }));
  // Link do bieżącej zakładki (np. „Pobierz szablon Excel” na zakładce Zmienne) – wskaż element zamiast martwego kliknięcia
  $$('.gd-act a[href^="#/projekty/"]', el).forEach(a => a.addEventListener('click', e => {
    const k = a.getAttribute('href').split('/').pop();
    if (k !== currentTab()) return;
    e.preventDefault(); pointAt(k === 'zmienne' ? '#vXlsx' : k === 'analiza' ? '#anDrop, #anIns' : '#dsBody .card');
  }));
  $('#gdShow', el)?.addEventListener('click', () => { db.settings.guideHidden = false; save(); renderGuide(p); });
}

/* Instrukcja w zakładce „Zmienne (CRF)” */
function dataHowToHTML(p) {
  const kind = NO_DATASET[p.design?.studyType];
  if (kind === 'review') return `<div class="card mb gd-how"><div class="card-h"><h3>${icon('book2')} Jak zbierać dane</h3></div><div class="card-b"><p style="margin-top:0">W przeglądzie jednostką analizy jest <b>badanie</b>, nie pacjent. Zmienne opisują dane wyodrębniane z każdej publikacji (autor, rok, liczebność, wynik).</p><p class="hint" style="margin:0">Szablon Excel posłuży jako arkusz ekstrakcji – jeden wiersz to jedno badanie.</p></div></div>`;
  if (kind === 'case') return `<div class="card mb gd-how"><div class="card-h"><h3>${icon('clipboard')} Jak zbierać dane</h3></div><div class="card-b"><p style="margin-top:0">W opisie przypadku zbierasz dane do osi czasu: objawy, badania, leczenie, wynik. Wymagana jest <b>pisemna zgoda pacjenta</b> na publikację.</p><p class="hint" style="margin:0">Nie podawaj dat dziennych, inicjałów ani nazwy szpitala, jeśli mogą zidentyfikować pacjenta.</p></div></div>`;
  return `<div class="card mb gd-how"><div class="card-h"><h3>${icon('users')} Gdzie wpisać pacjentów?</h3></div><div class="card-b">
    <ol class="gd-list">
      <li><b>Pobierz szablon Excel</b> (przycisk wyżej). Kolumny to zmienne z tabeli obok.</li>
      <li><b>Wpisuj pacjentów w Excelu</b> – jeden wiersz to jeden pacjent, w pierwszej kolumnie kod (np. CH-001). Nigdy imię, nazwisko ani PESEL.</li>
      <li><b>Listę „kod ↔ pacjent”</b> trzyma osobno lekarz prowadzący, a plik – w miejscu wskazanym przez szpital.</li>
      <li><b>Gotowy plik wczytaj</b> w zakładce <a href="#/projekty/${p.id}/analiza">Analiza danych</a> – zostanie przeanalizowany w pamięci, bez zapisu.</li>
    </ol>
    <p class="hint" style="margin:0">Aplikacja nie przechowuje danych pacjentów – tylko projekt badania i wyniki zbiorcze.</p></div></div>`;
}

/* Wprowadzenie po pierwszym logowaniu (i na żądanie z pulpitu) */
function showOnboarding(force = false) {
  if (typeof DEMO !== 'undefined' && DEMO) return;
  if (!force && db.settings?.onboarded) return;
  const steps = [
    ['flask', 'ob-a', 'Zaprojektuj badanie', 'W aplikacji: pytanie badawcze, typ badania, zmienne, liczebność próby i plan analizy. Z tego powstaje protokół i wniosek do komisji bioetycznej.'],
    ['table', 'ob-b', 'Zbierz dane – w Excelu', 'Pobierasz szablon i wpisujesz pacjentów pod kodami, poza aplikacją. Aplikacja nie przechowuje danych pacjentów.'],
    ['chart', 'ob-c', 'Analizuj i opisz', 'Wczytujesz gotowy plik: Tabela 1 i testy liczą się w pamięci, bez zapisu. Do dokumentu trafiają tylko wyniki zbiorcze.'],
  ];
  const m = modal({ title: 'Jak działa Publication Workspace', submit: 'Zaczynam', cancel: null, wide: true, body: `
    <ol class="ob-steps">${steps.map(([ic, c, t, d], i) => `<li class="${c}"><span class="ob-ico">${icon(ic)}</span><div><b>${i + 1}. ${t}</b><p>${d}</p></div></li>`).join('')}</ol>
    <div class="ds-privacy" style="margin-top:14px">${icon('lock')}<div><b>Projekty zapisują się w tej przeglądarce</b><span>Są zaszyfrowane i widoczne tylko na Twoim koncie. Rób kopie zapasowe w Ustawieniach, bo wyczyszczenie danych przeglądarki je usunie.</span></div></div>`,
    onSubmit: () => { db.settings.onboarded = true; save(); } });
  m.el.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === m.el) { db.settings.onboarded = true; save(); } });
}

// Bezpośredni link do projektu: widok mógł powstać, zanim ten plik się wczytał
if (document.getElementById('dsGuide') && typeof project === 'function') { const gp = project(location.hash.split('/')[2]); if (gp) renderGuide(gp); }

/* Publication Workspace v2 – projektowanie badania (SPEC.md).
   Ładowany po app.js; korzysta z jego wspólnych funkcji ($, esc, icon, db, save, audit, modal, view…). */
'use strict';

/* ================= Katalog typów badań i wytycznych ================= */
const EQUATOR = 'https://www.equator-network.org/';
const STUDY = {
  cohort_retro: { name: 'Badanie kohortowe retrospektywne', guideline: 'STROBE', url: 'https://www.strobe-statement.org/', ss: 'two_proportions', reqs: ['Jasna definicja ekspozycji i grupy porównawczej', 'Okres obserwacji i definicja punktu końcowego', 'Lista czynników zakłócających do uwzględnienia', 'Źródło danych (dokumentacja) i reguły ekstrakcji', 'Plan postępowania z brakami danych'] },
  cohort_pro: { name: 'Badanie kohortowe prospektywne', guideline: 'STROBE', url: 'https://www.strobe-statement.org/', ss: 'two_proportions', reqs: ['Kryteria włączenia i wyłączenia', 'Harmonogram wizyt i pomiarów', 'Definicja utraty z obserwacji', 'Czynniki zakłócające', 'Zgoda uczestników'] },
  case_control: { name: 'Badanie przypadek–kontrola', guideline: 'STROBE', url: 'https://www.strobe-statement.org/', ss: 'case_control', reqs: ['Definicja przypadku i źródło przypadków', 'Sposób doboru kontroli (i ewentualne dopasowanie)', 'Pomiar ekspozycji jednakowy w obu grupach', 'Czynniki zakłócające', 'Ryzyko błędu przypominania'] },
  cross_sectional: { name: 'Badanie przekrojowe', guideline: 'STROBE', url: 'https://www.strobe-statement.org/', ss: 'proportion_precision', reqs: ['Populacja docelowa i sposób doboru próby', 'Definicje mierzonych zmiennych', 'Moment pomiaru', 'Odsetek odpowiedzi / kompletność danych'] },
  survey_web: { name: 'Badanie ankietowe (internetowe)', guideline: 'CHERRIES', url: EQUATOR, ss: 'proportion_precision', reqs: ['Zwalidowany kwestionariusz lub plan walidacji', 'Pilotaż kwestionariusza', 'Sposób rekrutacji i zapobiegania wielokrotnym odpowiedziom', 'Odsetek odpowiedzi', 'Zgoda i anonimowość respondentów'] },
  survey: { name: 'Badanie ankietowe', guideline: 'CROSS', url: EQUATOR, ss: 'proportion_precision', reqs: ['Zwalidowany kwestionariusz lub plan walidacji', 'Pilotaż', 'Dobór próby i odsetek odpowiedzi', 'Zgoda i anonimowość respondentów'] },
  case_report: { name: 'Opis przypadku', guideline: 'CARE', url: 'https://www.care-statement.org/', ss: null, reqs: ['Pisemna zgoda pacjenta na publikację', 'Oś czasu przebiegu choroby', 'Uzasadnienie, dlaczego przypadek jest wart opisu', 'Przegląd literatury podobnych przypadków', 'Usunięcie danych pozwalających zidentyfikować pacjenta'] },
  case_series: { name: 'Seria przypadków', guideline: 'CARE', url: 'https://www.care-statement.org/', ss: null, reqs: ['Kryteria włączenia przypadków', 'Kolejność i okres zbierania przypadków', 'Jednolity opis każdego przypadku', 'Zgody pacjentów lub zgoda komisji'] },
  sys_review: { name: 'Przegląd systematyczny', guideline: 'PRISMA-P i PRISMA 2020', url: 'https://www.prisma-statement.org/', ss: null, extra: 'Rejestracja protokołu w PROSPERO', reqs: ['Protokół przed rozpoczęciem przeglądu', 'Strategia wyszukiwania w min. 2 bazach', 'Selekcja przez dwie niezależne osoby', 'Ocena ryzyka błędu systematycznego', 'Plan syntezy (narracyjna / metaanaliza)'] },
  scoping: { name: 'Przegląd zakresu (scoping review)', guideline: 'PRISMA-ScR', url: 'https://www.prisma-statement.org/', ss: null, reqs: ['Pytanie badawcze w formacie PCC', 'Strategia wyszukiwania', 'Selekcja przez dwie osoby', 'Plan mapowania wyników'] },
};
const TIMELINES = {
  cohort_retro: [['Protokół i zgoda komisji bioetycznej', 0, 2], ['Ekstrakcja danych do szablonu', 2, 3], ['Kontrola jakości danych', 5, 1], ['Analiza statystyczna', 6, 1], ['Pisanie i recenzja wewnętrzna', 7, 2]],
  cohort_pro: [['Protokół i zgoda komisji', 0, 3], ['Rekrutacja', 3, 6], ['Obserwacja', 3, 12], ['Analiza', 15, 2], ['Pisanie', 17, 2]],
  case_control: [['Protokół i zgoda komisji', 0, 2], ['Identyfikacja przypadków i kontroli', 2, 2], ['Ekstrakcja danych', 4, 2], ['Analiza', 6, 1], ['Pisanie', 7, 2]],
  cross_sectional: [['Protokół i zgoda komisji', 0, 2], ['Zbieranie danych', 2, 2], ['Analiza', 4, 1], ['Pisanie', 5, 2]],
  survey_web: [['Projekt kwestionariusza', 0, 1], ['Pilotaż', 1, 1], ['Zgoda komisji', 1, 2], ['Zbieranie odpowiedzi', 3, 2], ['Analiza', 5, 1], ['Pisanie', 6, 2]],
  case_report: [['Zgoda pacjenta', 0, 1], ['Przegląd literatury', 0, 1], ['Pisanie', 1, 1], ['Wysłanie do czasopisma', 2, 1]],
  sys_review: [['Protokół i rejestracja PROSPERO', 0, 1], ['Wyszukiwanie', 1, 1], ['Selekcja badań', 2, 2], ['Ekstrakcja danych', 4, 1], ['Ocena jakości i synteza', 5, 2], ['Pisanie', 7, 2]],
};
TIMELINES.survey = TIMELINES.survey_web; TIMELINES.case_series = TIMELINES.case_report; TIMELINES.scoping = TIMELINES.sys_review;

/* Kreator typu badania – drzewo pytań */
const WIZARD = {
  start: { q: 'Co jest głównym celem Twojej pracy?', a: [['Opisać pojedynczego pacjenta lub kilku pacjentów', 'clinical'], ['Oszacować częstość zjawiska lub poznać opinie', 'freq'], ['Sprawdzić związek między ekspozycją a wynikiem', 'assoc'], ['Podsumować istniejącą literaturę', 'lit']] },
  clinical: { q: 'Ilu pacjentów opisujesz?', a: [['Jednego', '=case_report'], ['Dwóch lub więcej', '=case_series']] },
  freq: { q: 'Jak zbierasz dane?', a: [['Ankietą internetową', '=survey_web'], ['Ankietą papierową lub wywiadem', '=survey'], ['Z dokumentacji lub pomiarów w jednym momencie', '=cross_sectional']] },
  assoc: { q: 'Jak dobierasz uczestników?', a: [['Według wyniku (np. chorzy i zdrowi)', '=case_control'], ['Według ekspozycji i obserwuję, co się dzieje dalej', 'cohort'], ['Mierzę ekspozycję i wynik w tym samym momencie', '=cross_sectional']] },
  cohort: { q: 'Skąd pochodzą dane o przebiegu?', a: [['Z dokumentacji – zdarzenia już się wydarzyły', '=cohort_retro'], ['Będę obserwować uczestników od teraz', '=cohort_pro']] },
  lit: { q: 'Jaki rodzaj przeglądu?', a: [['Systematyczny – konkretne pytanie, ocena jakości badań', '=sys_review'], ['Zakresu – mapowanie, co wiadomo w temacie', '=scoping']] },
};

const TABS = [['pytanie', 'Pytanie badawcze'], ['typ', 'Typ badania'], ['zmienne', 'Zmienne (CRF)'], ['proba', 'Liczebność próby'], ['plan', 'Plan analizy'], ['harmonogram', 'Harmonogram'], ['dokumenty', 'Dokumenty'], ['analiza', 'Analiza danych']];

function ensureDesign(p) {
  p.design ||= {};
  const d = p.design;
  d.framework ||= 'PECO'; d.pico ||= { P: '', I: '', C: '', O: '', T: '' };
  ['question', 'hypothesis', 'primary', 'secondary'].forEach(k => { if (typeof d[k] !== 'string') d[k] = ''; });
  d.finer ||= {}; d.wizard ||= {}; d.variables ||= []; d.sap ||= []; d.timeline ||= [];
  if (d.studyType === undefined) d.studyType = null;
  if (d.sampleSize === undefined) d.sampleSize = null;
  return d;
}
function designProgress(p) {
  const d = ensureDesign(p), st = STUDY[d.studyType];
  const docs = db.publications.filter(x => x.projectId === p.id).length;
  const steps = {
    pytanie: !!(d.question.trim() && d.primary.trim()),
    typ: !!st,
    zmienne: d.variables.length >= 3,
    proba: !!(d.sampleSize || (st && !st.ss)),
    plan: d.sap.length >= 1,
    harmonogram: d.timeline.length >= 1,
    dokumenty: docs >= 1,
  };
  return { steps, done: Object.values(steps).filter(Boolean).length, total: Object.keys(steps).length };
}
const studyName = p => STUDY[p.design?.studyType]?.name || '—';
let saveTimer = 0;
const saveSoon = (p, msg) => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { p.updated = nowIso(); save(); if (msg) audit(msg, p.name); const s = $('#dsSaved'); if (s) s.innerHTML = icon('check') + ' Zapisano'; }, 500); const s = $('#dsSaved'); if (s) s.innerHTML = icon('edit') + ' Zapisywanie…'; };

/* ================= Widok projektu badania ================= */
function vDesign(id) {
  const p = project(id);
  if (!p) return view(`<div class="empty">${icon('folder')}<div>Nie znaleziono projektu.</div><a href="#/projekty" class="btn btn-outline mt">Wróć do projektów</a></div>`);
  ensureDesign(p);
  const tab = (location.hash.split('/')[3] || 'pytanie');
  const pr = designProgress(p), st = STUDY[p.design.studyType];
  $('#crumbs').innerHTML = `<a href="#/start">Start</a>${icon('chevRight')}<a href="#/projekty">Projekty</a>${icon('chevRight')}<b>${esc(p.name)}</b>`;
  view(`
  <div class="page-head"><div>
      <div class="row" style="gap:8px;margin-bottom:8px;flex-wrap:wrap">${statusBadge(p.status)}${st ? `<span class="badge b-blue">${esc(st.name)}</span><span class="badge b-purple">${esc(st.guideline)}</span>` : '<span class="badge b-gray">Typ badania: do wybrania</span>'}<span class="saved" id="dsSaved">${icon('check')} Zapisano</span></div>
      <h1>${esc(p.name)}</h1>
      <div class="row" style="gap:10px;margin-top:10px"><div class="progress" style="width:220px"><i style="width:${pr.done / pr.total * 100}%"></i></div><span class="hint">Projekt gotowy w ${pr.done}/${pr.total} krokach</span></div>
    </div>
    <div class="actions"><button class="btn btn-ghost" id="dsEdit">${icon('edit')} Edytuj</button><button class="btn btn-ghost" id="dsDel" style="color:var(--red)">${icon('trash')}</button></div></div>
  <nav class="ds-tabs" role="tablist">${TABS.map(([k, l]) => `<a href="#/projekty/${p.id}/${k}" class="${k === tab ? 'on' : ''}" role="tab" aria-selected="${k === tab}">${pr.steps[k] ? icon('checkCircle', 'ok') : '<span class="ds-dot"></span>'}${l}</a>`).join('')}</nav>
  <div id="dsGuide"></div>
  <div id="dsBody"></div>`);
  if (typeof renderGuide === 'function') renderGuide(p);
  ({ pytanie: tabQuestion, typ: tabType, zmienne: tabVariables, proba: tabSample, plan: tabPlan, harmonogram: tabTimeline, dokumenty: tabDocs, analiza: (p, el) => typeof tabAnalysis === 'function' ? tabAnalysis(p, el) : (el.innerHTML = '<p class="hint">Ładowanie…</p>') }[tab] || tabQuestion)(p, $('#dsBody'));
  $('#dsEdit').onclick = () => projectModal(p);
  $('#dsDel').onclick = () => modal({ title: 'Usunąć projekt?', submit: 'Usuń trwale', danger: true, body: `<p style="margin-top:0">Projekt <b>${esc(p.name)}</b> i jego dokumenty zostaną usunięte z tego urządzenia. Tej operacji nie można cofnąć.</p>`,
    onSubmit: () => { db.projects = db.projects.filter(x => x.id !== p.id); db.publications = db.publications.filter(x => x.projectId !== p.id); db.protocols = db.protocols.filter(x => x.projectId !== p.id); audit('Usunięto projekt', p.name); save(); toast('Projekt usunięty'); location.hash = '#/projekty'; } });
}

/* ---------- 1. Pytanie badawcze ---------- */
const FRAMEWORKS = {
  PICO: { label: 'PICO – interwencja', f: [['P', 'Populacja', 'np. dorośli po resekcji jelita grubego'], ['I', 'Interwencja', 'np. prehabilitacja przez 4 tygodnie'], ['C', 'Porównanie', 'np. standardowe przygotowanie'], ['O', 'Wynik', 'np. powikłania pooperacyjne w 30 dni']] },
  PECO: { label: 'PECO – ekspozycja', f: [['P', 'Populacja', 'np. chorzy z gruczolakorakiem jelita grubego'], ['I', 'Ekspozycja', 'np. wysoka ekspresja Ki-67 (≥ 30%)'], ['C', 'Porównanie', 'np. niska ekspresja Ki-67'], ['O', 'Wynik', 'np. przeżycie wolne od progresji']] },
  PEO: { label: 'PEO – opisowe / ankietowe', f: [['P', 'Populacja', 'np. lekarze rezydenci w Polsce'], ['I', 'Zjawisko / ekspozycja', 'np. praca > 60 godzin tygodniowo'], ['O', 'Wynik', 'np. wypalenie zawodowe (MBI)']] },
};
const FINER = [['F', 'Wykonalne', 'Mam dostęp do danych / uczestników i czas'], ['I', 'Interesujące', 'Wynik zainteresuje promotora i czytelników'], ['N', 'Nowe', 'Literatura nie odpowiada jeszcze w pełni na to pytanie'], ['E', 'Etyczne', 'Uzyskam zgodę komisji bioetycznej'], ['R', 'Istotne', 'Wynik może wpłynąć na praktykę lub dalsze badania']];
function suggestQuestion(d) {
  const { P, I, C, O, T } = d.pico;
  if (!P || !O) return '';
  if (d.framework === 'PEO') return `Jaki jest związek między ${I || '[zjawisko]'} a ${O} wśród ${P}${T ? ` (${T})` : ''}?`;
  return `Czy u ${P} ${I || '[ekspozycja/interwencja]'}${C ? ` w porównaniu z ${C}` : ''} wiąże się z ${O}${T ? ` w okresie ${T}` : ''}?`;
}
function tabQuestion(p, el) {
  const d = p.design, fw = FRAMEWORKS[d.framework] || FRAMEWORKS.PECO;
  el.innerHTML = `<div class="cols">
    <div class="card"><div class="card-h"><h3>Pytanie badawcze</h3><select class="input" id="fw" style="width:auto;height:34px">${Object.entries(FRAMEWORKS).map(([k, v]) => `<option value="${k}" ${k === d.framework ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div><div class="card-b">
      <div class="ds-pico">${fw.f.map(([k, l, ph]) => `<div class="field"><label><span class="ds-letter">${k === 'I' && d.framework !== 'PICO' ? 'E' : k}</span> ${l}</label><input class="input" data-pico="${k}" value="${esc(d.pico[k] || '')}" placeholder="${esc(ph)}"></div>`).join('')}
        <div class="field"><label><span class="ds-letter">T</span> Czas (opcjonalnie)</label><input class="input" data-pico="T" value="${esc(d.pico.T || '')}" placeholder="np. 5 lat obserwacji"></div></div>
      <div class="ds-suggest" id="sug"></div>
      <div class="field"><label>Pytanie badawcze</label><textarea class="input" id="q" rows="2" placeholder="Jedno zdanie zakończone znakiem zapytania">${esc(d.question)}</textarea></div>
      <div class="field"><label>Hipoteza</label><textarea class="input" id="h" rows="2" placeholder="np. Wysoka ekspresja Ki-67 wiąże się z krótszym przeżyciem wolnym od progresji">${esc(d.hypothesis)}</textarea></div>
      <div class="grid2"><div class="field"><label>Pierwszorzędowy punkt końcowy</label><input class="input" id="pe" value="${esc(d.primary)}" placeholder="Jeden, mierzalny, z definicją"></div>
      <div class="field"><label>Drugorzędowe punkty końcowe</label><textarea class="input" id="se" rows="2" placeholder="Jeden w wierszu">${esc(d.secondary)}</textarea></div></div>
    </div></div>
    <div>
      <div class="card mb"><div class="card-h"><h3>Kryteria FINER</h3></div><div class="card-b"><ul class="check-list">${FINER.map(([k, l, h]) => `<li><label class="check" style="align-items:flex-start"><input type="checkbox" data-finer="${k}" ${d.finer[k] ? 'checked' : ''}><span><b>${l}</b><br><span class="hint">${h}</span></span></label></li>`).join('')}</ul></div></div>
      <div class="card"><div class="card-h"><h3>Podpowiedzi</h3></div><div class="card-b"><ul class="check-list" id="qHints"></ul></div></div>
    </div></div>`;
  const hints = () => {
    const list = [];
    if (!d.pico.P) list.push('Opisz populację: kogo dotyczy badanie (wiek, rozpoznanie, miejsce).');
    if (!d.pico.O) list.push('Określ wynik, który da się zmierzyć.');
    if (d.framework !== 'PEO' && !d.pico.C) list.push('Bez grupy porównawczej trudno mówić o związku – dodaj porównanie.');
    if (d.question && !d.question.trim().endsWith('?')) list.push('Pytanie badawcze powinno kończyć się znakiem zapytania.');
    if (d.primary && /,| i /.test(d.primary)) list.push('Pierwszorzędowy punkt końcowy powinien być jeden – pozostałe przenieś do drugorzędowych.');
    if (/wpływ|powoduje|przyczyn/i.test(d.question + d.hypothesis) && !/PICO/.test(d.framework)) list.push('W badaniu obserwacyjnym mów o „związku”, a nie o „wpływie” czy „przyczynie”.');
    $('#qHints').innerHTML = list.length ? list.map(t => `<li>${icon('alert', 'no')}<span>${t}</span></li>`).join('') : `<li>${icon('checkCircle', 'ok')}<span>Pytanie wygląda kompletnie.</span></li>`;
    const s = suggestQuestion(d);
    $('#sug').innerHTML = s && s !== d.question ? `${icon('sparkle')}<span>Propozycja: <i>${esc(s)}</i></span><button class="btn btn-ghost btn-sm" id="useSug">Użyj</button>` : '';
    $('#useSug')?.addEventListener('click', () => { d.question = s; $('#q').value = s; saveSoon(p, 'Ustawiono pytanie badawcze'); hints(); });
  };
  $('#fw').onchange = e => { d.framework = e.target.value; saveSoon(p); tabQuestion(p, el); };
  $$('[data-pico]', el).forEach(i => i.oninput = () => { d.pico[i.dataset.pico] = i.value; saveSoon(p); hints(); });
  [['#q', 'question'], ['#h', 'hypothesis'], ['#pe', 'primary'], ['#se', 'secondary']].forEach(([s, k]) => $(s, el).oninput = e => { d[k] = e.target.value; saveSoon(p); hints(); });
  $$('[data-finer]', el).forEach(c => c.onchange = () => { d.finer[c.dataset.finer] = c.checked; saveSoon(p); });
  hints();
}

/* ---------- 2. Typ badania ---------- */
function tabType(p, el) {
  const d = p.design;
  const path = d.wizard.path || ['start'];
  const node = WIZARD[path[path.length - 1]];
  const chosen = d.wizard.result || d.studyType;
  const st = STUDY[chosen];
  el.innerHTML = `<div class="cols">
    <div class="card"><div class="card-h"><h3>Kreator typu badania</h3>${path.length > 1 || d.wizard.result ? '<button class="btn btn-ghost btn-sm" id="wzReset">Od nowa</button>' : ''}</div><div class="card-b">
      <ol class="wz-path">${path.slice(0, -1).map((k, i) => `<li>${esc(WIZARD[k].q)} <b>${esc(d.wizard.answers?.[i] || '')}</b></li>`).join('')}</ol>
      ${d.wizard.result ? '' : `<p class="wz-q">${esc(node.q)}</p><div class="wz-answers">${node.a.map(([t, nx], i) => `<button class="wz-a" data-i="${i}">${esc(t)}${icon('chevRight')}</button>`).join('')}</div>`}
      ${st ? `<div class="wz-result"><span class="stat-ico ic-blue">${icon('flask')}</span><div><div class="hint">Rekomendacja</div><h3>${esc(st.name)}</h3>
        <p>Wytyczne raportowania: <a href="${st.url}" target="_blank" rel="noopener noreferrer"><b>${esc(st.guideline)}</b></a>${st.extra ? ` · ${esc(st.extra)}` : ''}</p>
        <ul class="check-list">${st.reqs.map(r => `<li>${icon('check', 'ok')}<span>${esc(r)}</span></li>`).join('')}</ul>
        ${d.studyType === chosen ? `<span class="badge b-green mt">${icon('check')} Zastosowano w projekcie</span>` : `<button class="btn btn-primary mt" id="wzApply">Zastosuj w projekcie</button>`}</div></div>` : ''}
    </div></div>
    <div class="card"><div class="card-h"><h3>Albo wybierz ręcznie</h3></div><div class="quick">${Object.entries(STUDY).map(([k, s]) => `<a href="#" data-st="${k}" class="${k === d.studyType ? 'on' : ''}"><div><b>${esc(s.name)}</b><span>${esc(s.guideline)}</span></div>${k === d.studyType ? icon('checkCircle', 'chev') : icon('chevRight', 'chev')}</a>`).join('')}</div></div>
  </div>`;
  const apply = k => {
    d.studyType = k; d.guideline = STUDY[k].guideline; d.wizard.result = k;
    if (!d.timeline.length && TIMELINES[k]) d.timeline = TIMELINES[k].map(([name, start, dur]) => ({ id: uid('t'), name, start, dur }));
    if (d.sampleSize && STUDY[k].ss && d.sampleSize.design !== STUDY[k].ss) d.sampleSize = null;
    p.updated = nowIso(); audit('Wybrano typ badania: ' + STUDY[k].name, p.name); save(); toast('Zastosowano: ' + STUDY[k].name); route();
  };
  $$('.wz-a', el).forEach(b => b.onclick = () => {
    const [t, nx] = node.a[+b.dataset.i];
    d.wizard.answers = [...(d.wizard.answers || []).slice(0, path.length - 1), t];
    if (nx.startsWith('=')) { d.wizard.result = nx.slice(1); d.wizard.path = path; } else d.wizard.path = [...path, nx];
    saveSoon(p); tabType(p, el);
  });
  $('#wzReset')?.addEventListener('click', () => { d.wizard = {}; saveSoon(p); tabType(p, el); });
  $('#wzApply')?.addEventListener('click', () => apply(chosen));
  $$('[data-st]', el).forEach(a => a.onclick = e => { e.preventDefault(); d.wizard = { result: a.dataset.st }; apply(a.dataset.st); });
}

/* ---------- 4. Liczebność próby ---------- */
const SS_FORMS = {
  two_proportions: { label: 'Porównanie dwóch odsetków', fields: [['p1', 'Odsetek zdarzeń w grupie 1', 0.4, 'np. 0,40 = 40% powikłań'], ['p2', 'Odsetek zdarzeń w grupie 2', 0.25, 'oczekiwany w grupie porównawczej']] },
  two_means: { label: 'Porównanie dwóch średnich', fields: [['delta', 'Minimalna istotna różnica', 5, 'w jednostkach wyniku'], ['sd', 'Odchylenie standardowe', 10, 'z literatury lub pilotażu']] },
  proportion_precision: { label: 'Szacowanie częstości (ankiety, badania przekrojowe)', fields: [['p', 'Oczekiwana częstość', 0.5, '0,5 gdy nie wiesz – daje największą próbę'], ['margin', 'Margines błędu', 0.05, 'np. 0,05 = ±5 pkt proc.'], ['population', 'Wielkość populacji (opcjonalnie)', '', 'np. liczba rezydentów w Polsce']] },
  correlation: { label: 'Korelacja dwóch zmiennych', fields: [['r', 'Oczekiwany współczynnik korelacji', 0.3, 'np. 0,3 = słaba–umiarkowana']] },
  case_control: { label: 'Przypadek–kontrola (iloraz szans)', fields: [['p0', 'Ekspozycja w grupie kontrolnej', 0.3, 'odsetek narażonych wśród kontroli'], ['or', 'Oczekiwany iloraz szans (OR)', 2, 'najmniejszy OR warty wykrycia']] },
};
const pct = v => (v * 100).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + '%';
function sampleSentence(r) {
  const a = r.assumptions, base = `α = ${String(a.alpha).replace('.', ',')} (test ${a.sides === 1 ? 'jedno' : 'dwu'}stronny)`;
  const drop = a.dropout ? `, z uwzględnieniem ${pct(a.dropout)} utraty obserwacji` : '';
  if (r.design === 'two_proportions') return `Przy założeniu odsetka zdarzeń ${pct(a.p1)} w grupie badanej i ${pct(a.p2)} w grupie porównawczej, ${base} i mocy ${pct(a.power)}, wymagana liczebność wynosi ${r.perGroup[0]} osób w każdej grupie (łącznie ${r.total})${drop}.`;
  if (r.design === 'two_means') return `Aby wykryć różnicę średnich ${String(a.delta).replace('.', ',')} przy odchyleniu standardowym ${String(a.sd).replace('.', ',')} (wielkość efektu d = ${String(r.effectSize).replace('.', ',')}), ${base} i mocy ${pct(a.power)}, potrzeba ${r.perGroup[0]} osób w każdej grupie (łącznie ${r.total})${drop}.`;
  if (r.design === 'proportion_precision') return `Aby oszacować częstość ${pct(a.p)} z marginesem błędu ±${pct(a.margin)} przy poziomie ufności 95%${a.population ? ` w populacji liczącej ${a.population}` : ''}, potrzeba ${r.total} respondentów${drop}.`;
  if (r.design === 'correlation') return `Aby wykryć korelację r = ${String(a.r).replace('.', ',')}, ${base} i mocy ${pct(a.power)}, potrzeba ${r.total} osób${drop}.`;
  if (r.design === 'case_control') return `Przy ekspozycji ${pct(a.p0)} w grupie kontrolnej i oczekiwanym OR = ${String(a.or).replace('.', ',')} (ekspozycja w grupie przypadków ${pct(r.exposureCases)}), ${base} i mocy ${pct(a.power)}, potrzeba ${r.perGroup[0]} przypadków i ${r.perGroup[1]} kontroli (łącznie ${r.total})${drop}.`;
  return '';
}
function sampleCalculator(el, { design, saved, onSave }) {
  if (!window.SampleSize) { el.innerHTML = '<p class="hint">Ładowanie kalkulatora…</p>'; addEventListener('samplesize-ready', () => sampleCalculator(el, { design, saved, onSave }), { once: true }); return; }
  let cur = saved?.design || design || 'two_proportions';
  const prev = saved?.assumptions || {};
  el.innerHTML = `<div class="cols">
    <div class="card"><div class="card-h"><h3>Kalkulator liczebności próby</h3><select class="input" id="ssD" style="width:auto;height:34px">${Object.entries(SS_FORMS).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div><div class="card-b">
      <div class="grid2" id="ssF"></div>
      <div class="grid2"><div class="field"><label>Poziom istotności α</label><select class="input" id="ssA">${[0.05, 0.01, 0.1].map(v => `<option ${v === (prev.alpha ?? 0.05) ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Moc testu</label><select class="input" id="ssP">${[0.8, 0.85, 0.9, 0.95].map(v => `<option ${v === (prev.power ?? 0.8) ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Test</label><select class="input" id="ssS"><option value="2" ${prev.sides !== 1 ? 'selected' : ''}>Dwustronny</option><option value="1" ${prev.sides === 1 ? 'selected' : ''}>Jednostronny</option></select></div>
      <div class="field"><label>Przewidywana utrata obserwacji</label><select class="input" id="ssDr">${[0, 0.05, 0.1, 0.15, 0.2, 0.3].map(v => `<option value="${v}" ${v === (prev.dropout ?? 0.1) ? 'selected' : ''}>${pct(v)}</option>`).join('')}</select></div></div>
    </div></div>
    <div class="card ss-out"><div class="card-h"><h3>Wynik</h3></div><div class="card-b" id="ssOut"></div></div></div>`;
  const fields = () => {
    $('#ssF', el).innerHTML = SS_FORMS[cur].fields.map(([k, l, def, h]) => `<div class="field"><label>${l}</label><input class="input" type="number" step="any" data-ss="${k}" value="${prev[k] ?? def}"><span class="hint">${h}</span></div>`).join('');
    $$('[data-ss]', el).forEach(i => i.oninput = calc);
    // Przy szacowaniu częstości liczy się tylko poziom ufności – moc i strona testu nie mają znaczenia.
    ['#ssP', '#ssS'].forEach(sel => { $(sel, el).closest('.field').style.display = cur === 'proportion_precision' ? 'none' : ''; });
  };
  let last = null;
  const calc = () => {
    const params = { alpha: +$('#ssA', el).value, power: +$('#ssP', el).value, sides: +$('#ssS', el).value, dropout: +$('#ssDr', el).value };
    $$('[data-ss]', el).forEach(i => { if (i.value !== '') params[i.dataset.ss] = +String(i.value).replace(',', '.'); });
    try {
      last = window.SampleSize.calcSampleSize({ design: cur, params });
      $('#ssOut', el).innerHTML = `<div class="ss-big">${last.total}<span>${last.perGroup ? `łącznie · ${last.perGroup[0]} + ${last.perGroup[1]} w grupach` : 'osób'}</span></div>
        <p class="hint">${esc(last.method)}. Wartość przed uwzględnieniem utraty: ${String(last.raw).replace('.', ',')}.</p>
        <div class="ss-sentence" id="ssTxt">${esc(sampleSentence(last))}</div>
        <div class="actions mt"><button class="btn btn-outline btn-sm" id="ssCopy">${icon('clipboard')} Kopiuj do protokołu</button>${onSave ? `<button class="btn btn-primary btn-sm" id="ssSave">${icon('check')} Zapisz w projekcie</button>` : ''}</div>
        <p class="hint mt">Wynik liczy aplikacja ze wzorów zamkniętych – bez udziału AI. Założenia (odsetki, SD) uzasadnij literaturą lub pilotażem.</p>`;
      $('#ssCopy', el).onclick = () => navigator.clipboard?.writeText($('#ssTxt', el).textContent).then(() => toast('Skopiowano'));
      $('#ssSave', el)?.addEventListener('click', () => onSave(last));
    } catch (e) { last = null; $('#ssOut', el).innerHTML = `<p style="color:var(--red)">${icon('alert')} ${esc(e.message)}</p>`; }
  };
  $('#ssD', el).onchange = e => { cur = e.target.value; Object.keys(prev).forEach(k => delete prev[k]); fields(); calc(); };
  ['#ssA', '#ssP', '#ssS', '#ssDr'].forEach(s => $(s, el).onchange = calc);
  fields(); calc();
}
function tabSample(p, el) {
  const st = STUDY[p.design.studyType];
  if (st && !st.ss) { el.innerHTML = `<div class="card"><div class="card-b"><div class="empty">${icon('checkCircle')}<div><b>${esc(st.name)}</b> nie wymaga wyliczania liczebności próby.</div><p class="hint">${p.design.studyType.startsWith('case') ? 'W opisie przypadku liczebność wynika z doboru przypadków.' : 'W przeglądzie liczbę badań wyznacza strategia wyszukiwania i kryteria włączenia.'}</p></div></div></div>`; return; }
  const body = document.createElement('div'); el.appendChild(body);
  if (p.design.sampleSize) el.insertAdjacentHTML('afterbegin', `<div class="ds-saved-ss">${icon('checkCircle')} Zapisano w projekcie: <b>${p.design.sampleSize.total}</b> (${esc(SS_FORMS[p.design.sampleSize.design]?.label || '')})</div>`);
  sampleCalculator(body, { design: st?.ss, saved: p.design.sampleSize, onSave: r => { p.design.sampleSize = r; p.updated = nowIso(); audit(`Zapisano liczebność próby: ${r.total}`, p.name); save(); toast('Zapisano liczebność próby'); route(); } });
}

/* ---------- 3/5. Zmienne i plan analizy – kolejne etapy przebudowy ---------- */
const ROLE_BADGE = { id: 'b-gray', exposure: 'b-blue', outcome: 'b-green', confounder: 'b-amber', descriptive: 'b-gray' };
function varRange(v) { return v.options?.length ? v.options.join(' / ') : (v.min !== null || v.max !== null) ? `${v.min ?? '…'} – ${v.max ?? '…'}${v.unit ? ' ' + v.unit : ''}` : (v.unit || ''); }
function tabVariables(p, el) {
  const L = window.PWVars;
  if (!L) { el.innerHTML = '<p class="hint">Ładowanie…</p>'; addEventListener('pwlib-ready', () => tabVariables(p, el), { once: true }); return; }
  const vars = p.design.variables, all = [L.ID_VARIABLE, ...vars];
  const has = r => vars.some(v => v.role === r);
  const hints = [];
  if (!p.design.studyType) hints.push('Wybierz typ badania – podpowiedzi zmiennych będą trafniejsze.');
  if (!has('exposure') && !['sys_review', 'scoping'].includes(p.design.studyType)) hints.push('Brak zmiennej ekspozycji / interwencji.');
  if (!has('outcome')) hints.push('Brak zmiennej wyniku – to od niej zależy plan analizy.');
  if (p.design.studyType?.startsWith('cohort') || p.design.studyType === 'case_control') if (!has('confounder')) hints.push('Dodaj czynniki zakłócające (np. wiek, stopień zaawansowania, choroby współistniejące).');
  if (vars.some(v => !v.definition)) hints.push(`Bez definicji: ${vars.filter(v => !v.definition).length} ${plural(vars.filter(v => !v.definition).length, 'zmienna', 'zmienne', 'zmiennych')} – definicje ujednolicają ekstrakcję.`);
  el.innerHTML = `<div class="cols cols-vars">
    <div class="card"><div class="card-h"><h3>Formularz zbierania danych (CRF)</h3><div class="actions"><button class="btn btn-ghost btn-sm" id="vSug">${icon('sparkle')} Podpowiedz zmienne</button><button class="btn btn-primary btn-sm" id="vAdd">${icon('plus')} Dodaj zmienną</button></div></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>Kolumna</th><th>Opis</th><th>Typ</th><th>Zakres / wartości</th><th>Rola</th><th></th></tr></thead><tbody>
      ${all.map((v, i) => `<tr><td class="muted num">${i + 1}</td><td><code>${esc(v.name)}</code>${v.required ? ' <span class="hint" title="Wymagana">*</span>' : ''}</td><td>${esc(v.label)}${v.definition ? `<div class="hint">${esc(v.definition.slice(0, 70))}${v.definition.length > 70 ? '…' : ''}</div>` : ''}</td><td class="muted">${esc(L.TYPES[v.type])}</td><td class="muted">${esc(varRange(v))}</td><td><span class="badge ${ROLE_BADGE[v.role]}">${esc(L.ROLES[v.role])}</span></td>
        <td style="white-space:nowrap;text-align:right">${v.role === 'id' ? `<span class="hint">${icon('lock')}</span>` : `<button class="btn btn-ghost btn-icon btn-sm" data-vup="${i - 1}" ${i === 1 ? 'disabled' : ''} aria-label="W górę">↑</button><button class="btn btn-ghost btn-icon btn-sm" data-vdn="${i - 1}" ${i === all.length - 1 ? 'disabled' : ''} aria-label="W dół">↓</button><button class="btn btn-ghost btn-icon btn-sm" data-ved="${i - 1}" aria-label="Edytuj">${icon('edit')}</button><button class="btn btn-ghost btn-icon btn-sm" data-vdel="${i - 1}" aria-label="Usuń">${icon('trash')}</button>`}</td></tr>`).join('')}
      </tbody></table></div>
      ${vars.length ? '' : `<div class="empty" style="padding:24px">${icon('table')}<div>Na razie jest tylko kod pacjenta. Użyj „Podpowiedz zmienne” albo dodaj własne.</div></div>`}
    </div>
    <div>
      <div class="card mb"><div class="card-h"><h3>${icon('download')} Eksport</h3></div><div class="card-b" style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-primary" id="vXlsx" ${vars.length ? '' : 'disabled'}>${icon('table')} Szablon Excel (.xlsx)</button>
        <button class="btn btn-outline" id="vRedcap" ${vars.length ? '' : 'disabled'}>${icon('db')} Słownik danych REDCap (.csv)</button>
        <p class="hint" style="margin:0">Szablon ma listy rozwijane, zakresy wartości, słownik danych i instrukcję ochrony danych. Plik zawiera tylko definicje zmiennych – bez danych pacjentów.</p>
      </div></div>
      ${typeof dataHowToHTML === 'function' ? dataHowToHTML(p) : ''}
      <div class="card mb"><div class="card-h"><h3>Kontrola projektu zmiennych</h3><span class="badge b-gray">${vars.length} + kod</span></div><div class="card-b"><ul class="check-list">${hints.length ? hints.map(h => `<li>${icon('alert', 'no')}<span>${esc(h)}</span></li>`).join('') : `<li>${icon('checkCircle', 'ok')}<span>Projekt zmiennych wygląda kompletnie.</span></li>`}</ul></div></div>
      <div class="card"><div class="card-b ds-privacy">${icon('shieldCheck')}<div><b>Bez danych identyfikujących</b><span>Aplikacja nie pozwoli dodać kolumn typu imię, nazwisko, PESEL, adres, telefon, data urodzenia czy numer historii choroby. Pacjenta identyfikuje tylko kod, a lista kodów zostaje u lekarza prowadzącego.</span></div></div></div>
    </div></div>`;
  const persist = (msg) => { p.updated = nowIso(); if (msg) audit(msg, p.name); save(); tabVariables(p, el); refreshProgress(p); };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= vars.length) return; [vars[i], vars[j]] = [vars[j], vars[i]]; persist(); };
  $$('[data-vup]', el).forEach(b => b.onclick = () => move(+b.dataset.vup, -1));
  $$('[data-vdn]', el).forEach(b => b.onclick = () => move(+b.dataset.vdn, 1));
  $$('[data-vdel]', el).forEach(b => b.onclick = () => { const v = vars[+b.dataset.vdel]; vars.splice(+b.dataset.vdel, 1); persist('Usunięto zmienną: ' + v.name); });
  $$('[data-ved]', el).forEach(b => b.onclick = () => variableModal(p, vars[+b.dataset.ved], () => persist()));
  $('#vAdd').onclick = () => variableModal(p, null, () => persist());
  $('#vSug').onclick = () => {
    const sug = L.suggestVariables({ ...p.design, name: p.name, area: p.area }).map(v => L.normalizeVariable(v, vars).variable).filter(v => !vars.some(x => x.name === v.name));
    if (!sug.length) return toast('Wszystkie podpowiadane zmienne są już w projekcie');
    modal({ title: 'Podpowiedzi zmiennych', submit: 'Dodaj zaznaczone', wide: true,
      body: `<p class="muted" style="margin-top:0">Na podstawie typu badania${p.design.studyType ? ` (${esc(STUDY[p.design.studyType]?.name || '')})` : ''} i pytania PICO. Po dodaniu możesz je edytować.</p>
        <ul class="check-list">${sug.map((v, i) => `<li><label class="check" style="align-items:flex-start"><input type="checkbox" name="s${i}" checked><span><b>${esc(v.label)}</b> <span class="badge ${ROLE_BADGE[v.role]}">${esc(L.ROLES[v.role])}</span><br><span class="hint"><code>${esc(v.name)}</code> · ${esc(L.TYPES[v.type])}${varRange(v) ? ' · ' + esc(varRange(v)) : ''}</span></span></label></li>`).join('')}</ul>`,
      onSubmit: d => { const add = sug.filter((_, i) => d['s' + i] === 'on'); vars.push(...add); persist(`Dodano ${add.length} podpowiadanych zmiennych`); toast(`Dodano ${add.length} ${plural(add.length, 'zmienną', 'zmienne', 'zmiennych')}`); } });
  };
  $('#vXlsx').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin"></span> Tworzę szablon…';
    try {
      const r = await apiFetch('/api/export/xlsx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectName: p.name, studyType: STUDY[p.design.studyType]?.name || '', guideline: p.design.guideline || '', variables: vars }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Nie udało się utworzyć szablonu. Spróbuj ponownie za chwilę.');
      download(`szablon_${L.slugify(p.name).slice(0, 30)}.xlsx`, await r.blob());
      audit('Pobrano szablon Excel (CRF)', p.name); save(); toast('Pobrano szablon Excel');
    } catch (err) { toast(err.message, true); }
    b.disabled = false; b.innerHTML = `${icon('table')} Szablon Excel (.xlsx)`;
  };
  $('#vRedcap').onclick = () => { download(`redcap_${L.slugify(p.name).slice(0, 30)}.csv`, L.toRedcapCsv(vars, p.name), 'text/csv'); audit('Pobrano słownik danych REDCap', p.name); save(); toast('Pobrano słownik REDCap'); };
}
function variableModal(p, v, done) {
  const L = window.PWVars, vars = p.design.variables;
  const m = modal({
    title: v ? 'Edytuj zmienną' : 'Nowa zmienna', submit: v ? 'Zapisz' : 'Dodaj', wide: true,
    body: `<div class="grid2"><div class="field"><label>Opis zmiennej</label><input class="input" name="label" value="${esc(v?.label || '')}" placeholder="np. Stopień zaawansowania" required><span class="hint">Kolumna w szablonie: <code id="vmName">${esc(v?.name || '')}</code></span></div>
      <div class="field"><label>Rola w badaniu</label><select class="input" name="role">${Object.entries(L.ROLES).filter(([k]) => k !== 'id').map(([k, l]) => `<option value="${k}" ${k === (v?.role || 'descriptive') ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="grid2"><div class="field"><label>Typ</label><select class="input" name="type">${Object.entries(L.TYPES).map(([k, l]) => `<option value="${k}" ${k === (v?.type || 'integer') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Jednostka</label><input class="input" name="unit" value="${esc(v?.unit || '')}" placeholder="np. lata, mg/dl, %"></div></div>
      <div class="grid2" id="vmNum"><div class="field"><label>Minimum</label><input class="input" type="number" step="any" name="min" value="${v?.min ?? ''}"></div><div class="field"><label>Maksimum</label><input class="input" type="number" step="any" name="max" value="${v?.max ?? ''}"></div></div>
      <div class="field" id="vmOpt"><label>Wartości (jedna w wierszu)</label><textarea class="input" name="options" rows="3" placeholder="I\nII\nIII\nIV">${esc((v?.options || []).join('\n'))}</textarea></div>
      <div class="field"><label>Definicja</label><textarea class="input" name="definition" rows="2" placeholder="Jak dokładnie rozumiesz tę zmienną, np. „nawrót potwierdzony w TK lub histopatologicznie”">${esc(v?.definition || '')}</textarea></div>
      <div class="grid2"><div class="field"><label>Skąd wziąć (źródło w dokumentacji)</label><input class="input" name="source" value="${esc(v?.source || '')}" placeholder="np. wynik histopatologiczny, karta wypisowa"></div>
      <div class="field"><label>Gdy brak danych</label><input class="input" name="missing" value="${esc(v?.missing || '')}" placeholder="np. pozostaw puste, wyklucz z analizy"></div></div>
      <label class="check"><input type="checkbox" name="required" ${v?.required ? 'checked' : ''}> Zmienna wymagana</label>
      <div class="err" id="vmErr" style="margin-top:10px"></div>`,
    onSubmit: d => {
      const { variable, errors } = L.normalizeVariable({ ...d, id: v?.id, required: d.required === 'on' }, vars);
      if (errors.length) { $('#vmErr').textContent = errors[0]; return false; }
      if (v) Object.assign(v, variable); else vars.push(variable);
      audit((v ? 'Zmieniono' : 'Dodano') + ' zmienną: ' + variable.name, p.name); done();
    },
  });
  const f = m.form;
  const sync = () => {
    const t = f.type.value; $('#vmNum').style.display = ['integer', 'number'].includes(t) ? '' : 'none'; $('#vmOpt').style.display = t === 'categorical' ? '' : 'none';
    $('#vmName').textContent = L.slugify(f.label.value) || '…';
    const pii = L.piiProblem(f.label.value); $('#vmErr').textContent = pii || '';
  };
  f.type.onchange = sync; f.label.oninput = sync; sync();
}
function refreshProgress(p) {
  const pr = designProgress(p);
  const bar = $('.page-head .progress i'), txt = $('.page-head .hint');
  if (bar) bar.style.width = (pr.done / pr.total * 100) + '%';
  if (txt) txt.textContent = `Projekt gotowy w ${pr.done}/${pr.total} krokach`;
  if (typeof renderGuide === 'function') renderGuide(p);
  $$('.ds-tabs a').forEach(a => { const k = a.getAttribute('href').split('/').pop(); const first = a.firstElementChild; const ok = pr.steps[k]; if (first && ok !== first.classList?.contains('ok')) first.outerHTML = ok ? icon('checkCircle', 'ok') : '<span class="ds-dot"></span>'; });
}
function tabPlan(p, el) {
  const P = window.PWSap;
  if (!P) { el.innerHTML = '<p class="hint">Ładowanie…</p>'; addEventListener('pwlib-ready', () => tabPlan(p, el), { once: true }); return; }
  const d = p.design; d.sapSettings ||= P.defaultSettings();
  const s = d.sapSettings, rows = d.sap;
  const preview = P.suggestPlan(d);
  const sel = (id, obj, val) => `<select class="input" id="${id}">${Object.entries(obj).map(([k, l]) => `<option value="${k}" ${String(k) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const field = (r, k, label, ta) => `<div class="field"><label>${label}</label>${ta ? `<textarea class="input" rows="2" data-sap="${r.id}" data-k="${k}">${esc(r[k] || '')}</textarea>` : `<input class="input" data-sap="${r.id}" data-k="${k}" value="${esc(r[k] || '')}">`}</div>`;
  el.innerHTML = `<div class="cols">
    <div>
      <div class="card mb"><div class="card-h"><h3>Plan analizy statystycznej</h3><div class="actions"><button class="btn ${rows.length ? 'btn-ghost' : 'btn-primary'} btn-sm" id="sapGen">${icon('sparkle')} ${rows.length ? 'Zaproponuj ponownie' : 'Zaproponuj plan z projektu'}</button><button class="btn btn-outline btn-sm" id="sapAdd">${icon('plus')} Dodaj analizę</button></div></div>
        <div class="card-b"><div class="grid2">
          <div class="field"><label>Poziom istotności</label>${sel('sapA', { 0.05: 'α = 0,05', 0.01: 'α = 0,01' }, s.alpha)}</div>
          <div class="field"><label>Testy</label>${sel('sapS', { 2: 'Dwustronne', 1: 'Jednostronne' }, s.sides)}</div>
          <div class="field"><label>Braki danych</label>${sel('sapM', P.MISSING, s.missing)}</div>
          <div class="field"><label>Wielokrotne porównania</label>${sel('sapC', P.CORRECTIONS, s.correction)}</div>
          <div class="field"><label>Program</label>${sel('sapW', P.SOFTWARE, s.software)}</div></div>
          ${preview.warnings.map(w => `<div class="ai-note" style="margin:0 0 8px">${icon('alert')} ${esc(w)}</div>`).join('')}
        </div></div>
      ${rows.length ? rows.map((r, i) => `<div class="card mb sap-row"><div class="card-h"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge ${r.aim === 'Hipoteza główna' ? 'b-blue' : r.aim === 'Opis grupy' ? 'b-gray' : 'b-purple'}">${esc(r.aim)}</span>${r.outcome ? `<code>${esc(r.outcome)}</code>` : ''}${r.exposure ? `<span class="hint">wg</span><code>${esc(r.exposure)}</code>` : ''}</div><button class="btn btn-ghost btn-icon btn-sm" data-sapdel="${i}" aria-label="Usuń">${icon('trash')}</button></div>
        <div class="card-b"><div class="grid2">${field(r, 'primary', 'Metoda główna')}${field(r, 'alternative', 'Alternatywa (gdy założenia niespełnione)')}${field(r, 'adjusted', 'Analiza skorygowana', true)}${field(r, 'effect', 'Miara efektu', true)}</div>${field(r, 'notes', 'Uwagi')}</div></div>`).join('')
        : `<div class="card"><div class="empty">${icon('chart')}<div>Plan jest pusty. Aplikacja zaproponuje testy na podstawie typu badania i zmiennych z formularza CRF.</div></div></div>`}
    </div>
    <div>
      <div class="card mb"><div class="card-h"><h3>${icon('doc')} Tekst do protokołu</h3><button class="btn btn-ghost btn-sm" id="sapCopy" ${rows.length ? '' : 'disabled'}>${icon('clipboard')} Kopiuj</button></div><div class="card-b"><div class="sap-text" id="sapText">${rows.length ? esc(P.protocolText({ settings: s, rows }, d)).replace(/\n\n/g, '<br><br>') : '<span class="hint">Pojawi się po utworzeniu planu.</span>'}</div></div></div>
      <div class="card"><div class="card-h"><h3>Jak dobierane są testy</h3></div><div class="card-b"><ul class="check-list sap-rules">
        <li>${icon('check', 'ok')}<span><b>Wynik ciągły, 2 grupy:</b> t Welcha · alternatywa Mann–Whitney</span></li>
        <li>${icon('check', 'ok')}<span><b>Wynik ciągły, ≥ 3 grupy:</b> ANOVA · alternatywa Kruskal–Wallis</span></li>
        <li>${icon('check', 'ok')}<span><b>Wynik kategoryczny:</b> chi-kwadrat · Fisher przy małych licznościach</span></li>
        <li>${icon('check', 'ok')}<span><b>Dwie zmienne ciągłe:</b> Pearson · alternatywa Spearman</span></li>
        <li>${icon('check', 'ok')}<span><b>Zdarzenie w czasie (kohorta):</b> Kaplan–Meier, log-rank, Cox</span></li>
        <li>${icon('check', 'ok')}<span><b>Czynniki zakłócające:</b> regresja logistyczna, liniowa lub Coxa</span></li></ul>
        <p class="hint" style="margin-bottom:0">Reguły są stałe i jawne – bez AI. Ostateczny wybór zależy od rozkładu danych i warto go skonsultować ze statystykiem lub promotorem.</p></div></div>
    </div></div>`;
  const persist = (re = true) => { p.updated = nowIso(); save(); if (re) { tabPlan(p, el); refreshProgress(p); } else { const t = $('#sapText', el); if (t && rows.length) t.innerHTML = esc(P.protocolText({ settings: s, rows }, d)).replace(/\n\n/g, '<br><br>'); } };
  [['#sapA', 'alpha', Number], ['#sapS', 'sides', Number], ['#sapM', 'missing', String], ['#sapC', 'correction', String], ['#sapW', 'software', String]].forEach(([id, k, cast]) => $(id, el).onchange = e => { s[k] = cast(e.target.value); persist(false); });
  $$('[data-sap]', el).forEach(i => i.oninput = () => { const r = rows.find(x => x.id === i.dataset.sap); r[i.dataset.k] = i.value; saveSoon(p); clearTimeout(i._t); i._t = setTimeout(() => persist(false), 400); });
  $$('[data-sapdel]', el).forEach(b => b.onclick = () => { rows.splice(+b.dataset.sapdel, 1); audit('Usunięto analizę z planu', p.name); persist(); });
  $('#sapAdd').onclick = () => { rows.push({ id: uid('a'), aim: 'Analiza drugorzędowa', outcome: '', exposure: '', primary: '', alternative: '', adjusted: '', effect: '', notes: '' }); persist(); };
  $('#sapGen').onclick = () => {
    const go = () => { const plan = P.suggestPlan(d); d.sap = plan.rows; d.sapSettings = { ...plan.settings, software: s.software }; audit('Utworzono plan analizy statystycznej', p.name); p.updated = nowIso(); save(); toast(`Zaproponowano ${plan.rows.length} ${plural(plan.rows.length, 'analizę', 'analizy', 'analiz')}`); tabPlan(p, el); refreshProgress(p); };
    rows.length ? modal({ title: 'Zastąpić obecny plan?', submit: 'Zastąp', body: '<p class="muted" style="margin-top:0">Twoje zmiany w planie zostaną zastąpione nową propozycją.</p>', onSubmit: go }) : go();
  };
  $('#sapCopy').onclick = () => navigator.clipboard?.writeText(P.protocolText({ settings: s, rows }, d)).then(() => toast('Skopiowano tekst do protokołu'));
}

/* ---------- 6. Harmonogram ---------- */
function tabTimeline(p, el) {
  const t = p.design.timeline;
  const months = Math.max(6, ...t.map(x => x.start + x.dur));
  el.innerHTML = `<div class="card"><div class="card-h"><h3>Harmonogram</h3><div class="actions">${STUDY[p.design.studyType] && TIMELINES[p.design.studyType] ? '<button class="btn btn-ghost btn-sm" id="tlTpl">Wczytaj szablon dla typu badania</button>' : ''}<button class="btn btn-outline btn-sm" id="tlAdd">${icon('plus')} Dodaj etap</button></div></div>
    ${t.length ? `<div class="gantt" style="--m:${months}"><div class="g-head"><span></span>${Array.from({ length: months }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
      ${t.map((x, i) => `<div class="g-row"><div class="g-name"><input class="input" data-tn="${i}" value="${esc(x.name)}"><input class="input g-num" type="number" min="0" data-ts="${i}" value="${x.start}" title="Start (miesiąc)"><input class="input g-num" type="number" min="1" data-td="${i}" value="${x.dur}" title="Czas trwania (miesiące)"><button class="btn btn-ghost btn-icon btn-sm" data-tx="${i}" aria-label="Usuń">${icon('x')}</button></div><div class="g-track"><i style="grid-column:${x.start + 1} / span ${x.dur}"></i></div></div>`).join('')}</div>
      <p class="hint" style="padding:0 20px 16px">Miesiące od rozpoczęcia projektu. Łączny czas: ${months} mies.</p>` : `<div class="empty">${icon('calendar')}<div>Brak etapów. Wybierz typ badania, aby wczytać szablon, albo dodaj etap.</div></div>`}</div>`;
  const upd = () => { saveSoon(p); };
  $$('[data-tn]', el).forEach(i => i.oninput = () => { t[+i.dataset.tn].name = i.value; upd(); });
  $$('[data-ts]', el).forEach(i => i.onchange = () => { t[+i.dataset.ts].start = Math.max(0, +i.value || 0); upd(); tabTimeline(p, el); });
  $$('[data-td]', el).forEach(i => i.onchange = () => { t[+i.dataset.td].dur = Math.max(1, +i.value || 1); upd(); tabTimeline(p, el); });
  $$('[data-tx]', el).forEach(b => b.onclick = () => { t.splice(+b.dataset.tx, 1); upd(); tabTimeline(p, el); });
  $('#tlAdd').onclick = () => { const end = t.reduce((m, x) => Math.max(m, x.start + x.dur), 0); t.push({ id: uid('t'), name: 'Nowy etap', start: end, dur: 1 }); upd(); tabTimeline(p, el); };
  $('#tlTpl')?.addEventListener('click', () => { p.design.timeline = TIMELINES[p.design.studyType].map(([name, start, dur]) => ({ id: uid('t'), name, start, dur })); upd(); tabTimeline(p, el); });
}

/* ---------- 7. Dokumenty i biblioteka źródeł projektu ---------- */
function tabDocs(p, el) {
  const docs = db.publications.filter(x => x.projectId === p.id), lib = p.evidence || [];
  el.innerHTML = `<div class="cols"><div>
    <div class="card mb"><div class="card-h"><h3>Dokumenty projektu</h3><button class="btn btn-primary btn-sm" id="dNew">${icon('plus')} Nowy dokument</button></div>
      <div class="quick">${docs.map(x => `<a href="#/publikacje/${x.id}"><span class="stat-ico ic-orange">${icon('doc')}</span><div><b>${esc(x.title)}</b><span>${esc(docLabel(x))} · ${esc(x.status)} · ${fmtDate(x.updated)}</span></div>${icon('chevRight', 'chev')}</a>`).join('') || `<div class="empty">${icon('doc')}<div>Brak dokumentów.</div></div>`}</div></div>
    <div class="card"><div class="card-h"><h3>${icon('book2')} Biblioteka źródeł projektu</h3><span class="badge b-gray">${lib.length}</span></div>
      ${lib.length ? `<ol class="lib-list">${lib.map((e, i) => `<li><span>${esc(e.citation)}</span>${e.use ? `<span class="hint">${esc(e.use)}</span>` : ''}<button class="btn btn-ghost btn-icon btn-sm" data-libdel="${i}" aria-label="Usuń">${icon('x')}</button></li>`).join('')}</ol>`
        : `<div class="empty" style="padding:22px">${icon('book2')}<div>Pusta. Źródła trafiają tu z PubMed (edytor, agent) i są używane ponownie przy kolejnych dokumentach – bez ponownego wyszukiwania.</div></div>`}</div>
  </div>
    <div class="card"><div class="card-h"><h3>Nowy dokument z projektu</h3></div><div class="quick">${Object.entries(DOC_TYPES).filter(([k]) => k !== 'article').map(([k, t]) => `<a href="#" data-dt="${k}"><span class="stat-ico ic-blue">${icon('doc')}</span><div><b>${esc(t.label)}</b><span>${t.sections.length} sekcji · wypełnione danymi z projektu</span></div>${icon('plus', 'chev')}</a>`).join('')}</div>
      <p class="hint" style="padding:0 20px 16px">Aplikacja wpisze pytanie badawcze, typ badania, zmienne, liczebność próby, plan analizy i harmonogram. Resztę uzupełnisz sam albo z agentem.</p></div></div>`;
  $('#dNew').onclick = () => pubModal(p.id);
  $$('[data-dt]', el).forEach(a => a.onclick = e => { e.preventDefault(); pubModal(p.id, a.dataset.dt); });
  $$('[data-libdel]', el).forEach(b => b.onclick = () => { const e = lib.splice(+b.dataset.libdel, 1)[0]; p.updated = nowIso(); audit('Usunięto źródło z biblioteki projektu', 'PMID ' + e.pmid); save(); tabDocs(p, el); });
}

/* Biblioteka źródeł projektu – deduplikacja po PMID */
function addToLibrary(p, items, use = '') {
  p.evidence ||= [];
  let added = 0;
  for (const it of items || []) {
    if (!it?.pmid || !it.citation || p.evidence.some(e => e.pmid === it.pmid)) continue;
    p.evidence.push({ pmid: String(it.pmid), citation: String(it.citation), year: it.year || '', use: it.use || use, added: nowIso() }); added++;
  }
  return added;
}

/* ================= Wypełnianie dokumentu danymi z projektu (bez AI) =================
   Uzupełnia wyłącznie puste sekcje – nigdy nie nadpisuje tekstu autora. */
const P_ = t => t ? `<p>${esc(t)}</p>` : '';
const TODO = t => `<p>[Uzupełnij: ${esc(t)}]</p>`;
function projectFacts(pr) {
  const d = ensureDesign(pr), st = STUDY[d.studyType];
  const vars = d.variables || [];
  const varTable = vars.length ? `<table><thead><tr><th>Zmienna</th><th>Typ</th><th>Rola</th><th>Definicja / źródło</th></tr></thead><tbody>${[window.PWVars?.ID_VARIABLE, ...vars].filter(Boolean).map(v => `<tr><td>${esc(v.label)}${v.unit ? ` [${esc(v.unit)}]` : ''}</td><td>${esc(window.PWVars?.TYPES[v.type] || v.type)}</td><td>${esc(window.PWVars?.ROLES[v.role] || v.role)}</td><td>${esc([v.definition, v.source].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>` : '';
  const sap = d.sap?.length && window.PWSap ? window.PWSap.protocolText({ settings: d.sapSettings || window.PWSap.defaultSettings(), rows: d.sap }, d) : '';
  const tl = d.timeline?.length ? `<ul>${d.timeline.map(t => `<li>${esc(t.name)}: miesiące ${t.start + 1}–${t.start + t.dur}</li>`).join('')}</ul>` : '';
  const months = d.timeline?.length ? Math.max(...d.timeline.map(t => t.start + t.dur)) : 0;
  const retro = d.studyType === 'cohort_retro' || d.studyType === 'case_control' || d.studyType === 'case_report' || d.studyType === 'case_series';
  const lib = pr.evidence || [];
  return {
    d, st, vars, varTable, sap, tl, months, retro,
    question: d.question, hypothesis: d.hypothesis, primary: d.primary, secondary: (d.secondary || '').split('\n').map(x => x.trim()).filter(Boolean),
    design: st ? `Badanie zaprojektowano jako ${st.name.toLowerCase()}. Raport zostanie przygotowany zgodnie z wytycznymi ${st.guideline}.` : '',
    pico: [d.pico.P && `Populacja: ${d.pico.P}.`, d.pico.I && `${d.framework === 'PICO' ? 'Interwencja' : 'Ekspozycja'}: ${d.pico.I}.`, d.pico.C && `Grupa porównawcza: ${d.pico.C}.`, d.pico.O && `Wynik: ${d.pico.O}.`, d.pico.T && `Okres: ${d.pico.T}.`].filter(Boolean).join(' '),
    sample: d.sampleSize ? sampleSentence(d.sampleSize) : (st && !st.ss ? `Dla badania typu „${st.name}” nie wyznacza się liczebności próby metodami obliczeniowymi.` : ''),
    privacy: 'Dane będą zbierane w szablonie bez danych identyfikujących: każdy uczestnik otrzyma kod (pseudonim), a lista kodów będzie przechowywana wyłącznie przez lekarza prowadzącego w ośrodku, oddzielnie od danych badawczych. Plik z danymi pozostanie na komputerze służbowym ośrodka, bez przesyłania pocztą elektroniczną i bez kopiowania na prywatne nośniki. Do analiz i publikacji zostaną użyte wyłącznie wyniki zbiorcze.',
    consent: retro ? 'Badanie ma charakter retrospektywny i opiera się na istniejącej dokumentacji medycznej, bez kontaktu z pacjentami i bez wpływu na ich leczenie. Wnioskodawca zwraca się o odstąpienie od obowiązku uzyskania pisemnej zgody, z uwagi na pseudonimizację danych i brak ryzyka dla uczestników.' : 'Przed włączeniem do badania każdy uczestnik otrzyma informację o celu i przebiegu badania oraz wyrazi pisemną, świadomą zgodę. Uczestnik może wycofać zgodę w dowolnym momencie bez konsekwencji.',
    bib: lib.length ? lib.map((e, i) => `<p>${i + 1}. ${esc(e.citation)}</p>`).join('') : '',
    lead: pr.lead || '',
  };
}
function buildSections(type, pr) {
  const f = projectFacts(pr), out = {};
  const goals = () => [P_(f.question && `Pytanie badawcze: ${f.question}`), P_(f.hypothesis && `Hipoteza: ${f.hypothesis}`), P_(f.primary && `Pierwszorzędowy punkt końcowy: ${f.primary}.`), f.secondary.length ? `<p>Drugorzędowe punkty końcowe:</p><ul>${f.secondary.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''].join('') || TODO('pytanie badawcze, hipoteza i punkty końcowe (zakładka „Pytanie badawcze”)');
  const intro = () => TODO(`tło problemu, dane epidemiologiczne i luka w wiedzy${f.d.pico.P ? ` dotycząca populacji: ${f.d.pico.P}` : ''}`) + (f.bib ? '<p>[Wykorzystaj źródła z biblioteki projektu – odnośniki [1], [2] …]</p>' : '');
  const methods = () => (P_(f.design) + P_(f.pico)) || TODO('typ badania i populacja (zakładki „Typ badania” i „Pytanie badawcze”)');
  const vars = () => f.varTable ? `<p>Dane zostaną zebrane w ustandaryzowanym formularzu (szablon Excel / REDCap) obejmującym następujące zmienne:</p>${f.varTable}` : TODO('zmienne i źródła danych (zakładka „Zmienne (CRF)”)');
  const sample = () => P_(f.sample) || TODO('liczebność próby (zakładka „Liczebność próby”)');
  const analysis = () => f.sap ? f.sap.split('\n\n').map(P_).join('') : TODO('plan analizy statystycznej (zakładka „Plan analizy”)');
  const timeline = () => f.tl ? `<p>Planowany czas realizacji: ${f.months} mies.</p>${f.tl}` : TODO('harmonogram (zakładka „Harmonogram”)');
  if (type === 'protocol') Object.assign(out, {
    streszczenie: TODO('streszczenie (200–300 słów) – najlepiej na końcu, gdy pozostałe sekcje są gotowe'),
    wprowadzenie: intro(), cele: goals(), metody: methods(), zmienne: vars(), liczebnosc: sample(), analiza: analysis(),
    etyka: P_('Badanie zostanie przeprowadzone po uzyskaniu zgody właściwej komisji bioetycznej, zgodnie z Deklaracją Helsińską.') + P_(f.privacy) + P_(f.consent), harmonogram: timeline(), bibliografia: f.bib,
  });
  if (type === 'bioethics') Object.assign(out, {
    cel: goals() + TODO('uzasadnienie – dlaczego badanie jest potrzebne'), charakter: P_(f.design) + P_(f.retro ? 'Badanie nieinterwencyjne (obserwacyjne), oparte na istniejącej dokumentacji medycznej. Nie jest eksperymentem medycznym.' : 'Badanie nieinterwencyjne (obserwacyjne). Nie jest eksperymentem medycznym.'),
    uczestnicy: (P_(f.d.pico.P && `Populacja: ${f.d.pico.P}.`) + P_(f.sample)) + TODO('kryteria włączenia i wyłączenia'), procedury: (f.varTable ? `<p>Zakres zbieranych danych:</p>${f.varTable}` : '') + TODO('źródło danych (np. dokumentacja kliniki, okres) i sposób ich pozyskania'),
    ryzyko: P_(f.retro ? 'Badanie nie wiąże się z ryzykiem ani obciążeniem dla uczestników – nie obejmuje kontaktu z pacjentem ani interwencji. Jedynym ryzykiem jest naruszenie poufności danych, minimalizowane przez pseudonimizację.' : 'Ryzyko dla uczestników jest minimalne i ogranicza się do czasu poświęconego na udział w badaniu.') + TODO('potencjalne korzyści naukowe i praktyczne'),
    dane: P_(f.privacy), zgoda: P_(f.consent), zespol: P_(f.lead && `Kierownik badania: ${f.lead}.`) + TODO('ośrodek, opiekun naukowy, źródło finansowania (lub brak finansowania)'),
    zalaczniki: '<ul><li>Protokół badania</li><li>Szablon formularza zbierania danych (CRF)</li><li>' + (f.retro ? 'Uzasadnienie odstąpienia od zgody' : 'Informacja dla uczestnika i formularz zgody') + '</li><li>Zgoda kierownika ośrodka / kliniki</li><li>CV kierownika badania</li></ul>', bibliografia: f.bib,
  });
  if (type === 'thesis') Object.assign(out, {
    temat: P_(`Temat roboczy: ${pr.name}.`) + TODO('uzasadnienie wyboru tematu'), cel: goals(),
    teoria: `<ol><li>${esc(f.d.pico.P ? 'Charakterystyka populacji: ' + f.d.pico.P : 'Charakterystyka problemu klinicznego')}</li><li>${esc(f.d.pico.I ? 'Znaczenie czynnika: ' + f.d.pico.I : 'Czynnik badany')}</li><li>${esc(f.d.pico.O ? 'Wynik i jego pomiar: ' + f.d.pico.O : 'Wynik i jego pomiar')}</li><li>Przegląd dotychczasowych badań</li></ol>`,
    metodologia: methods() + (f.vars.length ? P_(`Zbieranych będzie ${f.vars.length + 1} zmiennych (w tym kod pacjenta) – szczegóły w protokole.`) : '') + sample() + (f.sap ? P_('Plan analizy statystycznej: ' + f.d.sap.filter(r => r.primary).map(r => r.primary).slice(0, 3).join('; ') + '.') : ''),
    harmonogram: timeline(), bibliografia: f.bib,
  });
  if (type === 'grant') Object.assign(out, {
    cel: goals(), znaczenie: intro() + TODO('nowatorstwo i spodziewany wpływ wyników'), koncepcja: timeline(),
    metodyka: methods() + vars() + sample() + analysis(),
    ryzyka: '<ul><li>Niewystarczająca liczba uczestników lub kompletnej dokumentacji – plan: wydłużenie okresu włączania, dodatkowy ośrodek.</li><li>Braki danych – plan: zasady z planu analizy, analiza wrażliwości.</li><li>Opóźnienie zgody komisji bioetycznej – plan: złożenie wniosku na początku projektu.</li></ul>',
    budzet: TODO('koszty (np. oprogramowanie, publikacja w otwartym dostępie, konferencja) z uzasadnieniem'), bibliografia: f.bib,
  });
  if (type === 'article') Object.assign(out, { wstep: intro(), metody: methods() + vars() + sample() + analysis(), bibliografia: f.bib });
  return out;
}
function fillFromProject(doc, pr) {
  if (!pr) return 0;
  const type = docTypeOf(doc), built = buildSections(type, pr);
  doc.sections ||= {}; let n = 0;
  for (const [k, html] of Object.entries(built)) {
    if (!html) continue;
    if (textOfHtml(doc.sections[k] || '').trim()) continue; // nie nadpisujemy tekstu autora
    doc.sections[k] = html; n++;
  }
  return n;
}

/* ================= Widoki samodzielne ================= */
function vCalculator() {
  view(`<div class="page-head"><div><h1>Kalkulator liczebności próby</h1><p>Wzory zamknięte liczone w aplikacji – wynik możesz zapisać w projekcie.</p></div></div><div id="calc"></div>`);
  sampleCalculator($('#calc'), { design: 'two_proportions', onSave: db.projects.length ? r => modal({ title: 'Zapisz w projekcie', submit: 'Zapisz', body: `<div class="field"><label>Projekt</label><select class="input" name="pid">${projectOptions()}</select></div>`, onSubmit: d => { const p = project(d.pid); ensureDesign(p).sampleSize = r; p.updated = nowIso(); audit(`Zapisano liczebność próby: ${r.total}`, p.name); save(); toast('Zapisano w projekcie'); } }) : null });
}
function vLiterature() {
  view(`<div class="page-head"><div><h1>Literatura i rejestry</h1><p>Wyszukiwanie bezpośrednio w PubMed i ClinicalTrials.gov – do baz trafia tylko fraza wyszukiwania.</p></div></div>
  <div class="cols-3" style="grid-template-columns:1fr 1fr"><div class="card"><div class="card-h"><h3>${icon('book2')} PubMed</h3></div><div class="card-b" id="litPm"></div></div><div class="card"><div class="card-h"><h3>${icon('flask')} ClinicalTrials.gov</h3></div><div class="card-b" id="litCt"></div></div></div>`);
  sciSearchUI($('#litPm'), { placeholder: 'np. Ki-67 colorectal prognosis', run: q => sciPubmed(q, 10), empty: 'Brak wyników.', render: i => `<li class="sci-item"><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(i.title)}</b></a><div class="meta"><span>${esc(i.journal)} ${esc(i.year)}</span><span>PMID ${esc(i.pmid)}</span></div><div class="hint">${esc(i.citation)}</div></li>` });
  sciSearchUI($('#litCt'), { placeholder: 'np. colorectal cancer biomarker', run: q => sciTrials(q, 10), render: trialHTML, empty: 'Brak badań.' });
}

/* app.js rysuje pierwszy widok przed załadowaniem tego pliku – przy wejściu wprost na adres projektu odświeżamy widok. */
if (typeof route === "function" && document.getElementById("view")) route();

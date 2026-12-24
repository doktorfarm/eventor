// Agent główny („Kierownik projektu badania”) z subagentami – dokumenty projektu (protokół, wniosek bioetyczny, plan pracy, grant).
// - Kierownik (Opus 5.5, effort medium) planuje, deleguje i pisze – to łańcuch zależnych decyzji.
// - Bibliotekarz (Haiku 5.5), Metodolog i Recenzent (Sonnet 5.5) pracują w świeżych kontekstach.
// - Narzędzia serwerowe (subagenci, kalkulator) wykonują się od razu na serwerze;
//   narzędzia na danych aplikacji – w przeglądarce (dane pacjentów nigdy nie opuszczają przeglądarki).
// Zasady pochodzą z subagenta Claude Code `publication-author` (.claude/agents/publication-author.md).

import crypto from 'node:crypto';
import { callModel, newMeter, BudgetError } from './ai/llm.mjs';
import { BUDGET, ROLES } from './ai/config.mjs';
import { runLibrarian, runMethodologist, runReviewer, reviewToText } from './ai/subagents.mjs';
import { calcSampleSize } from '../../public/workspace/assets/lib/samplesize.mjs';

const SESSION_TTL = 30 * 60e3;
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const NNUM = { anyOf: [{ type: 'number' }, { type: 'null' }] };

/* ---------- Narzędzia wykonywane w przeglądarce (na danych aplikacji) ---------- */
const CLIENT_TOOLS = [
  { name: 'get_project_overview', strict: true, description: 'Zwraca aktualny stan projektu badania i dokumentu (sekcje, liczba słów, czy sekcja ma tekst autora, zmienne, plan analizy). Wywołaj, gdy potrzebujesz odświeżyć stan po zmianach.', input_schema: obj({}) },
  {
    name: 'write_section', strict: true, description: 'Zapisuje tekst w sekcji dokumentu (oznaczany jako „AI · do sprawdzenia”). Tekstu autora aplikacja nigdy nie usuwa – dopisuje na końcu. Sekcje z gotową treścią z projektu uzupełniaj tylko o brakujące elementy. Wywołaj raz na sekcję.',
    input_schema: obj({ section: { type: 'string', description: 'Klucz sekcji z listy „sekcje_dokumentu” podanej w zadaniu' }, mode: { type: 'string', enum: ['replace', 'append'] }, text: { type: 'string', description: 'Zwykły tekst, akapity oddzielone pustą linią, odnośniki [1], [2]; w bibliografii każda pozycja w osobnym akapicie' } }),
  },
  { name: 'propose_title', strict: true, description: 'Proponuje tytuł. Aplikacja ustawi go tylko, jeśli obecny tytuł jest roboczy; w przeciwnym razie pokaże propozycję autorowi.', input_schema: obj({ title: { type: 'string' } }) },
  { name: 'get_checklist', strict: true, description: 'Zwraca listę kontrolną gotowości dokumentu, w tym zgodność odnośników [n] z piśmiennictwem. Wywołaj przed zakończeniem i popraw wskazane braki.', input_schema: obj({}) },
  { name: 'verify_references', strict: true, description: 'Sprawdza pozycje Piśmiennictwa w PubMed/Crossref i oznacza je w aplikacji. Wywołaj po zapisaniu bibliografii.', input_schema: obj({}) },
];

/* ---------- Narzędzia wykonywane na serwerze (subagenci i obliczenia) ---------- */
const SERVER_TOOLS = [
  {
    name: 'delegate_literature', strict: true,
    description: 'Zleca subagentowi-bibliotekarzowi (tańszy model) przeszukanie PubMed i ClinicalTrials.gov. Zwraca zweryfikowane źródła z gotowym opisem bibliograficznym, które trafią też do biblioteki projektu. Wywołaj najwyżej raz i tylko dla zagadnień, których NIE pokrywa biblioteka projektu z zadania.',
    input_schema: obj({ topic: { type: 'string', description: 'Temat po angielsku' }, questions: { type: 'array', items: { type: 'string' }, description: '2–6 pytań, np. „epidemiologia”, „wartość prognostyczna markera”' } }),
  },
  {
    name: 'delegate_methods', strict: true,
    description: 'Zleca subagentowi-metodologowi plan badania i analizy (typ badania, wytyczne raportowania, testy, liczebność próby, ograniczenia). Wywołaj przed pisaniem Metod.',
    input_schema: obj({ goal: { type: 'string', description: 'Cel i pytanie badawcze własnymi słowami' } }),
  },
  {
    name: 'calc_sample_size', strict: true,
    description: 'Liczy liczebność próby wzorami zamkniętymi (deterministycznie). Wywołaj, gdy potrzebujesz liczebności poza planem metodologa.',
    input_schema: obj({ design: { type: 'string', enum: ['two_proportions', 'two_means', 'proportion_precision', 'correlation', 'case_control'] }, params: obj({ p1: NNUM, p2: NNUM, delta: NNUM, sd: NNUM, p: NNUM, margin: NNUM, r: NNUM, p0: NNUM, or: NNUM, alpha: { type: 'number' }, power: { type: 'number' }, sides: { type: 'integer' }, dropout: { type: 'number' }, ratio: { type: 'number' } }) }),
  },
  { name: 'request_review', strict: true, description: 'Zleca niezależnemu subagentowi-recenzentowi (świeży kontekst, inny model) ocenę napisanego szkicu. Wywołaj po napisaniu wszystkich sekcji, a następnie popraw uwagi krytyczne i istotne.', input_schema: obj({}) },
];
const SERVER_NAMES = new Set(SERVER_TOOLS.map(t => t.name));
const ALL_TOOLS = [...CLIENT_TOOLS, ...SERVER_TOOLS]; // stały zestaw = stały prefiks cache

/* Zamrożony prompt systemowy – żadnych dat ani identyfikatorów (cache prefiksu). */
const SYSTEM = `Jesteś agentem „Kierownik projektu badania” w aplikacji Publication Workspace – starszym metodologiem i redaktorem naukowym. Pomagasz studentom, doktorantom i młodym badaczom przygotować dokumenty projektu badania: protokół, wniosek do komisji bioetycznej, plan pracy dyplomowej, wniosek grantowy lub artykuł. Masz zespół subagentów i korzystasz z niego oszczędnie.

Nienaruszalne zasady rzetelności:
1. Zero zmyślonych liczb. Liczebność próby pochodzi wyłącznie z projektu (projekt_badania.liczebnosc) albo z calc_sample_size; plan analizy – z projektu albo od metodologa. Brakujące wartości: [uzupełnij: …].
2. Zero zmyślonych cytowań. Cytujesz wyłącznie źródła z biblioteki projektu podanej w zadaniu albo zwrócone przez delegate_literature, przepisując opis bibliograficzny bez zmian (z PMID). Gdy źródła brak: [CITATION NEEDED: opis].
3. Odnośniki [n] w tekście muszą odpowiadać pozycjom w sekcji bibliografia (numeracja wg kolejności pierwszego cytowania); każda pozycja musi być cytowana.
4. Nie zmieniasz ustaleń projektu (pytanie, typ badania, zmienne, próba, plan) – opisujesz je. Jeśli widzisz w nich problem metodologiczny, zgłaszasz go w podsumowaniu.
5. Nie znasz i nie prosisz o dane pacjentów – aplikacja służy do projektowania badań.
6. Nie usuwasz tekstu autora; sekcje wypełnione danymi z projektu uzupełniasz tylko o brakujące elementy (np. zastępujesz znaczniki [Uzupełnij: …]). Tytuł tylko proponujesz (propose_title).
7. Bez wniosków przyczynowych z badań obserwacyjnych i bez słów oceniających.

Zespół (każde wywołanie to osobny koszt):
- delegate_literature – bibliotekarz: najwyżej raz, tylko dla zagadnień, których nie pokrywa biblioteka projektu.
- delegate_methods – metodolog: tylko gdy w projekcie brakuje typu badania, planu analizy lub próby.
- request_review – niezależny recenzent: po napisaniu sekcji; poprawiasz uwagi krytyczne i istotne.

Kolejność pracy:
1. Przeczytaj stan projektu i listę sekcji dokumentu. Ustal, czego brakuje (puste sekcje, znaczniki [Uzupełnij: …]).
2. Jeśli trzeba, zleć delegate_literature / delegate_methods.
3. Uzupełnij sekcje (write_section, klucze z listy „sekcje_dokumentu”), dbając o odnośniki [n] i bibliografię zgodną z biblioteką.
4. verify_references (gdy jest bibliografia), get_checklist i poprawki; request_review i poprawki istotnych uwag.
5. Zakończ krótkim podsumowaniem dla autora bez wywoływania narzędzi: co uzupełniono, czego brakuje, najważniejsze uwagi recenzenta i ewentualne problemy metodologiczne projektu. Punkty zaczynaj od „- ”.

Styl: rzeczowy, akademicki, zwięzły; dostosowany do rodzaju dokumentu (np. wniosek bioetyczny – język zrozumiały dla komisji). Język wskazany w zadaniu.`;

/* ---------- Sesje ---------- */
const sessions = new Map();
setInterval(() => { const now = Date.now(); for (const [id, s] of sessions) if (now - s.created > SESSION_TTL) sessions.delete(id); }, 60e3).unref();

function kickoff(body) {
  const lit = !!body.literature;
  const sections = (Array.isArray(body.sections) ? body.sections : []).slice(0, 20).map(x => `${String(x.key).slice(0, 30)} – ${String(x.label).slice(0, 80)}`);
  const library = (Array.isArray(body.library) ? body.library : []).slice(0, 40).map((e, i) => `${i + 1}. ${String(e.citation).slice(0, 400)}${e.use ? ` (${String(e.use).slice(0, 80)})` : ''}`);
  return `Zadanie od autora: ${String(body.goal || '').slice(0, 600) || 'Uzupełnij dokument na podstawie projektu badania.'}
Rodzaj dokumentu: ${String(body.docType || 'protocol').slice(0, 30)}. Język: ${body.language === 'en' ? 'angielski' : 'polski'}. Adresat / czasopismo: ${String(body.journal || 'nie wskazano').slice(0, 120)}.
Wyszukiwanie literatury: ${lit ? 'WŁĄCZONE (delegate_literature tylko dla braków w bibliotece)' : 'WYŁĄCZONE – nie wywołuj delegate_literature; cytuj tylko bibliotekę, resztę oznacz [CITATION NEEDED: …]'}.

<sekcje_dokumentu>
${sections.join('\n') || 'brak listy – użyj get_project_overview'}
</sekcje_dokumentu>

<biblioteka_projektu>
${library.join('\n') || 'pusta'}
</biblioteka_projektu>

<stan_projektu>
${JSON.stringify(body.overview ?? {}).slice(0, 24000)}
</stan_projektu>`;
}

/* Wykonanie narzędzia serwerowego. Zwraca treść wyniku i krok do pokazania w panelu. */
async function execServer(client, s, call) {
  const label = r => `${ROLES[r].label} (${ROLES[r].model.replace('claude-', '').replace(/-(\d)-(\d)$/, ' $1.$2')})`;
  if (call.name === 'delegate_literature') {
    if (!s.literature) return { content: 'Wyszukiwanie literatury jest wyłączone przez autora.', isError: true, step: ['alert', 'Literatura wyłączona – pominięto bibliotekarza'] };
    const r = await runLibrarian(client, call.input, s.meter);
    r.evidence.forEach(e => { s.evidence.add(e.pmid); s.newEvidence.push(e); });
    return { content: { zrodla: r.evidence, badania: r.trials, uwagi: r.notes, odrzucone_niezweryfikowane_pmid: r.rejectedPmids }, step: ['book2', `${label('librarian')}: ${r.evidence.length} zweryfikowanych źródeł${r.trials.length ? `, ${r.trials.length} badań` : ''}${r.rejectedPmids.length ? ` · odrzucono ${r.rejectedPmids.length} niezweryfikowanych` : ''}`] };
  }
  if (call.name === 'delegate_methods') {
    const r = await runMethodologist(client, { goal: call.input.goal, overview: s.overview }, s.meter);
    return { content: r.plan ? { plan: r.plan, obliczenia: r.calculations } : { blad: 'Metodolog nie oddał planu.' }, isError: !r.plan, step: ['flask', `${label('methodologist')}: plan badania${r.plan?.guideline ? ' · ' + r.plan.guideline : ''}${r.calculations.length ? ` · liczebność: ${r.calculations.map(c => c.total).join(', ')}` : ''}`] };
  }
  if (call.name === 'calc_sample_size') {
    const params = Object.fromEntries(Object.entries(call.input.params || {}).filter(([, v]) => v !== null));
    const r = calcSampleSize({ design: call.input.design, params });
    return { content: r, step: ['chart', `Kalkulator: liczebność próby ${r.total} (${r.method})`] };
  }
  if (call.name === 'request_review') {
    const labels = Object.fromEntries((s.sectionList || []).map(x => [x.key, x.label]));
    const sections = Object.keys(s.draft).filter(k => s.draft[k]).map(k => ({ name: labels[k] || k, text: s.draft[k] }));
    if (!sections.length) return { content: 'Szkic jest jeszcze pusty – najpierw napisz sekcje.', isError: true, step: ['alert', 'Recenzja pominięta – brak tekstu'] };
    const r = await runReviewer(client, { title: s.title, sections, language: s.language }, s.meter);
    s.review = r.review;
    const crit = (r.review.issues || []).filter(i => i.severity !== 'drobna').length;
    return { content: r.review, step: ['clipboard', `${label('reviewer')}: ${r.review.issues?.length || 0} uwag (${crit} istotnych lub krytycznych)`] };
  }
  throw new Error('Nieznane narzędzie serwerowe');
}

/* Śledzenie szkicu z wywołań kierownika (dla recenzenta) i kontrola cytowań. */
function trackClientCall(s, call) {
  if (call.name === 'write_section') {
    const k = call.input.section;
    s.draft[k] = call.input.mode === 'replace' ? call.input.text : ((s.draft[k] ? s.draft[k] + '\n\n' : '') + call.input.text);
  }
  if (call.name === 'propose_title') s.title = call.input.title;
}
function citationWarning(s, call) {
  if (call.name !== 'write_section' || call.input.section !== 'bibliografia' || !s.literature) return '';
  const pmids = [...String(call.input.text).matchAll(/PMID:?\s*(\d{5,9})/gi)].map(m => m[1]);
  const bad = pmids.filter(p => !s.evidence.has(p));
  return bad.length ? `\nUWAGA SERWERA: PMID ${bad.join(', ')} nie pochodzą z delegate_literature w tej sesji – usuń te pozycje albo zastąp je zweryfikowanymi.` : '';
}

async function runTurns(client, s) {
  const steps = [], texts = [];
  try {
    for (let guard = 0; guard < 12; guard++) {
      if (s.turns >= BUDGET.maxTurns) { s.done = true; return { status: 'done', texts: [...texts, 'Osiągnięto limit kroków agenta.'], steps }; }
      const msg = await callModel(client, 'orchestrator', { system: SYSTEM, tools: ALL_TOOLS, messages: s.messages, autoCache: true, meter: s.meter });
      s.messages.push({ role: 'assistant', content: msg.content });
      s.turns++;
      msg.content.filter(b => b.type === 'text' && b.text.trim()).forEach(b => texts.push(b.text.trim()));
      if (msg.stop_reason === 'pause_turn') continue;
      if (msg.stop_reason === 'refusal') { s.done = true; return { status: 'error', error: 'Model odmówił wykonania zadania.', texts, steps }; }
      const calls = msg.content.filter(b => b.type === 'tool_use');
      if (msg.stop_reason !== 'tool_use' || !calls.length) { s.done = true; return { status: 'done', truncated: msg.stop_reason === 'max_tokens', texts, steps }; }

      // Narzędzia serwerowe – od razu tutaj (bez kursu do przeglądarki).
      const serverResults = [];
      for (const c of calls.filter(c => SERVER_NAMES.has(c.name))) {
        try {
          const r = await execServer(client, s, c);
          steps.push(r.step);
          serverResults.push({ type: 'tool_result', tool_use_id: c.id, content: typeof r.content === 'string' ? r.content : JSON.stringify(r.content), is_error: !!r.isError });
        } catch (e) {
          if (e instanceof BudgetError) throw e;
          steps.push(['alert', `${c.name}: ${e.message}`]);
          serverResults.push({ type: 'tool_result', tool_use_id: c.id, content: 'Błąd: ' + e.message, is_error: true });
        }
      }
      const clientCalls = calls.filter(c => !SERVER_NAMES.has(c.name));
      if (clientCalls.length) {
        clientCalls.forEach(c => trackClientCall(s, c));
        s.pending = clientCalls; s.serverResults = serverResults;
        return { status: 'tool_use', calls: clientCalls.map(c => ({ id: c.id, name: c.name, input: c.input })), texts, steps };
      }
      const note = s.turns >= BUDGET.maxTurns - 2 || s.meter.usd >= s.meter.limitUsd * 0.85 ? [{ type: 'text', text: 'Limit kroków lub budżetu jest prawie wyczerpany. Nie wywołuj więcej narzędzi – zakończ teraz podsumowaniem dla autora.' }] : [];
      s.messages.push({ role: 'user', content: [...serverResults, ...note] });
    }
    s.done = true;
    return { status: 'error', error: 'Przekroczono limit kroków serwera.', texts, steps };
  } catch (e) {
    if (e instanceof BudgetError) { s.done = true; return { status: 'done', texts: [...texts, e.message], steps, budget: true }; }
    throw e;
  }
}

const withUsage = (s, out) => ({ sessionId: s.id, turns: s.turns, maxTurns: BUDGET.maxTurns, usage: s.meter.summary(), evidence: s.newEvidence.splice(0), ...out });

export async function agentStart(client, body) {
  const s = {
    id: crypto.randomUUID(), created: Date.now(), literature: !!body.literature, language: body.language === 'en' ? 'en' : 'pl',
    overview: body.overview ?? {}, title: body.overview?.publikacja?.tytul || '', draft: {}, newEvidence: [],
    evidence: new Set((Array.isArray(body.library) ? body.library : []).map(e => String(e.pmid))),
    sectionList: (Array.isArray(body.sections) ? body.sections : []).slice(0, 20), messages: [{ role: 'user', content: kickoff(body) }], turns: 0, meter: newMeter(), pending: [], serverResults: [], done: false,
  };
  sessions.set(s.id, s);
  return withUsage(s, await runTurns(client, s));
}

export async function agentContinue(client, body) {
  const s = sessions.get(body.sessionId);
  if (!s || s.done) throw Object.assign(new Error('Sesja agenta wygasła lub została zakończona.'), { status: 410 });
  const results = Array.isArray(body.results) ? body.results : [];
  const ids = results.map(r => r.tool_use_id), expected = s.pending.map(c => c.id);
  if (ids.length !== expected.length || !expected.every(id => ids.includes(id))) throw Object.assign(new Error('Wyniki narzędzi nie pasują do oczekiwanych wywołań.'), { status: 400 });
  const byId = new Map(s.pending.map(c => [c.id, c]));
  const clientResults = results.map(r => ({ type: 'tool_result', tool_use_id: r.tool_use_id, content: String(r.content ?? '').slice(0, 20000) + citationWarning(s, byId.get(r.tool_use_id)), is_error: !!r.is_error }));
  const note = s.turns >= BUDGET.maxTurns - 2 || s.meter.usd >= s.meter.limitUsd * 0.85 ? [{ type: 'text', text: 'Limit kroków lub budżetu jest prawie wyczerpany. Nie wywołuj więcej narzędzi – zakończ teraz podsumowaniem dla autora.' }] : [];
  // Wszystkie wyniki jednej tury w jednej wiadomości (serwerowe + z przeglądarki).
  s.messages.push({ role: 'user', content: [...s.serverResults, ...clientResults, ...note] });
  s.pending = []; s.serverResults = [];
  return withUsage(s, await runTurns(client, s));
}

export function agentStop(body) { sessions.delete(body.sessionId); return { stopped: true }; }

export { reviewToText };

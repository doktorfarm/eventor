// Subagenci: każdy działa w świeżym kontekście, na własnym (zwykle tańszym) modelu
// i oddaje kierownikowi zwięzły, sprawdzony wynik – ciężkie dane zostają w jego kontekście.

import { callModel, textOf } from './llm.mjs';
import { calcSampleSize } from '../../../public/workspace/assets/lib/samplesize.mjs';
import { searchPubmed, searchTrials } from '../science.mjs';

const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const NNUM = { anyOf: [{ type: 'number' }, { type: 'null' }] };
const toolResult = (id, content, isError = false) => ({ type: 'tool_result', tool_use_id: id, content: typeof content === 'string' ? content : JSON.stringify(content), is_error: isError });

/* Mała pętla narzędzi dla subagenta. Kończy się, gdy model wywoła narzędzie „submit”. */
async function miniLoop(client, role, { system, tools, firstMessage, submitName, exec, meter, maxTurns = 6 }) {
  const messages = [{ role: 'user', content: firstMessage }];
  for (let turn = 0; turn < maxTurns; turn++) {
    const msg = await callModel(client, role, { system, tools, messages, autoCache: true, meter });
    messages.push({ role: 'assistant', content: msg.content });
    const calls = msg.content.filter(b => b.type === 'tool_use');
    const submit = calls.find(c => c.name === submitName);
    if (submit) return { result: submit.input, turns: turn + 1 };
    if (msg.stop_reason !== 'tool_use' || !calls.length) return { result: null, text: textOf(msg), turns: turn + 1 };
    const results = [];
    for (const c of calls) {
      try { results.push(toolResult(c.id, await exec(c.name, c.input))); }
      catch (e) { results.push(toolResult(c.id, 'Błąd: ' + e.message, true)); }
    }
    if (turn === maxTurns - 2) results.push({ type: 'text', text: `To ostatnia tura – wywołaj teraz ${submitName} z tym, co masz.` });
    messages.push({ role: 'user', content: results });
  }
  return { result: null, turns: maxTurns };
}

/* ================= Bibliotekarz (wyszukiwanie literatury) ================= */
const LIBRARIAN_SYSTEM = `Jesteś bibliotekarzem naukowym w aplikacji Publication Workspace. Szukasz literatury w PubMed (narzędzie search_pubmed) i badań w rejestrze ClinicalTrials.gov (search_clinical_trials).
Zasady:
- Zapytania formułujesz po angielsku, na poziomie tematu (terminy MeSH, operatory AND/OR). Nie umieszczasz w nich żadnych danych z projektu.
- Wykonujesz 2–5 celowanych wyszukiwań. Wybierasz prace najbardziej trafne dla pytań kierownika: przeglądy systematyczne, duże kohorty, prace z ostatnich 10 lat, a także prace o odmiennych wynikach.
- Zwracasz wyłącznie prace, które pojawiły się w wynikach narzędzi, z ich PMID. Niczego nie dopisujesz z pamięci.
- Na koniec wywołujesz submit_evidence: 4–10 pozycji, każda z jednym zdaniem, do czego się przydaje (np. „tło epidemiologiczne”, „porównanie z naszym wynikiem”).`;

const LIBRARIAN_TOOLS = [
  { name: 'search_pubmed', strict: true, description: 'Przeszukuje PubMed i zwraca prace z PMID, tytułem, czasopismem i rokiem. Wywołuj dla każdego zagadnienia z listy kierownika.', input_schema: obj({ query: { type: 'string', description: 'Zapytanie PubMed po angielsku' } }) },
  { name: 'search_clinical_trials', strict: true, description: 'Przeszukuje ClinicalTrials.gov. Wywołaj, gdy kierownik pyta o trwające lub zakończone badania.', input_schema: obj({ query: { type: 'string', description: 'Temat po angielsku' } }) },
  {
    name: 'submit_evidence', strict: true, description: 'Oddaje kierownikowi wybrane źródła. Wywołaj jako ostatni krok.',
    input_schema: obj({
      evidence: { type: 'array', items: obj({ pmid: { type: 'string' }, use: { type: 'string', description: 'Jedno zdanie: do czego przyda się ta praca' } }) },
      trials: { type: 'array', items: obj({ nct: { type: 'string' }, use: { type: 'string' } }) },
      notes: { type: 'string', description: 'Krótko: luki w literaturze, czego nie znaleziono' },
    }),
  },
];

export async function runLibrarian(client, { questions, topic }, meter, deps = { searchPubmed, searchTrials }) {
  const seen = new Map(), seenTrials = new Map();
  const exec = async (name, input) => {
    if (name === 'search_pubmed') {
      const out = await deps.searchPubmed(input.query, 8);
      out.items.forEach(i => seen.set(i.pmid, i));
      return { total: out.total, items: out.items.map(i => ({ pmid: i.pmid, title: i.title, journal: i.journal, year: i.year, type: i.types })) };
    }
    if (name === 'search_clinical_trials') {
      const out = await deps.searchTrials(input.query, 6);
      out.items.forEach(t => seenTrials.set(t.nct, t));
      return { total: out.total, items: out.items.map(t => ({ nct: t.nct, title: t.title, status: t.status, phase: t.phase, n: t.enrollment })) };
    }
    throw new Error('Nieznane narzędzie');
  };
  const first = `Temat projektu: ${String(topic || '').slice(0, 300)}\nPytania kierownika:\n${(questions || []).slice(0, 6).map((q, i) => `${i + 1}. ${String(q).slice(0, 300)}`).join('\n')}`;
  const { result, turns } = await miniLoop(client, 'librarian', { system: LIBRARIAN_SYSTEM, tools: LIBRARIAN_TOOLS, firstMessage: first, submitName: 'submit_evidence', exec, meter });
  // Kontrola w kodzie: zostają tylko PMID/NCT, które naprawdę zwróciły bazy w tej sesji.
  const picked = (result?.evidence || []).filter(e => seen.has(e.pmid));
  const rejected = (result?.evidence || []).filter(e => !seen.has(e.pmid)).map(e => e.pmid);
  const evidence = (picked.length ? picked : [...seen.values()].slice(0, 6).map(i => ({ pmid: i.pmid, use: 'wynik wyszukiwania' })))
    .map(e => { const i = seen.get(e.pmid); return { pmid: i.pmid, citation: i.citation, year: i.year, use: e.use }; });
  const trials = (result?.trials || []).filter(t => seenTrials.has(t.nct)).map(t => { const x = seenTrials.get(t.nct); return { nct: x.nct, title: x.title, status: x.status, phase: x.phase, n: x.enrollment, use: t.use }; });
  return { evidence, trials, notes: result?.notes || '', rejectedPmids: rejected, turns };
}

/* ================= Metodolog (plan badania i analizy) ================= */
const METHODOLOGIST_SYSTEM = `Jesteś metodologiem i statystykiem w aplikacji Publication Workspace. Na podstawie zbiorczego stanu projektu proponujesz plan badania: typ badania, właściwe wytyczne raportowania (STROBE dla obserwacyjnych, CARE dla opisów i serii przypadków, CHERRIES/CROSS dla ankiet, PRISMA-P dla przeglądów), punkt końcowy, zmienne, testy statystyczne i ograniczenia.
Zasady:
- Liczebności próby NIGDY nie liczysz sam – używasz narzędzia calc_sample_size i przepisujesz jego wynik. Założenia (np. oczekiwane proporcje) jawnie nazywasz założeniami i podajesz, skąd mogłyby pochodzić.
- Testy dobierasz do typu zmiennych i hipotez; podajesz alternatywę nieparametryczną i sposób postępowania z brakami danych.
- Na koniec wywołujesz submit_plan.`;

const METHODOLOGIST_TOOLS = [
  {
    name: 'calc_sample_size', strict: true,
    description: 'Liczy liczebność próby wzorami zamkniętymi. Wywołaj zawsze, gdy plan wymaga liczebności.',
    input_schema: obj({
      design: { type: 'string', enum: ['two_proportions', 'two_means', 'proportion_precision', 'correlation', 'case_control'] },
      params: obj({
        p1: NNUM, p2: NNUM, delta: NNUM, sd: NNUM,
        p: NNUM, margin: NNUM, r: NNUM, p0: NNUM, or: NNUM,
        alpha: { type: 'number' }, power: { type: 'number' }, sides: { type: 'integer' }, dropout: { type: 'number' }, ratio: { type: 'number' },
      }),
    }),
  },
  {
    name: 'submit_plan', strict: true, description: 'Oddaje plan kierownikowi. Wywołaj jako ostatni krok.',
    input_schema: obj({
      design: { type: 'string' }, guideline: { type: 'string' }, primary_endpoint: { type: 'string' },
      variables: { type: 'array', items: { type: 'string' } }, statistics: { type: 'array', items: { type: 'string' } },
      sample_size: { type: 'string', description: 'Wynik z calc_sample_size z założeniami albo informacja, że nie dotyczy' },
      limitations: { type: 'array', items: { type: 'string' } },
    }),
  },
];

export async function runMethodologist(client, { goal, overview }, meter) {
  const calcs = [];
  const exec = async (name, input) => {
    if (name !== 'calc_sample_size') throw new Error('Nieznane narzędzie');
    const params = Object.fromEntries(Object.entries(input.params || {}).filter(([, v]) => v !== null));
    const out = calcSampleSize({ design: input.design, params });
    calcs.push(out); return out;
  };
  const first = `Cel autora: ${String(goal || 'nie podano').slice(0, 600)}\n\n<stan_projektu>\n${JSON.stringify(overview ?? {}).slice(0, 12000)}\n</stan_projektu>`;
  const { result, turns } = await miniLoop(client, 'methodologist', { system: METHODOLOGIST_SYSTEM, tools: METHODOLOGIST_TOOLS, firstMessage: first, submitName: 'submit_plan', exec, meter });
  return { plan: result, calculations: calcs, turns };
}

/* ================= Recenzent (niezależny, świeży kontekst, uporządkowany wynik) ================= */
const REVIEWER_SYSTEM = `Jesteś niezależnym, wymagającym recenzentem czasopisma medycznego („Reviewer #2”). Nie znasz autora ani procesu powstawania tekstu – oceniasz wyłącznie przedstawiony szkic.
Oceniasz: overclaiming (np. przyczynowość z korelacji), kontrolę i grupę odniesienia, statystykę (testy, p, przedziały ufności, korekty), aktualność i dobór literatury, spójność liczb między sekcjami, cytowania (każdy odnośnik [n] musi mieć pozycję w piśmiennictwie).
Dla najważniejszych twierdzeń przypisujesz etykietę: DANE (poparte wynikami pracy), ŹRÓDŁO (oparte na cytowaniu), BRAK DOWODU, NADINTERPRETACJA.
Nie wymyślasz faktów ani źródeł. Jeśli czegoś nie da się ocenić z tekstu, mówisz to wprost.`;

export const REVIEW_SCHEMA = {
  type: 'json_schema',
  schema: obj({
    overall: { type: 'string' },
    claims: { type: 'array', items: obj({ quote: { type: 'string' }, label: { type: 'string', enum: ['DANE', 'ŹRÓDŁO', 'BRAK DOWODU', 'NADINTERPRETACJA'] }, comment: { type: 'string' } }) },
    issues: { type: 'array', items: obj({ severity: { type: 'string', enum: ['krytyczna', 'istotna', 'drobna'] }, text: { type: 'string' } }) },
    todo: { type: 'array', items: { type: 'string' } },
  }),
};

export async function runReviewer(client, { title, sections, language }, meter) {
  const body = (sections || []).filter(s => s.text).map(s => `## ${String(s.name).slice(0, 60)}\n${String(s.text).slice(0, 9000)}`).join('\n\n');
  if (!body) throw Object.assign(new Error('Szkic jest pusty – nie ma czego recenzować.'), { status: 400 });
  const msg = await callModel(client, 'reviewer', {
    system: REVIEWER_SYSTEM, format: REVIEW_SCHEMA, meter,
    messages: [{ role: 'user', content: `Język recenzji: ${language === 'en' ? 'angielski' : 'polski'}.\n\n<manuskrypt>\n# ${String(title || '').slice(0, 300)}\n\n${body}\n</manuskrypt>` }],
  });
  let review;
  try { review = JSON.parse(textOf(msg)); } catch { review = { overall: textOf(msg), claims: [], issues: [], todo: [] }; }
  return { review, model: msg.model };
}

// Wersja tekstowa recenzji dla interfejsu (te same etykiety, które aplikacja koloruje).
export function reviewToText(r) {
  const lines = [`Ocena ogólna:\n${r.overall || ''}`];
  if (r.claims?.length) lines.push('Twierdzenia i dowody:\n' + r.claims.map(c => `- [${c.label}] „${c.quote}” – ${c.comment}`).join('\n'));
  if (r.issues?.length) lines.push('Uwagi recenzenta:\n' + r.issues.map(i => `- (${i.severity}) ${i.text}`).join('\n'));
  if (r.todo?.length) lines.push('Do poprawy przed wysłaniem:\n' + r.todo.map(t => `- ${t}`).join('\n'));
  return lines.join('\n\n');
}

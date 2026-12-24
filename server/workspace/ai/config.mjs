// Konfiguracja modeli, ról i budżetów – jedno miejsce do strojenia kosztów.
// Każdą wartość można nadpisać zmienną środowiskową (np. PW_MODEL_LIBRARIAN=claude-sonnet-5-5).

const env = (k, d) => process.env[k] ?? d;
const num = (k, d) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d; };

// Ceny w USD za 1 mln tokenów (cache write 5 min = 1,25 × wejście). Źródło: cennik Claude API (11.2026).
export const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.20, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.10, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.10, output: 0.50, cacheRead: 0.01, cacheWrite: 0.125 },
  // modele zapasowe (fallback po odmowie) – liczone ostrożnie po stawkach Opusa, jeśli brak wpisu
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.50, cacheWrite: 6.25 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.20, cacheWrite: 2.5 },
};

// Role agentów. Dobór wg zaleceń: najpierw obniżamy effort, tańszy model tylko tam,
// gdzie zadanie jest samodzielne i „ciężkie” (wyszukiwanie), a nie w łańcuchu decyzji.
export const ROLES = {
  orchestrator: { label: 'Kierownik', model: env('PW_MODEL_ORCHESTRATOR', 'claude-opus-5-5'), effort: env('PW_EFFORT_ORCHESTRATOR', 'medium'), maxTokens: 32000 },
  librarian: { label: 'Bibliotekarz', model: env('PW_MODEL_LIBRARIAN', 'claude-haiku-5-5'), effort: env('PW_EFFORT_LIBRARIAN', 'low'), maxTokens: 8000, escalateTo: 'methodologist' },
  methodologist: { label: 'Metodolog', model: env('PW_MODEL_METHODOLOGIST', 'claude-sonnet-5-5'), effort: env('PW_EFFORT_METHODOLOGIST', 'medium'), maxTokens: 16000 },
  reviewer: { label: 'Recenzent', model: env('PW_MODEL_REVIEWER', 'claude-sonnet-5-5'), effort: env('PW_EFFORT_REVIEWER', 'medium'), maxTokens: 16000 },
  writer: { label: 'Redaktor', model: env('PW_MODEL_WRITER', 'claude-sonnet-5-5'), effort: env('PW_EFFORT_WRITER', 'low'), maxTokens: 8000 },
};

// Modele z serwerowym fallbackiem po odmowie (Haiku go nie ma – tam eskalujemy w kodzie).
export const SERVER_FALLBACK = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);

export const BUDGET = {
  monthlyUsd: num('PW_MONTHLY_BUDGET_USD', 20),   // twardy limit miesięczny dla całej instalacji
  sessionUsd: num('PW_SESSION_BUDGET_USD', 1.5),  // twardy limit na jeden przebieg agenta
  maxTurns: num('PW_AGENT_MAX_TURNS', 24),         // limit wywołań kierownika na sesję
};

export function priceFor(model) { return PRICES[model] || PRICES['claude-opus-5-5']; }

// Koszt jednego wywołania z pól usage (wejście bez cache, zapis i odczyt cache, wyjście).
export function costOf(model, u) {
  const p = priceFor(model);
  let inputRate = p.input, outputRate = p.output;
  // Haiku 5.5: stawka x5 dla promptów > 100k tokenów
  const promptTotal = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  if (model === 'claude-haiku-5-5' && promptTotal > 100_000) { inputRate = 0.5; outputRate = 2.5; }
  return ((u.input_tokens || 0) * inputRate + (u.output_tokens || 0) * outputRate
    + (u.cache_read_input_tokens || 0) * p.cacheRead + (u.cache_creation_input_tokens || 0) * p.cacheWrite) / 1e6;
}

// Jedna brama do modeli: cache promptów, fallback, eskalacja, budżet i księgowanie kosztów.
// Każde wywołanie AI w aplikacji przechodzi przez callModel().

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES, SERVER_FALLBACK, BUDGET, costOf } from './config.mjs';

const DATA_DIR = process.env.PW_DATA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const LEDGER = path.join(DATA_DIR, 'usage.json');

export class BudgetError extends Error { constructor(msg) { super(msg); this.status = 402; } }

/* ---------- Księga zużycia (lokalny plik, bez treści promptów) ---------- */
const month = () => new Date().toISOString().slice(0, 7);
function emptyLedger() { return { month: month(), usd: 0, requests: 0, byRole: {}, byModel: {} }; }
let ledger = null;
export function readLedger() {
  if (ledger && ledger.month === month()) return ledger;
  try { const l = JSON.parse(fs.readFileSync(LEDGER, 'utf8')); ledger = l.month === month() ? l : emptyLedger(); }
  catch { ledger = emptyLedger(); }
  return ledger;
}
function record(role, model, usage, usd) {
  const l = readLedger();
  l.usd += usd; l.requests++;
  const r = (l.byRole[role] ||= { usd: 0, requests: 0 }); r.usd += usd; r.requests++;
  const m = (l.byModel[model] ||= { usd: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
  m.usd += usd; m.input += usage.input_tokens || 0; m.output += usage.output_tokens || 0;
  m.cacheRead += usage.cache_read_input_tokens || 0; m.cacheWrite += usage.cache_creation_input_tokens || 0;
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(l, null, 1)); } catch { /* księga pomocnicza – brak zapisu nie blokuje pracy */ }
}
export function resetLedgerForTests() { ledger = emptyLedger(); }

export function assertMonthlyBudget() {
  const l = readLedger();
  if (l.usd >= BUDGET.monthlyUsd) throw new BudgetError(`Wyczerpano miesięczny budżet AI (${BUDGET.monthlyUsd.toFixed(2)} USD). Zwiększ PW_MONTHLY_BUDGET_USD albo poczekaj do nowego miesiąca.`);
}

/* ---------- Licznik sesji (agent + subagenci) ---------- */
export function newMeter(limitUsd = BUDGET.sessionUsd) {
  return {
    limitUsd, usd: 0, byRole: {},
    add(role, model, usage, usd) {
      this.usd += usd;
      const r = (this.byRole[role] ||= { model, usd: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0 });
      r.model = model; r.usd += usd; r.calls++;
      r.input += usage.input_tokens || 0; r.output += usage.output_tokens || 0;
      r.cacheRead += usage.cache_read_input_tokens || 0; r.cacheWrite += usage.cache_creation_input_tokens || 0;
    },
    exceeded() { return this.usd >= this.limitUsd; },
    summary() { return { usd: +this.usd.toFixed(4), limitUsd: this.limitUsd, byRole: this.byRole }; },
  };
}

/* ---------- Wywołanie modelu ----------
   - system zamrożony i oznaczony jawnym punktem cache (wspólny dla wszystkich rozmów tej roli),
   - autoCache: automatyczny punkt cache na końcu rosnącej rozmowy (pętle agentów),
   - narzędzia sortowane po nazwie (deterministyczny prefiks),
   - strumieniowanie + finalMessage() (bez limitów czasu przy dużych odpowiedziach). */
export async function callModel(client, roleName, { system, tools, messages, autoCache = false, format, meter }) {
  assertMonthlyBudget();
  if (meter?.exceeded()) throw new BudgetError(`Przekroczono budżet sesji (${meter.limitUsd.toFixed(2)} USD).`);
  const role = ROLES[roleName];
  if (!role) throw new Error('Nieznana rola: ' + roleName);
  const params = {
    model: role.model,
    max_tokens: role.maxTokens,
    output_config: { effort: role.effort, ...(format ? { format } : {}) },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages,
  };
  if (tools?.length) params.tools = [...tools].sort((a, b) => a.name.localeCompare(b.name));
  if (autoCache) params.cache_control = { type: 'ephemeral' };
  if (SERVER_FALLBACK.has(role.model)) { params.betas = ['server-side-fallback-2026-07-01']; params.fallbacks = 'default'; }

  const msg = await client.beta.messages.stream(params).finalMessage();
  const model = msg.model || role.model;
  const usd = costOf(model, msg.usage || {});
  record(roleName, model, msg.usage || {}, usd);
  meter?.add(roleName, model, msg.usage || {}, usd);

  // Haiku nie ma serwerowego fallbacku – po odmowie powtarzamy zadanie na mocniejszej roli.
  if (msg.stop_reason === 'refusal' && role.escalateTo) {
    return callModel(client, role.escalateTo, { system, tools, messages, autoCache, format, meter });
  }
  return msg;
}

export const textOf = msg => (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();

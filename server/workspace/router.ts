import Anthropic from '@anthropic-ai/sdk';
import express from 'express';
import { agentContinue, agentStart, agentStop } from './agent.mjs';
import { BUDGET, PRICES, ROLES } from './ai/config.mjs';
import { callModel, newMeter, readLedger, textOf } from './ai/llm.mjs';
import { reviewToText, runReviewer } from './ai/subagents.mjs';
import { buildDocx } from './docx.mjs';
import { buildWorkbook } from './export.mjs';
import { searchPubmed, searchTrials, verifyReferences } from './science.mjs';
import { containsPII, writingPrompt, WRITER_SYSTEM } from './tasks.mjs';

/*
 * Server side of the Publication Workspace module, mounted at /api/workspace
 * behind requireUser. AI needs its own ANTHROPIC_API_KEY; the rest works without it.
 */
const NO_KEY = 'Asystent AI w Publication Workspace nie jest jeszcze włączony: administrator musi dodać na serwerze klucz ANTHROPIC_API_KEY.';
const PII_BLOCKED = 'Wykryto możliwe dane identyfikujące. Żądanie zostało zablokowane i nic nie wysłano do AI.';

let client: Anthropic | null = null;
function getClient() {
  if (!client && process.env.ANTHROPIC_API_KEY) client = new Anthropic();
  return client;
}

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });
const text = (value: unknown, max: number) => String(value ?? '').slice(0, max);

/** Refuses personal data and requests made before the key is set. */
function aiClient(body: unknown) {
  if (containsPII(body)) throw fail(400, PII_BLOCKED);
  const c = getClient();
  if (!c) throw fail(503, NO_KEY);
  return c;
}

export const workspaceRouter = express.Router();
workspaceRouter.use(express.json({ limit: '2mb' }));

const handle =
  (run: (req: express.Request, res: express.Response) => Promise<unknown>): express.RequestHandler =>
  (req, res, next) => {
    run(req, res).then((out) => out !== undefined && res.json(out), next);
  };

const roles = <T,>(pick: (role: (typeof ROLES)[keyof typeof ROLES]) => T) =>
  Object.fromEntries(Object.entries(ROLES).map(([key, role]) => [key, pick(role)]));

workspaceRouter.get('/ai/status', (_req, res) => {
  const available = getClient() !== null;
  res.json({ available, model: ROLES.orchestrator.model, roles: roles((r) => r.model), reason: available ? null : NO_KEY });
});

workspaceRouter.get('/ai/usage', (_req, res) => {
  res.json({
    ...readLedger(),
    budget: BUDGET,
    roles: roles(({ label, model, effort }) => ({ label, model, effort })),
    prices: PRICES,
  });
});

workspaceRouter.post('/ai/review', handle(async ({ body }) => {
  const c = aiClient(body);
  const meter = newMeter(BUDGET.sessionUsd);
  const sections = (Array.isArray(body?.sections) ? body.sections : [])
    .slice(0, 8)
    .map((s: { name?: unknown; text?: unknown }) => ({ name: s.name, text: s.text }));
  const r = await runReviewer(c, { title: body?.title, sections, language: body?.language }, meter);
  return { text: reviewToText(r.review), review: r.review, model: r.model, usage: meter.summary() };
}));

workspaceRouter.post('/ai/:task(results|discussion)', handle(async ({ params, body }) => {
  const c = aiClient(body);
  const meter = newMeter(BUDGET.sessionUsd);
  const msg = await callModel(c, 'writer', {
    system: WRITER_SYSTEM,
    messages: [{ role: 'user', content: writingPrompt(params.task, body ?? {}) }],
    meter,
  } as Parameters<typeof callModel>[2]);
  if (msg.stop_reason === 'refusal') throw fail(422, 'Model odmówił wykonania tego zadania.');
  const answer = textOf(msg);
  if (!answer) throw fail(502, 'Model nie zwrócił tekstu.');
  return { text: answer, model: msg.model, truncated: msg.stop_reason === 'max_tokens', usage: meter.summary() };
}));

workspaceRouter.post('/agent/start', handle(async ({ body }) => agentStart(aiClient(body), body)));
workspaceRouter.post('/agent/continue', handle(async ({ body }) => agentContinue(aiClient(body), body)));
workspaceRouter.post('/agent/stop', handle(async ({ body }) => agentStop(body ?? {})));

workspaceRouter.post('/science/verify', handle(async ({ body }) => ({
  results: await verifyReferences(Array.isArray(body?.refs) ? body.refs : []),
})));
workspaceRouter.get('/science/:source(pubmed|trials)', handle(async ({ params, query }) => {
  const term = text(query.q, 200).trim();
  if (!term) throw fail(400, 'Podaj frazę wyszukiwania.');
  if (containsPII(term)) throw fail(400, 'Fraza wygląda na dane identyfikujące, więc wyszukiwanie zostało zablokowane.');
  const max = Math.min(20, Number(query.max) || 8);
  return params.source === 'pubmed' ? searchPubmed(term, max) : searchTrials(term, max);
}));

const sendFile = (res: express.Response, type: string, name: string, data: Uint8Array | ArrayBuffer) => {
  res.setHeader('Content-Type', `application/vnd.openxmlformats-officedocument.${type}`);
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(Buffer.from(data as ArrayBuffer));
};
// Only variable definitions and document text: patient files never leave the browser.
workspaceRouter.post('/export/xlsx', handle(async ({ body }, res) => {
  const data = await buildWorkbook({
    projectName: text(body?.projectName, 200) || 'Projekt',
    studyType: text(body?.studyType, 100),
    guideline: text(body?.guideline, 100),
    variables: body?.variables,
  });
  sendFile(res, 'spreadsheetml.sheet', 'szablon_danych.xlsx', data);
}));
workspaceRouter.post('/export/docx', handle(async ({ body }, res) => {
  sendFile(res, 'wordprocessingml.document', 'dokument.docx', await buildDocx(body ?? {}));
}));

workspaceRouter.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof Anthropic.APIError) {
    console.error('[Workspace AI]', err.message);
    const [status, message] =
      err instanceof Anthropic.AuthenticationError ? [502, 'Nieprawidłowy klucz API po stronie serwera.']
      : err instanceof Anthropic.RateLimitError ? [429, 'Przekroczono limit zapytań do AI. Spróbuj za chwilę.']
      : [502, 'Usługa AI jest chwilowo niedostępna.'];
    res.status(status as number).json({ error: message });
    return;
  }
  if (!err.status) console.error('[Workspace]', err);
  res.status(err.status ?? 500).json({
    error: err.status === 413 ? 'Dokument jest za duży (limit 2 MB).' : err.status ? err.message : 'Błąd serwera. Spróbuj ponownie za chwilę.',
  });
});

// Warstwa AI na udawanym modelu: cache, fallback, eskalacja, budżet, subagenci, kierownik.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

process.env.PW_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-test-'));
const { costOf } = await import('../../server/workspace/ai/config.mjs');
const { callModel, newMeter, BudgetError, resetLedgerForTests, readLedger } = await import('../../server/workspace/ai/llm.mjs');
const { runLibrarian } = await import('../../server/workspace/ai/subagents.mjs');
const { agentStart, agentContinue } = await import('../../server/workspace/agent.mjs');

const usage = (i = 1000, o = 200, cr = 0, cw = 0) => ({ input_tokens: i, output_tokens: o, cache_read_input_tokens: cr, cache_creation_input_tokens: cw });
// Udawany klient: kolejne odpowiedzi ze scenariusza, zapis wysłanych żądań.
function mockClient(script) {
  const sent = []; let i = 0;
  return { sent, beta: { messages: { stream: params => ({ finalMessage: async () => { sent.push(params); const r = typeof script === 'function' ? script(params, i) : script[i]; i++; if (!r) throw new Error('scenariusz wyczerpany'); return { model: params.model, usage: usage(), ...r }; } }) } } };
}
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input });

test('koszt: Opus 5.5 z odczytem z cache jest wyraźnie tańszy', () => {
  const noCache = costOf('claude-opus-5-5', usage(10000, 500));
  const cached = costOf('claude-opus-5-5', usage(500, 500, 9500, 0));
  assert.ok(Math.abs(noCache - 0.05) < 1e-9);
  assert.ok(cached < noCache * 0.35, `${cached} vs ${noCache}`);
  assert.ok(costOf('claude-haiku-5-5', usage(10000, 500)) < noCache / 30);
});

test('callModel: zamrożony system z cache, sortowane narzędzia, automatyczny cache, fallback tylko dla Opus/Sonnet', async () => {
  resetLedgerForTests();
  const c = mockClient([{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }, { stop_reason: 'end_turn', content: [] }]);
  await callModel(c, 'orchestrator', { system: 'S', tools: [{ name: 'zeta' }, { name: 'alfa' }], messages: [{ role: 'user', content: 'x' }], autoCache: true });
  const p = c.sent[0];
  assert.deepEqual(p.system[0].cache_control, { type: 'ephemeral' });
  assert.deepEqual(p.cache_control, { type: 'ephemeral' });
  assert.deepEqual(p.tools.map(t => t.name), ['alfa', 'zeta']);
  assert.equal(p.fallbacks, 'default');
  assert.equal(p.output_config.effort, 'medium');
  await callModel(c, 'librarian', { system: 'S', messages: [{ role: 'user', content: 'x' }] });
  assert.equal(c.sent[1].model, 'claude-haiku-5-5');
  assert.equal(c.sent[1].fallbacks, undefined);
  assert.equal(c.sent[1].cache_control, undefined);
  assert.equal(readLedger().requests, 2);
});

test('callModel: odmowa Haiku → eskalacja na mocniejszy model', async () => {
  const c = mockClient([{ stop_reason: 'refusal', content: [] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }]);
  const msg = await callModel(c, 'librarian', { system: 'S', messages: [{ role: 'user', content: 'x' }] });
  assert.equal(c.sent[1].model, 'claude-sonnet-5-5');
  assert.equal(msg.stop_reason, 'end_turn');
});

test('budżet sesji: po przekroczeniu kolejne wywołanie jest blokowane', async () => {
  const meter = newMeter(0.001);
  const c = mockClient(() => ({ stop_reason: 'end_turn', content: [] }));
  await callModel(c, 'orchestrator', { system: 'S', messages: [{ role: 'user', content: 'x' }], meter });
  await assert.rejects(() => callModel(c, 'orchestrator', { system: 'S', messages: [{ role: 'user', content: 'x' }], meter }), BudgetError);
});

test('bibliotekarz: zmyślony PMID jest odrzucany, zostają tylko wyniki z PubMed', async () => {
  const deps = {
    searchPubmed: async () => ({ total: 2, items: [{ pmid: '111', title: 'A', journal: 'J', year: '2020', types: [], citation: 'Autor A. A. J. 2020. PMID: 111.' }, { pmid: '222', title: 'B', journal: 'J', year: '2021', types: [], citation: 'Autor B. B. J. 2021. PMID: 222.' }] }),
    searchTrials: async () => ({ total: 0, items: [] }),
  };
  const c = mockClient([
    { stop_reason: 'tool_use', content: [toolUse('t1', 'search_pubmed', { query: 'q' })] },
    { stop_reason: 'tool_use', content: [toolUse('t2', 'submit_evidence', { evidence: [{ pmid: '111', use: 'tło' }, { pmid: '99999999', use: 'zmyślony' }], trials: [], notes: '' })] },
  ]);
  const r = await runLibrarian(c, { topic: 't', questions: ['q'] }, newMeter(), deps);
  assert.deepEqual(r.evidence.map(e => e.pmid), ['111']);
  assert.deepEqual(r.rejectedPmids, ['99999999']);
  assert.match(r.evidence[0].citation, /PMID: 111/);
});

test('kierownik: narzędzia serwerowe bez kursu do przeglądarki, scalanie wyników, ostrzeżenie o cytowaniu, niezależny recenzent', async () => {
  let k = 0;
  const c = mockClient(params => {
    if (params.model === 'claude-sonnet-5-5') return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ overall: 'ok', claims: [], issues: [{ severity: 'istotna', text: 'brak p' }], todo: [] }) }] };
    return [
      { stop_reason: 'tool_use', content: [toolUse('s1', 'calc_sample_size', { design: 'two_means', params: { delta: 0.5, sd: 1, alpha: 0.05, power: 0.8, sides: 2, dropout: 0, ratio: 1, p1: null, p2: null, p: null, margin: null, r: null, p0: null, or: null } })] },
      { stop_reason: 'tool_use', content: [toolUse('c1', 'write_section', { section: 'bibliografia', mode: 'replace', text: '1. X. PMID: 12345678.' }), toolUse('s2', 'calc_sample_size', { design: 'correlation', params: { r: 0.3, alpha: 0.05, power: 0.8, sides: 2, dropout: 0, ratio: 1, p1: null, p2: null, delta: null, sd: null, p: null, margin: null, p0: null, or: null } })] },
      { stop_reason: 'tool_use', content: [toolUse('s3', 'request_review', {})] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Gotowe.\n- punkt' }] },
    ][k++] || null;
  });
  const a = await agentStart(c, { goal: 'g', literature: true, overview: {} });
  assert.equal(a.status, 'tool_use');
  assert.deepEqual(a.calls.map(x => x.name), ['write_section']);           // tylko narzędzie przeglądarki
  assert.ok(a.steps.some(s => /liczebność próby 126/.test(s[1])));           // 1. tura: kalkulator na serwerze (63 × 2)
  const b = await agentContinue(c, { sessionId: a.sessionId, results: [{ tool_use_id: 'c1', content: '{"ok":true}' }] });
  // scalona tura: wynik serwerowy (s2) + przeglądarki (c1) w jednej wiadomości, z ostrzeżeniem o PMID
  const history = c.sent.filter(p => p.model === 'claude-opus-5-5').at(-1).messages;
  const merged = history.find(m => m.role === 'user' && Array.isArray(m.content) && m.content.some(x => x.tool_use_id === 'c1')).content;
  assert.deepEqual(merged.map(x => x.tool_use_id).sort(), ['c1', 's2']);
  assert.match(merged.find(x => x.tool_use_id === 'c1').content, /UWAGA SERWERA: PMID 12345678/);
  assert.equal(b.status, 'done');
  assert.ok(b.steps.some(s => /Recenzent/.test(s[1])));
  assert.ok(b.usage.byRole.reviewer && b.usage.byRole.orchestrator);
  assert.ok(b.usage.usd > 0);
});

test('kierownik projektu: biblioteka projektu w zadaniu, jej PMID bez ostrzeżenia, sekcje z rodzaju dokumentu', async () => {
  let k = 0;
  const c = mockClient(() => [
    { stop_reason: 'tool_use', content: [toolUse('c1', 'write_section', { section: 'bibliografia', mode: 'replace', text: '1. Autor A. Tytuł. J. 2020. PMID: 11111111.' })] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Gotowe.' }] },
  ][k++] || null);
  const a = await agentStart(c, { goal: 'g', literature: true, docType: 'bioethics', overview: {}, sections: [{ key: 'dane', label: 'Ochrona danych osobowych' }, { key: 'bibliografia', label: 'Piśmiennictwo' }], library: [{ pmid: '11111111', citation: 'Autor A. Tytuł. J. 2020. PMID: 11111111.', use: 'tło' }] });
  const kickoff = c.sent[0].messages[0].content;
  assert.match(kickoff, /<biblioteka_projektu>\n1\. Autor A\./);
  assert.match(kickoff, /dane – Ochrona danych osobowych/);
  assert.match(kickoff, /Rodzaj dokumentu: bioethics/);
  assert.ok(!c.sent[0].tools.some(t => t.name === 'run_analysis' || t.name === 'insert_figure'), 'brak narzędzi na danych pacjentów');
  assert.ok(!c.sent[0].tools.find(t => t.name === 'write_section').input_schema.properties.section.enum, 'sekcja bez sztywnej listy');
  const b = await agentContinue(c, { sessionId: a.sessionId, results: [{ tool_use_id: 'c1', content: '{"ok":true}' }] });
  const res = c.sent.at(-1).messages.find(m => m.role === 'user' && Array.isArray(m.content) && m.content.some(x => x.tool_use_id === 'c1')).content[0];
  assert.doesNotMatch(res.content, /UWAGA SERWERA/);
  assert.equal(b.status, 'done');
  assert.deepEqual(b.evidence, []);
});

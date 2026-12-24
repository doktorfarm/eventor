import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { requireUser } from '../../serverAuth.ts';

delete process.env.ANTHROPIC_API_KEY;
const { workspaceRouter } = await import('../../server/workspace/router.ts');

const app = express();
const verify = async (token: string) => {
  if (token !== 'good') throw new Error('bad token');
  return 'user-1';
};
app.use('/api/workspace', requireUser(verify, 60), workspaceRouter);
let server: ReturnType<typeof app.listen>;
before(() => new Promise<void>((done) => { server = app.listen(0, '127.0.0.1', () => done()); }));
after(() => { server.close(); });

const call = (path: string, body?: unknown, token = 'good') =>
  fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/workspace${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('every workspace address asks for a login', async () => {
  assert.equal((await call('/ai/status', undefined, 'bad')).status, 401);
  assert.equal((await call('/export/docx', {}, 'bad')).status, 401);
});

test('without an AI key the status says so and AI calls stop there', async () => {
  const status = (await (await call('/ai/status')).json()) as { available: boolean; reason: string };
  assert.equal(status.available, false);
  assert.match(status.reason, /ANTHROPIC_API_KEY/);
  assert.equal((await call('/agent/start', { goal: 'Protokół' })).status, 503);
  assert.equal((await call('/ai/results', { analyses: [] })).status, 503);
});

test('personal data is refused before anything is sent to AI', async () => {
  for (const path of ['/ai/review', '/agent/start']) {
    const res = await call(path, { title: 'Pacjent 44051401359' });
    assert.equal(res.status, 400);
    assert.match(((await res.json()) as { error: string }).error, /dane identyfikujące/);
  }
});

test('exports return real Office files', async () => {
  const variables = [{ name: 'wiek', label: 'Wiek', type: 'integer', role: 'descriptive' }];
  for (const [path, body] of [['/export/xlsx', { projectName: 'Test', variables }], ['/export/docx', { title: 'Test', sections: [] }]] as const) {
    const res = await call(path, body);
    assert.equal(res.status, 200, path);
    assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0, 2).toString(), 'PK', path);
  }
});

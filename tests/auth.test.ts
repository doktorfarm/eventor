import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createTokenVerifier, requireUser } from '../serverAuth.ts';

const PROJECT = 'demo-project';
const { publicKey, privateKey } = await generateKeyPair('RS256');
const stranger = await generateKeyPair('RS256');
const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' }] });
const verify = createTokenVerifier(PROJECT, keys);

const token = (over: Record<string, unknown> = {}, key = privateKey, exp = '1h') =>
  new SignJWT({ email: 'ala@gumed.edu.pl', email_verified: true, ...over })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject('user1')
    .setIssuer(`https://securetoken.google.com/${(over.project as string) ?? PROJECT}`)
    .setAudience((over.project as string) ?? PROJECT)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(key);

test('accepts a valid token', async () => assert.equal(await verify(await token()), 'user1'));
test('rejects a token of another project', async () => assert.rejects(verify(await token({ project: 'other' }))));
test('rejects a token signed by someone else', async () => assert.rejects(verify(await token({}, stranger.privateKey))));
test('rejects an expired token', async () => assert.rejects(verify(await token({}, privateKey, '-1m'))));
test('rejects an unverified e-mail', async () => assert.rejects(verify(await token({ email_verified: false }))));
test('rejects an address from outside GUMed', async () => {
  await assert.rejects(verify(await token({ email: 'ala@gmail.com' })));
  await assert.rejects(verify(await token({ email: 'ala@gumed.edu.pl.example.com' })));
  await assert.rejects(verify(await token({ email: undefined })));
});
test('rejects an unsigned token', async () => {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  await assert.rejects(verify(`${part({ alg: 'none' })}.${part({ sub: 'user1', aud: PROJECT })}.`));
});

test('the route needs a login and limits each user', async () => {
  const app = express();
  app.use('/api/ai', requireUser(verify, 2), (_req, res) => void res.json({ ok: true }));
  const server = app.listen(0);
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai/x`;
    const call = async (auth?: string) =>
      (await fetch(url, { method: 'POST', headers: auth ? { Authorization: auth } : {} })).status;
    assert.equal(await call(), 401);
    assert.equal(await call('Bearer nonsense'), 401);
    const good = `Bearer ${await token()}`;
    assert.deepEqual([await call(good), await call(good), await call(good)], [200, 200, 429]);
  } finally {
    server.close();
  }
});

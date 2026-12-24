import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fold, isModuleId, MODULES, WINGS } from '../src/data/modules.ts';
import { daysUntil } from '../src/lib/dates.ts';
import { en } from '../src/lib/en.ts';

test('names of modules and wings have an English version', () => {
  const texts = [...WINGS.map((w) => w.label), ...MODULES.flatMap((m) => [m.label, m.text])];
  assert.deepEqual(texts.filter((text) => text !== 'Publication Workspace' && !Object.hasOwn(en, text)), []);
});

test('only known modules open from the address', () => {
  assert.equal(isModuleId('grants'), true);
  assert.equal(isModuleId('toString'), false);
  assert.equal(new Set(MODULES.map((m) => m.id)).size, MODULES.length);
});

test('search ignores case and Polish marks', () => {
  assert.equal(fold('Koła ŻÓŁĆ'), 'kola zolc');
});

test('daysUntil counts calendar days, also over a time change', () => {
  assert.equal(daysUntil('2026-12-24', '2026-12-24'), 0);
  assert.equal(daysUntil('2027-01-01', '2026-12-24'), 8);
  assert.equal(daysUntil('2026-03-30', '2026-03-28'), 2);
  assert.equal(daysUntil('2026-12-20', '2026-12-24'), -4);
});

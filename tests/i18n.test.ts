import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { UNIVERSITY_RESOURCES } from '../src/data/academicCatalog.ts';
import { en } from '../src/lib/en.ts';
import { locale, setLang, t } from '../src/lib/i18n.ts';

const SAME_IN_BOTH = [
  '10.1000/xyz123',
  'Import BibTeX / JSON',
  'Polski (PL)',
  'Solo / AI',
  'We present a 4-bit quantized vision architecture running at 42 FPS on edge modules for aerial photovoltaic micro-crack and hotspot detection with 96.4% precision.',
  'XP)',
  'min ·',
];

test('every text shown through t() has an English version', () => {
  const src = new URL('../src/', import.meta.url);
  const missing = new Set<string>();
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const [, literal] of readFileSync(new URL(file, src), 'utf8').matchAll(/\bt\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g)) {
      const text = new Function(`return ${literal}`)() as string;
      if (!Object.hasOwn(en, text) && !SAME_IN_BOTH.includes(text)) missing.add(text);
    }
  }
  for (const { name, location, specs } of UNIVERSITY_RESOURCES) {
    for (const text of [name, location, specs]) if (!Object.hasOwn(en, text)) missing.add(text);
  }
  assert.deepEqual([...missing], []);
});

test('English texts keep the placeholders of the Polish ones', () => {
  const placeholders = (text: string) => (text.match(/\{\d\}/g) ?? []).sort();
  for (const [polish, english] of Object.entries(en)) {
    assert.deepEqual(placeholders(english), placeholders(polish), polish);
  }
});

test('t() follows the chosen language and fills in values', async () => {
  assert.equal(t('Dzisiaj o {0}', '10:00'), 'Dzisiaj o 10:00');
  await setLang('en');
  assert.equal(t('Dzisiaj o {0}', '10:00'), 'Today at 10:00');
  assert.equal(t('Tekst bez tłumaczenia'), 'Tekst bez tłumaczenia');
  assert.equal(locale(), 'en-GB');
  await setLang('pl');
  assert.equal(t('Kalendarz'), 'Kalendarz');
});

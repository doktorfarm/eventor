// Eksport DOCX: walidacja bloków i odczyt wygenerowanego pliku.
import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { buildDocx, cleanDoc } from '../../server/workspace/docx.mjs';

test('cleanDoc: odrzuca nieznane bloki, przycina i usuwa znaki sterujące', () => {
  const d = cleanDoc({ title: 'T\u0001x', sections: [{ heading: 'A', blocks: [{ type: 'script', text: 'x' }, { type: 'p', runs: [{ text: 'ok', b: 1 }, { text: '' }] }, { type: 'table', rows: [['a', 'b'], 'zły']}] }] });
  assert.equal(d.title, 'Tx');
  assert.deepEqual(d.sections[0].blocks.map(b => b.type), ['p', 'table']);
  assert.deepEqual(d.sections[0].blocks[0].runs, [{ text: 'ok', b: true, i: false, u: false, sup: false, sub: false }]);
  assert.deepEqual(d.sections[0].blocks[1].rows[1], []);
  assert.equal(cleanDoc({}).title, 'Dokument');
});

test('buildDocx: poprawny plik Word z nagłówkami, pogrubieniem, listą, tabelą i oznaczeniem tekstu AI', async () => {
  const buf = await buildDocx({
    title: 'Ki-67 a nawrót raka jelita grubego', subtitle: 'Protokół badania', authors: 'A. Kowalska',
    sections: [
      { heading: 'Cele', blocks: [{ type: 'p', runs: [{ text: 'Cel główny: ', b: true }, { text: 'ocena związku.' }] }, { type: 'li', ordered: true, n: 1, runs: [{ text: 'pierwszy' }] }] },
      { heading: 'Wyniki', blocks: [{ type: 'table', rows: [['Zmienna', 'Ogółem (n = 40)', 'p'], ['Wiek', '64,0 ± 8,1', '0,412']] }, { type: 'p', ai: true, runs: [{ text: 'Szkic od AI.' }] }] },
      { heading: 'Pusta', blocks: [] },
    ],
  });
  assert.equal(buf.subarray(0, 2).toString(), 'PK');
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml').async('string');
  for (const t of ['Ki-67 a nawrót raka jelita grubego', 'Cel główny: ', 'Ogółem (n = 40)', '64,0 ± 8,1', 'Szkic od AI.', 'przygotował asystent AI']) assert.ok(xml.includes(t), t);
  assert.match(xml, /<w:tbl>/);
  assert.match(xml, /<w:highlight w:val="yellow"\/>/);
  assert.match(xml, /<w:b\/>/);
  assert.ok(!xml.includes('Pusta'), 'pusta sekcja pominięta');
});

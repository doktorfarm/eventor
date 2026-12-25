import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidSlug, readPage, safeUrl, slugFromPath, slugify, suggestSlug, tidyContent } from '../src/lib/circlePage.ts';
import { knownFaculty } from '../src/data/registration.ts';

test('a name becomes a valid address', () => {
  assert.equal(slugify('Koło Łączności i Żywienia!'), 'kolo-lacznosci-i-zywienia');
  assert.equal(slugify('  KNSIR  '), 'knsir');
  assert.equal(suggestSlug({ acronym: 'KN', name: 'Koło Neurologii' }), 'kolo-neurologii');
  assert.ok(isValidSlug(slugify(`${'a'.repeat(59)} b`)));
  for (const bad of ['', 'ab', '-abc', 'abc-', 'a--b', 'Koło', 'a/b', 'a'.repeat(61)]) assert.equal(isValidSlug(bad), false, bad);
});

test('only /kolo/{slug} opens a public page', () => {
  assert.equal(slugFromPath('/kolo/knsir'), 'knsir');
  assert.equal(slugFromPath('/kolo/KNSIR/'), 'knsir');
  for (const other of ['/', '/kolo', '/kolo/', '/kolo/a/b', '/workspace/app.html']) assert.equal(slugFromPath(other), null, other);
});

test('links lead only to web addresses', () => {
  assert.equal(safeUrl('instagram.com/knsir'), 'https://instagram.com/knsir');
  assert.equal(safeUrl('http://example.org'), 'http://example.org/');
  for (const bad of ['', 'javascript:alert(1)', 'data:text/html,x', 'JavaScript:alert(1)//a.b', 'knsir', 'mailto:a@b.pl']) {
    assert.equal(safeUrl(bad), '', bad);
  }
});

test('a damaged or hostile page is still safe to show', () => {
  const page = readPage('knsir', {
    circleId: 'c1',
    name: { not: 'text' },
    tone: 99,
    logo: 'https://tracker.example/x.png',
    cover: 'data:image/jpeg;base64,AAAA',
    highlights: [null, 'x', { title: 'Projekt', text: 5 }],
    team: 'nobody',
    links: { website: 'javascript:alert(1)' },
  });
  assert.equal(page.name, '');
  assert.equal(page.tone, 0);
  assert.equal(page.logo, '');
  assert.equal(page.cover, 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(page.highlights, [{ title: 'Projekt', text: '' }]);
  assert.deepEqual(page.team, []);
  assert.equal(page.links.website, '');
});

test('saving drops empty rows and completes links', () => {
  const tidy = tidyContent({
    tagline: ' Hasło ', about: '', tone: 1, logo: '', cover: '', meeting: '', contactEmail: ' a@b.pl ',
    highlights: [{ title: ' ', text: 'x' }, { title: 'A ', text: '' }],
    team: [{ name: '', role: 'Prezes' }, { name: 'Ola', role: '' }],
    links: { website: 'kolo.pl', facebook: '', instagram: '', linkedin: '' },
  });
  assert.equal(tidy.tagline, 'Hasło');
  assert.equal(tidy.contactEmail, 'a@b.pl');
  assert.deepEqual(tidy.highlights, [{ title: 'A', text: '' }]);
  assert.deepEqual(tidy.team, [{ name: 'Ola', role: '' }]);
  assert.equal(tidy.links.website, 'https://kolo.pl/');
});

test('a faculty from outside the list has to be chosen again', () => {
  assert.equal(knownFaculty('Wydział Lekarski'), 'Wydział Lekarski');
  for (const other of [undefined, '', 'Wydział Elektroniki i Technik Informacyjnych']) assert.equal(knownFaculty(other), '');
});

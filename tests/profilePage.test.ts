import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FILE_MAX_BYTES, FILE_PARTS, initials, isPdf, newProfilePage, parseTags, partsOf, profileLink, profileRoute, readProfilePage, tidyProfilePage,
} from '../src/lib/profilePage.ts';

test('a new or damaged profile is private', () => {
  assert.equal(newProfilePage('u1').visibility, 'private');
  assert.equal(readProfilePage('u1', { visibility: 'everyone' }).visibility, 'private');
});

test('a hostile profile is still safe to show', () => {
  const page = readProfilePage('u1', {
    photo: 'https://tracker.example/x.png',
    about: { not: 'text' },
    interests: ['sen', 5, 'sen', null],
    openTo: ['projects', 'admin'],
    experience: [null, { title: 'Staż', text: 7 }],
    links: { website: 'javascript:alert(1)', linkedin: 'linkedin.com/in/x' },
    files: [{ slot: 'cv', name: 'cv.pdf', size: 10 }, { slot: '../x', name: 'a', size: 1 }, { slot: 'slides1', size: 1e12 }],
  });
  assert.equal(page.photo, '');
  assert.equal(page.about, '');
  assert.deepEqual(page.interests, ['sen']);
  assert.deepEqual(page.openTo, ['projects']);
  assert.deepEqual(page.experience, [{ title: 'Staż', place: '', period: '', text: '' }]);
  assert.equal(page.links.website, '');
  assert.equal(page.links.linkedin, 'https://linkedin.com/in/x');
  assert.deepEqual(page.files, [{ slot: 'cv', name: 'cv.pdf', size: 10 }]);
});

test('lists are typed with commas', () => {
  assert.deepEqual(parseTags(' neurologia, sen,, sen '), ['neurologia', 'sen']);
  assert.equal(parseTags(Array.from({ length: 30 }, (_, i) => `t${i}`).join(',')).length, 12);
});

test('saving drops empty rows and completes links', () => {
  const page = newProfilePage('u1');
  page.education = [{ title: ' Lekarski ', place: '', period: '', text: '' }, { title: '', place: 'x', period: '', text: '' }];
  page.links.orcid = '0000-0002-1825-009x';
  const tidy = tidyProfilePage(page);
  assert.equal(tidy.education.length, 1);
  assert.equal(tidy.links.orcid, 'https://orcid.org/0000-0002-1825-009X');
  assert.equal(profileLink('website', 'nie link'), '');
});

test('the largest file fits in the parts the rules allow (0 to 5)', () => {
  assert.equal(partsOf(FILE_MAX_BYTES), FILE_PARTS);
  assert.equal(FILE_PARTS, 6);
  assert.equal(isPdf(new TextEncoder().encode('%PDF-1.7')), true);
  assert.equal(isPdf(new TextEncoder().encode('<html>')), false);
});

test('addresses of profiles', () => {
  assert.deepEqual(profileRoute('#/profile'), { view: 'mine' });
  assert.deepEqual(profileRoute('#/calendar'), { view: 'mine' });
  assert.deepEqual(profileRoute('#/profile/osoby'), { view: 'people' });
  assert.deepEqual(profileRoute('#/profile/abc123'), { view: 'person', uid: 'abc123' });
  assert.deepEqual(profileRoute('#/profile/a%2Fb'), { view: 'people' });
  assert.equal(initials('Anna Maria Nowak'), 'AM');
});

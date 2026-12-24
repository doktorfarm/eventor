import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMemberEmails } from '../src/lib/stnMembers.ts';

test('reads addresses from lines, comma lists and mail headers', () => {
  const { emails, invalid } = parseMemberEmails('Ala@Example.com\n"Jan Kowalski" <jan.k@gumed.edu.pl>, ola+stn@example.com;ala@example.com');
  assert.deepEqual(emails, ['ala@example.com', 'jan.k@gumed.edu.pl', 'ola+stn@example.com']);
  assert.deepEqual(invalid, []);
});

test('reports addresses it cannot use', () => {
  const { emails, invalid } = parseMemberEmails('jan@gumed, a/b@example.com ok@example.com');
  assert.deepEqual(emails, ['ok@example.com']);
  assert.deepEqual(invalid, ['jan@gumed', 'a/b@example.com']);
});

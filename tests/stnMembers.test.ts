import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMemberEmails } from '../src/lib/stnMembers.ts';

test('reads addresses from lines, comma lists and mail headers', () => {
  const { emails, invalid } = parseMemberEmails('Ala@GUMed.edu.pl\n"Jan Kowalski" <jan.k@gumed.edu.pl>, ola+stn@gumed.edu.pl;ala@gumed.edu.pl');
  assert.deepEqual(emails, ['ala@gumed.edu.pl', 'jan.k@gumed.edu.pl', 'ola+stn@gumed.edu.pl']);
  assert.deepEqual(invalid, []);
});

test('reports addresses it cannot use', () => {
  const { emails, invalid } = parseMemberEmails('jan@gumed, a/b@gumed.edu.pl ola@gmail.com ok@gumed.edu.pl');
  assert.deepEqual(emails, ['ok@gumed.edu.pl']);
  assert.deepEqual(invalid, ['jan@gumed', 'a/b@gumed.edu.pl', 'ola@gmail.com']);
});

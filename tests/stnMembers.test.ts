import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mayAssignStnRole, parseMemberEmails } from '../src/lib/stnMembers.ts';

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

test('who may give which function in STN', () => {
  const all = ['chair', 'deputy', 'secretary', 'treasurer', 'board', 'member'] as const;
  const may = (mine: Parameters<typeof mayAssignStnRole>[0], chief = false) => all.filter((role) => mayAssignStnRole(mine, chief, role));
  assert.deepEqual(may(null, true), [...all]);
  assert.deepEqual(may('chair'), [...all]);
  assert.deepEqual(may('deputy'), ['secretary', 'treasurer', 'board', 'member']);
  assert.deepEqual(may('secretary'), ['member']);
  for (const other of [null, 'treasurer', 'board', 'member'] as const) assert.deepEqual(may(other), []);
});

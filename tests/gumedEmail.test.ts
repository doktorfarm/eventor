import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeEmail, isAllowedEmail } from '../src/lib/gumedEmail.ts';

test('lets in only GUMed addresses and the app owner', () => {
  for (const ok of ['ala@gumed.edu.pl', 'Jan.K@GUMed.edu.pl', 'krzysztofgolacki@gmail.com']) assert.equal(isAllowedEmail(ok), true, ok);
  for (const bad of ['ala@gmail.com', 'ala@student.gumed.edu.pl', 'ala@gumed.edu.pl.example.com', 'ala@notgumed.edu.pl', 'a@b@gumed.edu.pl', '@gumed.edu.pl', '', null, undefined])
    assert.equal(isAllowedEmail(bad), false, String(bad));
});

test('adds the domain when only the login was typed', () => {
  assert.equal(completeEmail(' Ala.K '), 'ala.k@gumed.edu.pl');
  assert.equal(completeEmail('ala@gmail.com'), 'ala@gmail.com');
  assert.equal(completeEmail(' '), '');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POLISH_AND_EU_GRANTS } from '../src/data/academicCatalog.ts';
import { currentAcademicYear, firstAmount, sortGrants, monthGrid } from '../src/lib/dates.ts';

test('reads only the first amount of a grant', () => {
  assert.equal(firstAmount('450 000 PLN (pobyt 3–24 mies.)'), 450000);
  assert.equal(firstAmount('1 500 000 EUR (+1 000 000 EUR na aparaturę)'), 1500000);
  assert.equal(firstAmount('Bez górnego limitu (śr. 1 400 000 PLN)'), 1400000);
  assert.equal(firstAmount('do ustalenia'), null);
});

test('every catalogue amount fits the limit in the Firestore rules', () => {
  for (const g of POLISH_AND_EU_GRANTS) assert.ok((firstAmount(g.maxAmount) ?? 0) <= 50_000_000, g.title);
});

test('puts open calls first, nearest deadline first', () => {
  const order = sortGrants(POLISH_AND_EU_GRANTS, '2026-10-25').map((g) => g.deadline);
  assert.deepEqual(order.slice(0, 2), ['2026-10-30', '2026-10-31']);
  assert.equal(order.at(-1), '2026-05-28');
});

test('the academic year changes in October', () => {
  assert.equal(currentAcademicYear(new Date(2026, 8, 30)), '2025/2026');
  assert.equal(currentAcademicYear(new Date(2026, 9, 1)), '2026/2027');
});

test('monthGrid gives whole weeks from Monday', () => {
  const march = monthGrid('2026-03'); // starts on a Sunday, has the change to summer time
  assert.equal(march[0], '2026-02-23');
  assert.equal(march.at(-1), '2026-04-05');
  assert.equal(new Set(march).size, 42);
  assert.equal(monthGrid('2027-02').length, 28); // Monday to Sunday exactly
  assert.deepEqual([monthGrid('2026-12')[0], monthGrid('2026-12').at(-1)], ['2026-11-30', '2027-01-03']);
});

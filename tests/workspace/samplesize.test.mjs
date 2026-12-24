// Liczebność próby – porównanie z wartościami podręcznikowymi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { qnorm, twoMeans, twoProportions, correlation, proportionPrecision, caseControl, calcSampleSize } from '../../public/workspace/assets/lib/samplesize.mjs';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (±${tol})`);

test('qnorm – kwantyle rozkładu normalnego', () => {
  near(qnorm(0.975), 1.959964, 1e-6);
  near(qnorm(0.8), 0.841621, 1e-6);
  near(qnorm(0.5), 0, 1e-12);
  near(qnorm(0.001), -3.090232, 1e-6);
  assert.throws(() => qnorm(1));
});

test('dwie średnie: d = 0,5, α = 0,05, moc 80% → 63 na grupę', () => {
  const r = twoMeans({ delta: 0.5, sd: 1 });
  near(r.raw, 62.79, 0.01);
  assert.deepEqual(r.perGroup, [63, 63]);
});

test('dwie proporcje 0,6 vs 0,4 → 97 na grupę (Fleiss bez poprawki)', () => {
  const r = twoProportions({ p1: 0.6, p2: 0.4 });
  near(r.raw, 96.92, 0.05);
  assert.deepEqual(r.perGroup, [97, 97]);
});

test('korelacja r = 0,3 → 85', () => {
  assert.equal(correlation({ r: 0.3 }).total, 85);
});

test('szacowanie częstości p = 0,5, margines 5% → 385', () => {
  assert.equal(proportionPrecision({ p: 0.5, margin: 0.05 }).total, 385);
  assert.ok(proportionPrecision({ p: 0.5, margin: 0.05, population: 1000 }).total < 385);
});

test('utrata obserwacji powiększa próbę', () => {
  assert.deepEqual(twoMeans({ delta: 0.5, sd: 1, dropout: 0.1 }).perGroup, [70, 70]);
});

test('przypadek–kontrola: OR 2, ekspozycja 30% → sensowna liczebność', () => {
  const r = caseControl({ p0: 0.3, or: 2 });
  near(r.exposureCases, 0.4615, 1e-3);
  assert.ok(r.perGroup[0] > 100 && r.perGroup[0] < 200);
});

test('błędne dane są odrzucane', () => {
  assert.throws(() => twoProportions({ p1: 0.5, p2: 0.5 }));
  assert.throws(() => twoMeans({ delta: 0, sd: 1 }));
  assert.throws(() => calcSampleSize({ design: 'nieznany', params: {} }));
  assert.throws(() => correlation({ r: 1.2 }));
});

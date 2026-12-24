import assert from 'node:assert/strict';
import { test } from 'node:test';
import { twoProportions } from '../public/workspace/assets/lib/samplesize.mjs';
import { peoplePerGroup } from '../src/lib/sampleSize.ts';

test('the home page calculator gives the same numbers as Publication Workspace', () => {
  for (const power of [80, 90] as const) {
    for (let a = 5; a <= 95; a += 5) {
      for (let b = 5; b <= 95; b += 5) {
        if (a === b) continue;
        const { perGroup } = twoProportions({ p1: a / 100, p2: b / 100, power: power / 100, alpha: 0.05, sides: 2 });
        assert.equal(peoplePerGroup(a / 100, b / 100, power), perGroup[0], `${a}% / ${b}% / ${power}`);
      }
    }
  }
});

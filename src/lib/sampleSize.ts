/** Two-sided test at the 5% level. */
const Z_ALPHA = 1.959963985;
const Z_POWER = { 80: 0.841621234, 90: 1.281551566 } as const;

export type Power = keyof typeof Z_POWER;

/**
 * People needed in each group to tell two proportions apart (Fleiss, no
 * continuity correction). Same formula as `twoProportions` in Publication
 * Workspace, which is served as a static file and cannot be imported here;
 * tests/sampleSize.test.ts keeps the two equal.
 */
export function peoplePerGroup(p1: number, p2: number, power: Power): number {
  const mean = (p1 + p2) / 2;
  const spread =
    Z_ALPHA * Math.sqrt(2 * mean * (1 - mean)) + Z_POWER[power] * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil(spread ** 2 / (p1 - p2) ** 2);
}

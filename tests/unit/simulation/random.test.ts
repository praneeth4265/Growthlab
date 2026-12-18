import { describe, it, expect } from 'vitest';
import {
  createRng,
  sampleBinomial,
  sampleLogNormal,
  sampleStandardNormal,
} from '../../../src/domain/simulation/random';

const draws = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe('createRng', () => {
  it('gives identical sequences for the same seed, stream and day', () => {
    const a = createRng('seed-1', 'clicks', 3);
    const b = createRng('seed-1', 'clicks', 3);
    expect(draws(20, () => a())).toEqual(draws(20, () => b()));
  });

  it('gives different sequences for a different seed, stream or day', () => {
    const base = createRng('seed-1', 'clicks', 3)();
    expect(createRng('seed-2', 'clicks', 3)()).not.toBe(base);
    expect(createRng('seed-1', 'purchases', 3)()).not.toBe(base);
    expect(createRng('seed-1', 'clicks', 4)()).not.toBe(base);
  });

  it('stays in [0, 1) and is roughly uniform', () => {
    const rng = createRng('uniform', 's', 1);
    const xs = draws(20000, () => rng());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(mean(xs)).toBeCloseTo(0.5, 1);
  });
});

describe('sampleStandardNormal', () => {
  it('has mean ≈ 0 and variance ≈ 1', () => {
    const rng = createRng('normal', 's', 1);
    const xs = draws(20000, () => sampleStandardNormal(rng));
    const m = mean(xs);
    const v = mean(xs.map(x => (x - m) ** 2));
    expect(Math.abs(m)).toBeLessThan(0.03);
    expect(Math.abs(v - 1)).toBeLessThan(0.05);
  });
});

describe('sampleLogNormal', () => {
  it('has the requested median', () => {
    const rng = createRng('lognormal', 's', 1);
    const xs = draws(10001, () => sampleLogNormal(rng, 150, 0.12)).sort((a, b) => a - b);
    expect(Math.abs(xs[5000] - 150) / 150).toBeLessThan(0.01);
    expect(xs[0]).toBeGreaterThan(0);
  });
});

describe('sampleBinomial', () => {
  it('handles edge cases exactly', () => {
    const rng = createRng('edge', 's', 1);
    expect(sampleBinomial(rng, 0, 0.3)).toBe(0);
    expect(sampleBinomial(rng, 100, 0)).toBe(0);
    expect(sampleBinomial(rng, 100, 1)).toBe(100);
  });

  it('always returns an integer between 0 and n', () => {
    const rng = createRng('range', 's', 1);
    for (const [n, p] of [[5, 0.5], [40, 0.02], [10000, 0.015], [200, 0.97], [3, 0.9]] as const) {
      for (let i = 0; i < 500; i++) {
        const x = sampleBinomial(rng, n, p);
        expect(Number.isInteger(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(n);
      }
    }
  });

  // Mean and variance over many draws, for both the exact and the approximate path.
  const cases: Array<[string, number, number]> = [
    ['small expected count (exact inversion)', 200, 0.02],      // np = 4
    ['clicks from impressions (normal approx.)', 12000, 0.015], // np = 180
    ['high p uses symmetry', 50, 0.9],                          // n(1 − p) = 5
  ];
  for (const [label, n, p] of cases) {
    it(`matches n·p and n·p·(1 − p): ${label}`, () => {
      const rng = createRng(label, 's', 1);
      const xs = draws(8000, () => sampleBinomial(rng, n, p));
      const m = mean(xs);
      const v = mean(xs.map(x => (x - m) ** 2));
      const expectedMean = n * p;
      const expectedVar = n * p * (1 - p);
      expect(Math.abs(m - expectedMean)).toBeLessThan(4 * Math.sqrt(expectedVar / 8000) + 0.05);
      expect(Math.abs(v - expectedVar) / expectedVar).toBeLessThan(0.1);
    });
  }
});

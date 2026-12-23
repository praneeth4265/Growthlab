import { describe, expect, it } from 'vitest';
import { dailyFive, scoreDailyFive } from '../../src/domain/retention/daily';

describe('daily five', () => {
  it('gives everyone the same five on the same day, and different ones the next day', () => {
    expect(dailyFive('2026-12-23')).toEqual(dailyFive('2026-12-23'));
    expect(dailyFive('2026-12-23')).not.toEqual(dailyFive('2026-12-24'));
    expect(dailyFive('2026-12-23')).toHaveLength(5);
  });

  it('always mixes winners and losers, and never asks a coin-flip', () => {
    for (let d = 1; d <= 28; d++) {
      const five = dailyFive(`2027-02-${String(d).padStart(2, '0')}`);
      const wins = five.filter(q => q.profit).length;
      expect(wins).toBeGreaterThanOrEqual(2);
      expect(wins).toBeLessThanOrEqual(3);
      for (const q of five) {
        // The gap to break-even is at least 7%, and the answer follows from it.
        expect(Math.abs(q.roas / q.breakEven - 1)).toBeGreaterThanOrEqual(0.07);
        expect(q.profit).toBe(q.roas > q.breakEven);
        expect(Math.sign(q.perOrder)).toBe(q.profit ? 1 : -1);
      }
    }
  });

  it('works the money out by hand the same way', () => {
    // Fashion, ₹1,299 with 5% GST: ₹1,237.14 net. The engine's own break-even is the ruler: profit per order = price/breakEven − price/roas.
    for (const q of dailyFive('2026-12-23')) expect(q.perOrder).toBeCloseTo(q.price / q.breakEven - q.price / q.roas, 0);
  });

  it('scores answers in order and ignores anything missing', () => {
    const five = dailyFive('2026-12-23');
    expect(scoreDailyFive('2026-12-23', five.map(q => q.profit))).toBe(5);
    expect(scoreDailyFive('2026-12-23', five.map(q => !q.profit))).toBe(0);
    expect(scoreDailyFive('2026-12-23', [five[0].profit])).toBe(1);
  });
});

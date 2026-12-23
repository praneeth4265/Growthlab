import { describe, it, expect } from 'vitest';
import { billData } from '../../src/components/home/bill-data';

describe('home page bill', () => {
  it('splits the whole price at every slider position', () => {
    for (const b of billData()) {
      expect(b.rows).toHaveLength(101);
      for (const r of b.rows) expect(r.slice(0, 5).reduce((a, n) => a + n, 0)).toBeCloseTo(b.price, 1);
    }
  });
  it('matches the planner for the fashion brand at 40% cash on delivery', () => {
    const f = billData()[0];
    expect(f.rows[40][4]).toBeCloseTo(621.28, 2);
    expect(f.rows[40][5]).toBeCloseTo(2.09, 2);
  });
});

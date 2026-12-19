import { describe, it, expect } from 'vitest';
import { extractNumbers, factCheck, factsFromText, type Fact } from '../../../src/domain/ai/fact-check';

const facts: Fact[] = [
  { key: 'spend', value: 140000, unit: 'inr', display: '₹1,40,000' },
  { key: 'profit', value: -22716.4, unit: 'inr', display: '−₹22,716' },
  { key: 'roas', value: 1.6912, unit: 'ratio', display: '1.69×' },
  { key: 'breakEven', value: 2.891, unit: 'ratio', display: '2.89×' },
  { key: 'rtoRate', value: 11.2, unit: 'percent', display: '11%' },
  { key: 'orders', value: 98, unit: 'count', display: '98' },
  { key: 'days', value: 14, unit: 'count', display: '14' },
];

describe('extractNumbers', () => {
  it.each([
    ['₹1,23,456', 123456, 'inr'],
    ['Rs 1,23,456', 123456, 'inr'],
    ['₹1,40,000', 140000, 'inr'],
    ['₹140,000', 140000, 'inr'],
    ['₹4.2 L', 420000, 'inr'],
    ['₹1.1 Cr', 11000000, 'inr'],
    ['2.89x', 2.89, 'ratio'],
    ['2.89×', 2.89, 'ratio'],
    ['20%', 20, 'percent'],
    ['98', 98, 'plain'],
  ])('%s', (raw, value, unit) => {
    const [t] = extractNumbers(raw);
    expect(t.value).toBeCloseTo(value as number, 6);
    expect(t.unit).toBe(unit);
  });
});

describe('factCheck', () => {
  it('passes text that restates the given numbers', () => {
    const text = 'Over 14 days you spent ₹1,40,000 at a platform ROAS of 1.69×, below the 2.89× break-even, and lost ₹22,716. About 11% of 98 orders came back.';
    expect(factCheck(text, facts)).toEqual({ ok: true, failures: [] });
  });

  it('accepts rounding at the shown precision', () => {
    expect(factCheck('ROAS was 1.7×', facts).ok).toBe(true); // 1.6912 → 1.7
    expect(factCheck('ROAS was 1.69x', facts).ok).toBe(true);
    expect(factCheck('ROAS was 1.68×', facts).ok).toBe(false);
    expect(factCheck('spend of ₹1.4 L', facts).ok).toBe(true);
    expect(factCheck('spend of ₹1.5 L', facts).ok).toBe(false);
  });

  it('rejects derived numbers the code did not compute', () => {
    const r = factCheck('You needed ₹1,20,000 more revenue, a 71% gap.', facts);
    expect(r.ok).toBe(false);
    expect(r.failures).toEqual(['₹1,20,000', '71%']);
  });

  it('keeps units apart: a ratio is not a percent', () => {
    expect(factCheck('ROAS of 1.69%', facts).ok).toBe(false);
    expect(factCheck('11× returns', facts).ok).toBe(false);
  });

  it('requires counts to match exactly', () => {
    expect(factCheck('97 orders', facts).ok).toBe(false);
    expect(factCheck('98 orders', facts).ok).toBe(true);
  });

  it('flags number words that hide maths', () => {
    for (const w of ['ROAS nearly doubled', 'returns were twice as high', 'half the orders', 'three days']) {
      expect(factCheck(w, facts).ok, w).toBe(false);
    }
    expect(factCheck('one reason is returns', facts).ok).toBe(true);
  });

  it('turns code-written findings into allowed facts', () => {
    const extra = factsFromText('You raised the daily budget by 40% on day 4.', 'finding');
    expect(factCheck('The 40% budget rise on day 4 restarted learning.', [...facts, ...extra]).ok).toBe(true);
  });
});

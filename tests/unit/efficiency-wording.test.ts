import { expect, it } from 'vitest';
import { efficiencyChange } from '../../src/domain/simulation/debrief';

it('never says a change of 0%', () => {
  expect(efficiencyChange(2, 1.992)).toBe('Efficiency over the next 3 days held steady.'); // −0.4%
  expect(efficiencyChange(2, 1.5)).toBe('Efficiency over the next 3 days fell 25%.');
  expect(efficiencyChange(2, 2.2)).toBe('Efficiency over the next 3 days rose 10%.');
});

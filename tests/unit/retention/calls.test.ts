import { describe, expect, it } from 'vitest';
import { callFor, countCalls } from '../../../src/domain/retention/calls';
import { toParcels } from '../../../src/domain/retention/parcels';

describe('calls', () => {
  const days = [{ dayNumber: 1, profit: -100 }, { dayNumber: 2, profit: 250 }, { dayNumber: 3, profit: -40 }, { dayNumber: 4, profit: null }, { dayNumber: 5, profit: 0 }];
  // The guess stored with day n is about day n + 1.
  const decisions = [{ dayNumber: 1, guess: 'MADE' }, { dayNumber: 2, guess: 'MADE' }, { dayNumber: 3, guess: 'LOST' }, { dayNumber: 4, guess: 'LOST' }];

  it('matches each guess with the day it was about', () => {
    expect(callFor(days[0], decisions)).toBeNull(); // nobody guesses day 1
    expect(callFor(days[1], decisions)).toEqual({ guess: 'MADE', right: true });
    expect(callFor(days[2], decisions)).toEqual({ guess: 'MADE', right: false });
    expect(callFor(days[4], decisions)).toEqual({ guess: 'LOST', right: true }); // exactly nothing left is not making money
  });
  it('leaves out paused days and days without a guess', () => {
    expect(countCalls(days, decisions)).toEqual({ right: 2, of: 3 });
    expect(countCalls(days, [{ dayNumber: 1 }, { dayNumber: 2, guess: null }, { dayNumber: 3, guess: 'SIDEWAYS' }])).toEqual({ right: 0, of: 0 });
  });
});

describe('toParcels', () => {
  const red = (p: { back: boolean[] }) => p.back.filter(Boolean).length;
  it('draws every order when there are few', () => {
    const p = toParcels(12, 4);
    expect(p.each).toBe(1);
    expect(p.back).toHaveLength(12);
    expect(red(p)).toBe(4);
    expect(p.back.map((b, i) => (b ? i : -1)).filter(i => i >= 0)).toEqual([2, 5, 8, 11]);
  });
  it('groups a busy day into round numbers', () => {
    const p = toParcels(93, 10); // 5 each: 19 parcels, 2 of them back
    expect(p.each).toBe(5);
    expect(p.back).toHaveLength(19);
    expect(red(p)).toBe(2);
  });
  it('never hides a return and never turns a mixed day all red', () => {
    expect(red(toParcels(400, 1))).toBe(1);
    expect(red(toParcels(60, 59))).toBe(toParcels(60, 59).back.length - 1);
    expect(red(toParcels(3, 3))).toBe(3);
    expect(toParcels(0, 0).back).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { RANKS, badges, longestStreak, points, rankFor, runReward, type Practice } from '../../src/domain/retention/rewards';

const none: Practice = { runs: [], cases: {}, dailyScores: [], activeDays: [], today: '2026-12-23' };

describe('points', () => {
  it('adds up a hand-worked example', () => {
    // One finished 14-day run in profit: 140 + 100 + 50. One case at 80. Dailies of 4 and 5 right: 90.
    expect(points({ ...none, runs: [{ slug: 'a', days: 14, finished: true, profit: 900, brand: 'FASHION', situation: 'LAUNCH' }], cases: { c1: 80 }, dailyScores: [4, 5] })).toBe(460);
  });
  it('cannot be farmed by replaying the same campaign', () => {
    const run = { slug: 'a', days: 14, finished: true, profit: -10, brand: 'FASHION', situation: 'LAUNCH' } as const;
    expect(points({ ...none, runs: [run, run, run] })).toBe(240);
    expect(points({ ...none, runs: [run, { ...run, profit: 5 }] })).toBe(290); // beating a loss still pays once
  });
});

describe('runReward', () => {
  const run = { slug: 'a', days: 14, finished: true, profit: 900, brand: 'FASHION', situation: 'LAUNCH' } as const;
  it('gives a first finished run its points, rank and badges', () => {
    // 140 for the days, 100 for finishing, 50 for profit. 290 is past the 150 of the second rank.
    const r = runReward({ ...none, runs: [run] }, 0);
    expect(r).toMatchObject({ points: 290, total: 290, rankUp: true, shareBefore: 0 });
    expect(r.rank.name).toBe(RANKS[1].name);
    expect(r.badges.map(b => b.id)).toEqual(['first-day', 'in-the-black']);
  });
  it('gives a replay only what it improved', () => {
    const lost = { ...run, profit: -10 };
    expect(runReward({ ...none, runs: [lost, run] }, 1)).toMatchObject({ points: 50, rankUp: false });
    expect(runReward({ ...none, runs: [run, run] }, 1)).toMatchObject({ points: 0, rankUp: false, badges: [] });
  });
});

describe('ranks', () => {
  it('starts at the first and shows how far the next one is', () => {
    expect(rankFor(0)).toMatchObject({ index: 0, name: RANKS[0].name, toNext: RANKS[1].from });
    expect(rankFor(RANKS[1].from)).toMatchObject({ index: 1 });
    expect(rankFor(999_999)).toMatchObject({ index: RANKS.length - 1, toNext: 0, share: 1 });
  });
});

describe('badges', () => {
  it('starts empty and shows progress towards each', () => {
    expect(badges(none).every(b => !b.earned && b.have === 0)).toBe(true);
  });
  it('gives the Diwali badge only for a Diwali fortnight that made money', () => {
    const run = { slug: 'f', days: 14, finished: true, brand: 'FASHION', situation: 'FESTIVE' } as const;
    const has = (profit: number) => badges({ ...none, runs: [{ ...run, profit }] }).find(b => b.id === 'diwali')!.earned;
    expect(has(-1)).toBe(false);
    expect(has(1)).toBe(true);
  });
});

it('finds the longest streak, with one free rest day a week', () => {
  expect(longestStreak([])).toBe(0);
  // Mon, Tue, (rest Wed), Thu = 3 active days in one streak; an isolated day later.
  expect(longestStreak(['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-20'])).toBe(3);
});

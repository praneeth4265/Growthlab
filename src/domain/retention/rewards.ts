// ─── Points, ranks and badges ────────────────────────────────────────────────
// Worked out from practice already on record, so nothing can drift or be lost.
// Each campaign and case pays once, for the best attempt: replaying is worth it
// to improve a result, never to farm points (the "cobra effect").

import type { Situation } from '../briefs/catalogue';
import type { D2cCategory } from '../simulation/types';
import { practiceStreak } from './streak';

export const POINTS = { DAY: 10, FINISH: 100, IN_PROFIT: 50, DAILY_CORRECT: 10 } as const;
/** A good day: one daily five with everything right, or five simulated days. */
export const DAILY_GOAL = 50;

export interface PracticeRun { slug: string; days: number; finished: boolean; profit: number; brand: D2cCategory; situation: Situation }
export interface Practice {
  runs: ReadonlyArray<Readonly<PracticeRun>>;
  /** Best score per case. */
  cases: Readonly<Record<string, number>>;
  /** Correct answers in each daily five played. */
  dailyScores: readonly number[];
  activeDays: readonly string[];
  today: string;
}

export function points(p: Practice): number {
  const best = new Map<string, { days: number; finished: boolean; won: boolean }>();
  for (const r of p.runs) {
    const b = best.get(r.slug) ?? { days: 0, finished: false, won: false };
    best.set(r.slug, { days: Math.max(b.days, r.days), finished: b.finished || r.finished, won: b.won || (r.finished && r.profit > 0) });
  }
  let total = 0;
  for (const b of best.values()) total += b.days * POINTS.DAY + (b.finished ? POINTS.FINISH : 0) + (b.won ? POINTS.IN_PROFIT : 0);
  total += Object.values(p.cases).reduce((s, n) => s + n, 0);
  return total + p.dailyScores.reduce((s, n) => s + n * POINTS.DAILY_CORRECT, 0);
}

export interface RunReward {
  /** What this run added, over what everything else already earned. */
  points: number;
  total: number;
  rank: ReturnType<typeof rankFor>;
  /** Where the rank bar stood before this run; 0 when the run opened a new rank. */
  shareBefore: number;
  rankUp: boolean;
  badges: Array<{ id: string; name: string }>;
}

/** What one run earned: the practice on record with it, against the same record without it. */
export function runReward(p: Practice, index: number): RunReward {
  const without: Practice = { ...p, runs: p.runs.filter((_, i) => i !== index) };
  const [total, before] = [points(p), points(without)];
  const [rank, old] = [rankFor(total), rankFor(before)];
  const had = new Set(badges(without).filter(b => b.earned).map(b => b.id));
  return {
    points: total - before, total, rank,
    rankUp: rank.index > old.index,
    shareBefore: rank.index > old.index ? 0 : old.share,
    badges: badges(p).filter(b => b.earned && !had.has(b.id)).map(b => ({ id: b.id, name: b.name })),
  };
}

export const RANKS = [
  { name: 'Intern', from: 0 },
  { name: 'Junior buyer', from: 150 },
  { name: 'Media buyer', from: 500 },
  { name: 'Senior buyer', from: 1200 },
  { name: 'Growth lead', from: 2400 },
  { name: 'Head of growth', from: 4000 },
] as const;

export function rankFor(total: number) {
  let index = 0;
  RANKS.forEach((r, i) => { if (total >= r.from) index = i; });
  const next = RANKS[index + 1];
  const from = RANKS[index].from;
  return {
    index, name: RANKS[index].name as string, next: (next?.name ?? null) as string | null,
    toNext: next ? next.from - total : 0,
    share: next ? (total - from) / (next.from - from) : 1,
  };
}

export function longestStreak(activeDays: readonly string[]): number {
  return activeDays.reduce((max, day) => Math.max(max, practiceStreak(activeDays.filter(d => d <= day), day).days), 0);
}

export interface Badge { id: string; name: string; how: string; have: number; need: number; earned: boolean }

export function badges(p: Practice): Badge[] {
  const won = p.runs.filter(r => r.finished && r.profit > 0);
  const scores = Object.values(p.cases);
  const streak = longestStreak(p.activeDays);
  const list: Array<Omit<Badge, 'earned'>> = [
    { id: 'first-day', name: 'First day', how: 'Run one simulated day', have: p.runs.some(r => r.days > 0) ? 1 : 0, need: 1 },
    { id: 'in-the-black', name: 'In the black', how: 'Finish a campaign in profit', have: Math.min(won.length, 1), need: 1 },
    { id: 'case-cracked', name: 'Case cracked', how: 'Score 70 or more on a case', have: scores.some(s => s >= 70) ? 1 : 0, need: 1 },
    { id: 'streak-3', name: 'Three in a row', how: 'Practise three days', have: Math.min(streak, 3), need: 3 },
    { id: 'three-brands', name: 'Three brands', how: 'Finish a campaign for each brand', have: new Set(p.runs.filter(r => r.finished).map(r => r.brand)).size, need: 3 },
    { id: 'diwali', name: 'Diwali survivor', how: 'Finish a Diwali fortnight in profit', have: won.some(r => r.situation === 'FESTIVE') ? 1 : 0, need: 1 },
    { id: 'leak-fixed', name: 'Leak fixed', how: 'Turn a “good ROAS, no profit” campaign around', have: won.some(r => r.situation === 'PROFIT_FIX') ? 1 : 0, need: 1 },
    { id: 'streak-7', name: 'A full week', how: 'Practise seven days', have: Math.min(streak, 7), need: 7 },
    { id: 'spotless', name: 'Spotless', how: 'Score 100 on a case', have: scores.some(s => s >= 100) ? 1 : 0, need: 1 },
    { id: 'sharp-eye', name: 'Sharp eye', how: 'Get all five right in ten daily fives', have: Math.min(p.dailyScores.filter(n => n === 5).length, 10), need: 10 },
  ];
  return list.map(b => ({ ...b, earned: b.have >= b.need }));
}

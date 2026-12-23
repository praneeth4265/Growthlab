// ─── Practice streak ─────────────────────────────────────────────────────────
// Counts days with at least one simulated day, submitted case or daily five.
// One free rest day per week (Monday to Sunday). Today never breaks a streak:
// the day is not over yet. Points and badges sit on top (rewards.ts); no warnings or penalties do.

import { addDays, weekStart } from './days';

export interface PracticeStreak {
  /** Active days in the current streak. */
  days: number;
  /** Whether the learner has practised today. */
  activeToday: boolean;
  /** Whether this week's free rest day is already used inside the streak. */
  restDayUsedThisWeek: boolean;
}

export function practiceStreak(activeDayKeys: Iterable<string>, todayKey: string): PracticeStreak {
  const active = new Set(activeDayKeys);
  const activeToday = active.has(todayKey);
  const restWeeks = new Set<string>();
  // Rest days only count once an earlier active day confirms they sit inside the streak.
  let pendingRests: string[] = [];
  const usedRests: string[] = [];
  let days = 0;
  let cursor = activeToday ? todayKey : addDays(todayKey, -1);

  // A streak cannot be longer than the history; 400 days is a safe bound.
  for (let i = 0; i < 400; i++) {
    if (active.has(cursor)) {
      days++;
      usedRests.push(...pendingRests);
      pendingRests = [];
    } else {
      const week = weekStart(cursor);
      if (restWeeks.has(week)) break;
      restWeeks.add(week);
      pendingRests.push(cursor);
    }
    cursor = addDays(cursor, -1);
  }

  const thisWeek = weekStart(todayKey);
  return { days, activeToday, restDayUsedThisWeek: usedRests.some(d => weekStart(d) === thisWeek) };
}

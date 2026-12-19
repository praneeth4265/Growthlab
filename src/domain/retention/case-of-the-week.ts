// ─── Case of the week ────────────────────────────────────────────────────────
// All 10 cases exist from launch. One is spotlighted per week, rotating in
// catalogue order from a fixed Monday, so every learner sees the same case.

import { CASES } from '../cases/catalogue';
import { daysBetween, weekStart } from './days';

/** The first spotlight week starts on this Monday. */
export const CASE_OF_THE_WEEK_EPOCH = '2026-01-05';

export function caseOfTheWeek(todayKey: string, cases: ReadonlyArray<{ slug: string }> = CASES) {
  const monday = weekStart(todayKey);
  const week = Math.floor(daysBetween(CASE_OF_THE_WEEK_EPOCH, monday) / 7);
  const index = ((week % cases.length) + cases.length) % cases.length;
  return { slug: cases[index].slug, weekStart: monday };
}

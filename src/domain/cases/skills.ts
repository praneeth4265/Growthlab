// ─── Skill map ───────────────────────────────────────────────────────────────
// Progress across the five interview skills, filled by diagnosis cases.
// This is a completion record, never a certification.

import { CASES } from './catalogue';
import { SKILL_LABELS, type SkillKey } from './types';

/** A case counts as completed at this score or above (out of 100). */
export const CASE_COMPLETION_SCORE = 70;

export interface SkillProgress {
  skill: SkillKey;
  label: string;
  casesTotal: number;
  casesCompleted: number;
  /** Case codes in this skill, with the learner's best score (null if not attempted). */
  cases: Array<{ slug: string; code: string; title: string; bestScore: number | null; completed: boolean }>;
}

export function skillProgress(attempts: Array<{ caseSlug: string; score: number | null }>): SkillProgress[] {
  const best = new Map<string, number>();
  for (const a of attempts) {
    if (a.score === null) continue;
    best.set(a.caseSlug, Math.max(best.get(a.caseSlug) ?? 0, a.score));
  }

  return (Object.keys(SKILL_LABELS) as SkillKey[]).map(skill => {
    const cases = CASES.filter(c => c.skill === skill).map(c => {
      const bestScore = best.has(c.slug) ? best.get(c.slug)! : null;
      return { slug: c.slug, code: c.code, title: c.title, bestScore, completed: (bestScore ?? 0) >= CASE_COMPLETION_SCORE };
    });
    return {
      skill,
      label: SKILL_LABELS[skill],
      casesTotal: cases.length,
      casesCompleted: cases.filter(c => c.completed).length,
      cases,
    };
  });
}

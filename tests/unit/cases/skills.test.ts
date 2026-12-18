import { describe, it, expect } from 'vitest';
import { CASE_COMPLETION_SCORE, skillProgress } from '../../../src/domain/cases/skills';
import { CASES } from '../../../src/domain/cases/catalogue';

describe('skill map', () => {
  it('covers all five skills and all ten cases', () => {
    const map = skillProgress([]);
    expect(map).toHaveLength(5);
    expect(map.reduce((s, x) => s + x.casesTotal, 0)).toBe(CASES.length);
    for (const skill of map) expect(skill.casesTotal).toBeGreaterThanOrEqual(1);
  });

  it(`counts a case as completed at ${CASE_COMPLETION_SCORE}+ using the best attempt`, () => {
    const map = skillProgress([
      { caseSlug: 'roas-fell-overnight', score: 40 },
      { caseSlug: 'roas-fell-overnight', score: 85 },
      { caseSlug: 'hero-creative-dying', score: 69 },
      { caseSlug: 'cpm-jumped', score: null },
    ]);
    const tracking = map.find(s => s.skill === 'TRACKING')!;
    expect(tracking.casesCompleted).toBe(1);
    expect(tracking.cases[0].bestScore).toBe(85);
    const creative = map.find(s => s.skill === 'CREATIVE_FATIGUE')!;
    expect(creative.casesCompleted).toBe(0);
    const diagnosis = map.find(s => s.skill === 'METRIC_DIAGNOSIS')!;
    expect(diagnosis.cases.find(c => c.slug === 'cpm-jumped')!.bestScore).toBeNull();
  });
});

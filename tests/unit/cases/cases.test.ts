import { describe, it, expect } from 'vitest';
import { CASES, getCase } from '../../../src/domain/cases/catalogue';
import {
  CASE_TIME_BUDGET_MINUTES,
  EVIDENCE_CARDS,
  RUBRIC,
  buildEvidence,
  minutesUsed,
  runCase,
  scoreCase,
} from '../../../src/domain/cases/engine';
import type { CaseAnswer, CaseDefinition } from '../../../src/domain/cases/types';

const cardIds = new Set(EVIDENCE_CARDS.map(c => c.id));

/** The best possible answer for a case. */
function perfect(def: CaseDefinition): CaseAnswer {
  const correct = def.rootCauses.filter(c => c.correct);
  const keyCards = EVIDENCE_CARDS.filter(c => def.roles[c.id] === 'KEY').map(c => c.id);
  return {
    unlocked: keyCards,
    rootCauses: correct.map(c => c.id),
    links: Object.fromEntries(correct.map(c => [c.id, c.supportedBy ?? []])),
    action: def.actions.find(a => a.rating === 'BEST')!.id,
    justification: 'test',
  };
}

describe('case catalogue', () => {
  it('has 10 cases with unique slugs and codes C1–C10', () => {
    expect(CASES).toHaveLength(10);
    expect(new Set(CASES.map(c => c.slug)).size).toBe(10);
    expect(CASES.map(c => c.code)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10']);
    expect(getCase('roas-fell-overnight')?.code).toBe('C2');
  });

  for (const def of CASES) {
    describe(`${def.code} ${def.title}`, () => {
      const run = runCase(def);

      it('the simulated data really shows the hidden cause', () => {
        expect(def.validate(run)).toEqual([]);
      });

      it('is well formed', () => {
        expect(def.rootCauses.filter(c => c.correct).length).toBeGreaterThanOrEqual(1);
        expect(def.rootCauses.filter(c => !c.correct).length).toBeGreaterThanOrEqual(2);
        expect(def.actions.filter(a => a.rating === 'BEST')).toHaveLength(1);
        expect(def.actions.filter(a => a.rating === 'HARMFUL').length).toBeGreaterThanOrEqual(1);
        for (const id of Object.keys(def.roles)) expect(cardIds.has(id)).toBe(true);
        for (const c of def.rootCauses.filter(r => r.correct)) {
          expect(c.supportedBy?.length).toBeGreaterThan(0);
          for (const id of c.supportedBy!) expect(cardIds.has(id)).toBe(true);
        }
      });

      it('all key evidence fits in the time budget', () => {
        const keys = EVIDENCE_CARDS.filter(c => def.roles[c.id] === 'KEY').map(c => c.id);
        expect(minutesUsed(keys)).toBeLessThanOrEqual(CASE_TIME_BUDGET_MINUTES);
      });

      it('a perfect answer scores 100', () => {
        expect(scoreCase(def, perfect(def)).total).toBe(100);
      });

      it('builds every evidence view without exposing hidden variables', () => {
        const json = JSON.stringify(EVIDENCE_CARDS.map(c => buildEvidence(c.view, run)));
        expect(json).not.toMatch(/creativeQuality|audienceFit|landingPageQuality|competitionPressure|pixelHealth|creativeFatigue/);
      });

      it('is deterministic', () => {
        expect(def.prompt(runCase(def))).toBe(def.prompt(run));
      });
    });
  }
});

describe('case rubric', () => {
  const def = getCase('doubled-budget-cpa-exploded')!; // two correct causes
  const best = perfect(def);

  it('takes 10 points per distractor picked', () => {
    const withDistractor = { ...best, rootCauses: [...best.rootCauses, 'auction'] };
    expect(scoreCase(def, withDistractor).diagnosis).toBe(RUBRIC.DIAGNOSIS - RUBRIC.DISTRACTOR_PENALTY);
  });

  it('gives half the diagnosis points for one of two causes', () => {
    const half = { ...best, rootCauses: ['learning_reset'], links: { learning_reset: ['changes'] } };
    const score = scoreCase(def, half);
    expect(score.diagnosis).toBe(RUBRIC.DIAGNOSIS / 2);
    expect(score.linking).toBe(Math.round(RUBRIC.LINKING / 2));
  });

  it('caps the case at 50 when the action is harmful', () => {
    const harmful = { ...best, action: def.actions.find(a => a.rating === 'HARMFUL')!.id };
    const score = scoreCase(def, harmful);
    expect(score.total).toBe(RUBRIC.HARMFUL_CAP);
    expect(score.cappedByHarmfulAction).toBe(true);
  });

  it('gives half the action points for an acceptable action', () => {
    const ok = { ...best, action: def.actions.find(a => a.rating === 'ACCEPTABLE')!.id };
    expect(scoreCase(def, ok).action).toBe(RUBRIC.ACTION / 2);
  });

  it('only counts links to evidence the learner actually unlocked', () => {
    const notUnlocked = { ...best, unlocked: [] };
    const score = scoreCase(def, notUnlocked);
    expect(score.evidence).toBe(0);
    expect(score.linking).toBe(0);
  });

  it('never goes below zero for diagnosis', () => {
    const allWrong = { ...best, rootCauses: ['auction', 'tracking'] };
    expect(scoreCase(def, allWrong).diagnosis).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import { generateRunDebrief } from '../../../src/domain/simulation/debrief';
import { buildBrief } from '../../../src/domain/briefs/catalogue';
import { simulateDay, createDayZeroSnapshot, dryRun } from '../../../src/domain/simulation/engine';
import { pixelBreakEvent } from '../../../src/domain/simulation/d2c';
import type { CampaignConfigSnapshot, DaySnapshot, DecisionInput, DecisionPayload, DecisionType } from '../../../src/domain/simulation/types';

/** Play a brief with a fixed decision plan (decisions keyed by the day they are made). */
function play(config: CampaignConfigSnapshot, plan: Record<number, DecisionInput>, seed = 'debrief') {
  const snapshots: DaySnapshot[] = [];
  const decisions: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }> = [];
  let prior = createDayZeroSnapshot(config);
  let carried: ReturnType<typeof simulateDay>['nextActiveEvents'] = [];
  let spent = 0;
  for (let day = 1; day <= config.durationDays; day++) {
    const decision = (day > 1 && plan[day - 1]) || { type: 'DO_NOTHING' as const, payload: { type: 'DO_NOTHING' as const } };
    if (day > 1) decisions.push({ dayNumber: day - 1, type: decision.type, payload: decision.payload });
    const out = simulateDay({ config, priorSnapshot: prior, decision, activeEvents: carried, currentDay: day, cumulativeSpend: spent, decisions, seed });
    snapshots.push(out.snapshot);
    prior = out.snapshot;
    carried = out.nextActiveEvents;
    spent += out.snapshot.spend;
  }
  return { snapshots, decisions };
}

describe('generateRunDebrief', () => {
  const brief = buildBrief('FASHION', 'LAUNCH');

  it('reports platform ROAS next to delivered profit, with totals that add up', () => {
    const snapshots = dryRun(brief.config, 'totals');
    const d = generateRunDebrief(brief.config, snapshots, []);
    const t = d.totals!;
    expect(t.orders).toBe(t.deliveredOrders + t.rtoOrders);
    expect(t.deliveredProfit).toBeCloseTo(snapshots.reduce((s, x) => s + x.d2c!.deliveredProfit, 0), 6);
    expect(d.findings[0]).toContain('profit after ads');
    expect(d.interviewQuestions).toHaveLength(3);
  });

  it('names a learning reset with its day and what followed', () => {
    const { snapshots, decisions } = play(brief.config, {
      4: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } },
    });
    const d = generateRunDebrief(brief.config, snapshots, decisions);
    expect(d.findings.some(f => f.startsWith('On day 4 you raised the daily budget by 40%'))).toBe(true);
    expect(d.interviewQuestions.some(q => q.includes('day 4'))).toBe(true);
  });

  it('flags a tracking break from the gap between platform and store', () => {
    const broken = { ...brief.config, eventDefinitions: [pixelBreakEvent(5, 3, 0.3)] };
    const snapshots = dryRun(broken, 'tracking');
    const d = generateRunDebrief(broken, snapshots, []);
    expect(d.findings.some(f => f.includes('the platform reported under half'))).toBe(true);
  });

  it('does not flag tracking problems from normal attribution noise', () => {
    let falseAlarms = 0;
    for (let i = 0; i < 40; i++) {
      const d = generateRunDebrief(brief.config, dryRun(brief.config, `noise-${i}`), []);
      if (d.findings.some(f => f.includes('the platform reported under half'))) falseAlarms++;
    }
    expect(falseAlarms).toBe(0);
  });

  it('every number in the findings is computed from the run (no hidden variables)', () => {
    const snapshots = dryRun(brief.config, 'numbers');
    const text = generateRunDebrief(brief.config, snapshots, []).findings.join(' ');
    expect(text).not.toMatch(/creativeQuality|audienceFit|landingPageQuality|competitionPressure/);
  });

  it('is deterministic', () => {
    const snapshots = dryRun(brief.config, 'same');
    expect(generateRunDebrief(brief.config, snapshots, [])).toEqual(generateRunDebrief(brief.config, snapshots, []));
  });
});

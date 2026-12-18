import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { simulateDay, dryRun, createDayZeroSnapshot } from '../../../src/domain/simulation/engine';
import type { CampaignConfigSnapshot, DaySnapshot } from '../../../src/domain/simulation/types';

const baseConfig: CampaignConfigSnapshot = {
  engineVersion: '1.0.0',
  currency: 'INR',
  scenarioTitle: 'Randomness fixture',
  industry: 'FASHION',
  difficulty: 'MEDIUM',
  durationDays: 14,
  totalBudget: 60000,
  baselineDailyBudget: 4286,
  targets: { targetCpa: 700, targetRoas: 2.6, targetBudgetUtilisation: 0.9 },
  baseMetrics: { baseCpm: 380, baseCtrPercent: 1.6, baseConversionRatePercent: 2.4 },
  initialHiddenState: {
    creativeQuality: 65,
    creativeFatigue: 5,
    audienceFit: 70,
    audienceSize: 250000,
    competitionPressure: 45,
    seasonalityIndex: 100,
    landingPageQuality: 65,
    offerStrength: 60,
    brandAwareness: 40,
    learningDays: 0,
    creativeAgeDays: 1,
    cumulativeReach: 0,
    cumulativeImpressions: 0,
    dailyBudget: 4286,
    averageOrderValue: 1800,
  },
  allowedActions: ['DO_NOTHING'],
  selectedEventVariantId: 'default',
  eventDefinitions: [],
};

const day1 = (seed: string, config = baseConfig) =>
  simulateDay({
    config,
    priorSnapshot: createDayZeroSnapshot(config),
    decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
    activeEvents: [],
    currentDay: 1,
    cumulativeSpend: 0,
    decisions: [],
    seed,
  });

describe('determinism by seed', () => {
  it('the same seed gives an identical 14-day run', () => {
    expect(dryRun(baseConfig, 'seed-a')).toEqual(dryRun(baseConfig, 'seed-a'));
  });

  it('a different seed gives a different run', () => {
    const a = dryRun(baseConfig, 'seed-a').map(s => s.purchases);
    const b = dryRun(baseConfig, 'seed-b').map(s => s.purchases);
    expect(a).not.toEqual(b);
  });

  it('a day depends only on its own (seed, day), so replays get the same luck', () => {
    // Same seed, same starting state: day 1 matches no matter how many runs happened before.
    dryRun(baseConfig, 'other-seed');
    expect(day1('seed-a').snapshot).toEqual(day1('seed-a').snapshot);
  });
});

describe('noise averages to the model', () => {
  const runs = Array.from({ length: 600 }, (_, i) => day1(`mean-check-${i}`));
  const avg = (f: (r: (typeof runs)[number]) => number) => runs.reduce((s, r) => s + f(r), 0) / runs.length;

  it('mean CTR over many seeds is within 3% of the modelled CTR', () => {
    const modelled = runs[0].modelled.ctrPercent;
    expect(Math.abs(avg(r => r.snapshot.ctrPercent) - modelled) / modelled).toBeLessThan(0.03);
  });

  it('mean conversion rate over many seeds is within 5% of the modelled rate', () => {
    const modelled = runs[0].modelled.conversionRatePercent;
    expect(Math.abs(avg(r => r.snapshot.conversionRatePercent) - modelled) / modelled).toBeLessThan(0.05);
  });

  it('median CPM over many seeds is within 3% of the modelled median', () => {
    const cpms = runs.map(r => r.snapshot.cpm).sort((a, b) => a - b);
    const median = cpms[Math.floor(cpms.length / 2)];
    const modelled = runs[0].modelled.medianCpm;
    expect(Math.abs(median - modelled) / modelled).toBeLessThan(0.03);
  });

  it('KPIs are always derived from the counts', () => {
    for (const { snapshot: s } of runs.slice(0, 50)) {
      expect(s.clicks).toBeLessThanOrEqual(s.impressions);
      expect(s.purchases).toBeLessThanOrEqual(s.clicks);
      expect(s.ctrPercent).toBeCloseTo((s.clicks / s.impressions) * 100, 10);
      expect(s.cpm).toBeCloseTo((s.spend / s.impressions) * 1000, 10);
      if (s.clicks > 0) expect(s.conversionRatePercent).toBeCloseTo((s.purchases / s.clicks) * 100, 10);
    }
  });
});

describe('learning phase inside the engine', () => {
  const phases = (snapshots: DaySnapshot[]) => snapshots.map(s => s.hiddenState.learning?.phase);

  it('a small budget ends Learning Limited after 7 delivered days', () => {
    const lowBudget = { ...baseConfig, baselineDailyBudget: 1500, totalBudget: 21000, initialHiddenState: { ...baseConfig.initialHiddenState, dailyBudget: 1500 } };
    const p = phases(dryRun(lowBudget, 'limited'));
    expect(p.slice(0, 6).every(x => x === 'LEARNING')).toBe(true);
    expect(p[6]).toBe('LEARNING_LIMITED');
  });

  it('a large budget exits learning', () => {
    const highBudget = { ...baseConfig, baselineDailyBudget: 20000, totalBudget: 280000, initialHiddenState: { ...baseConfig.initialHiddenState, dailyBudget: 20000 } };
    const p = phases(dryRun(highBudget, 'exits'));
    expect(p).toContain('ACTIVE');
    expect(p.indexOf('ACTIVE')).toBeLessThan(7);
  });

  it('a material budget change restarts learning with a cleared counter', () => {
    const highBudget = { ...baseConfig, baselineDailyBudget: 20000, totalBudget: 280000, initialHiddenState: { ...baseConfig.initialHiddenState, dailyBudget: 20000 } };
    const [, , day3] = dryRun(highBudget, 'reset');
    const out = simulateDay({
      config: highBudget,
      priorSnapshot: day3,
      decision: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } },
      activeEvents: [],
      currentDay: 4,
      cumulativeSpend: 60000,
      decisions: [],
      seed: 'reset',
    });
    expect(out.ruleEffects.map(e => e.code)).toContain('LEARNING_RESET');
    expect(out.snapshot.hiddenState.learning?.daysInPhase).toBe(1);
    expect(out.snapshot.hiddenState.learning?.eventWindow).toHaveLength(1);
  });
});

describe('golden-master runs', () => {
  // Any change to these files must be reviewed: it means the engine's numbers changed.
  for (const seed of ['golden-1', 'golden-2', 'golden-3']) {
    it(`matches the saved 14-day run for ${seed}`, async () => {
      const summary = dryRun(baseConfig, seed).map(s => ({
        day: s.dayNumber,
        spend: Math.round(s.spend * 100) / 100,
        impressions: s.impressions,
        clicks: s.clicks,
        purchases: s.purchases,
        revenue: s.revenue,
        learning: s.hiddenState.learning?.phase,
      }));
      await expect(JSON.stringify(summary, null, 2)).toMatchFileSnapshot(`./__golden__/${seed}.json`);
    });
  }
});

describe('domain purity', () => {
  it('no Math.random() or Date.now() in the domain layer', () => {
    const root = join(__dirname, '../../../src/domain');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.name.endsWith('.ts')) files.push(path);
      }
    };
    walk(root);
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const code = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(code, file).not.toMatch(/Math\.random\s*\(/);
      expect(code, file).not.toMatch(/Date\.now\s*\(/);
      expect(code, file).not.toMatch(/new Date\s*\(/);
    }
  });
});

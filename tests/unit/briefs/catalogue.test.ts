import { describe, it, expect } from 'vitest';
import { BRIEFS, CATEGORIES, SITUATIONS, buildBrief, DEMO_BRIEF_SLUG } from '../../../src/domain/briefs/catalogue';
import { startingBreakEven } from '../../../src/domain/simulation/d2c';
import { dryRun } from '../../../src/domain/simulation/engine';
import { validateScenarioConfig } from '../../../src/server/scenario-service';
import { toPublicConfig } from '../../../src/server/campaign-dto';

describe('brief catalogue', () => {
  it('has 12 briefs with unique slugs, all India D2C', () => {
    expect(BRIEFS).toHaveLength(CATEGORIES.length * SITUATIONS.length);
    expect(new Set(BRIEFS.map(b => b.slug)).size).toBe(12);
    for (const b of BRIEFS) expect(b.config.d2c).toBeDefined();
    expect(BRIEFS.map(b => b.slug)).toContain(DEMO_BRIEF_SLUG);
  });

  it('takes its targets from the break-even engine', () => {
    for (const b of BRIEFS) {
      const be = startingBreakEven(b.config)!;
      expect(b.config.targets.targetRoas).toBeCloseTo(be.trueBreakEvenRoas!, 2);
      expect(b.config.targets.targetCpa).toBe(Math.round(be.contributionPerOrder));
      expect(be.trueBreakEvenRoas!).toBeGreaterThan(be.naiveBreakEvenRoas!);
    }
  });

  it('gives a blended COD RTO of 0.22 and prepaid 0.03 at the default tier mix', () => {
    const be = startingBreakEven(buildBrief('FASHION', 'LAUNCH').config)!;
    // codShare 0.40: 0.4 × 0.22 + 0.6 × 0.03 = 0.106
    expect(be.blendedRtoRate).toBeCloseTo(0.106, 3);
  });

  it('profit-fix briefs carry more COD and returns, so a higher true break-even', () => {
    for (const c of CATEGORIES) {
      const launch = startingBreakEven(buildBrief(c, 'LAUNCH').config)!;
      const fix = startingBreakEven(buildBrief(c, 'PROFIT_FIX').config)!;
      expect(fix.blendedRtoRate).toBeGreaterThan(launch.blendedRtoRate);
      expect(fix.trueBreakEvenRoas!).toBeGreaterThan(launch.trueBreakEvenRoas!);
    }
  });

  it('passes scenario validation (including a dry run)', () => {
    for (const b of BRIEFS) expect(validateScenarioConfig(b.config).errors).toEqual([]);
  });

  it('a default out-of-learning campaign shows roughly the observed benchmarks', () => {
    // fashion-festive starts ACTIVE with fresh creative; day 1–3 are before the festive events.
    const brief = buildBrief('FASHION', 'FESTIVE');
    const days = Array.from({ length: 30 }, (_, i) => dryRun(brief.config, `cal-${i}`).slice(0, 3)).flat();
    const avg = (f: (d: (typeof days)[number]) => number) => days.reduce((s, d) => s + f(d), 0) / days.length;
    expect(avg(d => d.cpm)).toBeGreaterThan(115);
    expect(avg(d => d.cpm)).toBeLessThan(145);
    expect(avg(d => d.ctrPercent)).toBeGreaterThan(1.15);
    expect(avg(d => d.ctrPercent)).toBeLessThan(1.45);
  });

  it('exposes break-even, but no hidden state, to the browser', () => {
    const pub = toPublicConfig(buildBrief('BEAUTY', 'PROFIT_FIX').config);
    expect(pub.breakEven?.trueBreakEvenRoas).toBeGreaterThan(2);
    const json = JSON.stringify(pub);
    expect(json).not.toContain('metroCodRtoRate');
    expect(json).not.toContain('creativeQuality');
  });
});

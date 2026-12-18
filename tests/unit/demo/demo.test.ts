import { describe, it, expect } from 'vitest';
import {
  DEMO_CHOICES,
  DEMO_DAYS,
  advanceDemo,
  choiceUnavailableReason,
  dayFeedback,
  demoBreakEven,
  demoConfig,
  isDemoFinished,
  startDemo,
} from '../../../src/domain/demo/demo';

const choice = (id: string) => DEMO_CHOICES.find(c => c.id === id)!.decision;

describe('7-day demo', () => {
  it('runs exactly 7 days on the fashion launch brief', () => {
    let state = startDemo('demo-test');
    while (!isDemoFinished(state)) state = advanceDemo(state, choice('hold'));
    expect(state.snapshots).toHaveLength(DEMO_DAYS);
    expect(demoConfig().scenarioSlug).toBe('fashion-launch');
    expect(state.spent).toBeLessThanOrEqual(demoConfig().totalBudget);
  });

  it('is deterministic for a seed', () => {
    const play = () => advanceDemo(advanceDemo(startDemo('same'), choice('landing')), choice('prepaid'));
    expect(play()).toEqual(play());
  });

  it('rejects a choice that validation does not allow, with a reason', () => {
    const afterCapi = advanceDemo(startDemo('capi'), choice('capi'));
    expect(choiceUnavailableReason(afterCapi, choice('capi'))).toMatch(/already on/);
    expect(() => advanceDemo(afterCapi, choice('capi'))).toThrow();
  });

  it('every demo choice is allowed on day 1', () => {
    const state = startDemo('choices');
    for (const c of DEMO_CHOICES) expect(choiceUnavailableReason(state, c.decision)).toBeNull();
  });
});

describe('daily feedback', () => {
  const be = demoBreakEven();

  it('explains a learning restart first', () => {
    const state = advanceDemo(startDemo('fb'), choice('budget_up'));
    const fb = dayFeedback(state.snapshots[1], state.snapshots[0], state.lastEffects, be);
    expect(fb.why).toMatch(/restarted the learning phase/);
    expect(fb.whatChanged).toMatch(/yesterday/);
  });

  it('compares ROAS with true break-even when nothing else happened', () => {
    const state = startDemo('fb2');
    const fb = dayFeedback(state.snapshots[0], undefined, [], be);
    expect(fb.why).toContain(be.trueBreakEvenRoas!.toFixed(2));
  });

  it('explains why but never suggests a next step', () => {
    for (let i = 0; i < 20; i++) {
      let state = startDemo(`no-hints-${i}`);
      for (let d = 0; d < 6; d++) {
        const fb = dayFeedback(state.snapshots[state.snapshots.length - 1], state.snapshots[state.snapshots.length - 2], state.lastEffects, be);
        expect(Object.keys(fb).sort()).toEqual(['whatChanged', 'why']);
        expect(fb.why).not.toMatch(/(try|consider|turn on|push prepaid|fix the|you should)/i);
        state = advanceDemo(state, choice(d % 2 ? 'budget_up' : 'hold'));
      }
    }
  });

  it('never says orders lose money on a profitable day', () => {
    for (let i = 0; i < 30; i++) {
      let state = startDemo(`consistency-${i}`);
      for (let d = 0; d < 6; d++) {
        const today = state.snapshots[state.snapshots.length - 1];
        const fb = dayFeedback(today, state.snapshots[state.snapshots.length - 2], state.lastEffects, be);
        if ((today.d2c?.deliveredProfit ?? 0) >= 0) expect(fb.why).not.toMatch(/did not cover|loses money/);
        else expect(fb.why).not.toMatch(/made a profit|making money/);
        state = advanceDemo(state, choice('hold'));
      }
    }
  });
});

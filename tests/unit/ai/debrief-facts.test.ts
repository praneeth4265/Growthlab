import { describe, it, expect } from 'vitest';
import { buildDebriefFacts, templateDebrief, debriefToText } from '../../../src/domain/ai/debrief-facts';
import { factCheck } from '../../../src/domain/ai/fact-check';
import type { RunDebrief } from '../../../src/domain/simulation/debrief';

const debrief: RunDebrief = {
  totals: { spend: 140000, platformRoas: 1.6912, reportedPurchases: 61, orders: 98, deliveredOrders: 87, rtoOrders: 11, deliveredProfit: -22716.4, trueBreakEvenRoas: 2.891 },
  findings: [
    'The ads dashboard showed ROAS 1.69× on ₹1,40,000 spend. 98 orders were placed, 11 came back, and 87 were delivered, for a profit after ads of −₹22,716 (true break-even ROAS was 2.89×).',
    'You raised the daily budget by 40% on day 4, which restarted learning.',
  ],
  interviewQuestions: [],
};

describe('debrief facts', () => {
  const { facts, allowed } = buildDebriefFacts({ debrief, totalDays: 14, finalScore: 62 });

  it('formats the key numbers the way the learner sees them', () => {
    const byKey = Object.fromEntries(facts.map(f => [f.key, f.display]));
    expect(byKey).toMatchObject({ spend: '₹1,40,000', platformRoas: '1.69×', rtoRate: '11%', deliveredProfit: '−₹22,716', trueBreakEvenRoas: '2.89×', finalScore: '62' });
    expect(facts.find(f => f.key === 'scoreMax')?.display).toBe('1,000'); // runs are scored out of 1,000, not 100
  });

  it('lets the AI repeat numbers from the rule-based findings', () => {
    expect(factCheck('The 40% budget rise on day 4 restarted learning.', allowed).ok).toBe(true);
  });

  it('builds a template that always passes its own gate', () => {
    const text = debriefToText(templateDebrief({ debrief, totalDays: 14, finalScore: 62 }));
    expect(factCheck(text, allowed)).toEqual({ ok: true, failures: [] });
  });
});

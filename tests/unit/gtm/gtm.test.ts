import { describe, it, expect } from 'vitest';
import { scoreUser, type UserMetrics } from '../../../src/domain/gtm/score';
import { normalizeOrgName, matchOrganisation, tokenSimilarity } from '../../../src/domain/gtm/org-match';
import { signBody, verifySignature, backoffMinutes } from '../../../src/lib/webhook';

const base: UserMetrics = {
  activated: false, completedRuns: 0, casesCompleted: 0, reportsShared: 0, inviteSignups: 0, inviteActivations: 0,
  isTrainer: false, batchCount: 0, largestBatch: 0, activeLast7Days: false,
};

describe('scoreUser', () => {
  it('scores a new, inactive user zero with no route', () => {
    expect(scoreUser(base)).toMatchObject({ points: 0, band: 'low', segments: [], route: null });
  });

  it('caps runs, cases and invites', () => {
    const s = scoreUser({ ...base, activated: true, completedRuns: 5, casesCompleted: 10, inviteSignups: 10, inviteActivations: 10 });
    // 10 activated + 20 runs + 15 cases + 30 invites
    expect(s.points).toBe(75);
    expect(s.segments).toEqual(['learner_advocate', 'power_learner']);
    expect(s.route).toBe('content_collab');
  });

  it('routes trainers with a real batch to institute partnerships', () => {
    const s = scoreUser({ ...base, activated: true, isTrainer: true, batchCount: 1, largestBatch: 24, activeLast7Days: true });
    expect(s.points).toBe(10 + 15 + 15 + 10 + 5);
    expect(s.route).toBe('institute_partnership');
    expect(s.band).toBe('high');
  });

  it('never goes above 100', () => {
    const s = scoreUser({ activated: true, completedRuns: 9, casesCompleted: 9, reportsShared: 9, inviteSignups: 9, inviteActivations: 9, isTrainer: true, batchCount: 3, largestBatch: 50, activeLast7Days: true });
    expect(s.points).toBe(100);
  });
});

describe('institute matching', () => {
  it('normalises abbreviations and punctuation', () => {
    expect(normalizeOrgName('Govt. Coll. of Engg. & Tech, Pune')).toBe('government college engineering technology pune');
  });

  const candidates = [
    { id: 'a', normalizedName: normalizeOrgName('Government College of Engineering and Technology, Pune'), state: 'Maharashtra' },
    { id: 'b', normalizedName: normalizeOrgName('Symbiosis Institute of Business Management'), state: 'Maharashtra' },
  ];

  it('matches an abbreviated name exactly after normalising', () => {
    expect(matchOrganisation('Govt Coll of Engg & Tech Pune', 'Maharashtra', candidates)).toMatchObject({ status: 'MATCHED', id: 'a' });
  });

  it('sends a partial name to review and an unknown one to unmatched', () => {
    expect(matchOrganisation('Symbiosis Business Management Institute Pune', null, candidates).status).toBe('REVIEW');
    expect(matchOrganisation('Delhi School of Digital Marketing', null, candidates).status).toBe('UNMATCHED');
  });

  it('measures overlap symmetrically', () => {
    expect(tokenSimilarity('a b c', 'c b a')).toBe(1);
    expect(tokenSimilarity('a b', 'a c')).toBeCloseTo(1 / 3, 6);
  });
});

describe('webhook signing', () => {
  const body = '{"topic":"user.upserted"}';
  const ts = 1797600000;
  it('verifies its own signature within the time window only', () => {
    const sig = signBody('s3cret', ts, body);
    expect(verifySignature('s3cret', String(ts), sig, body, ts + 10)).toBe(true);
    expect(verifySignature('s3cret', String(ts), sig, body + ' ', ts)).toBe(false);
    expect(verifySignature('other', String(ts), sig, body, ts)).toBe(false);
    expect(verifySignature('s3cret', String(ts), sig, body, ts + 301)).toBe(false);
    expect(verifySignature('s3cret', String(ts), 'zz', body, ts)).toBe(false);
    expect(verifySignature('', String(ts), sig, body, ts)).toBe(false);
  });

  it('backs off exponentially up to six hours', () => {
    expect([1, 2, 3, 4, 10, 20].map(backoffMinutes)).toEqual([1, 2, 4, 8, 360, 360]);
  });
});

import { attributeSource, costPerActivated } from '../../../src/domain/gtm/attribution';

describe('attributeSource', () => {
  it('separates paid from organic platform traffic by utm_medium', () => {
    expect(attributeSource({ utm_source: 'meta', utm_medium: 'paid_social' })).toEqual({ source: 'meta (paid)', channel: 'META', paid: true });
    expect(attributeSource({ utm_source: 'instagram', utm_medium: 'social' })).toEqual({ source: 'meta (organic)', channel: 'META', paid: false });
    expect(attributeSource({ utm_source: 'google', utm_medium: 'cpc' })).toEqual({ source: 'google (paid)', channel: 'GOOGLE', paid: true });
  });

  it('falls back to invite, referring site, then direct', () => {
    expect(attributeSource({ utm_source: 'newsletter' }).source).toBe('newsletter');
    expect(attributeSource({ ref: 'ABCDEFGH' }).source).toBe('invite');
    expect(attributeSource({ referrerHost: 'www.linkedin.com' }).source).toBe('linkedin.com');
    expect(attributeSource({}).source).toBe('direct');
    expect(attributeSource(null).source).toBe('unknown');
  });

  it('has no cost per activated user before anyone activates', () => {
    expect(costPerActivated(3000, 0)).toBeNull();
    expect(costPerActivated(3000, 12)).toBe(250);
  });
});

// ─── High-value user score ───────────────────────────────────────────────────
// Usage-based (PQL-style) and explainable: segments first, then points within
// them, capped at 100. Weights are hypotheses to check against the manual
// top-20 versus random-20 review on the admin page.

export interface UserMetrics {
  activated: boolean;
  completedRuns: number;
  casesCompleted: number;
  reportsShared: number;
  inviteSignups: number;
  inviteActivations: number;
  isTrainer: boolean;
  batchCount: number;
  largestBatch: number;
  activeLast7Days: boolean;
}

export type Segment = 'educator_champion' | 'learner_advocate' | 'power_learner';
/** HubSpot `route` property values. recruiter_referral is set by hand in HubSpot. */
export type Route = 'institute_partnership' | 'content_collab' | 'power_learner' | 'recruiter_referral';

export interface UserScore {
  points: number;
  band: 'high' | 'medium' | 'low';
  segments: Segment[];
  route: Route | null;
  /** Why the points were given, for the review page. */
  reasons: string[];
}

export function scoreUser(m: UserMetrics): UserScore {
  const reasons: string[] = [];
  let points = 0;
  const add = (n: number, why: string) => {
    if (n > 0) {
      points += n;
      reasons.push(`+${n} ${why}`);
    }
  };

  add(m.activated ? 10 : 0, 'activated');
  add(Math.min(m.completedRuns, 2) * 10, `${m.completedRuns} completed run(s)`);
  add(Math.min(m.casesCompleted * 5, 15), `${m.casesCompleted} case(s) completed`);
  add(m.reportsShared > 0 ? 5 : 0, 'shared a report');
  add(Math.min(m.inviteSignups * 5 + m.inviteActivations * 10, 30), `${m.inviteSignups} invite sign-up(s), ${m.inviteActivations} activated`);
  add(m.isTrainer ? 15 : 0, 'trainer');
  add(m.largestBatch >= 5 ? 15 : 0, 'a batch with 5+ members');
  add(m.largestBatch >= 20 ? 10 : 0, 'a batch with 20+ members');
  add(m.activeLast7Days ? 5 : 0, 'active in the last 7 days');
  points = Math.min(points, 100);

  const segments: Segment[] = [];
  if (m.isTrainer && (m.largestBatch >= 5 || m.batchCount >= 2)) segments.push('educator_champion');
  if ((m.inviteSignups >= 2 && m.inviteActivations >= 1) || m.reportsShared >= 3) segments.push('learner_advocate');
  if (m.completedRuns >= 2 || m.casesCompleted >= 3) segments.push('power_learner');

  const route: Route | null = segments.includes('educator_champion')
    ? 'institute_partnership'
    : segments.includes('learner_advocate')
      ? 'content_collab'
      : segments.includes('power_learner')
        ? 'power_learner'
        : null;

  const band = points >= 50 ? 'high' : points >= 25 ? 'medium' : 'low';
  return { points, band, segments, route, reasons };
}

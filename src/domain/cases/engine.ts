// ─── Diagnosis cases: simulation, evidence and rubric ───────────────────────
// Pure. Cases run the same engine as campaigns; evidence views are computed
// from the run; scoring is a deterministic 100-point rubric (no LLM).

import { simulateDay, createDayZeroSnapshot } from '../simulation/engine';
import { validateDecision } from '../simulation/decisions';
import { startingBreakEven } from '../simulation/d2c';
import { suggestedDailyBudget } from '../simulation/learning';
import type { ActiveEvent, DaySnapshot, DecisionInput, DecisionPayload, DecisionType } from '../simulation/types';
import type {
  CaseAnswer,
  CaseDefinition,
  CaseRun,
  CaseScore,
  EvidenceCardDefinition,
  EvidenceView,
} from './types';

/** Minutes a learner may spend unlocking evidence in one attempt. */
export const CASE_TIME_BUDGET_MINUTES = 30;

/** The evidence cards every case offers. Roles differ per case. */
export const EVIDENCE_CARDS: EvidenceCardDefinition[] = [
  { id: 'platform', view: 'PLATFORM_DAILY', title: 'Ads dashboard: daily results', costMinutes: 5 },
  { id: 'store', view: 'STORE_VS_PLATFORM', title: 'Store orders vs reported purchases', costMinutes: 5 },
  { id: 'economics', view: 'UNIT_ECONOMICS', title: 'Unit economics and break-even', costMinutes: 5 },
  { id: 'learning', view: 'LEARNING_STATUS', title: 'Learning status by day', costMinutes: 5 },
  { id: 'reach', view: 'REACH_FREQUENCY', title: 'Reach, frequency and audience size', costMinutes: 5 },
  { id: 'creative', view: 'CREATIVE_DETAILS', title: 'Creative details', costMinutes: 5 },
  { id: 'changes', view: 'CHANGE_LOG', title: 'Change log', costMinutes: 5 },
  { id: 'news', view: 'MARKET_NEWS', title: 'Market and site news', costMinutes: 5 },
  { id: 'cod', view: 'COD_RETURNS', title: 'COD share and returns', costMinutes: 5 },
];

// ─── Running a case ──────────────────────────────────────────────────────────

const DO_NOTHING: DecisionInput = { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } };

/**
 * Simulate a case. Scripted decisions are applied only if they pass the same
 * validation as live play; otherwise the day keeps settings unchanged.
 */
export function runCase(def: CaseDefinition): CaseRun {
  const { config, days, script } = def.setup();
  const snapshots: DaySnapshot[] = [];
  const decisions: CaseRun['decisions'] = [];
  const history: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }> = [];
  let prior = createDayZeroSnapshot(config);
  let carried: ActiveEvent[] = [];
  let spent = 0;

  for (let day = 1; day <= days; day++) {
    let decision = DO_NOTHING;
    const planned = script[day - 1];
    if (day > 1 && planned) {
      const ok = validateDecision(planned, day - 1, config.durationDays, prior.hiddenState, history, 'ACTIVE', config.allowedActions).valid;
      if (ok) {
        decision = planned;
        decisions.push({ dayNumber: day - 1, decision: planned });
      }
    }
    if (day > 1) history.push({ dayNumber: day - 1, type: decision.type, payload: decision.payload });

    const out = simulateDay({
      config,
      priorSnapshot: prior,
      decision,
      activeEvents: carried,
      currentDay: day,
      cumulativeSpend: spent,
      decisions: history,
      seed: def.seed,
    });
    snapshots.push(out.snapshot);
    prior = out.snapshot;
    carried = out.nextActiveEvents;
    spent += out.snapshot.spend;
  }

  return { config, snapshots, decisions };
}

// ─── Evidence views ──────────────────────────────────────────────────────────

export interface EvidenceTable {
  columns: string[];
  rows: Array<Array<string | number>>;
  note?: string;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const inr = (n: number) => Math.round(n);

/** Build the table for one evidence view from a run. */
export function buildEvidence(view: EvidenceView, run: CaseRun): EvidenceTable {
  const days = run.snapshots;
  switch (view) {
    case 'PLATFORM_DAILY':
      return {
        columns: ['Day', 'Spend ₹', 'CPM ₹', 'CTR %', 'CVR %', 'Purchases', 'ROAS'],
        rows: days.map(d => [d.dayNumber, inr(d.spend), inr(d.cpm), r2(d.ctrPercent), r2(d.conversionRatePercent), d.purchases, r2(d.roas)]),
        note: 'Purchases and ROAS are what the ad platform reports.',
      };
    case 'STORE_VS_PLATFORM':
      return {
        columns: ['Day', 'Store orders', 'Reported purchases', 'Delivered', 'Returned'],
        rows: days.map(d => [d.dayNumber, d.d2c?.orders ?? d.purchases, d.purchases, d.d2c?.deliveredOrders ?? '—', d.d2c?.rtoOrders ?? '—']),
      };
    case 'UNIT_ECONOMICS': {
      const be = startingBreakEven(run.config);
      const last = days[days.length - 1];
      const rows: Array<Array<string | number>> = [];
      if (be) {
        rows.push(['Price per order (₹, incl. GST)', inr(be.price)]);
        rows.push(['Current price after offers (₹)', inr(last.hiddenState.averageOrderValue)]);
        rows.push(['Contribution per placed order before ads (₹)', inr(be.contributionPerOrder)]);
        rows.push(['True break-even ROAS', be.trueBreakEvenRoas !== null ? r2(be.trueBreakEvenRoas) : 'not profitable']);
        rows.push(['Naive break-even ROAS', be.naiveBreakEvenRoas !== null ? r2(be.naiveBreakEvenRoas) : '—']);
        rows.push(['Daily budget for ~50 events a week at break-even CPA (₹)', inr(suggestedDailyBudget(be.contributionPerOrder))]);
      }
      const spend = days.reduce((s, d) => s + d.spend, 0);
      const profit = days.reduce((s, d) => s + (d.d2c?.deliveredProfit ?? 0), 0);
      rows.push(['Profit after ads so far (₹)', inr(profit)]);
      rows.push(['Ad spend so far (₹)', inr(spend)]);
      return { columns: ['Measure', 'Value'], rows, note: 'Break-even figures are at the brief’s starting order mix.' };
    }
    case 'LEARNING_STATUS':
      return {
        columns: ['Day', 'Status', 'Optimisation events (reported purchases)'],
        rows: days.map(d => [
          d.dayNumber,
          d.hiddenState.learning?.phase === 'LEARNING_LIMITED' ? 'Learning Limited' : d.hiddenState.learning?.phase === 'ACTIVE' ? 'Active' : 'Learning',
          d.purchases,
        ]),
      };
    case 'REACH_FREQUENCY':
      return {
        columns: ['Day', 'New reach', 'Frequency', 'Share of audience reached %'],
        rows: days.map(d => [d.dayNumber, d.reach, r2(d.frequency), r2((d.hiddenState.cumulativeReach / d.hiddenState.audienceSize) * 100)]),
        note: `Estimated audience size: ${days[days.length - 1].hiddenState.audienceSize.toLocaleString('en-IN')} people.`,
      };
    case 'CREATIVE_DETAILS':
      return {
        columns: ['Day', 'Days the current ad has been live'],
        rows: days.map(d => [d.dayNumber, d.hiddenState.creativeAgeDays]),
      };
    case 'CHANGE_LOG':
      return {
        columns: ['Decided at end of day', 'Change'],
        rows: run.decisions.length > 0 ? run.decisions.map(d => [d.dayNumber, describeChange(d.decision)]) : [['—', 'No changes made']],
      };
    case 'MARKET_NEWS': {
      const news = days.flatMap(d => run.config.eventDefinitions
        .filter(e => e.triggerType === 'SCHEDULED' && e.scheduledDay === d.dayNumber)
        .map(e => [d.dayNumber, e.visibleHeadline] as Array<string | number>));
      return { columns: ['Day', 'Headline'], rows: news.length > 0 ? news : [['—', 'Nothing notable reported']] };
    }
    case 'COD_RETURNS':
      return {
        columns: ['Day', 'COD share %', 'Returned orders', 'Return rate (modelled) %'],
        rows: days.map(d => [d.dayNumber, d.d2c ? r2(d.d2c.codShare * 100) : '—', d.d2c?.rtoOrders ?? '—', d.d2c ? r2(d.d2c.rtoRate * 100) : '—']),
        note: tierNote(days[days.length - 1]),
      };
  }
}

function tierNote(d: DaySnapshot): string | undefined {
  const m = d.hiddenState.tierMix;
  if (!m) return undefined;
  const p = (x: number) => Math.round(x * 100);
  return `Traffic by city tier now: metro ${p(m.METRO)}%, Tier 1 ${p(m.TIER_1)}%, Tier 2 ${p(m.TIER_2)}%, Tier 3 ${p(m.TIER_3)}%.`;
}

function describeChange(d: DecisionInput): string {
  const p = d.payload as unknown as Record<string, unknown>;
  switch (d.type) {
    case 'ADJUST_BUDGET': return `Daily budget ${Number(p.changePercent) > 0 ? '+' : ''}${p.changePercent}%`;
    case 'REFRESH_CREATIVE': return 'New creative launched';
    case 'CHANGE_AUDIENCE': return `Audience ${String(p.strategy).toLowerCase()}`;
    case 'IMPROVE_LANDING_PAGE': return 'Landing page updated';
    case 'LAUNCH_OFFER': return `Sitewide ${p.discountPercent}% discount`;
    case 'PUSH_PREPAID': return `${p.discountPercent}% off for paying online`;
    case 'SHIFT_TIER_MIX': return p.direction === 'TOWARD_METRO' ? 'Targeting shifted toward metros/Tier 1' : 'Targeting expanded toward Tier 2/3 towns';
    case 'ENABLE_CAPI': return 'Conversions API turned on';
    case 'PAUSE': return 'Delivery paused';
    default: return 'No change';
  }
}

// ─── Rubric (100 points) ─────────────────────────────────────────────────────
// Evidence examined 15 · diagnosis 40 (−10 per distractor) · action 30 ·
// linking evidence to the diagnosis 15. A harmful action caps the case at 50.

export const RUBRIC = { EVIDENCE: 15, DIAGNOSIS: 40, DISTRACTOR_PENALTY: 10, ACTION: 30, LINKING: 15, HARMFUL_CAP: 50 } as const;

export function scoreCase(def: CaseDefinition, answer: CaseAnswer): CaseScore {
  const details: string[] = [];
  const unlocked = new Set(answer.unlocked);

  // Evidence examined: share of KEY cards unlocked.
  const keyCards = EVIDENCE_CARDS.filter(c => def.roles[c.id] === 'KEY').map(c => c.id);
  const keyUnlocked = keyCards.filter(id => unlocked.has(id)).length;
  const evidence = keyCards.length > 0 ? Math.round((keyUnlocked / keyCards.length) * RUBRIC.EVIDENCE) : RUBRIC.EVIDENCE;
  details.push(`Evidence: unlocked ${keyUnlocked} of ${keyCards.length} key reports.`);

  // Diagnosis: share of true causes chosen, minus distractors.
  const correct = def.rootCauses.filter(c => c.correct).map(c => c.id);
  const chosen = new Set(answer.rootCauses);
  const hits = correct.filter(id => chosen.has(id)).length;
  const wrong = answer.rootCauses.filter(id => !correct.includes(id)).length;
  const diagnosis = Math.max(0, Math.round((hits / correct.length) * RUBRIC.DIAGNOSIS) - RUBRIC.DISTRACTOR_PENALTY * wrong);
  details.push(`Diagnosis: ${hits} of ${correct.length} root causes found, ${wrong} wrong cause${wrong === 1 ? '' : 's'} picked.`);

  // Action.
  const action = def.actions.find(a => a.id === answer.action);
  const actionPoints = action?.rating === 'BEST' ? RUBRIC.ACTION : action?.rating === 'ACCEPTABLE' ? Math.round(RUBRIC.ACTION / 2) : 0;
  details.push(`Action: ${action ? action.rating.toLowerCase() : 'none chosen'}.`);

  // Linking: each correct cause chosen must cite at least one unlocked supporting card.
  const linked = correct.filter(id => {
    if (!chosen.has(id)) return false;
    const support = def.rootCauses.find(c => c.id === id)?.supportedBy ?? [];
    return (answer.links[id] ?? []).some(card => support.includes(card) && unlocked.has(card));
  }).length;
  const linking = Math.round((linked / correct.length) * RUBRIC.LINKING);
  details.push(`Linking: ${linked} of ${correct.length} causes backed by the right unlocked evidence.`);

  const raw = evidence + diagnosis + actionPoints + linking;
  const capped = action?.rating === 'HARMFUL';
  const total = capped ? Math.min(raw, RUBRIC.HARMFUL_CAP) : raw;
  if (capped) details.push(`A harmful action caps the case at ${RUBRIC.HARMFUL_CAP}.`);

  return { evidence, diagnosis, action: actionPoints, linking, total, cappedByHarmfulAction: capped, details };
}

/** Time spent on a set of unlocked cards. */
export function minutesUsed(unlocked: string[]): number {
  return unlocked.reduce((sum, id) => sum + (EVIDENCE_CARDS.find(c => c.id === id)?.costMinutes ?? 0), 0);
}

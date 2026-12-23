import type { DecisionInput, DecisionPayload, DecisionType } from '@/domain/simulation/types';

interface Option { value: string; label: string; effect: string; payload: DecisionPayload }
export interface Action {
  type: DecisionType;
  title: string;
  about: string;
  /** Hidden, not just switched off, when the brief has no India store layer. */
  storeOnly?: boolean;
  ask?: string;
  start?: string;
  options?: Option[];
}

/** Every change a learner can make, and what each choice does in the model. */
export const ACTIONS: Action[] = [
  { type: 'DO_NOTHING', title: 'Leave it running', about: 'Nothing changes.' },
  {
    type: 'REFRESH_CREATIVE', title: 'Refresh the ads', about: 'New pictures and copy for people who have seen the old ones.', ask: 'How big a refresh?', start: 'MODERATE',
    options: [
      { value: 'MINOR', label: 'Small', effect: 'Ad quality +12. Restarts the learning phase', payload: { type: 'REFRESH_CREATIVE', uplift: 'MINOR' } },
      { value: 'MODERATE', label: 'Medium', effect: 'Ad quality +24. Restarts the learning phase', payload: { type: 'REFRESH_CREATIVE', uplift: 'MODERATE' } },
      { value: 'STRONG', label: 'Big', effect: 'Ad quality +36. Restarts the learning phase', payload: { type: 'REFRESH_CREATIVE', uplift: 'STRONG' } },
    ],
  },
  {
    type: 'CHANGE_AUDIENCE', title: 'Change the audience', about: 'Who the ads are shown to.', ask: 'In which direction?', start: 'REFINE',
    options: [
      { value: 'BROADEN', label: 'Wider', effect: 'Fit −8, audience size +35%. Restarts the learning phase', payload: { type: 'CHANGE_AUDIENCE', strategy: 'BROADEN' } },
      { value: 'NARROW', label: 'Tighter', effect: 'Fit +10, audience size −25%. Restarts the learning phase', payload: { type: 'CHANGE_AUDIENCE', strategy: 'NARROW' } },
      { value: 'REFINE', label: 'Refined', effect: 'Fit +18, audience size −10%. Restarts the learning phase', payload: { type: 'CHANGE_AUDIENCE', strategy: 'REFINE' } },
    ],
  },
  {
    type: 'ADJUST_BUDGET', title: 'Change the daily budget', about: 'Spend more or less each day.', ask: 'By how much?', start: '10',
    options: ([-20, 10, 20, 40] as const).map(p => ({
      value: String(p), label: `${p > 0 ? '+' : '−'}${Math.abs(p)}%`,
      effect: p === 40 ? 'A jump this big restarts the learning phase' : 'Keeps the learning phase', payload: { type: 'ADJUST_BUDGET', changePercent: p } as DecisionPayload,
    })),
  },
  {
    type: 'IMPROVE_LANDING_PAGE', title: 'Fix the product page', about: 'Speed, layout and checkout.', ask: 'How much work?', start: 'MINOR',
    options: [
      { value: 'MINOR', label: 'Small', effect: 'Page quality +10', payload: { type: 'IMPROVE_LANDING_PAGE', uplift: 'MINOR' } },
      { value: 'MAJOR', label: 'Big', effect: 'Page quality +22', payload: { type: 'IMPROVE_LANDING_PAGE', uplift: 'MAJOR' } },
    ],
  },
  {
    type: 'LAUNCH_OFFER', title: 'Run a discount', about: 'A lower price for a few days.', ask: 'How much off?', start: '15',
    options: ([10, 15, 20] as const).map(d => ({ value: String(d), label: `${d}%`, effect: `Each order brings in ${d}% less`, payload: { type: 'LAUNCH_OFFER', discountPercent: d } as DecisionPayload })),
  },
  {
    type: 'PUSH_PREPAID', title: 'Reward paying online', about: 'A discount for customers who skip cash on delivery.', storeOnly: true, ask: 'How much off?', start: '5',
    options: ([5, 10] as const).map(d => ({ value: String(d), label: `${d}%`, effect: 'Applies to prepaid orders only', payload: { type: 'PUSH_PREPAID', discountPercent: d } as DecisionPayload })),
  },
  {
    type: 'SHIFT_TIER_MIX', title: 'Move between cities and towns', about: 'Where in India the money is spent.', storeOnly: true, ask: 'Towards where?', start: 'TOWARD_METRO',
    options: [
      { value: 'TOWARD_METRO', label: 'Big cities', effect: 'Restarts the learning phase', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_METRO' } },
      { value: 'TOWARD_TIER_2_3', label: 'Smaller towns', effect: 'Restarts the learning phase', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_TIER_2_3' } },
    ],
  },
  { type: 'ENABLE_CAPI', title: 'Send purchases from the server', about: 'Turns on the Conversions API, so the platform sees more of the orders.', storeOnly: true },
  { type: 'PAUSE', title: 'Stop the ads for a day', about: 'No spend tomorrow.' },
];

export function toDecision(action: Action, value: string | undefined): DecisionInput {
  const payload = action.options?.find(o => o.value === value)?.payload ?? ({ type: action.type } as DecisionPayload);
  return { type: action.type, payload } as DecisionInput;
}

/** One recorded decision in plain words, such as "Refresh the ads: medium". */
export function describeDecision(d: { type: string; payload: unknown }): string {
  const action = ACTIONS.find(a => a.type === d.type);
  if (!action) return d.type.replace(/_/g, ' ').toLowerCase();
  const wanted = JSON.stringify(sorted(d.payload));
  const option = action.options?.find(o => JSON.stringify(sorted(o.payload)) === wanted);
  return option ? `${action.title}: ${option.label.toLowerCase()}` : action.title;
}

const sorted = (o: unknown) => Object.entries((o ?? {}) as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));

'use client';

import { useState, type ComponentType } from 'react';
import type { DecisionType, DecisionInput } from '@/domain/simulation/types';
import { generateId } from '@/lib/utils';
import {
  RotateCcw,
  Users,
  DollarSign,
  Globe,
  Tag,
  CheckCircle2,
  PauseCircle,
  ServerCog,
  Wallet,
  MapPin,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

interface DecisionDeskProps {
  currentDay: number;
  totalDays: number;
  allowedActions: DecisionType[];
  onConfirmDecision: (decision: DecisionInput, idempotencyKey: string) => Promise<void>;
  isSubmitting?: boolean;
}

/** Decisions shown only when the brief has the India D2C layer. */
const D2C_ONLY: DecisionType[] = ['ENABLE_CAPI', 'PUSH_PREPAID', 'SHIFT_TIER_MIX'];

const ACTION_CARDS: Array<{
  type: DecisionType;
  title: string;
  desc: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { type: 'DO_NOTHING', title: 'Maintain Current Settings', desc: 'No changes. Observe current trajectory.', icon: CheckCircle2 },
  { type: 'REFRESH_CREATIVE', title: 'Refresh Creative', desc: 'Launch new ad copy and visual assets to reduce fatigue.', icon: RotateCcw },
  { type: 'CHANGE_AUDIENCE', title: 'Change Audience Strategy', desc: 'Broaden, narrow, or refine audience targeting.', icon: Users },
  { type: 'ADJUST_BUDGET', title: 'Adjust Daily Budget', desc: 'Scale up or scale down daily budget.', icon: DollarSign },
  { type: 'IMPROVE_LANDING_PAGE', title: 'Improve Landing Page', desc: 'Optimize page speed, layout, or checkout friction.', icon: Globe },
  { type: 'LAUNCH_OFFER', title: 'Launch Promotional Offer', desc: 'Add a discount offer to boost conversion rate.', icon: Tag },
  { type: 'PAUSE', title: 'Pause Delivery', desc: 'Temporarily stop delivery for next day.', icon: PauseCircle },
  { type: 'ENABLE_CAPI', title: 'Turn On Conversions API', desc: 'Send purchases server-side so the platform sees more of them.', icon: ServerCog },
  { type: 'PUSH_PREPAID', title: 'Push Prepaid', desc: 'Offer a discount for paying online to cut COD returns.', icon: Wallet },
  { type: 'SHIFT_TIER_MIX', title: 'Shift City-Tier Targeting', desc: 'Move spend between metros and Tier 2/3 towns.', icon: MapPin },
];

export function DecisionDesk({
  currentDay,
  totalDays,
  allowedActions,
  onConfirmDecision,
  isSubmitting = false,
}: DecisionDeskProps) {
  const [selectedType, setSelectedType] = useState<DecisionType>('DO_NOTHING');
  const [showModal, setShowModal] = useState(false);

  const [refreshUplift, setRefreshUplift] = useState<'MINOR' | 'MODERATE' | 'STRONG'>('MODERATE');
  const [audienceStrategy, setAudienceStrategy] = useState<'BROADEN' | 'NARROW' | 'REFINE'>('REFINE');
  const [budgetPercent, setBudgetPercent] = useState<-20 | 10 | 20 | 40>(10);
  const [landingUplift, setLandingUplift] = useState<'MINOR' | 'MAJOR'>('MINOR');
  const [offerDiscount, setOfferDiscount] = useState<10 | 15 | 20>(15);
  const [prepaidDiscount, setPrepaidDiscount] = useState<5 | 10>(5);
  const [tierDirection, setTierDirection] = useState<'TOWARD_METRO' | 'TOWARD_TIER_2_3'>('TOWARD_METRO');

  const buildDecisionPayload = (): DecisionInput => {
    switch (selectedType) {
      case 'REFRESH_CREATIVE':
        return { type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE', uplift: refreshUplift } };
      case 'CHANGE_AUDIENCE':
        return { type: 'CHANGE_AUDIENCE', payload: { type: 'CHANGE_AUDIENCE', strategy: audienceStrategy } };
      case 'ADJUST_BUDGET':
        return { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: budgetPercent } };
      case 'IMPROVE_LANDING_PAGE':
        return { type: 'IMPROVE_LANDING_PAGE', payload: { type: 'IMPROVE_LANDING_PAGE', uplift: landingUplift } };
      case 'LAUNCH_OFFER':
        return { type: 'LAUNCH_OFFER', payload: { type: 'LAUNCH_OFFER', discountPercent: offerDiscount } };
      case 'ENABLE_CAPI':
        return { type: 'ENABLE_CAPI', payload: { type: 'ENABLE_CAPI' } };
      case 'PUSH_PREPAID':
        return { type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: prepaidDiscount } };
      case 'SHIFT_TIER_MIX':
        return { type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: tierDirection } };
      case 'PAUSE':
        return { type: 'PAUSE', payload: { type: 'PAUSE' } };
      default:
        return { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } };
    }
  };

  const handleConfirm = async () => {
    setShowModal(false);
    const decision = buildDecisionPayload();
    const idempotencyKey = `dec-day${currentDay}-${generateId()}`;
    await onConfirmDecision(decision, idempotencyKey);
  };

  return (
    <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-text-primary">
          Decision Desk — What will you change before Day {currentDay + 1}?
        </h2>
        <p className="text-sm text-text-secondary mt-1">
          Select exactly one action to apply for tomorrow&apos;s simulation run.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {ACTION_CARDS.filter(card => !D2C_ONLY.includes(card.type) || allowedActions.includes(card.type)).map((card) => {
          const isAllowed = allowedActions.includes(card.type);
          const isSelected = selectedType === card.type;
          const Icon = card.icon;

          return (
            <button
              key={card.type}
              type="button"
              disabled={!isAllowed}
              onClick={() => setSelectedType(card.type)}
              className={`flex flex-col text-left p-4 rounded-xl transition-all border ${
                isSelected
                  ? 'bg-brand-500/15 border-brand-500 text-text-primary shadow-lg shadow-brand-500/10 ring-1 ring-brand-500'
                  : isAllowed
                  ? 'bg-surface-2/60 border-border-subtle text-text-primary hover:border-brand-500/50 hover:bg-surface-2'
                  : 'bg-surface-2/20 border-border-subtle/40 text-text-tertiary opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${isSelected ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary'}`}>
                  <Icon className="h-4 w-4" />
                </div>
                {isSelected && <CheckCircle2 className="h-4 w-4 text-brand-400" />}
              </div>
              <p className="text-sm font-bold">{card.title}</p>
              <p className="text-xs text-text-secondary mt-1 line-clamp-2">{card.desc}</p>
            </button>
          );
        })}
      </div>

      {selectedType !== 'DO_NOTHING' && selectedType !== 'PAUSE' && selectedType !== 'ENABLE_CAPI' && (
        <div className="rounded-xl bg-surface-2 border border-border-subtle p-4 animate-fade-in space-y-3">
          <p className="text-xs font-semibold text-text-primary uppercase tracking-wider">
            Configure {selectedType.replace('_', ' ')}
          </p>

          {selectedType === 'REFRESH_CREATIVE' && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-text-secondary">Creative Uplift Quality:</span>
              {(['MINOR', 'MODERATE', 'STRONG'] as const).map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setRefreshUplift(u)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    refreshUplift === u ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {u === 'MINOR' ? '+12' : u === 'MODERATE' ? '+24' : '+36'} Quality
                </button>
              ))}
            </div>
          )}

          {selectedType === 'CHANGE_AUDIENCE' && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Audience Strategy:</span>
              {(['BROADEN', 'NARROW', 'REFINE'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setAudienceStrategy(s)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    audienceStrategy === s ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {s} {s === 'BROADEN' ? '(fit -8, size +35%)' : s === 'NARROW' ? '(fit +10, size -25%)' : '(fit +18, size -10%)'}
                </button>
              ))}
            </div>
          )}

          {selectedType === 'ADJUST_BUDGET' && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Budget Adjustment:</span>
              {([-20, 10, 20, 40] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setBudgetPercent(p)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    budgetPercent === p ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {p > 0 ? `+${p}%` : `${p}%`}{Math.abs(p) > 20 ? ' (resets learning)' : ''}
                </button>
              ))}
            </div>
          )}

          {selectedType === 'IMPROVE_LANDING_PAGE' && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Landing Quality Uplift:</span>
              {(['MINOR', 'MAJOR'] as const).map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setLandingUplift(u)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    landingUplift === u ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {u === 'MINOR' ? '+10 Quality' : '+22 Quality'}
                </button>
              ))}
            </div>
          )}

          {selectedType === 'PUSH_PREPAID' && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Prepaid discount:</span>
              {([5, 10] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPrepaidDiscount(d)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    prepaidDiscount === d ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {d}% off for paying online
                </button>
              ))}
            </div>
          )}

          {selectedType === 'SHIFT_TIER_MIX' && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Direction:</span>
              {(['TOWARD_METRO', 'TOWARD_TIER_2_3'] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setTierDirection(d)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    tierDirection === d ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {d === 'TOWARD_METRO' ? 'Toward metros & Tier 1 (resets learning)' : 'Toward Tier 2/3 towns (resets learning)'}
                </button>
              ))}
            </div>
          )}

          {selectedType === 'LAUNCH_OFFER' && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-text-secondary font-medium">Discount Percent:</span>
              {([10, 15, 20] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setOfferDiscount(d)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    offerDiscount === d ? 'bg-brand-500 text-white' : 'bg-surface-3 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {d}% Discount (AOV -{d === 10 ? '10%' : d === 15 ? '15%' : '20%'})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setShowModal(true)}
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition-all hover:shadow-brand-500/40 hover:scale-[1.02] active:scale-[0.99] disabled:opacity-50"
        >
          Confirm Decision & Simulate Day {currentDay + 1}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3 text-brand-400">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-bold text-text-primary">Confirm Daily Decision</h3>
            </div>

            <p className="text-sm text-text-secondary leading-relaxed">
              This records your decision for <strong className="text-text-primary">Day {currentDay}</strong> and simulates <strong className="text-text-primary">Day {currentDay + 1}</strong>. Earlier days cannot be changed once recorded.
            </p>

            <div className="rounded-xl bg-surface-2 p-3 text-xs text-brand-300 font-mono">
              Action: {selectedType.replace(/_/g, ' ')}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand-500/20 hover:scale-[1.02]"
              >
                {isSubmitting ? 'Simulating...' : 'Confirm & Proceed'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

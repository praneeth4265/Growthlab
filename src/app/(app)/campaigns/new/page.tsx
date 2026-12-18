'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { INDUSTRY_PRESETS, BUDGET_OPTIONS, AUDIENCE_SIZE_LABELS, LANDING_PAGE_OPTIONS, OFFER_STRENGTH_OPTIONS } from '@/domain/simulation/constants';
import type { LegacyIndustry as Industry, Difficulty } from '@/domain/simulation/types';
import { ArrowRight, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';

export default function CustomPracticePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form State
  const [title, setTitle] = useState('My Custom Practice');
  const [industry, setIndustry] = useState<Industry>('FASHION');
  const [durationDays, setDurationDays] = useState<14 | 21 | 30>(14);
  const [totalBudget, setTotalBudget] = useState<number>(60000);
  const [audienceSize, setAudienceSize] = useState<'SMALL' | 'MEDIUM' | 'LARGE'>('MEDIUM');
  const [landingPageQuality, setLandingPageQuality] = useState<'BASIC' | 'GOOD' | 'EXCELLENT'>('GOOD');
  const [offerStrength, setOfferStrength] = useState<'WEAK' | 'STANDARD' | 'STRONG'>('STANDARD');
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    if (!session?.user) {
      router.push('/sign-in?callbackUrl=/campaigns/new');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          industry,
          durationDays,
          totalBudget,
          audienceSize,
          landingPageQuality,
          offerStrength,
          difficulty,
        }),
      });

      if (res.ok) {
        const campaign = await res.json();
        router.push(`/campaigns/${campaign.id}/briefing`);
        return;
      }

      const data = await res.json();
      setError(data.error || 'Unable to create this campaign. Please try again.');
    } catch (e) {
      console.error(e);
      setError('Unable to create this campaign. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Custom Practice Campaign</h1>
        <p className="text-text-secondary mt-1">
          Configure custom market conditions to test specific campaign scenarios.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Step Indicator */}
      <div className="flex items-center justify-between border-b border-border-subtle pb-4">
        {[
          { num: 1, label: 'Industry' },
          { num: 2, label: 'Campaign' },
          { num: 3, label: 'Market' },
          { num: 4, label: 'Review' },
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2">
            <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              step === s.num ? 'bg-brand-500 text-white' : step > s.num ? 'bg-success/20 text-success' : 'bg-surface-2 text-text-tertiary'
            }`}>
              {step > s.num ? '✓' : s.num}
            </div>
            <span className={`text-xs font-semibold ${step === s.num ? 'text-text-primary' : 'text-text-tertiary'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Step 1: Industry */}
      {step === 1 && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Campaign Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-surface-1 border border-border-subtle px-4 py-3 text-sm text-text-primary outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-text-primary mb-3">Select Industry (Purchase Objective)</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(INDUSTRY_PRESETS) as Industry[]).map((ind) => {
                const p = INDUSTRY_PRESETS[ind];
                const isSel = industry === ind;
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setIndustry(ind)}
                    className={`flex flex-col text-left p-4 rounded-xl border transition-all ${
                      isSel ? 'bg-brand-500/15 border-brand-500 text-text-primary ring-1 ring-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary hover:border-brand-500/40'
                    }`}
                  >
                    <span className="font-bold text-sm text-text-primary">{p.label}</span>
                    <span className="text-xs text-text-tertiary mt-1">Base CPM: ₹{p.baseCpm} • AOV: ₹{p.averageOrderValue}</span>
                    <span className="text-xs text-brand-400 mt-2 font-mono">Target ROAS: {p.targetRoas}x</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25"
            >
              Next: Campaign Settings
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Campaign Settings */}
      {step === 2 && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Duration (Days)</label>
            <div className="grid grid-cols-3 gap-3">
              {BUDGET_OPTIONS.DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationDays(d as any)}
                  className={`p-3 rounded-xl border text-center text-sm font-bold transition-all ${
                    durationDays === d ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Total Budget (INR)</label>
            <div className="grid grid-cols-3 gap-3">
              {BUDGET_OPTIONS.AMOUNTS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setTotalBudget(b)}
                  className={`p-3 rounded-xl border text-center text-sm font-bold transition-all ${
                    totalBudget === b ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  ₹{b.toLocaleString()}
                </button>
              ))}
            </div>
            <p className="text-xs text-text-tertiary mt-2">
              Daily pace: ~₹{Math.round(totalBudget / durationDays).toLocaleString()}/day
            </p>
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25"
            >
              Next: Market Conditions
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Market Conditions */}
      {step === 3 && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Audience Size</label>
            <div className="grid grid-cols-3 gap-3">
              {(['SMALL', 'MEDIUM', 'LARGE'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setAudienceSize(k)}
                  className={`p-3 rounded-xl border text-center text-xs font-bold transition-all ${
                    audienceSize === k ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  {AUDIENCE_SIZE_LABELS[k].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Landing Page Quality</label>
            <div className="grid grid-cols-3 gap-3">
              {(['BASIC', 'GOOD', 'EXCELLENT'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLandingPageQuality(k)}
                  className={`p-3 rounded-xl border text-center text-xs font-bold transition-all ${
                    landingPageQuality === k ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  {LANDING_PAGE_OPTIONS[k].label} ({LANDING_PAGE_OPTIONS[k].score}/100)
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Offer Strength</label>
            <div className="grid grid-cols-3 gap-3">
              {(['WEAK', 'STANDARD', 'STRONG'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOfferStrength(k)}
                  className={`p-3 rounded-xl border text-center text-xs font-bold transition-all ${
                    offerStrength === k ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  {OFFER_STRENGTH_OPTIONS[k].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Difficulty</label>
            <div className="grid grid-cols-4 gap-2">
              {(['EASY', 'MEDIUM', 'HARD', 'EXPERT'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`p-2.5 rounded-xl border text-center text-xs font-bold transition-all ${
                    difficulty === d ? 'bg-brand-500 text-white border-brand-500' : 'bg-surface-1 border-border-subtle text-text-secondary'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25"
            >
              Next: Review
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Review */}
      {step === 4 && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-text-primary">Campaign Review</h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-text-tertiary block">Title:</span>
                <span className="font-bold text-text-primary text-sm">{title}</span>
              </div>
              <div>
                <span className="text-text-tertiary block">Industry:</span>
                <span className="font-bold text-brand-400">{INDUSTRY_PRESETS[industry].label}</span>
              </div>
              <div>
                <span className="text-text-tertiary block">Duration & Budget:</span>
                <span className="font-bold text-text-primary">{durationDays} Days • ₹{totalBudget.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-text-tertiary block">Target ROAS:</span>
                <span className="font-bold text-accent-400 font-mono">{INDUSTRY_PRESETS[industry].targetRoas}x</span>
              </div>
              <div>
                <span className="text-text-tertiary block">Landing Page & Offer:</span>
                <span className="font-bold text-text-primary">{landingPageQuality} / {offerStrength}</span>
              </div>
              <div>
                <span className="text-text-tertiary block">Difficulty:</span>
                <span className="font-bold text-text-primary">{difficulty}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={handleCreate}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-8 py-3.5 text-sm font-bold text-white shadow-xl shadow-brand-500/30 hover:scale-[1.02]"
            >
              {loading ? 'Creating...' : 'Create & Brief Campaign'}
              <Sparkles className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

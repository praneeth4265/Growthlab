'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Search, Filter, BookOpen, Clock, DollarSign, ArrowRight, X, Shield, Target } from 'lucide-react';
import { BreakEvenCard } from '@/components/campaign/break-even-card';

interface ScenarioCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  industry: string;
  difficulty: string;
  durationDays: number;
  totalBudget: number;
  learningOutcome: string;
}

export default function ScenarioCataloguePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [scenarios, setScenarios] = useState<ScenarioCard[]>([]);
  const [search, setSearch] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('ALL');
  const [selectedScenario, setSelectedScenario] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [personalBests, setPersonalBests] = useState<Record<string, { bestProfit: number; runs: number }>>({});

  useEffect(() => {
    // Signed-in learners also see their best delivered profit on each brief.
    fetch('/api/progress')
      .then(res => (res.ok ? res.json() : null))
      .then(data => data && setPersonalBests(data.personalBests))
      .catch(() => undefined);
    fetch('/api/scenarios')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load scenarios. Please refresh the page.');
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) setScenarios(data);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Unable to load scenarios. Please refresh the page.');
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = scenarios.filter(s => {
    const matchesSearch = s.title.toLowerCase().includes(search.toLowerCase()) ||
                          s.summary.toLowerCase().includes(search.toLowerCase());
    const matchesIndustry = selectedIndustry === 'ALL' || s.industry === selectedIndustry;
    const matchesDifficulty = selectedDifficulty === 'ALL' || s.difficulty === selectedDifficulty;
    return matchesSearch && matchesIndustry && matchesDifficulty;
  });

  const handleOpenDrawer = async (slug: string) => {
    try {
      const res = await fetch(`/api/scenarios/${slug}`);
      if (res.ok) {
        const preview = await res.json();
        setSelectedScenario(preview);
      } else {
        const data = await res.json();
        setError(data.error || 'Unable to load this scenario preview.');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to load this scenario preview. Please try again.');
    }
  };

  const handleStartCampaign = async (slug: string, title: string) => {
    if (!session?.user) {
      router.push('/sign-in?callbackUrl=/scenarios');
      return;
    }

    setError('');
    setStarting(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioSlug: slug,
          title,
          industry: 'EDTECH', // overridden by scenario snapshot
          durationDays: 14,
          totalBudget: 60000,
        }),
      });

      if (res.ok) {
        const campaign = await res.json();
        router.push(`/campaigns/${campaign.id}/briefing`);
        return;
      }

      const data = await res.json();
      setError(data.error || 'Unable to start this scenario. Please try again.');
    } catch (e) {
      console.error(e);
      setError('Unable to start this scenario. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Scenario Catalogue</h1>
        <p className="text-text-secondary mt-1">
          Choose a scenario to train specific paid-social diagnosis and decision skills.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-tertiary" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scenarios..."
            className="w-full rounded-xl bg-surface-1 border border-border-subtle pl-10 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:border-brand-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedIndustry}
            onChange={(e) => setSelectedIndustry(e.target.value)}
            className="rounded-xl bg-surface-1 border border-border-subtle px-3 py-2.5 text-xs font-semibold text-text-primary outline-none focus:border-brand-500"
          >
            <option value="ALL">All categories</option>
            <option value="FASHION">Fashion</option>
            <option value="BEAUTY">Beauty</option>
            <option value="NUTRACEUTICALS">Nutraceuticals</option>
          </select>

          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="rounded-xl bg-surface-1 border border-border-subtle px-3 py-2.5 text-xs font-semibold text-text-primary outline-none focus:border-brand-500"
          >
            <option value="ALL">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
            <option value="EXPERT">Expert</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="text-center py-12 text-text-tertiary text-sm">Loading scenarios...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-text-tertiary text-sm">No scenarios match your search filters.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="card-interactive rounded-2xl bg-surface-1 p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-2.5 py-1 rounded-full">
                    {s.industry}
                  </span>
                  <span className="text-xs font-semibold text-accent-400 bg-accent-500/10 px-2.5 py-1 rounded-full">
                    {s.difficulty}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-text-primary">{s.title}</h3>
                <p className="text-xs text-text-secondary line-clamp-3 leading-relaxed">{s.summary}</p>
              </div>

              <div className="space-y-3 border-t border-border-subtle pt-4">
                <p className="text-xs text-brand-300 font-medium leading-normal">
                  💡 {s.learningOutcome}
                </p>
                <div className="flex items-center justify-between text-xs text-text-tertiary pt-1">
                  <span>{s.durationDays} days</span>
                  <span>₹{s.totalBudget.toLocaleString()} budget</span>
                </div>
                {personalBests[s.slug] && (
                  <p className="text-xs text-text-secondary">
                    Your best: <span className={`font-mono font-bold ${personalBests[s.slug].bestProfit >= 0 ? 'text-success' : 'text-danger'}`}>
                      {personalBests[s.slug].bestProfit < 0 ? '−' : ''}₹{Math.abs(Math.round(personalBests[s.slug].bestProfit)).toLocaleString('en-IN')}
                    </span>{' '}profit after ads ({personalBests[s.slug].runs} run{personalBests[s.slug].runs === 1 ? '' : 's'}). Play again to beat it.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenDrawer(s.slug)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-surface-2 border border-border-subtle py-2.5 text-xs font-bold text-text-primary hover:border-brand-500/50 hover:bg-surface-3 transition-all"
                >
                  Preview & Start
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Drawer (PRD §8) */}
      {selectedScenario && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end animate-fade-in">
          <div className="w-full max-w-lg bg-surface-1 h-full border-l border-border-subtle p-6 overflow-y-auto space-y-6 animate-slide-left">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4">
              <div>
                <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-2.5 py-1 rounded-full">
                  {selectedScenario.industry}
                </span>
                <h2 className="text-xl font-bold text-text-primary mt-2">{selectedScenario.title}</h2>
              </div>
              <button
                onClick={() => setSelectedScenario(null)}
                className="text-text-tertiary hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-text-primary mb-1">Scenario Brief</h4>
                <p className="text-text-secondary leading-relaxed">{selectedScenario.summary}</p>
              </div>

              {selectedScenario.breakEven && <BreakEvenCard breakEven={selectedScenario.breakEven} />}

              <div className="rounded-xl bg-surface-2 p-4 space-y-2">
                <h4 className="font-bold text-text-primary">Performance Targets</h4>
                <div className="grid grid-cols-2 gap-2 text-brand-400 font-mono">
                  <div>Target CPA: ₹{selectedScenario.targets.targetCpa}</div>
                  <div>Target ROAS: {selectedScenario.targets.targetRoas}x</div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-text-primary mb-2">Allowed Decision Actions</h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedScenario.allowedActions.map((act: string) => (
                    <span key={act} className="bg-surface-2 border border-border-subtle px-2 py-1 rounded text-[11px] font-mono text-text-secondary">
                      {act.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>

              <div className="training-disclaimer rounded-xl">
                Hidden variables and event schedules are confidential until final debrief.
              </div>
            </div>

            <div className="pt-4 border-t border-border-subtle">
              <button
                type="button"
                disabled={starting}
                onClick={() => handleStartCampaign(selectedScenario.slug, selectedScenario.title)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25 hover:scale-[1.01]"
              >
                {starting ? 'Starting...' : 'Start Scenario'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

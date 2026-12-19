'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { SkillMap } from '@/components/campaign/skill-map';
import type { SkillProgress } from '@/domain/cases/skills';
import type { PracticeStreak } from '@/domain/retention/streak';

interface CaseOfTheWeek {
  slug: string;
  code: string;
  title: string;
  nextWeekStart: string;
  bestScore: number | null;
}
import {
  TrendingUp,
  ArrowRight,
  BookOpen,
  BarChart3,
  Target,
  PlusCircle,
  Calendar,
  DollarSign,
  Award,
} from 'lucide-react';

export default function DashboardPage() {
  const { data: session } = useSession();
  const userName = session?.user?.name || 'there';
  const [skills, setSkills] = useState<SkillProgress[] | null>(null);
  const [streak, setStreak] = useState<PracticeStreak | null>(null);
  const [spotlight, setSpotlight] = useState<CaseOfTheWeek | null>(null);

  useEffect(() => {
    fetch('/api/progress')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data) return;
        setSkills(data.skills);
        setStreak(data.streak);
        setSpotlight(data.caseOfTheWeek);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      {/* ─── Welcome ──────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          Welcome back, {userName}
        </h1>
        <p className="text-text-secondary mt-1">
          Ready to sharpen your paid-social instincts?
        </p>
      </div>

      {/* ─── Continue Card (Placeholder) ──────────────────────────────── */}
      <div className="rounded-2xl bg-gradient-to-br from-brand-500/10 via-surface-1 to-accent-500/10 border border-border-subtle p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-400">
              <BarChart3 className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-medium text-text-tertiary uppercase tracking-wider">
                No active campaign
              </p>
              <p className="text-lg font-bold text-text-primary">
                Start your first scenario
              </p>
              <p className="text-sm text-text-secondary">
                Choose a scenario to begin practising
              </p>
            </div>
          </div>
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition-all hover:shadow-brand-500/40 hover:scale-[1.02] active:scale-[0.98]"
          >
            Browse scenarios
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* ─── Recommended Scenarios ─────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-text-primary">Recommended scenarios</h2>
          <Link
            href="/scenarios"
            className="text-sm font-medium text-brand-400 hover:text-brand-300 transition-colors flex items-center gap-1"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: 'Saanjh Threads: first two weeks of ads',
              industry: 'Fashion',
              difficulty: 'Easy',
              days: 14,
              budget: '₹1,40,000',
              lesson: 'Learning phase and true vs naive break-even ROAS',
              icon: BookOpen,
            },
            {
              title: 'Neel Kesar Botanicals: good ROAS, no profit',
              industry: 'Beauty',
              difficulty: 'Medium',
              days: 14,
              budget: '₹1,40,000',
              lesson: 'COD returns, prepaid nudges and city-tier mix',
              icon: Target,
            },
            {
              title: 'Dhanya Daily: Diwali fortnight',
              industry: 'Nutraceuticals',
              difficulty: 'Hard',
              days: 14,
              budget: '₹1,40,000',
              lesson: 'Festive CPM spikes and returns in smaller towns',
              icon: TrendingUp,
            },
          ].map((scenario) => (
            <Link
              key={scenario.title}
              href="/scenarios"
              className="card-interactive rounded-2xl bg-surface-1 p-5 flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-2.5 py-1 rounded-full">
                  {scenario.industry}
                </span>
                <span className="text-xs font-semibold text-accent-400 bg-accent-500/10 px-2.5 py-1 rounded-full">
                  {scenario.difficulty}
                </span>
              </div>
              <h3 className="text-base font-bold text-text-primary mb-1">
                {scenario.title}
              </h3>
              <p className="text-sm text-text-secondary mb-4 flex-1">
                {scenario.lesson}
              </p>
              <div className="flex items-center gap-4 text-xs text-text-tertiary border-t border-border-subtle pt-3">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {scenario.days} days
                </span>
                <span className="flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5" />
                  {scenario.budget}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {(streak || spotlight) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {spotlight && (
            <section aria-labelledby="cotw" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-400">Case of the week</p>
              <h2 id="cotw" className="text-lg font-bold text-text-primary">{spotlight.code}: {spotlight.title}</h2>
              <p className="text-sm text-text-secondary">
                {spotlight.bestScore === null ? 'New case every Monday.' : `Your best: ${spotlight.bestScore}/100.`}
              </p>
              <Link href={`/cases/${spotlight.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-400 hover:text-brand-300">
                {spotlight.bestScore === null ? 'Play it' : 'Play it again'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>
          )}
          {streak && (
            <section aria-labelledby="streak" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-400">Practice streak</p>
              <h2 id="streak" className="text-lg font-bold text-text-primary">
                {streak.days} day{streak.days === 1 ? '' : 's'}
              </h2>
              <p className="text-sm text-text-secondary">
                {streak.activeToday ? 'You practised today.' : 'A simulated day or a case counts as practice.'}{' '}
                One rest day a week is free{streak.restDayUsedThisWeek ? ' (used this week)' : ''}.
              </p>
            </section>
          )}
        </div>
      )}

      {skills && <SkillMap skills={skills} />}

      {/* ─── Quick Actions ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/campaigns/new"
          className="card-interactive rounded-2xl bg-surface-1 p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-500/10 text-accent-400">
            <PlusCircle className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-text-primary">Custom Practice</h3>
            <p className="text-sm text-text-secondary">
              Configure your own campaign parameters
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-text-tertiary ml-auto" />
        </Link>
        <Link
          href="/campaigns"
          className="card-interactive rounded-2xl bg-surface-1 p-5 flex items-center gap-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-text-primary">My Campaigns</h3>
            <p className="text-sm text-text-secondary">
              Resume or review your past campaigns
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-text-tertiary ml-auto" />
        </Link>
      </div>

      {/* ─── Recent Completed (Empty state) ────────────────────────────── */}
      <div>
        <h2 className="text-xl font-bold text-text-primary mb-4">Recent completed</h2>
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-8 text-center">
          <Award className="h-10 w-10 text-text-tertiary mx-auto mb-3" />
          <p className="text-text-secondary mb-2">No completed campaigns yet</p>
          <p className="text-sm text-text-tertiary">
            Complete a scenario to see your grade, score, and ROAS here.
          </p>
        </div>
      </div>
    </div>
  );
}

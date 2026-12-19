'use client';

import Link from 'next/link';
import { CookieSettingsButton } from '@/components/consent/consent-manager';
import {
  TrendingUp,
  Target,
  BarChart3,
  RotateCcw,
  Award,
  ArrowRight,
  ShieldCheck,
  Zap,
  BookOpen,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface-0 text-text-primary selection:bg-brand-500 selection:text-white">
      {/* Background Radial Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-radial from-brand-500/10 via-accent-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* ─── Navigation Header ───────────────────────────────────────── */}
      <header className="sticky top-0 z-50 glass-strong border-b border-border-subtle">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-accent-500 shadow-md">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-extrabold text-text-primary tracking-tight">
              GrowthLab
            </span>
          </div>

          <nav className="flex items-center gap-6 text-sm font-semibold">
            <Link href="/about" className="text-text-secondary hover:text-text-primary transition-colors">
              About
            </Link>
            <Link href="/scenarios" className="text-text-secondary hover:text-text-primary transition-colors">
              Scenarios
            </Link>
            <Link href="/help/kpis" className="text-text-secondary hover:text-text-primary transition-colors">
              KPI Guide
            </Link>
            <Link href="/sign-in" className="text-text-secondary hover:text-text-primary transition-colors">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-4 py-2 text-white shadow-md shadow-brand-500/20 hover:shadow-brand-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all font-bold"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* ─── Hero Section ───────────────────────────────────────────── */}
      <section className="relative pt-20 pb-16 px-6 max-w-5xl mx-auto text-center space-y-8 animate-fade-in">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-500/10 border border-brand-500/20 px-4 py-1.5 text-xs font-semibold text-brand-400 shadow-sm">
          <Zap className="h-3.5 w-3.5" />
          Deterministic Training Simulation Engine
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-text-primary leading-[1.15]">
          Master Paid-Social Growth Strategy <br className="hidden sm:inline" />
          Through <span className="bg-gradient-to-r from-brand-400 to-accent-400 bg-clip-text text-transparent">Simulated Practice</span>
        </h1>

        <p className="text-lg md:text-xl text-text-secondary max-w-2xl mx-auto font-normal leading-relaxed">
          Test performance decisions in a deterministic market environment. Diagnose frequency fatigue, optimize landing pages, and scale budget with zero financial risk.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-8 py-4 text-base font-bold text-white shadow-xl shadow-brand-500/25 hover:shadow-brand-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            Start Simulator
            <ArrowRight className="h-5 w-5" />
          </Link>
          <Link
            href="/about"
            className="inline-flex items-center gap-2 rounded-2xl bg-surface-1 border border-border-subtle px-8 py-4 text-base font-bold text-text-primary hover:bg-surface-2 transition-all"
          >
            How It Works
          </Link>
        </div>
      </section>

      {/* ─── Training Disclaimer Banner (PRD §8 & §20) ────────────────── */}
      <div className="max-w-5xl mx-auto px-6 mb-16">
        <div className="training-disclaimer rounded-2xl text-center p-4">
          Training simulation: results are educational, not live media forecasts.
        </div>
      </div>

      {/* ─── 3-Step Decision Loop Visual ───────────────────────────── */}
      <section className="py-12 px-6 max-w-5xl mx-auto space-y-12">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-text-primary">The Simulator Loop</h2>
          <p className="text-sm text-text-secondary">Analyze trends, decide daily strategy, and learn from causal debriefs.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 font-bold">
              1
            </div>
            <h3 className="font-bold text-text-primary">Analyze 13 KPIs</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Observe daily spend, CTR, CPC, CVR, CPA, ROAS, and frequency trendlines to spot delivery bottlenecks.
            </p>
          </div>

          <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-500/10 text-accent-400 font-bold">
              2
            </div>
            <h3 className="font-bold text-text-primary">Execute Daily Decision</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Choose exactly one action: refresh creative, adjust audience, scale budget, or launch an A/B test.
            </p>
          </div>

          <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 font-bold">
              3
            </div>
            <h3 className="font-bold text-text-primary">Causal Debrief & Score</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Receive a 0–1000 point score, letter grade (S–E), 3-day decision evaluations, and revealed hidden drivers.
            </p>
          </div>
        </div>
      </section>

      {/* ─── Footer ────────────────────────────────────────────────── */}
      <footer className="border-t border-border-subtle py-8 text-center text-xs text-text-tertiary">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between px-6 gap-4">
          <p>© 2026 GrowthLab. Educational Paid-Social Strategy Simulator.</p>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-text-primary">About</Link>
            <Link href="/help/kpis" className="hover:text-text-primary">KPI Definitions</Link>
            <Link href="/scenarios" className="hover:text-text-primary">Scenarios</Link>
            <Link href="/privacy" className="hover:text-text-primary">Privacy</Link>
            <CookieSettingsButton />
          </div>
        </div>
      </footer>
    </div>
  );
}

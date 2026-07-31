'use client';

import Link from 'next/link';
import {
  TrendingUp,
  Target,
  BarChart3,
  RotateCcw,
  Award,
  BookOpen,
  Sparkles,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sliders,
  Layers,
} from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-surface-0 text-text-primary selection:bg-brand-500 selection:text-white">
      {/* Background Radial Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-radial from-brand-500/10 via-accent-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header / Nav */}
      <header className="sticky top-0 z-50 glass-strong border-b border-border-subtle">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-accent-500 shadow-md">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-extrabold text-text-primary">GrowthLab</span>
          </Link>

          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/about" className="text-brand-400 font-bold">
              About
            </Link>
            <Link href="/help/kpis" className="text-text-secondary hover:text-text-primary transition-colors">
              KPI Guide
            </Link>
            <Link href="/sign-in" className="text-text-secondary hover:text-text-primary transition-colors">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-4 py-2 text-white shadow-md hover:scale-[1.02] transition-all font-bold"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-16 space-y-16 animate-fade-in">
        {/* Hero Section */}
        <div className="text-center space-y-4">
          <span className="text-xs font-bold text-brand-400 bg-brand-500/10 px-3.5 py-1.5 rounded-full uppercase tracking-wider">
            Deterministic Paid-Social Training Simulator
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary tracking-tight leading-tight">
            Learn Paid Media Strategy by <span className="bg-gradient-to-r from-brand-400 to-accent-400 bg-clip-text text-transparent">Simulating Real Decisions</span>
          </h1>
          <p className="text-base text-text-secondary max-w-2xl mx-auto leading-relaxed">
            GrowthLab is a deterministic, event-driven flight simulator for performance marketers, media buyers, and growth teams to master campaign diagnostic skills without burning real ad budgets.
          </p>

          <div className="pt-4 flex items-center justify-center gap-4">
            <Link
              href="/scenarios"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-500/25 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Explore Scenarios
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/help/kpis"
              className="inline-flex items-center gap-2 rounded-2xl bg-surface-1 border border-border-subtle px-6 py-3.5 text-sm font-bold text-text-primary hover:bg-surface-2 transition-all"
            >
              KPI Definitions
            </Link>
          </div>
        </div>

        {/* Training Disclaimer Banner */}
        <div className="training-disclaimer rounded-2xl text-center p-4 text-xs leading-relaxed">
          <strong>Core Product Philosophy:</strong> GrowthLab is a deterministic educational training simulation, not a live ad-platform forecast. Every metric is computed strictly using mathematical formulas and hidden state variables to teach diagnostic cause-and-effect.
        </div>

        {/* Why GrowthLab Exists */}
        <div className="rounded-3xl bg-surface-1 border border-border-subtle p-8 space-y-6">
          <h2 className="text-2xl font-bold text-text-primary text-center">
            Why Traditional Marketing Education Fails
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="rounded-2xl bg-surface-2/60 p-5 space-y-2 border border-danger/20">
              <span className="text-danger font-bold text-sm block">❌ Theory & Memorisation</span>
              <p className="text-text-secondary leading-relaxed">
                Reading articles or memorising formula definitions doesn&apos;t prepare you for real-world campaign volatility—like diagnosing why CTR is decaying while CPM spikes.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-2/60 p-5 space-y-2 border border-success/20">
              <span className="text-success font-bold text-sm block">✅ Interactive Simulation</span>
              <p className="text-text-secondary leading-relaxed">
                GrowthLab gives you hands-on experience: analyze daily delivery trends, evaluate trade-offs, execute actions, and see immediate 3-day causal impacts.
              </p>
            </div>
          </div>
        </div>

        {/* 6 Key Features Grid */}
        <div className="space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold text-text-primary">Core Simulator Features</h2>
            <p className="text-sm text-text-secondary">Designed to build muscle memory for every stage of paid-social media management.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: BookOpen,
                title: 'Scenario Catalogue',
                desc: 'Practice across 5 realistic industry scenarios (EdTech Fatigue, Fashion Post-Click, Skincare Bidding, Restaurant Margins, Fitness A/B Tests).',
              },
              {
                icon: BarChart3,
                title: '13 Real-Time KPIs',
                desc: 'Track ROAS, CPA, CTR, CPC, CVR, CPM, Frequency, Spend, Impressions, Reach, Clicks, Purchases, and Revenue with DoD deltas.',
              },
              {
                icon: Sliders,
                title: 'Decision Desk',
                desc: 'Execute 9 strategic actions (Refresh Creative, Change Audience, Adjust Budget, Improve Landing Page, Launch Offer, A/B Test, Pause) with payload parameters.',
              },
              {
                icon: Layers,
                title: 'Recharts Performance Trends',
                desc: 'Interactive metric trend lines across days with an accessible data table alternative for deep inspection.',
              },
              {
                icon: Award,
                title: '6-Component Scorecard',
                desc: 'Receive 0–1000 point ratings and S to E letter grades evaluating Profitability, CPA Efficiency, Budget Stewardship, and Diagnostic Quality.',
              },
              {
                icon: Sparkles,
                title: 'Revealed Hidden Factors',
                desc: 'Uncover hidden trajectory variables (Creative Quality, Audience Fit, Landing Page Quality, Competition Pressure) in your final debrief report.',
              },
            ].map((feat, idx) => (
              <div key={idx} className="card-interactive rounded-2xl bg-surface-1 p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 font-bold">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-text-primary">{feat.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* How It Works (4 Steps) */}
        <div className="rounded-3xl bg-gradient-to-br from-brand-500/10 via-surface-1 to-accent-500/10 border border-border-subtle p-8 space-y-6">
          <h2 className="text-2xl font-bold text-text-primary text-center">
            How a Simulation Run Works
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: '01', title: 'Select Scenario', desc: 'Choose a scenario card or build a custom practice campaign.' },
              { step: '02', title: 'Review Briefing', desc: 'Inspect targets (Target ROAS, CPA), budget, duration, and baseline AOV.' },
              { step: '03', title: 'Command Centre', desc: 'Analyze daily KPI grid, market signals, and execute 1 decision per day.' },
              { step: '04', title: 'Final Debrief', desc: 'Review your letter grade, score breakdown, decision reviews, and CSV export.' },
            ].map((s) => (
              <div key={s.step} className="rounded-xl bg-surface-1/80 border border-border-subtle p-4 space-y-2">
                <span className="font-mono text-brand-400 font-extrabold text-sm">{s.step}</span>
                <h4 className="font-bold text-text-primary text-sm">{s.title}</h4>
                <p className="text-xs text-text-secondary leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center space-y-4 pt-4">
          <h2 className="text-2xl font-bold text-text-primary">Ready to test your paid-media skills?</h2>
          <p className="text-xs text-text-secondary">Start practicing today with instant feedback and zero financial risk.</p>
          <div className="flex items-center justify-center gap-4 pt-2">
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-8 py-3.5 text-sm font-bold text-white shadow-xl shadow-brand-500/30 hover:scale-[1.02] transition-all"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-subtle py-8 text-center text-xs text-text-tertiary">
        <p>© 2026 GrowthLab. Educational Paid-Social Strategy Simulator.</p>
      </footer>
    </div>
  );
}

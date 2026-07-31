'use client';

import type { ScoreBreakdown, MaterialEffect, DecisionReview, HiddenFactorReveal } from '@/domain/simulation/types';
import { Award, CheckCircle2, AlertCircle, HelpCircle, ArrowRight, Download, Printer, RotateCcw } from 'lucide-react';
import Link from 'next/link';

interface FinalScorecardProps {
  scoreBreakdown: ScoreBreakdown;
  debrief: {
    materialEffects: MaterialEffect[];
    decisionReviews: DecisionReview[];
    hiddenFactors: HiddenFactorReveal[];
    recommendations: string[];
  };
  campaignId: string;
  scenarioSlug?: string;
}

export function FinalScorecard({ scoreBreakdown, debrief, campaignId, scenarioSlug }: FinalScorecardProps) {
  const { grade, finalScore, rawScore, difficultyMultiplier, profitability, acquisitionEfficiency, budgetStewardship, diagnosticDecisions, experimentDiscipline, learningDiscipline } = scoreBreakdown;

  const components = [
    { title: 'Profitability (ROAS)', points: profitability.points, max: profitability.max, detail: profitability.detail },
    { title: 'Acquisition Efficiency (CPA)', points: acquisitionEfficiency.points, max: acquisitionEfficiency.max, detail: acquisitionEfficiency.detail },
    { title: 'Budget Stewardship', points: budgetStewardship.points, max: budgetStewardship.max, detail: budgetStewardship.detail },
    { title: 'Diagnostic Decisions', points: diagnosticDecisions.points, max: diagnosticDecisions.max, detail: diagnosticDecisions.detail },
    { title: 'Experiment Discipline', points: experimentDiscipline.points, max: experimentDiscipline.max, detail: experimentDiscipline.detail },
    { title: 'Learning Discipline', points: learningDiscipline.points, max: learningDiscipline.max, detail: learningDiscipline.detail },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Grade Header */}
      <div className="rounded-3xl bg-gradient-to-br from-brand-500/15 via-surface-1 to-accent-500/15 border border-border-subtle p-8 text-center relative overflow-hidden">
        <div className="flex flex-col items-center justify-center gap-3">
          <span className="text-xs font-semibold text-brand-400 uppercase tracking-widest bg-brand-500/10 px-3 py-1 rounded-full">
            Final Campaign Grade
          </span>

          <div className={`text-7xl font-extrabold tracking-tight grade-${grade}`}>
            Grade {grade}
          </div>

          <div className="text-2xl font-bold text-text-primary mt-1">
            Score: {finalScore} / 1000
          </div>

          <p className="text-xs text-text-tertiary">
            Raw Score {rawScore} × Difficulty Multiplier {difficultyMultiplier.toFixed(2)}x
          </p>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-8 border-t border-border-subtle pt-6">
          <a
            href={`/api/campaigns/${campaignId}/export.csv`}
            download
            className="inline-flex items-center gap-2 rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-xs font-bold text-text-primary hover:border-brand-500/50 transition-all"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-xs font-bold text-text-primary hover:border-brand-500/50 transition-all"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-brand-500/20 hover:scale-[1.02]"
          >
            Next Scenario
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Score Breakdown Table */}
      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
        <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <Award className="h-5 w-5 text-brand-400" />
          Score Breakdown
        </h3>

        <div className="divide-y divide-border-subtle">
          {components.map((comp, idx) => (
            <div key={idx} className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-text-primary">{comp.title}</p>
                <p className="text-text-secondary">{comp.detail}</p>
              </div>
              <span className="font-mono font-bold text-brand-400 text-sm">
                {comp.points} / {comp.max} pts
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Decision Review Table */}
      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
        <h3 className="text-lg font-bold text-text-primary">Decision Review</h3>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface-2 text-text-primary uppercase border-b border-border-subtle">
              <tr>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2">Observed Pattern</th>
                <th className="px-3 py-2">Action Taken</th>
                <th className="px-3 py-2">Evaluation</th>
                <th className="px-3 py-2">3-Day ROAS Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {debrief.decisionReviews.map((rev, idx) => (
                <tr key={idx} className="hover:bg-surface-2/40">
                  <td className="px-3 py-2 font-bold text-text-primary">Day {rev.dayNumber}</td>
                  <td className="px-3 py-2 text-text-secondary">{rev.observedPattern}</td>
                  <td className="px-3 py-2 font-mono text-brand-300">{rev.action.replace(/_/g, ' ')}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      rev.quality === 'HELPFUL' ? 'bg-success/15 text-success' :
                      rev.quality === 'HARMFUL' ? 'bg-danger/15 text-danger' :
                      rev.quality === 'PREMATURE' ? 'bg-warning/15 text-warning' :
                      'bg-surface-3 text-text-secondary'
                    }`}>
                      {rev.quality}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono font-bold">
                    {rev.roasChange >= 0 ? `+${rev.roasChange.toFixed(1)}%` : `${rev.roasChange.toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Material Effects & Hidden Factors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Material Effects */}
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
          <h3 className="text-lg font-bold text-text-primary">Material Drivers</h3>
          <div className="space-y-3">
            {debrief.materialEffects.map((eff, idx) => (
              <div key={idx} className="rounded-xl bg-surface-2/60 border border-border-subtle p-3 text-xs space-y-1">
                <p className="font-bold text-text-primary">{eff.title}</p>
                <p className="text-text-secondary">{eff.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Hidden Factors Revealed */}
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
          <h3 className="text-lg font-bold text-text-primary">Hidden Factors Revealed</h3>
          <div className="space-y-3">
            {debrief.hiddenFactors.map((fac, idx) => (
              <div key={idx} className="rounded-xl bg-surface-2/60 border border-border-subtle p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span className="text-text-primary">{fac.name}</span>
                  <span className="font-mono text-brand-400">{fac.initialValue} → {fac.finalValue}</span>
                </div>
                <p className="text-text-secondary leading-relaxed">{fac.impact}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recommendations */}
      {debrief.recommendations.length > 0 && (
        <div className="rounded-2xl bg-brand-500/10 border border-brand-500/20 p-6 space-y-3">
          <h3 className="text-lg font-bold text-brand-400">Instructor Recommendations</h3>
          <ul className="space-y-2 text-xs text-text-secondary list-disc pl-4">
            {debrief.recommendations.map((rec, idx) => (
              <li key={idx} className="leading-relaxed">{rec}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

'use client';

import { History, ArrowRight, Zap, Bell, CheckCircle2 } from 'lucide-react';
import { formatCurrency, formatPercent, formatMultiplier } from '@/domain/simulation/metrics';

interface CampaignTimelineProps {
  days: Array<{
    dayNumber: number;
    spend: number;
    roas: number;
    ctrPercent: number;
    cpa: number | null;
    ruleEffects: Array<{ code: string; category: string; explanation: string }>;
  }>;
  decisions: Array<{
    dayNumber: number;
    type: string;
    payload: any;
  }>;
  events: Array<{
    dayNumber: number;
    visibleHeadline: string;
  }>;
}

export function CampaignTimeline({ days, decisions, events }: CampaignTimelineProps) {
  return (
    <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-6">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-brand-400" />
        <h2 className="text-xl font-bold text-text-primary">Campaign Timeline</h2>
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border-subtle">
        {days.map((day) => {
          const dayDecision = decisions.find(d => d.dayNumber === day.dayNumber - 1);
          const dayEvents = events.filter(e => e.dayNumber === day.dayNumber);

          return (
            <div key={day.dayNumber} className="relative space-y-2">
              {/* Dot */}
              <div className="absolute -left-[23px] top-1 h-3.5 w-3.5 rounded-full border-2 border-brand-500 bg-surface-0" />

              {/* Day Header */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-text-primary">Day {day.dayNumber}</span>
                <span className="text-xs font-mono text-brand-400">
                  ROAS {formatMultiplier(day.roas)} • Spend {formatCurrency(day.spend)}
                </span>
              </div>

              {/* Decision taken before this day */}
              {dayDecision && (
                <div className="rounded-xl bg-surface-2/80 border border-brand-500/20 p-3 text-xs flex items-center gap-2 text-brand-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-400" />
                  <span>
                    Decision applied for Day {day.dayNumber}: <strong className="text-text-primary">{dayDecision.type.replace(/_/g, ' ')}</strong>
                  </span>
                </div>
              )}

              {/* Events triggered */}
              {dayEvents.map((ev, idx) => (
                <div key={idx} className="rounded-xl bg-accent-500/10 border border-accent-500/20 p-3 text-xs flex items-center gap-2 text-accent-300">
                  <Bell className="h-4 w-4 shrink-0 text-accent-400" />
                  <span>{ev.visibleHeadline}</span>
                </div>
              ))}

              {/* Key day metrics */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="rounded-lg bg-surface-2/40 p-2 text-center">
                  <span className="text-text-tertiary block text-[10px]">CTR</span>
                  <span className="font-mono text-text-primary font-bold">{formatPercent(day.ctrPercent)}</span>
                </div>
                <div className="rounded-lg bg-surface-2/40 p-2 text-center">
                  <span className="text-text-tertiary block text-[10px]">CPA</span>
                  <span className="font-mono text-text-primary font-bold">{day.cpa !== null ? formatCurrency(day.cpa) : '—'}</span>
                </div>
                <div className="rounded-lg bg-surface-2/40 p-2 text-center">
                  <span className="text-text-tertiary block text-[10px]">ROAS</span>
                  <span className="font-mono text-brand-400 font-bold">{formatMultiplier(day.roas)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

'use client';

import { formatDelta } from '@/domain/simulation/metrics';
import { HelpCircle, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useState } from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  previousValue?: string;
  formula: string;
  explanation: string;
  currentNum?: number;
  previousNum?: number;
  invertColor?: boolean; // For CPA where lower is better
}

export function KpiCard({
  label,
  value,
  formula,
  explanation,
  currentNum,
  previousNum,
  invertColor = false,
}: KpiCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  const delta =
    currentNum !== undefined && previousNum !== undefined
      ? formatDelta(currentNum, previousNum)
      : null;

  let deltaColorClass = 'text-text-secondary';
  if (delta && delta.direction !== 'flat') {
    const isPositive = delta.direction === 'up';
    const isGood = invertColor ? !isPositive : isPositive;
    deltaColorClass = isGood ? 'text-success' : 'text-danger';
  }

  return (
    <div className="relative rounded-2xl bg-surface-1 border border-border-subtle p-4 transition-all hover:border-brand-500/30 hover:bg-surface-2/60">
      <div className="flex items-center justify-between gap-1 mb-2">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
          {label}
        </span>

        {/* Formula Tooltip */}
        <div className="relative">
          <button
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            onClick={() => setShowTooltip(!showTooltip)}
            aria-label={`Formula for ${label}`}
            className="text-text-tertiary hover:text-text-secondary transition-colors p-0.5"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          {showTooltip && (
            <div className="absolute right-0 top-6 z-50 w-64 rounded-xl bg-surface-3 border border-border-default p-3 shadow-2xl animate-scale-in text-xs space-y-1">
              <p className="font-bold text-text-primary">{label}</p>
              <p className="font-mono text-brand-400 bg-brand-500/10 px-2 py-0.5 rounded">
                {formula}
              </p>
              <p className="text-text-secondary leading-relaxed pt-1">
                {explanation}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Primary Value */}
      <p className="text-2xl font-extrabold text-text-primary tracking-tight">
        {value}
      </p>

      {/* Day-over-Day Delta */}
      {delta && (
        <div className="flex items-center gap-1 mt-2 text-xs font-medium">
          {delta.direction === 'up' && <TrendingUp className={`h-3.5 w-3.5 ${deltaColorClass}`} />}
          {delta.direction === 'down' && <TrendingDown className={`h-3.5 w-3.5 ${deltaColorClass}`} />}
          {delta.direction === 'flat' && <Minus className="h-3.5 w-3.5 text-text-tertiary" />}
          <span className={deltaColorClass}>{delta.text} vs prev day</span>
        </div>
      )}
    </div>
  );
}

'use client';

import type { Metric, RunDay } from './metrics';

interface Props {
  days: RunDay[];
  totalDays: number;
  metric: Metric;
  selected: number;
  onSelect: (dayNumber: number) => void;
  /** A level worth marking, such as the ROAS that breaks even. */
  mark?: { value: number; label: string } | null;
}

/** One block a day, above the line or below it. Days not run yet are empty places. */
export function DayTrack({ days, totalDays, metric, selected, onSelect, mark }: Props) {
  const values = days.map(d => metric.get(d) ?? 0);
  const top = Math.max(0, ...values, mark?.value ?? 0);
  const bottom = Math.min(0, ...values);
  const span = top - bottom || 1;
  const zero = top / span;
  return (
    <div className="track" style={{ '--n': totalDays } as React.CSSProperties} role="group" aria-label={`${metric.label}, day by day`}>
      <div className="track-plot">
        <span className="track-zero" style={{ top: `${zero * 100}%` }} />
        {mark && <span className="track-mark" style={{ top: `${((top - mark.value) / span) * 100}%` }}>{mark.label}</span>}
        {Array.from({ length: totalDays }, (_, i) => {
          const d = days[i];
          if (!d) return <span key={i} className="track-empty" aria-hidden="true"><b>{i + 1}</b></span>;
          const v = metric.get(d);
          const h = Math.abs(v ?? 0) / span;
          const loss = (v ?? 0) < 0;
          return (
            <button key={i} type="button" aria-pressed={d.dayNumber === selected} data-loss={loss} data-new={i === days.length - 1}
              aria-label={`Day ${d.dayNumber}: ${v === null ? 'none' : metric.show(v)}`} onClick={() => onSelect(d.dayNumber)}>
              <i key={metric.key} style={{ top: `${(loss ? zero : zero - h) * 100}%`, height: `${h * 100}%` }} />
              {d.dayNumber === selected && (
                <em style={{ bottom: `${(loss ? 1 - zero : 1 - zero + h) * 100}%` }} data-edge={i < 2 ? 'start' : i > totalDays - 3 ? 'end' : undefined}>
                  {v === null ? 'None' : metric.show(v)}
                </em>
              )}
              <b>{d.dayNumber}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

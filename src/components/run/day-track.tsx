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
  /** The newest day has just run, so its block drops in. */
  arriving?: boolean;
  /** An earlier run of the same campaign, drawn as an outline behind this one. */
  last?: RunDay[] | null;
}

/** One block a day, above the line or below it. Days not run yet are empty places. */
export function DayTrack({ days, totalDays, metric, selected, onSelect, mark, arriving, last }: Props) {
  const values = days.map(d => metric.get(d) ?? 0);
  const before = (last ?? []).map(d => metric.get(d) ?? 0);
  const top = Math.max(0, ...values, ...before, mark?.value ?? 0);
  const bottom = Math.min(0, ...values, ...before);
  const span = top - bottom || 1;
  const zero = top / span;
  const place = (v: number) => ({ top: `${(v < 0 ? zero : zero - v / span) * 100}%`, height: `${(Math.abs(v) / span) * 100}%` });
  return (
    <div className="track" style={{ '--n': totalDays } as React.CSSProperties} role="group" aria-label={`${metric.label}, day by day`}>
      <div className="track-plot">
        <span className="track-zero" style={{ top: `${zero * 100}%` }} />
        {mark && <span className="track-mark" style={{ top: `${((top - mark.value) / span) * 100}%` }}>{mark.label}</span>}
        {Array.from({ length: totalDays }, (_, i) => {
          const d = days[i];
          // Inside a taller block of the same sign the outline has to be light to be seen.
          const inside = d !== undefined && before[i] * values[i] > 0 && Math.abs(before[i]) < Math.abs(values[i]);
          const outline = last && before[i] !== undefined ? <s data-inside={inside} style={place(before[i])} aria-hidden="true" /> : null;
          if (!d) return <span key={i} className="track-empty" aria-hidden="true">{outline}<b>{i + 1}</b></span>;
          const v = metric.get(d);
          const h = Math.abs(v ?? 0) / span;
          const loss = (v ?? 0) < 0;
          return (
            <button key={i} type="button" aria-pressed={d.dayNumber === selected} data-loss={loss} data-new={arriving && i === days.length - 1}
              aria-label={`Day ${d.dayNumber}: ${v === null ? 'none' : metric.show(v)}`} onClick={() => onSelect(d.dayNumber)}>
              <i style={place(v ?? 0)} />
              {outline}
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
      {last && <p className="track-key"><s aria-hidden="true" /> Your last run. Same luck, your choices then.</p>}
    </div>
  );
}

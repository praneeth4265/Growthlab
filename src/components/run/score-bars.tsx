/** What a score is made of: one bar per part, filled to the points it earned. */
export function ScoreBars({ parts }: { parts: Array<{ label: string; points: number; max: number; detail?: string }> }) {
  return (
    <ul className="score-bars">
      {parts.map(p => (
        <li key={p.label}>
          <p><b>{p.label}</b><span>{p.points} of {p.max}</span></p>
          <div aria-hidden="true"><i style={{ '--fill': p.max ? Math.max(p.points, 0) / p.max : 0 } as React.CSSProperties} /></div>
          {p.detail && <small>{p.detail}</small>}
        </li>
      ))}
    </ul>
  );
}

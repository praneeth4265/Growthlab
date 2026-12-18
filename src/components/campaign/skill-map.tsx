import Link from 'next/link';
import type { SkillProgress } from '@/domain/cases/skills';

/** Five interview skills, filled by completed diagnosis cases. A completion record, not a certification. */
export function SkillMap({ skills }: { skills: SkillProgress[] }) {
  return (
    <section aria-labelledby="skill-map-title" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="skill-map-title" className="text-lg font-bold text-text-primary">Your skill map</h2>
        <span className="text-xs text-text-tertiary">Completion record · a case counts at 70/100 or more</span>
      </div>
      <ul className="space-y-3">
        {skills.map(s => (
          <li key={s.skill}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-text-primary">{s.label}</span>
              <span className="font-mono text-text-secondary">{s.casesCompleted}/{s.casesTotal}</span>
            </div>
            <div
              className="mt-1 h-2 rounded-full bg-surface-3 overflow-hidden"
              role="progressbar"
              aria-label={`${s.label}: ${s.casesCompleted} of ${s.casesTotal} cases completed`}
              aria-valuemin={0}
              aria-valuemax={s.casesTotal}
              aria-valuenow={s.casesCompleted}
            >
              <div className="h-full bg-brand-500" style={{ width: `${(s.casesCompleted / s.casesTotal) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-text-tertiary">
              {s.cases.map((c, i) => (
                <span key={c.slug}>
                  {i > 0 ? ' · ' : ''}
                  <Link href={`/cases/${c.slug}`} className="underline-offset-2 hover:underline">
                    {c.code} {c.completed ? '✓' : c.bestScore !== null ? `${c.bestScore}` : ''}
                  </Link>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

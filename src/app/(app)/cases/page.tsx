'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Stethoscope, ArrowRight } from 'lucide-react';
import { SkillMap } from '@/components/campaign/skill-map';
import type { SkillProgress } from '@/domain/cases/skills';

interface CaseListItem {
  slug: string;
  code: string;
  title: string;
  skillLabel: string;
  difficulty: string;
  attempts: number;
  bestScore: number | null;
}

export default function CasesPage() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseListItem[] | null>(null);
  const [error, setError] = useState('');
  const [skills, setSkills] = useState<SkillProgress[] | null>(null);

  useEffect(() => {
    fetch('/api/cases')
      .then(async res => {
        if (res.status === 401) {
          router.replace('/sign-in?callbackUrl=/cases');
          return null;
        }
        if (!res.ok) throw new Error((await res.json()).error || 'Unable to load cases.');
        return res.json();
      })
      .then(data => data && setCases(data))
      .catch(e => setError(e.message));
    fetch('/api/progress')
      .then(res => (res.ok ? res.json() : null))
      .then(data => data && setSkills(data.skills))
      .catch(() => undefined);
  }, [router]);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div>
        <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-3 py-1 rounded-full uppercase tracking-wider">Interview practice</span>
        <h1 className="text-3xl font-extrabold text-text-primary mt-2">Diagnosis cases</h1>
        <p className="text-text-secondary text-sm mt-1 max-w-2xl">
          Ten paid-ads problems with one hidden root cause each. Open the reports you think matter, name the cause, back it with evidence,
          and choose what to do next. Scored by a fixed rubric, not by AI. All data is modelled.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {skills && <SkillMap skills={skills} />}
      {!cases && !error && <p className="text-xs text-text-tertiary">Loading cases…</p>}

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cases?.map(c => (
          <li key={c.slug}>
            <Link
              href={`/cases/${c.slug}`}
              className="block h-full rounded-2xl bg-surface-1 border border-border-subtle p-5 hover:border-brand-500/50 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-400">
                  <Stethoscope className="h-4 w-4" aria-hidden="true" /> {c.code} · {c.skillLabel}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-text-tertiary">{c.difficulty}</span>
              </div>
              <h2 className="text-base font-bold text-text-primary mt-2">{c.title}</h2>
              <p className="text-xs text-text-secondary mt-2 flex items-center justify-between">
                <span>{c.bestScore !== null ? `Best score ${c.bestScore}/100 · ${c.attempts} attempt${c.attempts === 1 ? '' : 's'}` : 'Not attempted yet'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

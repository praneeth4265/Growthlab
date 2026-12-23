'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Art, caseArt } from '@/components/art/art';
import type { SkillProgress } from '@/domain/cases/skills';
import './cases.css';

interface CaseItem { slug: string; code: string; title: string; difficulty: string; attempts: number; bestScore: number | null }

export default function CasesPage() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseItem[] | null>(null);
  const [skills, setSkills] = useState<SkillProgress[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const get = async (url: string) => {
      const res = await fetch(url);
      if (res.status === 401) { router.replace('/sign-in?callbackUrl=/cases'); return null; }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load the cases. Please refresh the page.');
      return data;
    };
    Promise.all([get('/api/cases'), get('/api/progress')])
      .then(([list, progress]) => { if (list && progress) { setCases(list); setSkills(progress.skills); } })
      .catch(e => setError((e as Error).message));
  }, [router]);

  return (
    <div className="cases-page">
      <h1>Ten campaigns, ten hidden problems</h1>
      <p>Open the reports you think matter, name the cause, and say what you would do. A fixed rubric scores you, not AI. 70 out of 100 completes a case.</p>
      {error && <p role="alert">{error}</p>}
      {!cases && !error && <p role="status">Opening the cases…</p>}
      {cases && skills?.map(s => (
        <section key={s.skill} aria-labelledby={`skill-${s.skill}`}>
          <div>
            <h2 id={`skill-${s.skill}`}>{s.label}</h2>
            <p>{s.casesCompleted} of {s.casesTotal} completed</p>
          </div>
          <ul>
            {s.cases.map(k => {
              const c = cases.find(x => x.slug === k.slug);
              return (
                <li key={k.slug}>
                  <Link href={`/cases/${k.slug}`} data-done={k.completed}>
                    <Art name={caseArt(k.slug)} sizes="(max-width: 40rem) 90vw, 20rem" />
                    <h3>{k.title}</h3>
                    <p>
                      {c?.difficulty && <>{c.difficulty.charAt(0) + c.difficulty.slice(1).toLowerCase()}. </>}
                      {k.bestScore === null ? 'Not tried yet.' : <><b>{k.bestScore} of 100</b> in {c?.attempts} {c?.attempts === 1 ? 'try' : 'tries'}.</>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

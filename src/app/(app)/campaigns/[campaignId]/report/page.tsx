'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { Art } from '@/components/art/art';
import { AiExplanation } from '@/components/campaign/ai-explanation';
import { ReplayButton } from '@/components/campaign/replay-button';
import { ShareButton } from '@/components/campaign/share-button';
import { DayTrack } from '@/components/run/day-track';
import { ACTIONS } from '@/components/run/decisions';
import { METRICS, PROFIT, inr, toRunDay } from '@/components/run/metrics';
import { ScoreBars } from '@/components/run/score-bars';
import type { RunDebrief } from '@/domain/simulation/debrief';
import type { DaySnapshot, DecisionReview, HiddenFactorReveal, MaterialEffect, ScoreBreakdown } from '@/domain/simulation/types';
import '@/components/run/run.css';
import '@/components/run/report.css';

interface Report {
  campaign: { title: string };
  summary: { finalRoas: number };
  scoreBreakdown: ScoreBreakdown;
  debrief: { materialEffects: MaterialEffect[]; decisionReviews: DecisionReview[]; hiddenFactors: HiddenFactorReveal[]; recommendations: string[] };
  runDebrief: RunDebrief | null;
  snapshots: DaySnapshot[];
}

interface Earned { points: number; streak: { days: number }; rank: { name: string; next: string | null; toNext: number; share: number }; badges: Array<{ id: string; name: string; earned: boolean }> }

const VERDICT: Record<string, string> = { HELPFUL: 'Helped', HARMFUL: 'Hurt', PREMATURE: 'Too early', NEUTRAL: 'No real change' };
const actionName = (type: string) => ACTIONS.find(a => a.type === type)?.title ?? type.replace(/_/g, ' ').toLowerCase();
const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}%`;

export default function ReportPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [metricKey, setMetricKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [earned, setEarned] = useState<Earned | null>(null);

  useEffect(() => {
    fetch(`/api/campaigns/${campaignId}/report`)
      .then(async res => {
        if (res.status === 401) return router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}/report`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load this report.');
        setReport(data);
      })
      .catch(e => setError((e as Error).message));
    fetch('/api/progress').then(r => (r.ok ? r.json() : null)).then(p => p && setEarned(p)).catch(() => undefined);
  }, [campaignId, router]);

  if (!report) return <p className="run-wait" role={error ? 'alert' : 'status'}>{error || 'Opening your report…'}</p>;

  const { scoreBreakdown: score, debrief, runDebrief } = report;
  const days = report.snapshots.map(toRunDay);
  const t = runDebrief?.totals ?? null;
  const metrics = t ? [PROFIT, ...METRICS] : METRICS;
  const metric = metrics.find(m => m.key === metricKey) ?? metrics[0];
  const day = days.find(d => d.dayNumber === selected) ?? days[days.length - 1];
  const value = metric.get(day);
  const review = debrief.decisionReviews.find(r => r.dayNumber === day.dayNumber);

  return (
    <div className="report">
      <div className="report-head">
        <div className="report-sum">
          <h1>{report.campaign.title}</h1>
          {t
            ? <p className="report-money"><strong data-loss={t.deliveredProfit < 0}>{inr(t.deliveredProfit)}</strong><span>profit after ads, from {t.deliveredOrders} delivered orders. {t.rtoOrders} came back.</span></p>
            : <p className="report-money"><strong>{report.summary.finalRoas.toFixed(2)}×</strong><span>ROAS over the whole run</span></p>}
          {t && (
            <p className="report-gap">
              The ads dashboard showed <b>{t.platformRoas.toFixed(2)}×</b>.{' '}
              {t.trueBreakEvenRoas === null ? 'No ROAS would have broken even.' : <>Breaking even took <b>{t.trueBreakEvenRoas.toFixed(2)}×</b>.</>}
            </p>
          )}
        </div>
        <div className="report-grade" role="img" aria-label={`Grade ${score.grade}, ${score.finalScore} out of 1000`}>
          <b>{score.grade}</b><span>{score.finalScore} of 1000</span>
        </div>
        <div className="report-do">
          <ReplayButton campaignId={campaignId} className="btn btn-ink" />
          {t && <ShareButton campaignId={campaignId} />}
          <a href={`/api/campaigns/${campaignId}/export.csv`} download className="btn btn-line">Download the numbers</a>
          <button type="button" className="btn btn-line" onClick={() => window.print()}>Print</button>
        </div>
      </div>

      <div className="report-body">
        <section className="report-days" aria-labelledby="days-title">
          <div>
            <h2 id="days-title">Day by day</h2>
            <label>Show{' '}
              <select value={metric.key} onChange={e => setMetricKey(e.target.value)}>
                {metrics.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
              </select>
            </label>
          </div>
          <DayTrack days={days} totalDays={days.length} metric={metric} selected={day.dayNumber} onSelect={setSelected}
            mark={metric.key === 'roas' && t?.trueBreakEvenRoas ? { value: t.trueBreakEvenRoas, label: `${t.trueBreakEvenRoas.toFixed(2)}× breaks even` } : null} />
          <p aria-live="polite">
            <b>Day {day.dayNumber}: {value === null ? 'none' : metric.show(value)}.</b>{' '}
            {review ? <>You then chose “{actionName(review.action)}”. {VERDICT[review.quality] ?? review.quality}: {review.result}</> : metric.meaning}
          </p>
        </section>

        {runDebrief && (
          <section className="report-two">
            <div>
              <h2>What happened</h2>
              <ul>{runDebrief.findings.map(f => <li key={f}>{f}</li>)}</ul>
              <AiExplanation campaignId={campaignId} />
            </div>
            <div className="report-ask">
              <h2>An interviewer would ask</h2>
              <ol>{runDebrief.interviewQuestions.map(q => <li key={q}>{q}</li>)}</ol>
            </div>
          </section>
        )}

        <section className="report-two">
          <div>
            <h2>Where the {score.finalScore} came from</h2>
            <p>{score.rawScore} points, multiplied by {score.difficultyMultiplier.toFixed(2)} for difficulty.</p>
            <ScoreBars parts={score.components} />
          </div>
          <div>
            <h2>What was hidden from you</h2>
            <p>These ran underneath the whole time. Start and finish, out of 100 unless it says otherwise.</p>
            <dl className="report-hidden">
              {debrief.hiddenFactors.map(f => (
                <div key={f.name}><dt>{f.name}</dt><dd>{f.initialValue} <span aria-label="to">→</span> {f.finalValue}</dd><dd>{f.impact}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="choices-title">
          <h2 id="choices-title">Every choice you made</h2>
          <div className="run-scroll" tabIndex={0} role="region" aria-label="Your choices">
            <table className="report-choices">
              <thead><tr><th scope="col">Day</th><th scope="col">You chose</th><th scope="col">What you could see</th><th scope="col">Verdict</th><th scope="col">{t ? 'Order profit per ₹ of ads, next 3 days' : 'ROAS, next 3 days'}</th></tr></thead>
              <tbody>
                {debrief.decisionReviews.map(r => (
                  <tr key={r.dayNumber}>
                    <th scope="row">{r.dayNumber}</th><td>{actionName(r.action)}</td><td>{r.observedPattern}</td>
                    <td data-verdict={r.quality}>{VERDICT[r.quality] ?? r.quality}</td><td>{signed(r.roasChange)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="report-two">
          {debrief.materialEffects.length > 0 && (
            <div>
              <h2>What moved the numbers</h2>
              <ul>{debrief.materialEffects.map((e, i) => <li key={i}><b>{e.title}.</b> {e.description}</li>)}</ul>
            </div>
          )}
          {debrief.recommendations.length > 0 && (
            <div>
              <h2>Next time</h2>
              <ul>{debrief.recommendations.map(r => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
        </section>
        {earned && (
          <section className="report-earned">
            <Art name={t && t.deliveredProfit > 0 ? 'kabu-party' : 'kabu-hello'} sizes="16rem" />
            <div>
              <h2>{earned.points.toLocaleString('en-IN')} points</h2>
              <div className="earned-bar" style={{ '--v': earned.rank.share } as React.CSSProperties} aria-hidden="true"><i /></div>
              <p>{earned.rank.name}{earned.rank.next && <>, {earned.rank.toNext.toLocaleString('en-IN')} to {earned.rank.next.toLowerCase()}</>}. {earned.streak.days} {earned.streak.days === 1 ? 'day' : 'days'} in a row. {earned.badges.filter(b => b.earned).length} of {earned.badges.length} badges.</p>
              <Link href="/dashboard" className="btn btn-ink">See the road ahead</Link>
            </div>
          </section>
        )}
        <p className="run-note">Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
      </div>
    </div>
  );
}

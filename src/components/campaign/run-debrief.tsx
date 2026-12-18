import type { RunDebrief } from '@/domain/simulation/debrief';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/** What happened in the run, computed from the run itself, plus three interview questions. */
export function RunDebriefPanel({ debrief }: { debrief: RunDebrief }) {
  const t = debrief.totals;
  return (
    <section aria-labelledby="run-debrief-title" className="space-y-6">
      {t && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Platform ROAS', value: `${t.platformRoas.toFixed(2)}×` },
            { label: 'True break-even', value: t.trueBreakEvenRoas !== null ? `${t.trueBreakEvenRoas.toFixed(2)}×` : '—' },
            { label: 'Orders · returned', value: `${t.orders} · ${t.rtoOrders}` },
            { label: 'Profit after ads', value: inr(t.deliveredProfit) },
          ].map(k => (
            <div key={k.label} className="rounded-xl bg-surface-1 border border-border-subtle p-4">
              <p className="text-xs text-text-secondary">{k.label}</p>
              <p className="text-xl font-extrabold font-mono text-text-primary">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="run-debrief-title" className="text-lg font-bold text-text-primary">What happened in your run</h2>
          <span className="text-[10px] uppercase tracking-wider text-text-tertiary">Modelled · seeded from public benchmarks</span>
        </div>
        <ul className="space-y-2 text-sm text-text-secondary list-disc pl-5">
          {debrief.findings.map(f => <li key={f}>{f}</li>)}
        </ul>
      </div>

      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
        <h3 className="text-base font-bold text-text-primary">3 questions an interviewer would ask you about this run</h3>
        <ol className="space-y-2 text-sm text-text-secondary list-decimal pl-5">
          {debrief.interviewQuestions.map(q => <li key={q}>{q}</li>)}
        </ol>
      </div>
    </section>
  );
}

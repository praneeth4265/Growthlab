'use client';

import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { useRouter } from 'next/navigation';
import { use, useCallback, useEffect, useRef, useState } from 'react';
import { ReplayButton } from '@/components/campaign/replay-button';
import { DecisionDesk } from '@/components/run/decision-desk';
import type { RunDay } from '@/components/run/metrics';
import { RunBoard } from '@/components/run/run-board';
import type { DecisionInput } from '@/domain/simulation/types';
import type { CampaignSummary, PublicCampaignConfig } from '@/server/campaign-dto';

interface State {
  campaign: CampaignSummary;
  config: PublicCampaignConfig;
  days: RunDay[];
  decisions: Array<{ dayNumber: number; type: string; payload: unknown }>;
  events: Array<{ dayNumber: number; visibleHeadline: string }>;
}

async function post(url: string, init: RequestInit = {}) {
  const res = await fetch(url, { method: 'POST', ...init });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'That did not go through. Please try again.');
}

export default function CampaignPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [quitting, setQuitting] = useState(false);

  const load = useCallback(() => fetch(`/api/campaigns/${campaignId}`).then(async res => {
    if (res.status === 401) return router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load this campaign.');
    if (data.campaign.status === 'COMPLETED') return router.push(`/campaigns/${campaignId}/report`);
    // Nothing to show until day 1 has run.
    if (data.days.length === 0) return router.replace(`/campaigns/${campaignId}/briefing`);
    setState(data);
  }), [campaignId, router]);

  useEffect(() => {
    load().catch(e => setError((e as Error).message));
  }, [load]);

  // Back up to the new day once the confirm box has gone; it returns focus to the button as it closes, which stops a scroll.
  const day = state?.campaign.currentDay ?? 0;
  const shown = useRef(0);
  useEffect(() => {
    if (!day) return;
    const first = shown.current === 0;
    shown.current = day;
    if (first) return;
    const t = setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 450);
    return () => clearTimeout(t);
  }, [day]);

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
      await load();
    } catch (e) {
      // The day may have run even though the answer was lost, so show where the run really is.
      await load().catch(() => undefined);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const advance = (decision: DecisionInput, key: string) => act(async () => {
    await post(`/api/campaigns/${campaignId}/advance`, {
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ expectedCurrentDay: state!.campaign.currentDay, decision }),
    });
  });
  const setStatus = (to: 'pause' | 'resume' | 'abandon') => act(() => post(`/api/campaigns/${campaignId}/${to}`));

  if (!state) return <p className="run-wait" role={error ? 'alert' : 'status'}>{error || 'Opening your campaign…'}</p>;

  const { campaign, config, days, decisions, events } = state;
  const { status } = campaign;
  return (
    <>
      {error && <p role="alert" className="run-alert">{error}</p>}
      <RunBoard
        title={campaign.title} days={days} totalDays={campaign.totalDays} totalBudget={config.totalBudget}
        need={config.breakEven?.trueBreakEvenRoas ?? null} events={events} decisions={decisions}
        actions={(status === 'ACTIVE' || status === 'PAUSED') && (
          <>
            {status === 'ACTIVE' && <button type="button" className="btn btn-line" disabled={busy} onClick={() => void setStatus('pause')}>Save for later</button>}
            <button type="button" className="btn btn-line" disabled={busy} onClick={() => setQuitting(true)}>Give up</button>
          </>
        )}
      >
        {status === 'ACTIVE' ? (
          <DecisionDesk currentDay={campaign.currentDay} allowedActions={config.allowedActions} busy={busy} onConfirm={advance} />
        ) : (
          <div className="desk desk-note">
            <h2>{status === 'PAUSED' ? 'This run is on hold' : 'You gave up this run'}</h2>
            <p>{status === 'PAUSED' ? 'Nothing is spent until you carry on.' : `It stopped on day ${campaign.currentDay}. You can start the same campaign again from day 1.`}</p>
            {status === 'PAUSED'
              ? <button type="button" className="btn btn-ink" disabled={busy} onClick={() => void setStatus('resume')}>Carry on</button>
              : <ReplayButton campaignId={campaign.id} className="btn btn-ink" />}
          </div>
        )}
      </RunBoard>
      <AlertDialog
        isOpen={quitting} onOpenChange={setQuitting} title="Give up this run?" actionLabel="Give up" cancelLabel="Keep playing"
        description="It ends here without a report. The days you have run stay in My runs." isActionLoading={busy}
        onAction={async () => { await setStatus('abandon'); setQuitting(false); }}
      />
    </>
  );
}

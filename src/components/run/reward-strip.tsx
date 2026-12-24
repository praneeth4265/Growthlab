'use client';

import { useEffect, useState } from 'react';
import { Art } from '@/components/art/art';
import type { RunReward } from '@/domain/retention/rewards';
import { CountUp } from './count-up';

const points = (n: number) => `+${Math.round(n).toLocaleString('en-IN')} points`;
/** "a junior buyer", but "head of growth" takes no article. */
const title = (rank: string) => (/^head/i.test(rank) ? rank.toLowerCase() : `a ${rank.toLowerCase()}`);

/** What this run earned. It plays once, the first time its report is opened; after that it simply shows. */
export function RewardStrip({ runId, reward, won, calls }: { runId: string; reward: RunReward; won: boolean; calls: { right: number; of: number } }) {
  const { rank, badges, rankUp } = reward;
  const [fresh, setFresh] = useState<boolean | null>(null);
  useEffect(() => {
    const key = `reward-seen-${runId}`;
    let seen = true;
    try { seen = localStorage.getItem(key) !== null; localStorage.setItem(key, '1'); } catch { /* storage off: show it still */ }
    setFresh(f => f ?? !seen); // eslint-disable-line react-hooks/set-state-in-effect -- the browser's storage can only be read after mount
  }, [runId]);
  if (fresh === null) return <section className="reward" aria-hidden="true" />;

  const play = fresh && reward.points > 0;
  return (
    <section className="reward" data-play={play} aria-label="What this run earned">
      <div className="reward-kabu">
        {play && (rankUp || badges.length > 0) && <span aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36 + 12}deg` } as React.CSSProperties} />)}</span>}
        <Art name={won || rankUp ? 'kabu-party' : 'kabu-hello'} sizes="8rem" eager />
      </div>
      <div className="reward-sum">
        <h2>{reward.points === 0 ? 'No new points this time' : <CountUp value={reward.points} from={play ? 0 : undefined} wait={450} show={points} />}</h2>
        {rankUp && <p className="reward-rank">You&apos;re now {title(rank.name)}.</p>}
        {reward.points === 0 && <p>A campaign pays for your best run on it.</p>}
        {badges.length > 0 && <ul>{badges.map(b => <li key={b.id}><small>New badge</small> {b.name}</li>)}</ul>}
      </div>
      <div className="reward-road">
        <div className="earned-bar" style={{ '--v': rank.share, '--from': reward.shareBefore } as React.CSSProperties} aria-hidden="true"><i /></div>
        <p>{reward.total.toLocaleString('en-IN')} points. {rank.next ? <>{rank.toNext.toLocaleString('en-IN')} more to {rank.next.toLowerCase()}.</> : 'The top rank.'}</p>
        {calls.of > 0 && <p className="calls"><b>You called {calls.right} of {calls.of} days.</b></p>}
      </div>
    </section>
  );
}

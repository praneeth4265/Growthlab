'use client';

import { useEffect, useRef } from 'react';
import type { Guess } from '@/domain/retention/calls';

interface Props {
  /** The day about to run. */
  day: number;
  /** The change chosen for it, in plain words. */
  choice: string;
  /** False when the day cannot make or lose money through ads, so there is nothing to guess. */
  ask: boolean;
  onRun: (guess?: Guess) => void;
  onBack: () => void;
}

/** The last step before a day runs. The guess is also the confirmation, so it costs no extra click. */
export function GuessStep({ day, choice, ask, onRun, onBack }: Props) {
  const box = useRef<HTMLDivElement>(null);
  // It opens where the button was: the second click of a double click must not answer for the player.
  const openedAt = useRef(0);
  useEffect(() => { openedAt.current = performance.now(); box.current?.focus(); }, []);
  const back = () => {
    const form = box.current?.closest('form');
    onBack();
    requestAnimationFrame(() => form?.querySelector<HTMLElement>('[type=submit]')?.focus());
  };
  const run = (guess?: Guess) => { if (performance.now() - openedAt.current > 350) onRun(guess); };

  return (
    <div className="guess" ref={box} tabIndex={-1} role="group" aria-labelledby="guess-title" aria-describedby="guess-about" onKeyDown={e => { if (e.key === 'Escape') back(); }}>
      <h3 id="guess-title">{ask ? `Will day ${day} make or lose money?` : `Run day ${day}?`}</h3>
      <p id="guess-about">{choice}. Once day {day} has run, this cannot be changed.</p>
      <div>
        {ask
          ? <><button type="button" className="btn btn-line" onClick={() => run('LOST')}>Lose money</button><button type="button" className="btn btn-line" onClick={() => run('MADE')}>Make money</button></>
          : <button type="button" className="btn btn-ink" onClick={() => run()}>Run day {day}</button>}
      </div>
      <button type="button" className="guess-back" onClick={back}>Go back</button>
    </div>
  );
}

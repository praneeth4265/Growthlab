'use client';

import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useState } from 'react';
import type { Guess } from '@/domain/retention/calls';
import type { DecisionInput, DecisionType } from '@/domain/simulation/types';
import { generateId } from '@/lib/utils';
import { ACTIONS, describeDecision, toDecision } from './decisions';
import { GuessStep } from './guess-step';

interface Props {
  currentDay: number;
  allowedActions: DecisionType[];
  busy: boolean;
  /** Runs with store results ask for a guess; custom campaigns have no profit to guess. */
  hasStore: boolean;
  onConfirm: (decision: DecisionInput, idempotencyKey: string, guess?: Guess) => Promise<void>;
}

/** One change a day. Nothing here says which change is right. */
export function DecisionDesk({ currentDay, allowedActions, busy, hasStore, onConfirm }: Props) {
  const [type, setType] = useState<DecisionType>('DO_NOTHING');
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState(false);
  const next = currentDay + 1;
  const action = ACTIONS.find(a => a.type === type)!;
  const valueFor = (t: DecisionType) => choices[t] ?? ACTIONS.find(a => a.type === t)?.start;
  const decision = toDecision(action, valueFor(type));

  const confirm = async (guess?: Guess) => {
    setAsking(false);
    await onConfirm(decision, `dec-day${currentDay}-${generateId()}`, guess);
    setType('DO_NOTHING');
  };

  return (
    <form className="desk" onSubmit={e => { e.preventDefault(); setAsking(true); }}>
      <fieldset disabled={busy}>
        <legend>Change one thing before day {next}</legend>
        {ACTIONS.filter(a => !a.storeOnly || allowedActions.includes(a.type)).map(a => {
          const on = a.type === type;
          const allowed = allowedActions.includes(a.type);
          const value = valueFor(a.type);
          return (
            <div key={a.type} className="desk-row" data-on={on}>
              <label>
                <input type="radio" name="decision" checked={on} disabled={!allowed} onChange={() => { setType(a.type); setAsking(false); }} />
                <span>{a.title}{!allowed && <small>Not in this campaign</small>}</span>
              </label>
              {on && (
                <div className="desk-more">
                  <p>{a.about}</p>
                  {a.options && (
                    <>
                      <SegmentedControl label={a.ask!} value={value!} layout="fill" size="lg" onChange={v => { setChoices(c => ({ ...c, [a.type]: v })); setAsking(false); }}>
                        {a.options.map(o => <SegmentedControlItem key={o.value} value={o.value} label={o.label} />)}
                      </SegmentedControl>
                      <p>{a.options.find(o => o.value === value)?.effect}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
      {asking
        ? <GuessStep day={next} choice={describeDecision(decision)} ask={hasStore && type !== 'PAUSE'} onRun={g => void confirm(g)} onBack={() => setAsking(false)} />
        : <button type="submit" className="btn btn-ink" disabled={busy}>{busy ? `Running day ${next}…` : `Run day ${next}`}</button>}
    </form>
  );
}

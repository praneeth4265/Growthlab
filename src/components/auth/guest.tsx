'use client';

import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Art } from '@/components/art/art';
import '@/components/habit/habit.css';

/** Starts a guest session. The person has just confirmed on screen that they are 18 or over. */
export async function startAsGuest(): Promise<void> {
  const res = await signIn('guest', { adult: 'yes', redirect: false });
  if (!res || res.error) throw new Error('Could not start a guest session. Please try again in a while, or make an account.');
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Runs once there is a session, to carry on with what was asked for. */
  onReady: () => void | Promise<void>;
  /** Where to come back to after making an account. */
  back: string;
  /** Set when a guest has used both places. */
  full?: string | null;
}

/** Asked only when someone tries to play. Playing first, account later. */
export function GuestDialog({ open, onClose, onReady, back, full }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const go = async () => {
    setBusy(true);
    setError('');
    try {
      await startAsGuest();
      await onReady();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const join = `/sign-up?callbackUrl=${encodeURIComponent(back)}`;
  return (
    <dialog ref={ref} className="ui guest" onClose={onClose} aria-labelledby="guest-title">
      <Art name={full ? 'kabu-party' : 'kabu-hello'} sizes="22rem" />
      <div>
        <h2 id="guest-title">{full ? 'You are ready for the rest' : 'Play now, sign up later'}</h2>
        <p>{full ?? 'As a guest you can run any two campaigns and solve any two cases. A free account opens everything, and what you did as a guest comes with you.'}</p>
        {full
          ? <Link href={join} className="btn btn-ink">Open everything, free</Link>
          : <button type="button" className="btn btn-ink" disabled={busy} onClick={() => void go()}>{busy ? 'One moment…' : 'I am 18 or over, play'}</button>}
        {!full && <Link href={join} className="link">Make a free account</Link>}
        {error && <p role="alert">{error}</p>}
      </div>
      <button type="button" className="guest-close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 20 20" width="20" height="20" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" /></svg>
      </button>
    </dialog>
  );
}

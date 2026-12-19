'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import AuthProvider from '@/components/shared/auth-provider';
import { PublicHeader } from '@/components/shared/public-header';
import { isAdultFromDob } from '@/lib/age';
import { safeCallbackPath } from '@/lib/safe-redirect';

function ConfirmAge() {
  const router = useRouter();
  const { status, update } = useSession();
  const [dob, setDob] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    // Only the yes/no answer is sent. The date of birth stays in this browser.
    const adult = isAdultFromDob(dob, new Date());
    if (adult === null) {
      setError('Enter a valid date of birth.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/account/age', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAdult: adult }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not confirm your age.');
      if (data.deleted) {
        await signOut({ callbackUrl: '/?under18=1' });
        return;
      }
      await update();
      router.push(safeCallbackPath(window.location.search));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (status === 'unauthenticated') {
    return (
      <p className="text-sm text-text-secondary">
        Please <Link href="/sign-in" className="text-brand-400 underline">sign in</Link> first.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="dob" className="block text-sm font-medium text-text-secondary mb-1.5">Date of birth</label>
        <input
          id="dob"
          type="date"
          required
          value={dob}
          onChange={e => setDob(e.target.value)}
          aria-describedby="dob-help"
          className="w-full rounded-xl bg-surface-2 border border-border-subtle px-4 py-3 text-sm text-text-primary focus:border-brand-500 outline-none"
        />
        <p id="dob-help" className="text-xs text-text-tertiary mt-1.5">
          Only &quot;18 or older: yes or no&quot; is sent. If you are under 18, your account is deleted straight away.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button
        type="submit"
        disabled={busy || status !== 'authenticated'}
        className="w-full rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? 'Checking…' : 'Confirm and continue'}
      </button>
    </form>
  );
}

/** Google does not share a person's age, so new Google accounts confirm 18+ once. */
export default function ConfirmAgePage() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-surface-0 text-text-primary">
        <PublicHeader />
        <main className="max-w-md mx-auto px-4 py-12 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold">One quick check</h1>
            <p className="text-sm text-text-secondary mt-2">Asli ROAS Lab is for people aged 18 and over.</p>
          </div>
          <ConfirmAge />
        </main>
      </div>
    </AuthProvider>
  );
}

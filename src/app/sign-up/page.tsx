'use client';

import { getSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useQueryString } from '@/components/auth/use-query-string';
import { AuthPage, Field } from '@/components/auth/auth-page';
import { GoogleButton } from '@/components/auth/google-button';
import { Turnstile, turnstileRequired } from '@/components/auth/turnstile';
import { isAdultFromDob } from '@/lib/age';
import { passwordProblem } from '@/lib/password';
import { safeCallbackPath } from '@/lib/safe-redirect';
import { mirrorServerEvent } from '@/lib/tracking/client';

export default function SignUpPage() {
  const router = useRouter();
  const from = useQueryString();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [guest, setGuest] = useState(false);
  const [token, setToken] = useState('');
  const onToken = useCallback((t: string) => setToken(t), []);

  useEffect(() => {
    void getSession().then(s => setGuest((s?.user as { role?: string } | undefined)?.role === 'GUEST'));
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    // The age is worked out here; the date of birth never leaves the browser.
    const adult = isAdultFromDob(form.dob, new Date());
    if (adult === null) return setError('Enter a valid date of birth.');
    if (!adult) return setError('GrowthLab is for people aged 18 and over, so we cannot make an account for you.');
    const weak = passwordProblem(form.password, form.email);
    if (weak) return setError(weak);
    if (turnstileRequired && !token) return setError('Please complete the security check.');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, email: form.email, password: form.password, isAdult: true, ...(token ? { turnstileToken: token } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not make the account. Please try again.');
      mirrorServerEvent('sign_up', data.eventId, { method: 'credentials' }, Boolean(data.metaEvent));
      const signed = await signIn('credentials', { email: form.email, password: form.password, redirect: false });
      if (signed?.error) throw new Error('Your account is ready, but signing in failed. Please sign in.');
      router.push(safeCallbackPath(window.location.search));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthPage art={guest ? 'kabu-party' : 'nutra-launch'} title={guest ? 'Keep what you started' : 'Open everything, free'}>
      <p>{guest ? 'Your runs, cases, points and streak move into this account.' : 'All 12 campaigns, all 10 cases, and a streak that follows you to any device.'}</p>
      {error && <p role="alert">{error}</p>}
      <GoogleButton />
      <form onSubmit={e => void submit(e)}>
        <Field label="Name" id="name" name="name" autoComplete="name" maxLength={100} required />
        <Field label="Email" id="email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." />
        <Field label="Date of birth" id="dob" name="dob" type="date" autoComplete="bday" required hint="You must be 18 or older. It is checked here only, never sent or stored." />
        <Turnstile onToken={onToken} />
        <button type="submit" className="btn btn-ink" disabled={busy}>{busy ? 'One moment…' : guest ? 'Save my progress' : 'Make my account'}</button>
      </form>
      <p className="auth-small">By making an account you agree to how your data is handled, set out in the <Link href="/privacy">privacy notice</Link>.</p>
      <p>Already have an account? <Link href={`/sign-in${from}`}>Sign in</Link></p>
    </AuthPage>
  );
}

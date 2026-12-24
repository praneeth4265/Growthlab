'use client';

import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQueryString } from '@/components/auth/use-query-string';
import { AuthPage, Field } from '@/components/auth/auth-page';
import { GoogleButton } from '@/components/auth/google-button';
import { startAsGuest } from '@/components/auth/guest';
import { safeCallbackPath } from '@/lib/safe-redirect';

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'guest' | 'account' | null>(null);

  const from = useQueryString();
  const enter = () => { router.push(safeCallbackPath(window.location.search)); router.refresh(); };
  const guest = async () => {
    setBusy('guest');
    setError('');
    try { await startAsGuest(); enter(); } catch (e) { setError((e as Error).message); setBusy(null); }
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy('account');
    setError('');
    const res = await signIn('credentials', { email: form.get('email'), password: form.get('password'), redirect: false }).catch(() => undefined);
    if (res && !res.error) return enter();
    setError(!res ? 'Something went wrong. Please try again.' : res.error === 'TOO_MANY_TRIES' ? 'Too many tries. Please wait 15 minutes, then try again.' : 'That email and password do not match.');
    setBusy(null);
  };

  return (
    <AuthPage art="kabu-hello" title="Good to see you">
      {error && <p role="alert">{error}</p>}
      <div className="auth-guest">
        <p><b>New here?</b> Play first. Any two campaigns and two cases, no sign-up.</p>
        <button type="button" className="btn btn-ink" disabled={busy !== null} onClick={() => void guest()}>{busy === 'guest' ? 'One moment…' : 'I am 18 or over, play as a guest'}</button>
      </div>
      <p className="auth-or">or sign in</p>
      <GoogleButton />
      <form onSubmit={e => void submit(e)}>
        <Field label="Email" id="email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" id="password" name="password" type="password" autoComplete="current-password" required />
        <button type="submit" className="btn btn-line" disabled={busy !== null}>{busy === 'account' ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p>No account yet? <Link href={`/sign-up${from}`}>Make one, free</Link></p>
    </AuthPage>
  );
}

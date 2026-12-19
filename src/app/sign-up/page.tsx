'use client';

import { useCallback, useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TrendingUp, Mail, Lock, User, ArrowRight, AlertCircle } from 'lucide-react';
import { safeCallbackPath } from '@/lib/safe-redirect';
import { isAdultFromDob } from '@/lib/age';
import { mirrorServerEvent } from '@/lib/tracking/client';
import { GoogleButton } from '@/components/auth/google-button';
import { Turnstile, turnstileRequired } from '@/components/auth/turnstile';

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const onToken = useCallback((t: string) => setTurnstileToken(t), []);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // The age is worked out here; the date of birth never leaves the browser.
    const adult = isAdultFromDob(dob, new Date());
    if (adult === null) {
      setError('Enter a valid date of birth.');
      return;
    }
    if (!adult) {
      setError('Asli ROAS Lab is for people aged 18 and over, so we cannot create an account for you.');
      return;
    }
    if (turnstileRequired && !turnstileToken) {
      setError('Please complete the security check.');
      return;
    }
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, isAdult: true, ...(turnstileToken ? { turnstileToken } : {}) }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }
      mirrorServerEvent('sign_up', data.eventId, { method: 'credentials' }, Boolean(data.metaEvent));

      // Auto sign-in after registration
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError('Account created but sign-in failed. Please sign in manually.');
      } else {
        router.push(safeCallbackPath(window.location.search));
        router.refresh();
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-0 flex items-center justify-center px-6 py-12">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-gradient-radial from-accent-500/8 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md animate-fade-in">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-accent-500">
            <TrendingUp className="h-6 w-6 text-white" />
          </div>
          <span className="text-xl font-bold text-text-primary">GrowthLab</span>
        </div>

        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-8">
          <h1 className="text-2xl font-bold text-text-primary text-center mb-2">
            Create your account
          </h1>
          <p className="text-sm text-text-secondary text-center mb-8">
            Start practising paid-social strategy today
          </p>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-danger/10 border border-danger/20 px-4 py-3 mb-6 text-sm text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-5 mb-5">
            <GoogleButton />
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-text-secondary mb-1.5">
                Full name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-tertiary" />
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Your name"
                  className="w-full rounded-xl bg-surface-2 border border-border-subtle pl-10 pr-4 py-3 text-sm text-text-primary placeholder:text-text-tertiary focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-tertiary" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-surface-2 border border-border-subtle pl-10 pr-4 py-3 text-sm text-text-primary placeholder:text-text-tertiary focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-tertiary" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl bg-surface-2 border border-border-subtle pl-10 pr-4 py-3 text-sm text-text-primary placeholder:text-text-tertiary focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dob" className="block text-sm font-medium text-text-secondary mb-1.5">
                Date of birth
              </label>
              <input
                id="dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                required
                aria-describedby="dob-help"
                className="w-full rounded-xl bg-surface-2 border border-border-subtle px-4 py-3 text-sm text-text-primary focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all"
              />
              <p id="dob-help" className="text-xs text-text-tertiary mt-1.5">
                You must be 18 or older. We only check it here: your date of birth is not sent or stored.
              </p>
            </div>

            <Turnstile onToken={onToken} />

            <p className="text-xs text-text-tertiary">
              By creating an account you agree to how we handle your data, set out in the{' '}
              <Link href="/privacy" className="underline hover:text-text-primary">privacy notice</Link>.
            </p>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition-all hover:shadow-brand-500/40 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Create account
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-text-secondary mt-6">
          Already have an account?{' '}
          <Link href="/sign-in" className="text-brand-400 font-semibold hover:text-brand-300 transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

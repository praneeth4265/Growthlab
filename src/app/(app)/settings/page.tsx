'use client';

import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import { CookieSettingsButton } from '@/components/consent/consent-manager';
import { currentConsent } from '@/lib/tracking/client';
import { OrganisationPicker, type PickedOrg } from '@/components/settings/organisation-picker';

interface Account {
  email: string;
  name: string | null;
  role: string;
  consentEmail: boolean;
  consentContact: boolean;
  organisation: { id: string; name: string; kind: string } | null;
  inviteCode: string | null;
  hasPassword: boolean;
  batchName: string | null;
}

export default function SettingsPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState('');
  const [cookies, setCookies] = useState<{ analytics: boolean; ads: boolean } | null>(null);
  const [invite, setInvite] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch('/api/account')
      .then(async res => (res.ok ? (res.json() as Promise<Account>) : Promise.reject(new Error('Could not load your account.'))))
      .then(a => {
        setAccount(a);
        if (a.inviteCode) setInvite(`${window.location.origin}/?ref=${a.inviteCode}`);
      })
      .catch(e => setError((e as Error).message));
    const c = currentConsent();
    setCookies(c ? { analytics: c.analytics, ads: c.ads } : null); // eslint-disable-line react-hooks/set-state-in-effect -- browser-only cookie
  }, []);

  const toggle = async (field: 'consentEmail' | 'consentContact', on: boolean) => {
    if (!account) return;
    setAccount({ ...account, [field]: on });
    const res = await fetch('/api/account', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [field]: on }) });
    if (!res.ok) {
      setAccount({ ...account, [field]: !on });
      setError('Could not save your choice.');
    }
  };

  const createInvite = async () => {
    const res = await fetch('/api/account/invite', { method: 'POST' });
    const data = await res.json();
    if (res.ok) setInvite(`${window.location.origin}/?ref=${data.code}`);
    else setError(data.error || 'Could not create an invite link.');
  };

  const deleteAccount = async () => {
    setDeleting(true);
    const res = await fetch('/api/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: confirmText }) });
    if (res.ok) {
      await signOut({ callbackUrl: '/?deleted=1' });
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error || 'Could not delete your account.');
    setDeleting(false);
  };

  const card = 'rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3';

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-3xl font-bold text-text-primary">Settings and privacy</h1>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <section className={card} aria-labelledby="acc">
        <h2 id="acc" className="text-lg font-bold text-text-primary">Your account</h2>
        {account ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-text-tertiary">Name</dt><dd className="text-text-primary">{account.name ?? '—'}</dd>
            <dt className="text-text-tertiary">Email</dt><dd className="text-text-primary break-all">{account.email}</dd>
            <dt className="text-text-tertiary">Sign-in</dt><dd className="text-text-primary">{account.hasPassword ? 'Email and password' : 'Google'}</dd>
            <dt className="text-text-tertiary">Batch</dt><dd className="text-text-primary">{account.batchName ?? 'None'}</dd>
          </dl>
        ) : <p className="text-sm text-text-tertiary">Loading…</p>}
      </section>

      <section className={card} aria-labelledby="ck">
        <h2 id="ck" className="text-lg font-bold text-text-primary">Cookies on this device</h2>
        <p className="text-sm text-text-secondary">
          Analytics: <strong className="text-text-primary">{cookies?.analytics ? 'on' : 'off'}</strong> ·
          Ads measurement: <strong className="text-text-primary">{cookies?.ads ? 'on' : 'off'}</strong>
        </p>
        <CookieSettingsButton className="rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:border-brand-500/50" />
      </section>

      <section className={card} aria-labelledby="em">
        <h2 id="em" className="text-lg font-bold text-text-primary">Weekly case email</h2>
        <label className="flex items-start gap-3 text-sm text-text-secondary">
          <input type="checkbox" className="mt-1" checked={account?.consentEmail ?? false} disabled={!account} onChange={e => void toggle('consentEmail', e.target.checked)} />
          <span>Send me the case of the week, once a week. Unsubscribe any time from the email or here.</span>
        </label>
      </section>

      <section className={card} aria-labelledby="org">
        <h2 id="org" className="text-lg font-bold text-text-primary">Where you study or work (optional)</h2>
        <p className="text-sm text-text-secondary">Helps us see which colleges and companies use the simulator. Only the organisation is looked up, never you.</p>
        {account && <OrganisationPicker current={account.organisation} onSaved={(org: PickedOrg | null) => setAccount({ ...account, organisation: org })} />}
      </section>

      <section className={card} aria-labelledby="contact">
        <h2 id="contact" className="text-lg font-bold text-text-primary">Can we contact you?</h2>
        <label className="flex items-start gap-3 text-sm text-text-secondary">
          <input type="checkbox" className="mt-1" checked={account?.consentContact ?? false} disabled={!account} onChange={e => void toggle('consentContact', e.target.checked)} />
          <span>Yes, the maker may email me about feedback or bringing the simulator to my college or team. My name, email, organisation and a usage summary are kept in a CRM (HubSpot) for this. Turn off any time; we then delete the contact there.</span>
        </label>
      </section>

      <section className={card} aria-labelledby="inv">
        <h2 id="inv" className="text-lg font-bold text-text-primary">Invite a friend</h2>
        <p className="text-sm text-text-secondary">Share your link. We only count how many people it brings in; we never show who.</p>
        {invite ? (
          <input readOnly value={invite} aria-label="Your invite link" onFocus={e => e.target.select()}
            className="w-full rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm text-text-primary font-mono" />
        ) : (
          <button type="button" onClick={() => void createInvite()} className="rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:border-brand-500/50">
            Create my invite link
          </button>
        )}
      </section>

      <section className="rounded-2xl border border-danger/30 bg-danger/5 p-6 space-y-3" aria-labelledby="del">
        <h2 id="del" className="text-lg font-bold text-danger">Delete your account</h2>
        <p className="text-sm text-text-secondary">
          This permanently deletes your account, runs, case attempts and any batches you created. It cannot be undone.
          Usage counts stay, without anything that points to you. See the <Link href="/privacy" className="underline">privacy notice</Link>.
        </p>
        <label htmlFor="confirm-delete" className="block text-sm text-text-secondary">Type DELETE to confirm</label>
        <div className="flex flex-wrap gap-3">
          <input id="confirm-delete" value={confirmText} onChange={e => setConfirmText(e.target.value)} autoComplete="off"
            className="rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm text-text-primary" />
          <button type="button" disabled={confirmText !== 'DELETE' || deleting} onClick={() => void deleteAccount()}
            className="rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
            {deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>
      </section>
    </div>
  );
}

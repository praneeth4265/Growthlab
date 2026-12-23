'use client';

import '@astryxdesign/core/astryx.css';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import AuthProvider from '@/components/shared/auth-provider';
import { CookieSettingsButton } from '@/components/consent/consent-manager';

const MAIN = [
  { href: '/scenarios', label: 'Campaigns' },
  { href: '/campaigns', label: 'My runs' },
  { href: '/cases', label: 'Cases' },
  { href: '/dashboard', label: 'Progress' },
];
const MORE = [
  { href: '/break-even', label: 'Break-even planner' },
  { href: '/batches', label: 'Batches' },
  { href: '/help/kpis', label: 'What the numbers mean' },
  { href: '/settings', label: 'Settings and privacy' },
];
const ADMIN = [
  { href: '/admin/metrics', label: 'Launch metrics' },
  { href: '/admin/scenarios', label: 'Manage scenarios' },
];

/** Screens that paint edge to edge and set their own spacing. */
const FULL_BLEED = [/^\/scenarios$/, /^\/campaigns\/(?!new$)[^/]+(\/(briefing|report))?$/, /^\/cases\/[^/]+$/, /^\/dashboard$/];

/** Forms and reading pages share one plain layout. */
const DOC = /^\/(settings|batches|help|admin|campaigns\/new)/;

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);
  const { data: session } = useSession();
  const user = session?.user as { name?: string | null; role?: string; isAdult?: boolean } | undefined;
  const needsAge = Boolean(user) && user?.isAdult !== true;

  const guest = user?.role === 'GUEST';
  const [habit, setHabit] = useState<{ streak: number; today: boolean; points: number } | null>(null);
  // The streak and points sit in the bar, and refresh as people move about.
  useEffect(() => {
    if (!user || needsAge) return;
    let stop = false;
    fetch('/api/progress').then(r => (r.ok ? r.json() : null)).then(p => { if (p && !stop) setHabit({ streak: p.streak.days, today: p.streak.activeToday, points: p.points }); }).catch(() => undefined);
    return () => { stop = true; };
  }, [Boolean(user), needsAge, pathname]); // eslint-disable-line react-hooks/exhaustive-deps -- the session object changes identity on every render

  // New Google accounts confirm they are 18+ before using the app.
  useEffect(() => {
    if (needsAge) router.replace(`/confirm-age?callbackUrl=${encodeURIComponent(pathname)}`);
  }, [needsAge, pathname, router]);

  // The menu closes on navigation, on Escape and on a click elsewhere.
  useEffect(() => {
    const close = () => menu.current?.removeAttribute('open');
    close();
    const click = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', click); document.removeEventListener('keydown', key); };
  }, [pathname]);

  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? 'page' as const : undefined);

  return (
    <div className="ui frame">
      <header className="bar">
        <div>
          <Link href="/" className="wordmark">GrowthLab</Link>
          <nav aria-label="Main">
            {MAIN.map(i => <Link key={i.href} href={i.href} aria-current={current(i.href)}>{i.label}</Link>)}
          </nav>
          <div className="bar-end">
            {habit && (
              <Link href="/dashboard" className="habit" data-on={habit.today} aria-label={`${habit.streak} day streak, ${habit.points} points`}>
                <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4c4 12 18 18 18 34a18 18 0 0 1-36 0c0-8 5-12 8-18 2 6 5 7 7 8 1-8 0-16 3-24z" /></svg>
                <b>{habit.streak}</b><span>{habit.points.toLocaleString('en-IN')} points</span>
              </Link>
            )}
            {guest && <Link href={`/sign-up?callbackUrl=${encodeURIComponent(pathname)}`} className="btn btn-ink bar-go">Save my progress</Link>}
          <details ref={menu}>
            <summary>{user?.name?.split(' ')[0] ?? (guest ? 'Guest' : 'Menu')}</summary>
            <div className="menu">
              {MAIN.map(i => <Link key={i.href} href={i.href} className="only-small">{i.label}</Link>)}
              {MORE.map(i => <Link key={i.href} href={i.href}>{i.label}</Link>)}
              {user?.role === 'ADMIN' && <><hr />{ADMIN.map(i => <Link key={i.href} href={i.href}>{i.label}</Link>)}</>}
              <hr />
              {guest && <Link href={`/sign-up?callbackUrl=${encodeURIComponent(pathname)}`} className="only-small">Save my progress</Link>}
              {user
                ? <button type="button" onClick={() => { if (!guest || window.confirm('You are playing as a guest. Leaving now loses your runs. Leave anyway?')) void signOut({ callbackUrl: '/' }); }}>{guest ? 'Leave' : 'Sign out'}</button>
                : <Link href={`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`}>Sign in</Link>}
            </div>
          </details>
          </div>
        </div>
      </header>
      <main className={FULL_BLEED.some(r => r.test(pathname)) ? undefined : DOC.test(pathname) ? 'doc' : 'padded'}>{needsAge ? null : children}</main>
      <footer className="frame-foot">
        <span>Training simulation. Results are educational, not forecasts.</span>
        <Link href="/methodology">Sources</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/about">About</Link>
        <CookieSettingsButton />
      </footer>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Frame>{children}</Frame>
    </AuthProvider>
  );
}

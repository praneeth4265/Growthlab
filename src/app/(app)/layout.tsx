'use client';

import '@astryxdesign/core/astryx.css';
import { useEffect, useRef } from 'react';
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
const FULL_BLEED = [/^\/scenarios$/, /^\/campaigns\/(?!new$)[^/]+(\/(briefing|report))?$/, /^\/cases\/[^/]+$/];

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);
  const { data: session } = useSession();
  const user = session?.user as { name?: string | null; role?: string; isAdult?: boolean } | undefined;
  const needsAge = Boolean(user) && user?.isAdult !== true;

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
          <details ref={menu}>
            <summary>{user?.name?.split(' ')[0] ?? 'Menu'}</summary>
            <div className="menu">
              {MAIN.map(i => <Link key={i.href} href={i.href} className="only-small">{i.label}</Link>)}
              {MORE.map(i => <Link key={i.href} href={i.href}>{i.label}</Link>)}
              {user?.role === 'ADMIN' && <><hr />{ADMIN.map(i => <Link key={i.href} href={i.href}>{i.label}</Link>)}</>}
              <hr />
              {user
                ? <button type="button" onClick={() => signOut({ callbackUrl: '/' })}>Sign out</button>
                : <Link href={`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`}>Sign in</Link>}
            </div>
          </details>
        </div>
      </header>
      <main className={FULL_BLEED.some(r => r.test(pathname)) ? undefined : 'padded'}>{needsAge ? null : children}</main>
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

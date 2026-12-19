'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import {
  ANON_ID_COOKIE, CONSENT_COOKIE, CONSENT_MAX_AGE, CONSENT_VERSION, parseConsent, readCookie, serializeConsent, type Consent,
} from '@/lib/consent';

export const OPEN_CONSENT_EVENT = 'alr:open-consent';

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

function setCookie(name: string, value: string, maxAge: number) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
}

function gtag(...args: unknown[]) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(args);
}

function consentModeUpdate(c: Consent) {
  const v = (on: boolean) => (on ? 'granted' : 'denied');
  gtag('consent', 'update', {
    analytics_storage: v(c.analytics),
    ad_storage: v(c.ads),
    ad_user_data: v(c.ads),
    ad_personalization: 'denied', // never used for personalised ads
  });
}

/** Google Tag Manager in "basic" consent mode: not loaded at all until analytics is allowed. */
function loadGtm(c: Consent) {
  if (!GTM_ID || document.getElementById('gtm-script')) return;
  gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  consentModeUpdate(c);
  window.dataLayer!.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.id = 'gtm-script';
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`;
  document.head.appendChild(s);
}

/** Meta Pixel, only after ads consent (adults only). */
function loadPixel() {
  if (!PIXEL_ID || window.fbq) return;
  const queue: unknown[][] = [];
  const fbq = ((...args: unknown[]) => {
    const self = fbq as unknown as { callMethod?: (...a: unknown[]) => void };
    if (self.callMethod) self.callMethod(...args);
    else queue.push(args);
  }) as Window['fbq'] & { queue: unknown[][]; loaded: boolean; version: string; push: unknown };
  fbq.queue = queue;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.push = fbq;
  window.fbq = fbq;
  (window as unknown as { _fbq: unknown })._fbq = fbq;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(s);
  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
}

/**
 * Cookie banner and choices. Necessary cookies are always on; analytics and
 * ads measurement stay off until turned on, and can be turned off from
 * "Cookie settings" at any time.
 */
export function ConsentManager() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [panel, setPanel] = useState<'closed' | 'banner' | 'choices'>('closed');
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  const [adult, setAdult] = useState(false);

  // Read the saved choice once, after hydration (cookies are not available on the server render).
  useEffect(() => {
    const saved = parseConsent(readCookie(document.cookie, CONSENT_COOKIE));
    /* eslint-disable react-hooks/set-state-in-effect -- reading a browser-only value after mount */
    setConsent(saved);
    setAnalytics(saved?.analytics ?? false);
    setAds(saved?.ads ?? false);
    setAdult(saved?.ads ?? false);
    setPanel(saved ? 'closed' : 'banner');
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    const open = () => setPanel('choices');
    window.addEventListener(OPEN_CONSENT_EVENT, open);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, open);
  }, []);

  // Load tags that are allowed.
  useEffect(() => {
    if (!consent) return;
    if (consent.analytics) loadGtm(consent);
    if (consent.ads) loadPixel();
  }, [consent]);

  // Pixel page views on client-side navigation (the first one is sent on load).
  const [lastPath, setLastPath] = useState(pathname);
  useEffect(() => {
    if (pathname === lastPath) return;
    setLastPath(pathname); // eslint-disable-line react-hooks/set-state-in-effect -- track the previous path
    if (consent?.ads && window.fbq) window.fbq('track', 'PageView');
  }, [pathname, lastPath, consent]);

  const save = useCallback((next: { analytics: boolean; ads: boolean }) => {
    const previous = consent;
    const c: Consent = { version: CONSENT_VERSION, analytics: next.analytics, ads: next.ads, at: new Date().toISOString() };
    setCookie(CONSENT_COOKIE, serializeConsent(c), CONSENT_MAX_AGE);
    if (c.analytics || c.ads) {
      if (!readCookie(document.cookie, ANON_ID_COOKIE)) setCookie(ANON_ID_COOKIE, crypto.randomUUID(), CONSENT_MAX_AGE);
    } else {
      setCookie(ANON_ID_COOKIE, '', 0);
    }
    void fetch('/api/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analytics: c.analytics, ads: c.ads }),
    }).catch(() => undefined);

    // Withdrawing consent: tell Google, then reload so no tags stay in memory.
    const withdrew = (previous?.analytics && !c.analytics) || (previous?.ads && !c.ads);
    if (withdrew) {
      if (window.dataLayer) consentModeUpdate(c);
      window.location.reload();
      return;
    }
    setConsent(c);
    setPanel('closed');
  }, [consent]);

  if (!loaded) return null;

  return (
    <>
      {consent?.analytics && <Analytics />}
      {panel !== 'closed' && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="consent-title"
          className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4"
        >
          <div className="mx-auto max-w-3xl rounded-2xl border border-border-subtle bg-surface-1 p-4 sm:p-5 shadow-2xl space-y-3 text-sm">
            <h2 id="consent-title" className="font-bold text-text-primary">Cookie choices</h2>
            <p className="text-text-secondary">
              Necessary cookies keep you signed in and the site secure. With your permission we also use
              analytics (to see which pages help) and ads measurement (to see whether our ads bring people here).
              Both stay off unless you turn them on. <Link href="/privacy" className="underline hover:text-text-primary">Privacy notice</Link>
            </p>

            {panel === 'choices' && (
              <fieldset className="space-y-3 rounded-xl bg-surface-2 p-3">
                <legend className="sr-only">Optional cookies</legend>
                <label className="flex items-start gap-3">
                  <input type="checkbox" checked disabled className="mt-1" />
                  <span><span className="font-semibold text-text-primary">Necessary</span> <span className="text-text-tertiary">(always on)</span><br />
                    <span className="text-text-tertiary text-xs">Sign-in, security checks and remembering this choice.</span></span>
                </label>
                <label className="flex items-start gap-3">
                  <input type="checkbox" checked={analytics} onChange={e => setAnalytics(e.target.checked)} className="mt-1" />
                  <span><span className="font-semibold text-text-primary">Analytics</span><br />
                    <span className="text-text-tertiary text-xs">Google Analytics (through Google Tag Manager) and Vercel Analytics: which pages and features people use.</span></span>
                </label>
                <label className="flex items-start gap-3">
                  <input type="checkbox" checked={adult} onChange={e => { setAdult(e.target.checked); if (!e.target.checked) setAds(false); }} className="mt-1" />
                  <span className="text-text-primary">I am 18 or older</span>
                </label>
                <label className={`flex items-start gap-3 ${adult ? '' : 'opacity-50'}`}>
                  <input type="checkbox" checked={ads} disabled={!adult} onChange={e => setAds(e.target.checked)} className="mt-1" />
                  <span><span className="font-semibold text-text-primary">Ads measurement</span> <span className="text-text-tertiary">(18+ only)</span><br />
                    <span className="text-text-tertiary text-xs">Meta Pixel and Conversions API: tells Meta when someone who saw our ad finished the demo or signed up. No scores, money values or answers are shared.</span></span>
                </label>
              </fieldset>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => save({ analytics: false, ads: false })}
                className="rounded-xl border border-border-subtle bg-surface-2 px-4 py-2 font-semibold text-text-primary hover:border-brand-500/50">
                Reject optional
              </button>
              {panel === 'banner' ? (
                <>
                  <button type="button" onClick={() => setPanel('choices')}
                    className="rounded-xl border border-border-subtle bg-surface-2 px-4 py-2 font-semibold text-text-primary hover:border-brand-500/50">
                    Choose
                  </button>
                  <button type="button" onClick={() => save({ analytics: true, ads: false })}
                    className="rounded-xl border border-border-subtle bg-surface-2 px-4 py-2 font-semibold text-text-primary hover:border-brand-500/50">
                    Allow analytics
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => save({ analytics, ads: adult && ads })}
                  className="rounded-xl border border-border-subtle bg-surface-2 px-4 py-2 font-semibold text-text-primary hover:border-brand-500/50">
                  Save choices
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Reopens the cookie choices; put it in footers and the settings page. */
export function CookieSettingsButton({ className = '' }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))} className={className || 'hover:text-text-primary underline-offset-2 hover:underline'}>
      Cookie settings
    </button>
  );
}

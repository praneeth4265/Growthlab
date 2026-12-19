'use client';

import { useEffect, useState } from 'react';
import { getProviders, signIn } from 'next-auth/react';
import { safeCallbackPath } from '@/lib/safe-redirect';

/**
 * "Continue with Google", shown only when Google sign-in is configured.
 * Text only: no third-party logos in the product chrome.
 */
export function GoogleButton() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProviders()
      .then(p => { if (!cancelled) setEnabled(Boolean(p?.google)); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  if (!enabled) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => void signIn('google', { callbackUrl: safeCallbackPath(window.location.search) })}
        className="w-full rounded-xl border border-border-subtle bg-surface-2 px-6 py-3 text-sm font-semibold text-text-primary hover:border-brand-500/50 transition-all"
      >
        Continue with Google
      </button>
      <div className="flex items-center gap-3 text-xs text-text-tertiary" aria-hidden="true">
        <span className="h-px flex-1 bg-border-subtle" />or<span className="h-px flex-1 bg-border-subtle" />
      </div>
    </>
  );
}

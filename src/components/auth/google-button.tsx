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
        className="btn btn-line"
      >
        Continue with Google
      </button>
      <p className="auth-or">or with email</p>
    </>
  );
}

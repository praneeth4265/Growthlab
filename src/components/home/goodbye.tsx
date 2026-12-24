'use client';

import { useQueryString } from '@/components/auth/use-query-string';

/** What just happened, for people sent here after leaving. */
export function Goodbye() {
  const q = useQueryString();
  const text = q.includes('deleted=1') ? 'Your account and everything in it has been deleted.'
    : q.includes('under18=1') ? 'GrowthLab is for people aged 18 and over, so we have not kept an account for you.' : null;
  return text && <p role="status" className="goodbye">{text}</p>;
}

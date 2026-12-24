'use client';

import { getSession } from 'next-auth/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/** "Sign up free" for visitors; a way back in for people who already have a session. */
export function HeaderAction() {
  const [inside, setInside] = useState(false);
  useEffect(() => { void getSession().then(s => setInside(Boolean(s?.user))).catch(() => undefined); }, []);
  return inside
    ? <Link href="/dashboard" className="btn btn-ink bar-go">My progress</Link>
    : <Link href="/sign-up" className="btn btn-ink bar-go">Sign up free</Link>;
}

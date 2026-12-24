'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { DeadEnd } from '@/components/shared/dead-end';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="ui frame">
    <DeadEnd title="Something broke on our side" actions={<><button type="button" className="btn btn-ink" onClick={() => retry()}>Try again</button><Link href="/" className="btn btn-line">Home</Link></>}>
      Your runs are saved after every day, so nothing you finished is lost.
    </DeadEnd>
    </main>
  );
}

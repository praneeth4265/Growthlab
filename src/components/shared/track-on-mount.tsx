'use client';

import { useEffect } from 'react';
import { track } from '@/lib/tracking/client';
import type { ClientEventName } from '@/lib/tracking/events';

/** Report one browser event when a page opens (only with consent). */
export function TrackOnMount({ name, params }: { name: ClientEventName; params?: Record<string, string | number | boolean> }) {
  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    track(name, JSON.parse(key));
  }, [name, key]);
  return null;
}

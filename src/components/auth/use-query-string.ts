'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** The page's own "?…", so switching between sign-in and sign-up keeps where the person was going. */
export const useQueryString = () => useSyncExternalStore(never, () => window.location.search, () => '');

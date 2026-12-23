'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    cb => { const m = window.matchMedia(QUERY); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

function hasWebgl(): boolean {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

/** The page font once it can be drawn on a carton, or `unsupported` where 3D cannot run. */
export function useSceneReady(): { font: string | null; unsupported: boolean } {
  const [state, setState] = useState<{ font: string | null; unsupported: boolean }>({ font: null, unsupported: false });
  useEffect(() => {
    let stop = false;
    const font = getComputedStyle(document.body).getPropertyValue('--font-anek').trim() || 'sans-serif';
    const ready = hasWebgl() ? document.fonts.load(`700 40px ${font}`).catch(() => []).then(() => ({ font, unsupported: false })) : Promise.resolve({ font: null, unsupported: true });
    void ready.then(s => { if (!stop) setState(s); });
    return () => { stop = true; };
  }, []);
  return state;
}

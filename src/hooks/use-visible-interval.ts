import { useEffect, useRef } from 'react';

/**
 * Runs `callback` every `intervalMs` while `enabled` and the document is visible.
 * Catches up when Realtime is misconfigured, RLS blocks WAL delivery, or the socket drops.
 */
export function useVisibleInterval(callback: () => void, intervalMs: number, enabled: boolean) {
  const ref = useRef(callback);
  ref.current = callback;

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      ref.current();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs]);
}

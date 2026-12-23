import { useEffect, useReducer } from 'react';
import { serverNow } from '../server-clock.js';

// The server's time, re-rendering when the next of `times` has come.
export function useServerTime(times) {
  const [n, again] = useReducer((x) => x + 1, 0);
  const now = serverNow();
  const next = Math.min(...times.filter((t) => t > now));
  useEffect(() => {
    if (!Number.isFinite(next)) return undefined;
    // A timer can fire a hair early, so every wake-up looks for the next one.
    const t = setTimeout(again, Math.max(1, next - serverNow()));
    return () => clearTimeout(t);
  }, [next, n]);
  return now;
}

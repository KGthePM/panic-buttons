import { useEffect, useRef, useState } from 'react';

// Server-clock offset + a ticking "now" for countdowns.
export function useClock(timer) {
  const [now, setNow] = useState(Date.now());
  const offsetRef = useRef(0);
  // The server sends no duration, so remember the full length the first time
  // we see each deadline (a new endsAt, e.g. after +30s, starts a new bar).
  const durRef = useRef({ endsAt: null, ms: null });

  useEffect(() => {
    if (timer?.serverNow) offsetRef.current = timer.serverNow - Date.now();
  }, [timer?.serverNow]);

  if (timer?.endsAt && durRef.current.endsAt !== timer.endsAt && !timer.paused && timer.serverNow) {
    // Resuming from a pause moves the deadline but keeps the original length.
    const ms = durRef.current.wasPaused && durRef.current.ms ? durRef.current.ms : Math.max(1, timer.endsAt - timer.serverNow);
    durRef.current = { endsAt: timer.endsAt, ms };
  }
  durRef.current.wasPaused = !!timer?.paused;
  const durationMs = timer?.durationMs ?? durRef.current.ms;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  if (!timer?.endsAt) return { secondsLeft: null, progress: null };
  if (timer.paused) {
    const s = Math.ceil((timer.remainingMs ?? 0) / 1000);
    return { secondsLeft: s, progress: durationMs ? (timer.remainingMs ?? 0) / durationMs : null, paused: true };
  }
  const remaining = Math.max(0, timer.endsAt - (now + offsetRef.current));
  return {
    secondsLeft: Math.ceil(remaining / 1000),
    progress: durationMs ? remaining / durationMs : null,
    paused: false,
  };
}

export function fmtSeconds(s) {
  if (s === null || s === undefined) return '';
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}:${String(sec).padStart(2, '0')}` : `${sec}`;
}

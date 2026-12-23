// The whole screen is the button.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { makeFinger } from '../finger.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { BEAT, GRACE } from './move-state.js';

// These keep their own touches. The host's crown too: it opens with a hold,
// and nobody should run while they reach for Pause.
const NOT_RUN = '.sheet-back, .bar, .remote, .dm-tools';
const isRun = (e) => !e.target.closest?.(NOT_RUN);

export function useFinger({ able, paused, caughtIn, guard }) {
  const [view, setView] = useState({ running: false, spent: false });
  const ref = useRef(null);
  ref.current ??= makeFinger({
    now: serverNow,
    onChange: setView,
    // Never queue touches for later: old news could only confuse the server.
    send: (what, at) => { if (socket.connected) socket.emit(`player:${what}`, { at }); },
  });
  const finger = ref.current;
  const connected = useGame((s) => s.connected);
  const stops = useGame((s) => s.move.stops);

  useFingerEvents(finger, isRun, BEAT);

  // Before `able`, so a finger that must come up first never starts a run.
  useEffect(() => { if (caughtIn != null) finger.stop(); }, [caughtIn]);
  useEffect(() => { if (stops) finger.stop(); }, [stops]);
  useEffect(() => { if (paused || !connected) finger.stop(); }, [paused, connected]);
  useEffect(() => finger.able(able), [able]);

  // Still down when it looks: say so at once, so nobody waits for "Caught".
  useEffect(() => {
    if (guard?.kind !== 'turn') return undefined;
    const t = setTimeout(() => finger.beat(), Math.max(0, guard.face + GRACE + 5 - serverNow()));
    return () => clearTimeout(t);
  }, [guard?.n]);
  return view;
}

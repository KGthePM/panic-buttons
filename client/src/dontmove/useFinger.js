// The whole screen is the button. Listens on the window, so sliding off
// something, or two hands on the phone, never breaks a run.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { makeFinger } from './finger.js';
import { BEAT, GRACE } from './move-state.js';

// These keep their own touches. The host's crown too: it opens with a hold,
// and nobody should run while they reach for Pause.
const NOT_RUN = '.sheet-back, .bar, .remote';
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

  useEffect(() => {
    // When it was touched. A busy phone hears of it late.
    const when = (e) => serverNow() - Math.min(200, Math.max(0, performance.now() - e.timeStamp));
    const down = (e) => { if (isRun(e) && !e.button) finger.down(e.pointerId, when(e)); };
    const up = (e) => finger.up(e.pointerId, when(e));
    const gone = () => finger.clear();
    const hidden = () => { if (document.hidden) finger.clear(); };
    // Long presses must not select, magnify, open a menu or swipe back.
    const block = (e) => { if (isRun(e) && e.cancelable) e.preventDefault(); };
    const beat = setInterval(() => finger.beat(), BEAT);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', gone);
    window.addEventListener('pagehide', gone);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('contextmenu', block);
    window.addEventListener('touchstart', block, { passive: false });
    return () => {
      clearInterval(beat);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', gone);
      window.removeEventListener('pagehide', gone);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('contextmenu', block);
      window.removeEventListener('touchstart', block);
      finger.clear();
    };
  }, []);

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

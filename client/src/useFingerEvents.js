// Feeds a finger (finger.js) from the screen. Listens on the window, so sliding
// off something, or two hands on the phone, never breaks a hold.
import { useEffect } from 'react';
import { serverNow } from './server-clock.js';

// mine(event): is this touch for the finger? The first one given is kept.
export function useFingerEvents(finger, mine, beatMs) {
  useEffect(() => {
    // When it was touched. A busy phone hears of it late.
    const when = (e) => serverNow() - Math.min(200, Math.max(0, performance.now() - e.timeStamp));
    const down = (e) => { if (mine(e) && !e.button) finger.down(e.pointerId, when(e)); };
    const up = (e) => finger.up(e.pointerId, when(e));
    const gone = () => finger.clear();
    const hidden = () => { if (document.hidden) finger.clear(); };
    // Long presses must not select, magnify, open a menu or swipe back.
    const block = (e) => { if (mine(e) && e.cancelable) e.preventDefault(); };
    const beat = setInterval(() => finger.beat(), beatMs);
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
}

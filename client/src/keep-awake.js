// Keep the phone's screen on. Shared helper: any mode can call
// useKeepAwake(on) after the player has tapped the page once.
//
// The Screen Wake Lock API only exists on HTTPS pages, and phones join over
// plain http on the home network, so real phones get the fallback: a tiny
// silent video that never ends. A playing video keeps the screen on in both
// engines, with conditions (read from their source, Dec 2026):
//  - iPhone (WebKit, HTMLMediaElement::shouldDisableSleep): it needs a video AND
//    an audio track, not muted, and no `loop` attribute. So it is rewound by
//    hand before it ends.
//  - Android (Chromium, VideoWakeLock): playing on a visible page, with audio
//    that isn't muted or a picture that fills enough of the screen.
// Neither is a promise (Low Power Mode can still dim it), so screens that use
// this also show a "keep your screen on" tip.
import { useEffect } from 'react';

let wanted = false;
let lock = null;
let video = null;

function makeVideo() {
  const v = document.createElement('video');
  v.src = '/audio/keep-awake.mp4';
  v.setAttribute('playsinline', '');
  v.setAttribute('title', "Panic Buttons");
  v.setAttribute('aria-hidden', 'true');
  v.tabIndex = -1;
  v.disableRemotePlayback = true;
  v.preload = 'auto';
  v.className = 'keep-awake';
  v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - 4) v.currentTime = 0.1; });
  v.addEventListener('ended', () => { v.currentTime = 0.1; if (wanted) playVideo(); });
  document.body.appendChild(v);
  return v;
}
function playVideo() {
  video ??= makeVideo();
  if (video.paused) video.play().catch(() => {}); // refused: the next tap retries
}

async function hold() {
  if (!wanted || document.visibilityState !== 'visible') return;
  if (navigator.wakeLock) {
    if (lock && !lock.released) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      if (!wanted) release();
      return;
    } catch { /* low battery or blocked: use the video */ }
  }
  if (wanted) playVideo();
}
function release() {
  lock?.release().catch(() => {});
  lock = null;
  video?.pause();
}

// Call from a tap: iPhones only let the video start inside one.
export function keepAwake() {
  if (!wanted) {
    wanted = true;
    // Both get dropped when the phone locks or shows another app.
    document.addEventListener('visibilitychange', hold);
    window.addEventListener('click', hold, true);
  }
  hold();
}
export function letSleep() {
  wanted = false;
  document.removeEventListener('visibilitychange', hold);
  window.removeEventListener('click', hold, true);
  release();
}

export function useKeepAwake(on) {
  useEffect(() => {
    if (!on) return undefined;
    keepAwake();
    return letSleep;
  }, [on]);
}

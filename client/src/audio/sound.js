// Shared Web Audio helper for sound effects, on phones and the TV. Any mode can
// use it: call unlockSound() from a tap, then build sounds on playable().
//
// Browsers keep a page silent until the player taps it once, and forget that on
// every reload. iPhones also cut the sound off after a call or a locked screen;
// the next tap anywhere brings it back.

let ctx = null;
let master = null;
let knob = null; // the TV's volume, behind the limiter
let volume = 1;
const waiting = new Set();

const resume = () => {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
};

// Call from inside a tap, click or key press.
export function unlockSound() {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return Promise.resolve(false);
  if (!ctx) {
    // iPhone: play like a video does, so the silent switch doesn't mute the game.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
    ctx = new AC();
    // Everything goes through a limiter: a boom over the crackle must not clip.
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -10;
    master.ratio.value = 12;
    knob = ctx.createGain();
    knob.gain.value = volume;
    master.connect(knob).connect(ctx.destination);
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, resume, true);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && resume());
    for (const fn of waiting) fn(ctx, master);
    waiting.clear();
  }
  return ctx.resume().then(() => ctx.state === 'running', () => false);
}

// How loud everything is, 0 to 1. Only the TV has a knob; phones have their own.
export function setLoudness(v) {
  volume = v;
  knob?.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
}

// For screens with no "Tap to arm" (the TV): unlock at once if the page has
// been clicked already, otherwise on the first click or key. The downloaded app
// (desktop/) needs no click at all.
export function unlockSoundOnGesture() {
  if (ctx) return;
  if (window.panicApp || navigator.userActivation?.hasBeenActive) { unlockSound(); return; }
  const evs = ['pointerup', 'click', 'keydown'];
  const go = () => {
    for (const ev of evs) window.removeEventListener(ev, go, true);
    unlockSound();
  };
  for (const ev of evs) window.addEventListener(ev, go, true);
}

// { ctx, out } when a one-shot sound can be heard right now, else null. Never
// schedule one-shots on a stopped context: they'd all fire at once later.
export const soundOn = () => ctx?.state === 'running';

export function playable() {
  return ctx?.state === 'running' ? { ctx, out: master } : null;
}

// For loops: runs fn(ctx, out) now, or as soon as sound is unlocked. Returns a cancel.
export function whenSound(fn) {
  if (ctx) { fn(ctx, master); return () => {}; }
  waiting.add(fn);
  return () => waiting.delete(fn);
}

// Buzz the phone where the browser allows it (Android; iPhones never do).
export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* blocked */ }
}

// Don't Move's sounds, all synthesized (no files). The street is silent on
// purpose: only feet, and then the siren.
import { useEffect } from 'react';
import { playable } from '../audio/sound.js';
import { tone, hiss } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

const playStep = (left) => with_((c, o, v) => {
  tone(c, o, 'sine', left ? 175 : 150, 70, 0.07, 0.5 * v);
  hiss(c, o, 'bandpass', left ? 1500 : 1250, 500, 0.05, 0.4 * v);
});
// Feet, quicker the longer you hold.
export function useFootsteps(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    const since = Date.now();
    let left = true;
    let t;
    const step = () => {
      playStep(left)(vol);
      left = !left;
      t = setTimeout(step, 330 - 170 * Math.min(1, (Date.now() - since) / 1500));
    };
    step();
    return () => clearTimeout(t);
  }, [on, vol]);
}
// The warning: a rising wail that lasts as long as the turn does.
export function playAlarm(vol, ms) {
  const s = Math.max(0.3, ms / 1000);
  with_((c, o, v) => {
    tone(c, o, 'sawtooth', 420, 1350, s, 0.34 * v);
    tone(c, o, 'square', 424, 1362, s, 0.12 * v);
  })(vol);
  for (let t = 0; t < ms - 60; t += 150) setTimeout(() => with_((c, o, v) => tone(c, o, 'square', 1180, 1180, 0.07, 0.24 * v))(vol), t);
}
// A fake: two rusty squeaks, going nowhere.
export const playTwitch = steps([[0, 620], [130, 480]].map(([ms, hz]) => [ms, (c, o, v) => {
  tone(c, o, 'triangle', hz, hz * 1.35, 0.1, 0.42 * v);
  hiss(c, o, 'bandpass', hz * 3, hz * 2, 0.09, 0.25 * v, 5);
}]));
// The light hits the street.
export const playLook = with_((c, o, v) => {
  tone(c, o, 'square', 98, 92, 0.35, 0.3 * v);
  hiss(c, o, 'lowpass', 1800, 200, 0.18, 0.5 * v);
});
// Spotlight on: thunk.
export const playThunk = with_((c, o, v) => {
  tone(c, o, 'sine', 150, 38, 0.4, 0.95 * v);
  tone(c, o, 'square', 330, 90, 0.12, 0.3 * v);
  hiss(c, o, 'lowpass', 3200, 200, 0.16, 0.8 * v);
});
// The laser: a bright pew, then a sizzle.
export const playZap = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 2600, 140, 0.3, 0.4 * v);
  tone(c, o, 'square', 1900, 90, 0.24, 0.16 * v);
  hiss(c, o, 'highpass', 5000, 1800, 0.55, 0.3 * v);
});
// An item: three quick notes up. The rocket: a whoosh. The mirror: a bright ping.
export const playItem = steps([[0, 880], [70, 1175], [140, 1568]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'square', hz, hz, 0.1, 0.16 * v)]));
export const playRocket = with_((c, o, v) => {
  hiss(c, o, 'bandpass', 500, 3200, 0.9, 0.6 * v, 1.2);
  tone(c, o, 'sawtooth', 110, 520, 0.8, 0.22 * v);
});
export const playPing = with_((c, o, v) => {
  tone(c, o, 'triangle', 2100, 2050, 0.6, 0.4 * v);
  tone(c, o, 'sine', 3150, 3100, 0.5, 0.2 * v);
});
export const playDragged = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 520, 130, 0.75, 0.13 * v);
  hiss(c, o, 'bandpass', 900, 350, 0.75, 0.4 * v, 1.5);
});
// The coast is clear.
export const playClear = with_((c, o, v) => {
  tone(c, o, 'triangle', 520, 780, 0.12, 0.3 * v);
});
export const playPea = with_((c, o, v) => {
  for (let i = 0; i < 12; i++) setTimeout(() => with_((c2, o2) => tone(c2, o2, 'sine', 2600 + (i % 2) * 300, 2600 + (i % 2) * 300, 0.055, 0.3 * v))(), i * 42);
  hiss(c, o, 'bandpass', 3200, 3000, 0.5, 0.16 * v, 4);
});
const note = (hz, len = 0.2) => (c, o, v) => {
  tone(c, o, 'square', hz, hz, len, 0.13 * v);
  tone(c, o, 'triangle', hz / 2, hz / 2, len * 1.2, 0.36 * v);
};
// The guard goes down: its power runs out, then a cheer.
export const playTappedOut = steps([
  [0, (c, o, v) => { tone(c, o, 'sawtooth', 440, 45, 0.7, 0.3 * v); hiss(c, o, 'lowpass', 2500, 200, 0.3, 0.6 * v); }],
  ...[587, 740, 880, 1175].map((hz, i) => [420 + i * 95, note(hz)]),
]);
export const playDoom = steps([[0, 147], [420, 139], [840, 98]].map(([ms, hz]) => [ms, (c, o, v) => {
  tone(c, o, 'sawtooth', hz, hz * 0.98, 0.5, 0.36 * v);
  tone(c, o, 'square', hz * 2, hz * 1.96, 0.35, 0.12 * v);
}]));
export const playWon = steps([[0, 440], [140, 554], [280, 659], [420, 880], [640, 740], [780, 880]].map(([ms, hz]) => [ms, note(hz, 0.26)]));

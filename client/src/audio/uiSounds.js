// The pack's own sounds: the big button, the siren, the countdown.
import { playable } from './sound.js';
import { tone, hiss } from './synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };

// A fat plastic clunk.
export const playSmash = with_((c, o, v) => {
  tone(c, o, 'sine', 190, 52, 0.22, 0.9 * v);
  tone(c, o, 'square', 320, 90, 0.07, 0.25 * v);
  hiss(c, o, 'lowpass', 2600, 300, 0.09, 0.5 * v);
});
// Someone else's button, on the TV.
export const playLamp = with_((c, o, v) => {
  tone(c, o, 'sine', 170, 60, 0.18, 0.7 * v);
  tone(c, o, 'triangle', 660, 990, 0.16, 0.22 * v);
});
export const playTick = with_((c, o, v) => {
  tone(c, o, 'square', 740, 740, 0.12, 0.22 * v);
  tone(c, o, 'sine', 370, 370, 0.14, 0.4 * v);
});
// Two rising whoops: all buttons are down.
export const playSiren = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 380, 1150, 0.55, 0.3 * v);
  setTimeout(() => { const a = playable(); if (a) tone(a.ctx, a.out, 'sawtooth', 380, 1250, 0.6, 0.3 * v); }, 560);
});
export const playJoin = with_((c, o, v) => tone(c, o, 'triangle', 420, 840, 0.14, 0.3 * v));

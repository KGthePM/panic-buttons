// Sewer Slap's sounds, all synthesized (no files). The low end is felt on the
// TV; phones can't play it, so every sound also has a part they can.
import { useEffect } from 'react';
import { playable } from '../audio/sound.js';
import { tone, hiss } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
// [ms, fn(ctx, out, vol)] played one after another.
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// One clatter of a loose iron lid.
const playClatter = with_((c, o, v) => {
  const hz = 300 + Math.random() * 160;
  tone(c, o, 'square', hz, hz * 0.7, 0.07, 0.16 * v);
  tone(c, o, 'triangle', hz * 2.7, hz * 2.5, 0.1, 0.16 * v);
  tone(c, o, 'sine', 90, 50, 0.13, 0.7 * v);
  hiss(c, o, 'bandpass', 420, 240, 0.12, 0.6 * v);
});
// One lid dropping shut: a round is about to start.
export const playClang = with_((c, o, v) => {
  for (const [hz, len] of [[233, 0.7], [587, 0.5], [871, 0.35]]) tone(c, o, 'triangle', hz, hz * 0.99, len, 0.35 * v);
  hiss(c, o, 'lowpass', 3000, 300, 0.12, 0.7 * v);
});
// The rumble: clatters for as long as a lid wobbles.
export function useRumble(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    playClatter(vol);
    const t = setInterval(() => playClatter(vol), 125);
    return () => clearInterval(t);
  }, [on, vol]);
}
export const playPop = with_((c, o, v) => {
  tone(c, o, 'sine', 240, 920, 0.13, 0.55 * v);
  tone(c, o, 'triangle', 480, 1500, 0.09, 0.2 * v);
});
const chime = (hz) => (c, o, v) => { tone(c, o, 'triangle', hz, hz, 0.22, 0.32 * v); tone(c, o, 'sine', hz * 2, hz * 2, 0.16, 0.14 * v); };
export const playShimmer = steps([1568, 2093, 2637].map((hz, i) => [i * 45, chime(hz)]));
export const playCoins = steps([1047, 1319, 1568, 2093].map((hz, i) => [i * 65, chime(hz)]));
const whistle = (s) => (c, o, v) => {
  for (let i = 0; i < Math.round(s / 0.045); i++) setTimeout(() => with_((c2, o2) => { tone(c2, o2, 'sine', 2350 + (i % 2) * 260, 2350 + (i % 2) * 260, 0.06, 0.28 * v); })(), i * 45);
  hiss(c, o, 'bandpass', 3000, 2800, s, 0.18 * v, 4);
};
export const playChirp = with_(whistle(0.16)); // the cop is up
export const playWhistle = steps([[0, whistle(0.2)], [270, whistle(0.55)]]); // you slapped him
// Rubber on a wet head.
const bonk = (k) => with_((c, o, v) => {
  tone(c, o, 'sine', 520 * k, 110 * k, 0.2, 0.65 * v);
  tone(c, o, 'square', 880 * k, 220 * k, 0.06, 0.22 * v);
  hiss(c, o, 'lowpass', 3800, 500, 0.08, 0.5 * v);
});
// A streak climbs up a happy scale, one step a hit, and stays at the top.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
export const playBonk = (vol = 1, step = 0) => bonk(2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12))(vol);
// The Gator: jaws, two clacks.
export const playSnap = steps([0, 110].map((ms) => [ms, (c, o, v) => {
  tone(c, o, 'square', 330, 90, 0.07, 0.3 * v);
  tone(c, o, 'sawtooth', 150, 70, 0.12, 0.35 * v);
  hiss(c, o, 'bandpass', 1900, 700, 0.06, 0.6 * v);
}]));
// Only a peek: a hinge that needs oil.
export const playCreak = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 310, 520, 0.18, 0.14 * v);
  tone(c, o, 'triangle', 620, 1010, 0.18, 0.2 * v);
});
export const playYank = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 210, 1250, 0.2, 0.22 * v);
  hiss(c, o, 'bandpass', 700, 3400, 0.22, 0.45 * v, 2);
});
export const playGiggle = steps([[0, 760], [95, 900], [185, 800], [275, 960], [365, 840], [455, 700]].map(([ms, hz]) => [ms, (c, o, v) => {
  tone(c, o, 'triangle', hz * 1.25, hz * 0.85, 0.085, 0.34 * v);
  tone(c, o, 'square', hz * 2.5, hz * 1.7, 0.06, 0.05 * v);
}]));
export const playRobbed = steps([[0, 420], [150, 330]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'sawtooth', hz, hz * 0.72, 0.17, 0.24 * v)]));
export const playFrozen = with_((c, o, v) => {
  tone(c, o, 'square', 165, 120, 0.32, 0.28 * v);
  hiss(c, o, 'highpass', 5200, 2400, 0.35, 0.3 * v);
});
export const playRoar = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 190, 62, 1.5, 0.5 * v);
  tone(c, o, 'sawtooth', 143, 47, 1.5, 0.4 * v);
  tone(c, o, 'square', 380, 120, 1.1, 0.1 * v);
  hiss(c, o, 'bandpass', 900, 260, 1.6, 0.8 * v);
});
export const playKnockout = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 170, 30, 0.9, 0.95 * v); hiss(c, o, 'lowpass', 5000, 120, 0.9, 0.8 * v); }],
  ...[523, 659, 784, 1047].map((hz, i) => [220 + i * 110, chime(hz)]),
]);
export const playFanfare = steps([[0, 523], [130, 523], [260, 523], [390, 784], [640, 659], [790, 1047]].map(([ms, hz]) => [ms, (c, o, v) => {
  tone(c, o, 'sawtooth', hz, hz, 0.24, 0.2 * v);
  tone(c, o, 'triangle', hz / 2, hz / 2, 0.3, 0.32 * v);
}]));

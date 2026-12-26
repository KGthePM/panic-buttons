// Ugga Ugga's sounds, all synthesized (no files): skins, wood, stone and one large animal.
// The growl plays on one phone only, never on the TV: it would give that phone away.
import { useEffect, useRef } from 'react';
import { playable } from '../audio/sound.js';
import { hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// ---------- on the phones ----------
const knock = (c, o, v) => { tone(c, o, 'sine', 320, 150, 0.09, 0.9 * v); hiss(c, o, 'bandpass', 1800, 900, 0.04, 0.6 * v); };
export const playKnock = steps([[0, knock], [130, knock]]);
export const playGrowl = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 128, 58, 1, 0.7 * v);
  tone(c, o, 'square', 71, 44, 1, 0.35 * v);
  for (let i = 0; i < 11; i++) setTimeout(() => with_((c2, o2) => hiss(c2, o2, 'bandpass', 420 + (i % 3) * 160, 240, 0.09, 0.8 * v, 1.4))(), i * 82); // it rattles
});
export const playBonk = with_((c, o, v) => { tone(c, o, 'triangle', 392, 784, 0.16, 0.6 * v); tone(c, o, 'sine', 196, 392, 0.12, 0.4 * v); });
export const playWrong = with_((c, o, v) => { tone(c, o, 'square', 150, 95, 0.3, 0.32 * v); tone(c, o, 'sawtooth', 158, 88, 0.3, 0.2 * v); });
export const playNow = steps([0, 90, 180].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'square', 660 + i * 220, 700 + i * 220, 0.09, 0.3 * v)]));
export const playRight = steps([[0, 523], [90, 784]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, 0.2, 0.45 * v)])); // that many hands is right

// ---------- running ----------
export const playRustle = steps([0, 70, 150].map((ms) => [ms, (c, o, v) => hiss(c, o, 'highpass', 2600, 4200, 0.09, 0.4 * v)]));
export const playBoing = with_((c, o, v) => { tone(c, o, 'sine', 190, 560, 0.42, 0.5 * v); tone(c, o, 'triangle', 380, 1120, 0.3, 0.14 * v); }); // everybody jumps
export const playTumble = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 240, 70, 0.24, 0.9 * v); hiss(c, o, 'lowpass', 2200, 300, 0.14, 0.7 * v); }],
  [230, (c, o, v) => tone(c, o, 'sine', 190, 62, 0.18, 0.6 * v)],
  [400, (c, o, v) => tone(c, o, 'sine', 150, 56, 0.14, 0.4 * v)],
]);
export const playClonk = with_((c, o, v) => { tone(c, o, 'square', 210, 120, 0.12, 0.28 * v); tone(c, o, 'triangle', 460, 300, 0.1, 0.4 * v); }); // a wrong word
export const playFlare = with_((c, o, v) => { hiss(c, o, 'bandpass', 500, 2600, 0.4, 0.6 * v, 0.7); tone(c, o, 'triangle', 440, 880, 0.24, 0.24 * v); });
export const playRumble = with_((c, o, v) => { tone(c, o, 'sine', 66, 40, 1.1, 0.8 * v); hiss(c, o, 'lowpass', 340, 120, 1.1, 0.8 * v); }); // a boulder in the way

// ---------- the T. rex ----------
const playStep = with_((c, o, v) => { tone(c, o, 'sine', 92, 30, 0.26, 1 * v); hiss(c, o, 'lowpass', 420, 90, 0.16, 0.7 * v); });
export const playRoar = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 210, 74, 0.95, 0.4 * v);
  tone(c, o, 'square', 143, 52, 0.95, 0.22 * v);
  hiss(c, o, 'bandpass', 900, 260, 1, 0.85 * v, 0.7);
});
// Try roaring with your mouth full.
export const playMumble = with_((c, o, v) => { tone(c, o, 'triangle', 230, 170, 0.4, 0.5 * v); hiss(c, o, 'lowpass', 420, 260, 0.4, 0.4 * v); });
export const playGulp = steps([[0, (c, o, v) => tone(c, o, 'sine', 460, 90, 0.2, 0.8 * v)], [170, (c, o, v) => tone(c, o, 'sine', 120, 260, 0.14, 0.5 * v)]]);
const playMunch = with_((c, o, v) => { hiss(c, o, 'bandpass', 1300, 500, 0.11, 0.8 * v, 0.9); tone(c, o, 'sine', 170, 90, 0.1, 0.5 * v); });

// ---------- things in the air ----------
export const playThrow = with_((c, o, v) => hiss(c, o, 'bandpass', 700, 2400, 0.34, 0.5 * v, 1));
export const playNose = with_((c, o, v) => { tone(c, o, 'sine', 700, 240, 0.2, 0.8 * v); tone(c, o, 'square', 1400, 480, 0.08, 0.16 * v); });
export const playPop = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 180, 900, 0.12, 0.8 * v); hiss(c, o, 'lowpass', 3000, 700, 0.12, 0.5 * v); }],
  [160, (c, o, v) => tone(c, o, 'triangle', 659, 988, 0.24, 0.4 * v)],
]);
export const playCrash = steps([0, 80, 170].map((ms) => [ms, (c, o, v) => { hiss(c, o, 'lowpass', 1900, 160, 0.34, 0.95 * v); tone(c, o, 'sine', 120, 34, 0.4, 0.8 * v); }]));

// ---------- the story ----------
const skin = (hz) => (c, o, v) => { tone(c, o, 'sine', hz, hz * 0.42, 0.22, 0.95 * v); hiss(c, o, 'lowpass', 900, 200, 0.05, 0.5 * v); };
const bone = (hz) => (c, o, v) => { tone(c, o, 'triangle', hz, hz * 0.98, 0.16, 0.4 * v); tone(c, o, 'square', hz * 2.76, hz * 2.7, 0.04, 0.1 * v); };
export const playDrums = steps([[0, skin(150)], [200, skin(150)], [400, skin(210)], [600, skin(110)]]);
export const playOneIn = (i, vol = 1) => with_((c, o, v) => { bone(392 * 2 ** (i / 12))(c, o, v); skin(130)(c, o, v * 0.6); })(vol); // a step up for each of them
export const playHome = steps([
  ...[0, 180, 360, 540, 720, 900, 1080].map((ms, i) => [ms, skin(i % 2 ? 200 : 130)]),
  ...[[0, 392], [180, 523], [360, 659], [540, 523], [720, 659], [900, 784], [1080, 1047]].map(([ms, hz]) => [ms, bone(hz)]),
  [1_080, (c, o, v) => [523, 659, 784].forEach((hz) => tone(c, o, 'triangle', hz, hz, 0.9, 0.22 * v))],
]);
export const playExtinct = steps([[0, 294], [380, 277], [760, 262], [1140, 196]].map(([ms, hz], i) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz * 0.97, i === 3 ? 1.2 : 0.34, 0.5 * v); skin(90)(c, o, v * 0.8); }]));

// Her footsteps. The closer, the louder: that's the warning. near: a function, because it
// changes all the time.
export function useFootsteps(on, near, vol = 1) {
  const latest = useRef(near);
  latest.current = near;
  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => playStep(vol * (0.14 + 0.86 * (latest.current() / 100) ** 1.6)), 460);
    return () => clearInterval(t);
  }, [on, vol]);
}
export function useMunching(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => playMunch(vol), 260);
    return () => clearInterval(t);
  }, [on, vol]);
}

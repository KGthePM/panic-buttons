// Crater Crashers' sounds, all synthesized (no files). Ten buggies jump and crash all the time,
// so what happens often is short and soft, and never twice at the same moment.
import { useEffect, useRef } from 'react';
import { playable } from '../audio/sound.js';
import { hiss, tone } from '../audio/synth.js';

const APART = 70; // ms between two of the same
const with_ = (fn) => { let at = 0; return (vol = 1, n = 0) => { const a = playable(); const t = performance.now(); if (!a || t - at < APART) return; at = t; fn(a.ctx, a.out, vol, n); }; };
const steps = (list) => { const all = list.map(([ms, fn]) => [ms, with_(fn)]); return (vol = 1, n = 0) => { for (const [ms, fn] of all) setTimeout(() => fn(vol, n), ms); }; };

// ---------- driving. n: whose, so everybody sounds a bit different ----------
export const playBoing = with_((c, o, v, n) => { const k = 1 + (n % 10) * 0.05; tone(c, o, 'sine', 180 * k, 470 * k, 0.2, 0.42 * v); tone(c, o, 'triangle', 360 * k, 900 * k, 0.13, 0.1 * v); });
export const playCrunch = with_((c, o, v) => { hiss(c, o, 'lowpass', 1_900, 180, 0.28, 0.95 * v); tone(c, o, 'sawtooth', 200, 55, 0.24, 0.3 * v); tone(c, o, 'square', 420, 150, 0.06, 0.18 * v); });
export const playMoo = steps([
  [0, (c, o, v) => { tone(c, o, 'sawtooth', 132, 182, 0.24, 0.24 * v); tone(c, o, 'triangle', 132, 182, 0.24, 0.55 * v); }],
  [180, (c, o, v) => { tone(c, o, 'sawtooth', 182, 104, 0.65, 0.24 * v); tone(c, o, 'triangle', 182, 104, 0.65, 0.55 * v); }],
]);
// It coughs, and then it doesn't any more.
export const playSputter = steps([0, 130, 240, 400, 620].map((ms, i) => [ms, (c, o, v) => { tone(c, o, 'sawtooth', 118 - i * 13, 62 - i * 5, 0.1, (0.42 - i * 0.05) * v); hiss(c, o, 'bandpass', 900 - i * 110, 300, 0.09, 0.5 * v, 1.2); }]).concat([[760, (c, o, v) => hiss(c, o, 'highpass', 2_600, 5_200, 0.8, 0.26 * v)]]));
export const playBump = with_((c, o, v) => { tone(c, o, 'sine', 150, 70, 0.12, 0.6 * v); tone(c, o, 'square', 520, 380, 0.05, 0.12 * v); });
export const playBox = steps([[0, 784], [70, 1_175]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, 0.14, 0.26 * v)]));

// ---------- items ----------
export const playTurbo = with_((c, o, v) => { hiss(c, o, 'bandpass', 420, 3_200, 0.6, 0.6 * v, 0.9); tone(c, o, 'sawtooth', 110, 420, 0.5, 0.2 * v); });
export const playDrop = with_((c, o, v) => { tone(c, o, 'triangle', 150, 118, 0.22, 0.45 * v); tone(c, o, 'sine', 420, 160, 0.16, 0.3 * v); }); // a cow, behind you
export const playShield = with_((c, o, v) => tone(c, o, 'sine', 330, 990, 0.24, 0.34 * v));
export const playPop = with_((c, o, v) => { tone(c, o, 'sine', 900, 260, 0.09, 0.6 * v); hiss(c, o, 'highpass', 2_400, 5_000, 0.08, 0.4 * v); });
// As long as a meteor needs to get there.
export const playWhistle = with_((c, o, v) => { tone(c, o, 'sine', 1_900, 420, 1.15, 0.24 * v); tone(c, o, 'triangle', 1_930, 430, 1.15, 0.1 * v); });
export const playImpact = with_((c, o, v) => { tone(c, o, 'sine', 125, 30, 0.6, 1 * v); hiss(c, o, 'lowpass', 2_400, 90, 0.6, 0.9 * v); });

// ---------- the race ----------
export const playGo = steps([[0, 988], [20, 1_319]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'square', hz, hz, 0.45, 0.14 * v); tone(c, o, 'triangle', hz / 2, hz / 2, 0.45, 0.4 * v); }]));
export const playWarn = steps([0, 210, 420].map((ms, i) => [ms, (c, o, v) => { tone(c, o, 'square', i % 2 ? 587 : 784, i % 2 ? 587 : 784, 0.16, 0.18 * v); tone(c, o, 'sine', 196, 196, 0.16, 0.3 * v); }]));
export const playFlag = steps([[0, 659], [90, 880], [180, 1_175]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, 0.22, 0.36 * v)]));
export const playWin = steps([[0, 392], [130, 523], [260, 659], [390, 784], [620, 659], [750, 1_047]].map(([ms, hz], i) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz, i === 5 ? 0.9 : 0.22, 0.42 * v); tone(c, o, 'sawtooth', hz / 2, hz / 2, i === 5 ? 0.9 : 0.2, 0.1 * v); }]));

// ---------- on the phones ----------
export const playClick = with_((c, o, v) => tone(c, o, 'sine', 420, 260, 0.05, 0.4 * v));

// All the engines in one. how: a function, { on: 0 to 1, how many drive, fast: 0 to 1 }.
const LOUD = 0.085;
export function useEngines(how) {
  const now = useRef(how);
  now.current = how;
  useEffect(() => {
    let on = null;
    const t = setInterval(() => {
      const a = playable();
      if (!a) return;
      if (!on) {
        const { ctx, out } = a;
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter();
        g.gain.value = 0.0001;
        f.type = 'lowpass';
        // A little fast wobble makes it a motor and not an organ.
        const wobble = ctx.createOscillator();
        const depth = ctx.createGain();
        wobble.frequency.value = 17;
        depth.gain.value = 5;
        wobble.connect(depth);
        const parts = [['sawtooth', 1], ['sawtooth', 1.34], ['square', 0.5]].map(([type, k]) => { const o = ctx.createOscillator(); o.type = type; depth.connect(o.frequency); o.connect(f); o.start(); return [o, k]; });
        f.connect(g).connect(out);
        wobble.start();
        on = { ctx, g, f, parts, wobble };
      }
      const { on: some, fast } = now.current();
      const at = on.ctx.currentTime;
      on.g.gain.setTargetAtTime(0.0001 + some * LOUD * (0.45 + 0.55 * fast), at, 0.08);
      on.f.frequency.setTargetAtTime(240 + fast * 560, at, 0.1);
      on.wobble.frequency.setTargetAtTime(14 + fast * 14, at, 0.1);
      for (const [o, k] of on.parts) o.frequency.setTargetAtTime((52 + fast * 74) * k, at, 0.1);
    }, 60);
    return () => { clearInterval(t); if (on) { const end = on.ctx.currentTime; on.g.gain.setTargetAtTime(0.0001, end, 0.1); for (const [o] of on.parts) o.stop(end + 0.7); on.wobble.stop(end + 0.7); } };
  }, []);
}

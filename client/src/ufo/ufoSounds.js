// This UFO Will Blow's sounds, all synthesized (no files). The TV has the big ones: the
// clang, the hiss, the slam. A phone only makes its own small ones.
import { useEffect, useRef } from 'react';
import { playable } from '../audio/sound.js';
import { buffer, hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// ---------- on the phones ----------
export const playPlop = with_((c, o, v) => { tone(c, o, 'sine', 240, 520, 0.09, 0.6 * v); tone(c, o, 'triangle', 160, 90, 0.08, 0.4 * v); }); // a part lands
export const playTink = with_((c, o, v) => { tone(c, o, 'square', 1300, 900, 0.06, 0.16 * v); tone(c, o, 'sine', 420, 180, 0.09, 0.7 * v); }); // one tap of the hammer
export const playDing = with_((c, o, v) => { tone(c, o, 'sine', 1319, 1319, 0.5, 0.5 * v); tone(c, o, 'sine', 2637, 2637, 0.3, 0.16 * v); }); // the oven is ready
export const playWhoosh = with_((c, o, v) => hiss(c, o, 'bandpass', 600, 2800, 0.2, 0.5 * v, 1));
export const playNope = steps([[0, 196], [110, 147]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'square', hz, hz * 0.94, 0.1, 0.26 * v)]));
export const playBeep = with_((c, o, v) => tone(c, o, 'square', 980, 980, 0.07, 0.3 * v)); // a bomb in your hands
export const playReady = steps([[0, 523], [80, 784]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, 0.14, 0.4 * v)]));

// ---------- on the TV ----------
const clang = (c, o, v) => { tone(c, o, 'square', 523, 498, 0.16, 0.12 * v); tone(c, o, 'triangle', 1187, 1150, 0.3, 0.3 * v); hiss(c, o, 'highpass', 3200, 1800, 0.05, 0.5 * v); };
export const playHammer = steps([0, 110, 220].map((ms) => [ms, clang]));
export const playOven = with_((c, o, v) => hiss(c, o, 'highpass', 5200, 1500, 0.5, 0.5 * v));
export const playDrill = with_((c, o, v) => { tone(c, o, 'sawtooth', 130, 310, 0.42, 0.22 * v); hiss(c, o, 'bandpass', 2400, 3600, 0.42, 0.3 * v, 3); });
export const playPaint = steps([0, 120].map((ms) => [ms, (c, o, v) => { hiss(c, o, 'lowpass', 1500, 300, 0.16, 0.8 * v); tone(c, o, 'sine', 320, 120, 0.12, 0.4 * v); }]));
export const playSlam = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 150, 42, 0.3, 1 * v); hiss(c, o, 'lowpass', 2400, 240, 0.16, 0.9 * v); }],
  [130, (c, o, v) => [392, 523, 659].forEach((hz) => tone(c, o, 'triangle', hz, hz, 0.34, 0.22 * v))],
]);
export const playBoing = with_((c, o, v) => { tone(c, o, 'sine', 170, 480, 0.22, 0.5 * v); tone(c, o, 'triangle', 340, 960, 0.16, 0.14 * v); }); // NOT ME!
export const playSwap = steps([0, 130, 260, 390].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'sawtooth', 330 + (i % 2) * 165, 420 + (i % 2) * 165, 0.12, 0.26 * v)]));
export const playBombIn = steps([0, 180].map((ms) => [ms, (c, o, v) => tone(c, o, 'square', 740, 370, 0.16, 0.24 * v)]));
export const playOut = with_((c, o, v) => { hiss(c, o, 'bandpass', 3000, 260, 0.6, 0.9 * v, 0.7); tone(c, o, 'sine', 620, 70, 0.5, 0.4 * v); }); // out of the airlock
export const playBoom = with_((c, o, v) => { tone(c, o, 'sine', 110, 28, 0.8, 1 * v); hiss(c, o, 'lowpass', 1800, 80, 0.9, 1 * v); });
export const playCrunch = with_((c, o, v) => { hiss(c, o, 'lowpass', 1600, 200, 0.22, 0.9 * v); tone(c, o, 'sawtooth', 190, 60, 0.24, 0.3 * v); });
export const playSteam = with_((c, o, v) => hiss(c, o, 'highpass', 1800, 4600, 1.2, 0.5 * v));
export const playPhew = with_((c, o, v) => { hiss(c, o, 'bandpass', 1500, 380, 0.7, 0.6 * v, 0.9); tone(c, o, 'sine', 620, 260, 0.6, 0.24 * v); });
// all hands
export const playThud = with_((c, o, v) => { tone(c, o, 'sine', 130, 38, 0.28, 1 * v); hiss(c, o, 'lowpass', 1500, 160, 0.14, 0.9 * v); }); // a lid, or a magnet on the floor
export const playOuch = steps([[0, (c, o, v) => { tone(c, o, 'sine', 130, 38, 0.28, 1 * v); hiss(c, o, 'lowpass', 1900, 200, 0.16, 1 * v); }], [90, (c, o, v) => tone(c, o, 'triangle', 540, 980, 0.12, 0.5 * v)], [220, (c, o, v) => tone(c, o, 'triangle', 980, 300, 0.36, 0.5 * v)]]);
export const playCreak = steps([0, 170, 320].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'sawtooth', 92 + i * 14, 128 + i * 18, 0.15, 0.32 * v)])); // it gets heavy
export const playClick = with_((c, o, v) => { tone(c, o, 'square', 900, 1500, 0.05, 0.2 * v); tone(c, o, 'sine', 260, 520, 0.1, 0.6 * v); }); // it's in
export const playHiss = with_((c, o, v) => { hiss(c, o, 'highpass', 6200, 3800, 1.1, 0.55 * v); tone(c, o, 'sine', 420, 180, 0.9, 0.16 * v); });
// start the ship
export const playClunk = steps([[0, (c, o, v) => { tone(c, o, 'sine', 180, 60, 0.22, 1 * v); hiss(c, o, 'lowpass', 2000, 300, 0.1, 0.8 * v); }], [170, (c, o, v) => { tone(c, o, 'square', 660, 640, 0.12, 0.24 * v); }], [320, (c, o, v) => { tone(c, o, 'square', 495, 480, 0.2, 0.24 * v); }]]); // a light changes
// fly it home
export const playZap = with_((c, o, v) => tone(c, o, 'square', 1500, 320, 0.13, 0.2 * v));
export const playHome = steps([
  [0, (c, o, v) => hiss(c, o, 'bandpass', 900, 300, 1.3, 0.7 * v, 0.8)], // the parachute
  ...[[1_500, 392], [1_650, 523], [1_800, 659], [1_980, 784], [2_250, 659], [2_420, 1_047]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz, ms > 2_400 ? 1.1 : 0.2, 0.45 * v); tone(c, o, 'square', hz / 2, hz / 2, ms > 2_400 ? 0.7 : 0.14, 0.1 * v); }]),
]);
export const playAlarm = with_((c, o, v) => { tone(c, o, 'square', 880, 860, 0.09, 0.22 * v); tone(c, o, 'sine', 220, 200, 0.12, 0.6 * v); }); // the last seconds
export const playRuns = steps([
  ...[0, 150, 290, 410, 510].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'sawtooth', 60 + i * 12, 90 + i * 16, 0.16, 0.4 * v)]), // it coughs...
  ...[[640, 523], [780, 659], [920, 784], [1060, 1047]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, ms > 1000 ? 0.8 : 0.16, 0.4 * v)]),
]);

// It beeps faster the less is left. left: a function, because it changes all the time.
export function useBomb(on, left) {
  useEffect(() => {
    if (!on) return undefined;
    let t;
    const beep = () => { playBeep(0.7); t = setTimeout(beep, Math.max(110, Math.min(700, left() / 11))); };
    beep();
    return () => clearTimeout(t);
  }, [on]);
}

// ---------- before and after ----------
// A hand on tiptoe.
export const playCreep = steps([[0, 196], [340, 220], [680, 247], [1_020, 233], [1_330, 262], [1_640, 294], [1_880, 277], [2_120, 330]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz * 0.98, 0.13, 0.5 * v); tone(c, o, 'sine', hz * 2, hz * 1.96, 0.07, 0.16 * v); }]));
// Click. A moment of nothing. And then the alarm.
const whoop = (c, o, v) => { tone(c, o, 'sawtooth', 330, 920, 0.5, 0.26 * v); tone(c, o, 'square', 165, 460, 0.5, 0.1 * v); };
export const playPressed = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 180, 46, 0.3, 1 * v); tone(c, o, 'square', 340, 90, 0.07, 0.26 * v); hiss(c, o, 'lowpass', 2600, 260, 0.12, 0.7 * v); }],
  [700, whoop], [1_300, whoop], [1_900, whoop], [2_500, whoop],
  [760, (c, o, v) => { tone(c, o, 'sine', 70, 34, 1.4, 0.8 * v); hiss(c, o, 'lowpass', 500, 90, 1.4, 0.6 * v); }], // the whole ship shudders
]);
export const playMoo = with_((c, o, v) => { tone(c, o, 'sawtooth', 128, 176, 0.3, 0.2 * v); tone(c, o, 'triangle', 128, 176, 0.3, 0.5 * v); setTimeout(() => { const a = playable(); if (a) { tone(a.ctx, a.out, 'sawtooth', 176, 104, 0.85, 0.2 * v); tone(a.ctx, a.out, 'triangle', 176, 104, 0.85, 0.5 * v); } }, 230); });
// The hull doesn't like this.
export const playGroan = with_((c, o, v) => { tone(c, o, 'sawtooth', 58 + Math.random() * 18, 41, 0.9, 0.3 * v); tone(c, o, 'triangle', 205 + Math.random() * 60, 128, 0.6, 0.14 * v); hiss(c, o, 'lowpass', 340, 90, 1.1, 0.55 * v); });
// A big soft one: a thump, a long rumble, and bits of the ship coming by.
export const playBigBoom = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 140, 24, 1.5, 1 * v); hiss(c, o, 'lowpass', 3200, 60, 1.6, 1 * v); }],
  [160, (c, o, v) => { tone(c, o, 'triangle', 80, 30, 1.2, 0.6 * v); hiss(c, o, 'bandpass', 900, 160, 1.5, 0.5 * v); }],
  ...[620, 830, 1_120, 1_330].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'triangle', 1_250 - i * 170, 1_190 - i * 170, 0.22, 0.12 * v)]),
]);
export const playPop = (i, vol = 1) => with_((c, o, v) => tone(c, o, 'sine', 300 + i * 42, 760 + i * 60, 0.12, 0.6 * v))(vol); // a bubble
export const playStar = (i, vol = 1) => with_((c, o, v) => { const hz = [659, 784, 1_047][i] ?? 1_047; tone(c, o, 'triangle', hz, hz, 0.5, 0.5 * v); tone(c, o, 'sine', hz * 2, hz * 2, 0.35, 0.2 * v); })(vol);

// The rockets, for as long as the flight takes. how: a function, how many of them are on, 0 to 1.
const QUIET = 0.02; // the ship hums
export function useRockets(how) {
  const now = useRef(how);
  now.current = how;
  useEffect(() => {
    let on = null;
    const t = setInterval(() => {
      const a = playable();
      if (!a) return;
      if (!on) {
        const s = a.ctx.createBufferSource();
        const f = a.ctx.createBiquadFilter();
        const g = a.ctx.createGain();
        s.buffer = buffer(a.ctx, 'rockets', 3, (d) => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + 0.05 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 5; } for (let i = 0; i < 2_000; i++) { d[i] *= i / 2_000; d[d.length - 1 - i] *= i / 2_000; } });
        s.loop = true;
        f.type = 'lowpass';
        g.gain.value = 0.0001;
        s.connect(f).connect(g).connect(a.out);
        s.start();
        on = { s, f, g, ctx: a.ctx };
      }
      const k = now.current() || 0;
      on.g.gain.setTargetAtTime(QUIET + k * 0.26, on.ctx.currentTime, 0.06);
      on.f.frequency.setTargetAtTime(170 + k * 520, on.ctx.currentTime, 0.08);
    }, 60);
    return () => { clearInterval(t); if (on) { on.g.gain.setTargetAtTime(0.0001, on.ctx.currentTime, 0.12); on.s.stop(on.ctx.currentTime + 0.7); } };
  }, []);
}

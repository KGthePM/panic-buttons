// Last Rocket Out's sounds, all synthesized (no files). The rumble never stops
// while the lava churns, so the sudden quiet is the signal.
import { useEffect } from 'react';
import { playable, whenSound } from '../audio/sound.js';
import { buffer, hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// Brown noise: a deep part for the TV and a gravelly part that phones can play.
// grow: ms in which it gets louder, for the final jump.
function startRumble(ctx, out, vol, grow) {
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = buffer(ctx, 'lava', 4, (d) => {
    let v = 0;
    for (let i = 0; i < d.length; i++) { v = (v + 0.04 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 6; }
    for (let i = 0; i < 2000; i++) d[d.length - 1 - i] *= i / 2000; // no click where it loops
    for (let i = 0; i < 2000; i++) d[i] *= i / 2000;
  });
  s.loop = true;
  const all = ctx.createGain();
  all.gain.setValueAtTime(0.0001, t);
  all.gain.linearRampToValueAtTime(vol * (grow ? 0.55 : 1), t + 0.5);
  if (grow) all.gain.linearRampToValueAtTime(vol * 1.5, t + grow / 1000);
  const parts = [['lowpass', 170, 1.1], ['bandpass', 520, 1.5]].map(([type, hz, gain]) => {
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    f.type = type;
    f.frequency.value = hz;
    g.gain.value = gain;
    s.connect(f).connect(g).connect(all);
    return g;
  });
  // It heaves.
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = 5.3;
  depth.gain.value = 0.45;
  lfo.connect(depth).connect(parts[1].gain);
  all.connect(out);
  s.start(t, Math.random() * 3);
  lfo.start(t);
  return () => {
    const end = ctx.currentTime;
    all.gain.cancelScheduledValues(end);
    all.gain.setTargetAtTime(0, end, 0.012); // gone at once, without a click
    s.stop(end + 0.12);
    lfo.stop(end + 0.12);
  };
}
export function useRumble(on, vol = 1, grow = 0) {
  useEffect(() => {
    if (!on) return undefined;
    let stop = null;
    const cancel = whenSound((ctx, out) => { stop = startRumble(ctx, out, vol, grow); });
    return () => { cancel(); stop?.(); };
  }, [on, vol, grow]);
}
// The volcano spits. At random, so it says nothing about when the calm comes.
const playSpit = with_((c, o, v) => {
  tone(c, o, 'sine', 120, 40, 0.5, 0.7 * v);
  hiss(c, o, 'bandpass', 1400, 260, 0.45, 0.6 * v, 0.7);
});
export function useSpits(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    let t;
    const next = () => { t = setTimeout(() => { playSpit(vol); next(); }, 500 + Math.random() * 1_100); };
    next();
    return () => clearTimeout(t);
  }, [on, vol]);
}

// The calm: whoomp, and a clear bell on top for the phones.
export const playWhoomp = with_((c, o, v) => {
  tone(c, o, 'sine', 210, 48, 0.4, 0.9 * v);
  tone(c, o, 'triangle', 660, 990, 0.16, 0.5 * v);
  tone(c, o, 'sine', 1320, 1980, 0.12, 0.2 * v);
});
export const playBurp = with_((c, o, v) => {
  for (let i = 0; i < 9; i++) setTimeout(() => with_((c2, o2) => tone(c2, o2, 'sawtooth', 150 - i * 7 + (i % 2) * 34, 92 - i * 4, 0.075, 0.34 * v))(), i * 52);
  tone(c, o, 'sine', 95, 150, 0.4, 0.5 * v);
});
export const playSlip = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 900, 190, 0.34, 0.24 * v);
  tone(c, o, 'triangle', 1300, 300, 0.3, 0.3 * v);
});
export const playLeap = with_((c, o, v) => {
  tone(c, o, 'triangle', 300, 1050, 0.24, 0.45 * v);
  tone(c, o, 'square', 300, 1050, 0.16, 0.08 * v);
});
export const playLand = with_((c, o, v) => {
  tone(c, o, 'sine', 230, 70, 0.16, 0.8 * v);
  hiss(c, o, 'lowpass', 2200, 300, 0.09, 0.5 * v);
});
export const playSafe = steps([[0, 784], [90, 1175]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'triangle', hz, hz, 0.18, 0.4 * v)]));
export const playBounce = with_((c, o, v) => {
  tone(c, o, 'square', 420, 130, 0.16, 0.26 * v);
  tone(c, o, 'sine', 560, 120, 0.2, 0.5 * v);
});
export const playSplash = with_((c, o, v) => {
  tone(c, o, 'sine', 420, 55, 0.35, 0.8 * v);
  hiss(c, o, 'lowpass', 5200, 350, 0.9, 0.9 * v);
  hiss(c, o, 'highpass', 3000, 6500, 1.3, 0.22 * v); // it sizzles
});
export const playRocket = with_((c, o, v) => {
  hiss(c, o, 'lowpass', 300, 2600, 2.4, 1.0 * v);
  hiss(c, o, 'bandpass', 700, 2400, 2.2, 0.5 * v, 0.6);
  tone(c, o, 'sawtooth', 55, 190, 2.3, 0.3 * v);
});
export const playPlanet = with_((c, o, v) => {
  tone(c, o, 'sine', 130, 24, 1.8, 1.0 * v);
  hiss(c, o, 'lowpass', 4500, 90, 1.9, 1.0 * v);
});
const note = (hz, len = 0.22) => (c, o, v) => {
  tone(c, o, 'square', hz, hz, len, 0.13 * v);
  tone(c, o, 'triangle', hz / 2, hz / 2, len * 1.2, 0.36 * v);
};
export const playWon = steps([[0, 392], [130, 523], [260, 659], [390, 784], [600, 659], [740, 1047]].map(([ms, hz]) => [ms, note(hz)]));
export const playFinal = steps([[0, 196], [260, 196], [520, 294]].map(([ms, hz]) => [ms, note(hz, 0.4)]));

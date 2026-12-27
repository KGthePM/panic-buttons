// Space Customs' sounds, all synthesized (no files): a belt, crates, a siren, a trombone
// that has given up, and a cow.
import { useEffect } from 'react';
import { playable, whenSound } from '../audio/sound.js';
import { hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// ---------- the belt ----------
export const playThud = with_((c, o, v) => { tone(c, o, 'sine', 128, 44, 0.24, 0.9 * v); hiss(c, o, 'lowpass', 900, 160, 0.14, 0.7 * v); tone(c, o, 'square', 88, 60, 0.05, 0.2 * v); });
export const playRattle = steps([0, 75, 150, 240, 330].map((ms, i) => [ms, (c, o, v) => { hiss(c, o, 'bandpass', 1_500 - i * 120, 700, 0.05, 0.5 * v, 1.2); tone(c, o, 'triangle', 240 + (i % 2) * 70, 170, 0.05, 0.3 * v); }]));
export const playScan = with_((c, o, v) => { tone(c, o, 'sine', 420, 1_700, 0.5, 0.26 * v); tone(c, o, 'triangle', 840, 3_400, 0.5, 0.08 * v); hiss(c, o, 'highpass', 3_000, 7_000, 0.5, 0.14 * v); });
export const playTip = steps([0, 130, 290].map((ms, i) => [ms, (c, o, v) => { hiss(c, o, 'bandpass', 3_200 - i * 500, 2_400, 0.1, 0.5 * v, 2.5); if (i === 2) tone(c, o, 'triangle', 1_175, 1_175, 0.4, 0.3 * v); }])); // psst
export const playWave = with_((c, o, v) => tone(c, o, 'triangle', 520, 780, 0.12, 0.26 * v));

// ---------- a search ----------
export const playDrumroll = steps([...Array.from({ length: 15 }, (_, i) => [i * 62, (c, o, v) => hiss(c, o, 'bandpass', 1_900, 900, 0.05, (0.14 + i * 0.03) * v, 0.9)]), [0, (c, o, v) => tone(c, o, 'square', 190, 150, 0.1, 0.26 * v)]]);
const whoop = (c, o, v) => { tone(c, o, 'sawtooth', 480, 980, 0.26, 0.24 * v); tone(c, o, 'square', 240, 490, 0.26, 0.1 * v); };
export const playSiren = steps([[0, (c, o, v) => { hiss(c, o, 'lowpass', 2_600, 300, 0.2, 0.8 * v); tone(c, o, 'sine', 160, 50, 0.3, 0.9 * v); }], ...[90, 390, 690, 990].map((ms) => [ms, whoop])]);
export const playClank = steps([[0, (c, o, v) => { tone(c, o, 'square', 620, 590, 0.3, 0.14 * v); tone(c, o, 'triangle', 1_480, 1_420, 0.5, 0.26 * v); hiss(c, o, 'bandpass', 2_600, 900, 0.1, 0.6 * v); }], [110, (c, o, v) => tone(c, o, 'sine', 130, 60, 0.25, 0.8 * v)]]);
// Wah, wah, wah, waaah.
const wah = (hz, long) => (c, o, v) => { tone(c, o, 'sawtooth', hz, hz * (long ? 0.86 : 0.95), long ? 1 : 0.3, 0.2 * v); tone(c, o, 'triangle', hz, hz * (long ? 0.86 : 0.95), long ? 1 : 0.3, 0.42 * v); };
export const playTrombone = steps([[0, wah(233)], [310, wah(220)], [620, wah(208)], [930, wah(196, true)]]);
export const playMoo = steps([
  [0, (c, o, v) => { tone(c, o, 'sawtooth', 126, 172, 0.3, 0.2 * v); tone(c, o, 'triangle', 126, 172, 0.3, 0.5 * v); }],
  [230, (c, o, v) => { tone(c, o, 'sawtooth', 172, 102, 0.85, 0.2 * v); tone(c, o, 'triangle', 172, 102, 0.85, 0.5 * v); }],
]);

// ---------- coins and the rest ----------
export const playCoins = steps([0, 70, 150].map((ms, i) => [ms, (c, o, v) => { const hz = 1_175 + i * 260; tone(c, o, 'triangle', hz, hz, 0.2, 0.3 * v); tone(c, o, 'sine', hz * 2.4, hz * 2.4, 0.1, 0.1 * v); }]));
export const playStamp = with_((c, o, v) => { tone(c, o, 'sine', 190, 60, 0.12, 0.8 * v); hiss(c, o, 'lowpass', 1_600, 300, 0.07, 0.6 * v); });
export const playGate = steps([[0, 523], [140, 659], [280, 784]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz, 0.4, 0.4 * v); tone(c, o, 'sine', hz / 2, hz / 2, 0.4, 0.2 * v); }])); // attention, please
export const playYours = steps([[0, 880], [120, 880], [240, 1_175]].map(([ms, hz]) => [ms, (c, o, v) => tone(c, o, 'square', hz, hz, 0.1, 0.24 * v)])); // your crate is at the gate
export const playWin = steps([[0, 392], [130, 523], [260, 659], [390, 784], [620, 659], [750, 1_047]].map(([ms, hz], i) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz, i === 5 ? 0.9 : 0.22, 0.42 * v); tone(c, o, 'sawtooth', hz / 2, hz / 2, i === 5 ? 0.9 : 0.2, 0.1 * v); }]));

// The hum of the belt, for as long as it moves.
const HUM = 0.05;
export function useHum(on) {
  useEffect(() => {
    if (!on) return undefined;
    let stop = null;
    const cancel = whenSound((ctx, out) => {
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 260;
      g.gain.value = 0;
      g.gain.setTargetAtTime(HUM, ctx.currentTime, 0.15);
      const parts = [['sawtooth', 55], ['sawtooth', 55.7], ['square', 110.4]].map(([type, hz]) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(f); o.start(); return o; });
      f.connect(g).connect(out);
      stop = () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); parts.forEach((o) => o.stop(ctx.currentTime + 0.5)); };
    });
    return () => { cancel(); stop?.(); };
  }, [on]);
}

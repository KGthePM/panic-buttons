// Mayday's sounds, all synthesized (no files). A station's alert says that there
// is something to see, never what: a wave and a monster blow the same horn.
import { useEffect } from 'react';
import { playable, whenSound } from '../audio/sound.js';
import { buffer, hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

// ---------- alerts on the phones ----------
const playHorn = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 196, 185, 0.9, 0.34 * v);
  tone(c, o, 'square', 98, 93, 0.9, 0.28 * v);
  tone(c, o, 'triangle', 392, 370, 0.7, 0.2 * v);
});
const playStatic = steps([[0, 1800], [110, 3200], [210, 2200]].map(([ms, hz]) => [ms, (c, o, v) => {
  hiss(c, o, 'bandpass', hz, hz * 1.4, 0.1, 0.7 * v, 1.2);
  tone(c, o, 'square', hz / 3, hz / 3, 0.06, 0.16 * v);
}]));
const playSpray = with_((c, o, v) => {
  hiss(c, o, 'bandpass', 900, 3800, 0.5, 0.6 * v, 0.9);
  tone(c, o, 'sine', 700, 1500, 0.12, 0.25 * v);
});
const playBell = steps([0, 130, 260, 390, 520].map((ms) => [ms, (c, o, v) => { tone(c, o, 'triangle', 1318, 1300, 0.18, 0.4 * v); tone(c, o, 'square', 2640, 2600, 0.08, 0.1 * v); }]));
const playBuoy = steps([[0, 784], [260, 587]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'sine', hz, hz, 0.7, 0.5 * v); tone(c, o, 'triangle', hz * 2.4, hz * 2.4, 0.3, 0.18 * v); }]));
export const playCrackle = steps([0, 70, 110, 210, 260, 380, 430, 560].map((ms, i) => [ms, (c, o, v) => hiss(c, o, 'highpass', 1500 + (i % 3) * 900, 900, 0.05, 0.6 * v)]));
export const ALERTS = { sea: playHorn, rock: playBuoy, code: playStatic, leak: playSpray, fire: playBell, burning: playCrackle };

// ---------- hands at work ----------
export const playRatchet = steps([0, 45, 90].map((ms) => [ms, (c, o, v) => { tone(c, o, 'square', 300, 180, 0.03, 0.25 * v); hiss(c, o, 'bandpass', 2000, 1500, 0.03, 0.4 * v); }]));
export const playKey = (i, vol = 1) => with_((c, o, v) => tone(c, o, 'triangle', [440, 554, 659, 880][i], [440, 554, 659, 880][i], 0.14, 0.4 * v))(vol);
export const playClunk = steps([
  [0, (c, o, v) => { tone(c, o, 'sine', 210, 60, 0.2, 0.9 * v); hiss(c, o, 'lowpass', 2800, 300, 0.08, 0.6 * v); }],
  [120, (c, o, v) => { tone(c, o, 'square', 190, 80, 0.1, 0.3 * v); tone(c, o, 'triangle', 880, 1320, 0.22, 0.28 * v); }],
]);
export const playBuzz = with_((c, o, v) => { tone(c, o, 'square', 150, 110, 0.3, 0.3 * v); tone(c, o, 'sawtooth', 157, 104, 0.3, 0.24 * v); });
export const playSizzle = with_((c, o, v) => { hiss(c, o, 'highpass', 5000, 1200, 0.35, 0.5 * v); tone(c, o, 'sine', 500, 180, 0.1, 0.3 * v); });
export const playCannon = with_((c, o, v) => {
  tone(c, o, 'sine', 170, 32, 0.7, 0.95 * v);
  tone(c, o, 'sawtooth', 260, 50, 0.2, 0.35 * v);
  hiss(c, o, 'lowpass', 5000, 120, 0.6, 0.9 * v);
});

// ---------- the sea ----------
export const playSplash = with_((c, o, v) => {
  hiss(c, o, 'lowpass', 4200, 250, 1.1, 0.95 * v);
  tone(c, o, 'sine', 120, 34, 0.5, 0.8 * v);
});
export const playPlop = with_((c, o, v) => { tone(c, o, 'sine', 420, 110, 0.18, 0.5 * v); hiss(c, o, 'bandpass', 1400, 500, 0.3, 0.45 * v); });
export const playCrunch = steps([0, 90, 170].map((ms) => [ms, (c, o, v) => { hiss(c, o, 'lowpass', 1600, 200, 0.2, 0.9 * v); tone(c, o, 'sawtooth', 110, 40, 0.2, 0.4 * v); }]));
export const playSwoosh = steps([
  [0, (c, o, v) => hiss(c, o, 'bandpass', 500, 2600, 0.5, 0.6 * v, 0.7)],
  [260, (c, o, v) => tone(c, o, 'triangle', 659, 988, 0.2, 0.32 * v)],
]);
// Something is coming, out in the dark. The same for everything.
export const playRumble = with_((c, o, v) => { tone(c, o, 'sine', 62, 44, 1.2, 0.7 * v); hiss(c, o, 'lowpass', 300, 140, 1.2, 0.5 * v); });

// ---------- the story ----------
export const playReel = with_((c, o, v) => tone(c, o, 'square', 620, 520, 0.03, 0.2 * v));
export const playLanded = with_((c, o, v) => { tone(c, o, 'triangle', 523, 784, 0.2, 0.4 * v); hiss(c, o, 'lowpass', 2400, 400, 0.06, 0.5 * v); });
export const playThunder = with_((c, o, v) => { hiss(c, o, 'lowpass', 900, 60, 2.2, 1 * v); tone(c, o, 'sine', 80, 30, 1.6, 0.7 * v); });
const chord = (list, len, v0) => (c, o, v) => list.forEach((hz) => { tone(c, o, 'sawtooth', hz, hz, len, 0.17 * v0 * v); tone(c, o, 'triangle', hz, hz, len, 0.26 * v0 * v); });
export const playRescue = steps([[0, chord([220, 277], 0.7, 1.2)], [850, chord([220, 277], 0.7, 1.2)], [1_700, chord([440, 554, 659], 0.3, 0.8)], [1_950, chord([494, 622, 740], 0.3, 0.8)], [2_200, chord([587, 740, 880], 0.9, 0.9)]]);
export const playSink = steps([
  [0, (c, o, v) => { tone(c, o, 'sawtooth', 260, 55, 2.4, 0.3 * v); hiss(c, o, 'lowpass', 2500, 120, 2.6, 0.7 * v); }],
  ...Array.from({ length: 12 }, (_, i) => [700 + i * 260 + (i % 3) * 70, (c, o, v) => tone(c, o, 'sine', 240 + (i % 4) * 70, 620 + (i % 4) * 90, 0.13, 0.4 * v)]),
]);
const playKlaxon = with_((c, o, v) => { tone(c, o, 'square', 466, 466, 0.22, 0.17 * v); setTimeout(() => with_((c2, o2) => tone(c2, o2, 'square', 349, 349, 0.26, 0.17 * v))(), 240); });
const playDrum = with_((c, o, v) => { tone(c, o, 'sine', 130, 48, 0.22, 0.9 * v); tone(c, o, 'square', 880, 880, 0.05, 0.13 * v); });
const playPumpStroke = with_((c, o, v) => { tone(c, o, 'triangle', 260, 420, 0.12, 0.22 * v); setTimeout(() => with_((c2, o2) => hiss(c2, o2, 'bandpass', 700, 1600, 0.2, 0.4 * v))(), 130); });

function useEvery(on, ms, fn, vol) {
  useEffect(() => {
    if (!on) return undefined;
    fn(vol);
    const t = setInterval(() => fn(vol), ms);
    return () => clearInterval(t);
  }, [on, ms, vol]);
}
export const usePumping = (on, vol = 0.6) => useEvery(on, 420, playPumpStroke, vol);
export const useKlaxon = (on, vol) => useEvery(on, 1_400, playKlaxon, vol); // water above 80%
export const useLastSeconds = (on, vol) => useEvery(on, 500, playDrum, vol); // the rescue is almost here

// Wind and rain. storm: 0 for a calm, up to 3.
export function useWeather(on, storm) {
  useEffect(() => {
    if (!on) return undefined;
    let stop = null;
    const cancel = whenSound((ctx, out) => {
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const src = ctx.createBufferSource();
      const gust = ctx.createOscillator();
      const depth = ctx.createGain();
      src.buffer = buffer(ctx, 'weather', 4, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      src.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 380 + storm * 330;
      gust.frequency.value = 0.13 + storm * 0.05;
      depth.gain.value = 140 + storm * 130;
      gust.connect(depth);
      depth.connect(f.frequency);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.05 + storm * 0.035, ctx.currentTime + 0.8);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start();
      gust.start();
      stop = () => { src.stop(); gust.stop(); g.disconnect(); };
    });
    return () => { cancel(); stop?.(); };
  }, [on, storm]);
}

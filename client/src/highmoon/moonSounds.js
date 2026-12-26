// High Moon's sounds, all synthesized (no files). Wind and a ticking clock while
// everyone waits, then one bell you can't miss.
import { useEffect } from 'react';
import { playable, whenSound } from '../audio/sound.js';
import { buffer, hiss, tone } from '../audio/synth.js';
import { serverNow } from '../server-clock.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const steps = (list) => (vol = 1) => { for (const [ms, fn] of list) setTimeout(() => with_(fn)(vol), ms); };

function startWind(ctx, out, vol) {
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = buffer(ctx, 'wind', 5, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 3000; i++) { d[i] *= i / 3000; d[d.length - 1 - i] *= i / 3000; }
  });
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 5;
  f.frequency.value = 480;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 1);
  // Two slow waves that never line up, so it howls without a pattern.
  const lfos = [[0.13, 190], [0.31, 90]].map(([hz, depth]) => {
    const o = ctx.createOscillator();
    const d = ctx.createGain();
    o.frequency.value = hz;
    d.gain.value = depth;
    o.connect(d).connect(f.frequency);
    o.start(t);
    return o;
  });
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 4);
  return () => {
    const end = ctx.currentTime;
    g.gain.cancelScheduledValues(end);
    g.gain.setTargetAtTime(0, end, 0.02);
    for (const n of [s, ...lfos]) n.stop(end + 0.2);
  };
}
export function useWind(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    let stop = null;
    const cancel = whenSound((ctx, out) => { stop = startWind(ctx, out, vol); });
    return () => { cancel(); stop?.(); };
  }, [on, vol]);
}

const playClock = (tock) => with_((c, o, v) => {
  tone(c, o, 'square', tock ? 1500 : 2000, tock ? 1100 : 1500, 0.03, 0.2 * v);
  tone(c, o, 'sine', tock ? 380 : 500, tock ? 300 : 400, 0.06, 0.4 * v);
});
// On whole seconds of the server's clock, so the whole room ticks as one, and it
// says nothing about the bell.
export function useClockTicks(on, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    let t;
    const next = () => {
      const now = serverNow();
      const at = (Math.floor(now / 1000) + 1) * 1000;
      t = setTimeout(() => { playClock(Math.round(at / 1000) % 2)(vol); next(); }, at - now);
    };
    next();
    return () => clearTimeout(t);
  }, [on, vol]);
}

// A bell isn't in tune with itself: that's what makes it a bell.
export const playBell = with_((c, o, v) => {
  for (const [ratio, len, gain] of [[0.5, 1.6, 0.4], [1, 1.5, 0.5], [1.19, 1.1, 0.3], [2, 0.9, 0.35], [2.74, 0.6, 0.25], [4.1, 0.3, 0.2]]) tone(c, o, 'sine', 620 * ratio, 617 * ratio, len, gain * v);
  hiss(c, o, 'highpass', 5000, 3000, 0.05, 0.5 * v);
  tone(c, o, 'square', 1240, 1240, 0.09, 0.16 * v);
});
const playTumbleweed = steps([0, 130, 240, 390, 500, 640, 760, 900].map((ms, i) => [ms, (c, o, v) => hiss(c, o, 'bandpass', 2600 - i * 120, 900, 0.12, 0.7 * v, 1.4)]));
const playHiccup = with_((c, o, v) => {
  tone(c, o, 'triangle', 260, 920, 0.09, 0.8 * v);
  setTimeout(() => with_((c2, o2) => { tone(c2, o2, 'triangle', 700, 340, 0.12, 0.6 * v); hiss(c2, o2, 'bandpass', 1500, 700, 0.06, 0.4 * v); })(), 105);
});
const playHonk = steps([[0, 330], [230, 270]].map(([ms, hz]) => [ms, (c, o, v) => {
  tone(c, o, 'sawtooth', hz, hz * 0.94, 0.2, 0.34 * v);
  tone(c, o, 'square', hz * 1.5, hz * 1.4, 0.2, 0.12 * v);
}]));
const FAKES = { tumbleweed: playTumbleweed, hiccup: playHiccup, honk: playHonk, host: () => {} }; // a host: you hear them on the TV
export const playFake = (kind, vol) => (FAKES[kind] ?? playHonk)(vol);

// The jars, when somebody rattles.
export const playRattle = steps([0, 70, 150, 210, 300, 360].map((ms, i) => [ms, (c, o, v) => tone(c, o, 'sine', 2100 + (i % 3) * 420, 2000 + (i % 3) * 400, 0.1, 0.3 * v)]));
export const playShot = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 2100, 160, 0.24, 0.3 * v);
  tone(c, o, 'sine', 1500, 110, 0.28, 0.55 * v);
});
export const playHit = with_((c, o, v) => {
  tone(c, o, 'square', 170, 60, 0.3, 0.3 * v);
  hiss(c, o, 'bandpass', 3200, 500, 0.32, 0.6 * v, 2);
});
export const playSheriff = with_((c, o, v) => {
  tone(c, o, 'sawtooth', 520, 55, 0.55, 0.4 * v);
  tone(c, o, 'square', 1240, 90, 0.45, 0.2 * v);
  hiss(c, o, 'bandpass', 4200, 400, 0.5, 0.7 * v, 1.5);
});
export const playShield = with_((c, o, v) => {
  tone(c, o, 'sine', 340, 780, 0.26, 0.55 * v);
  tone(c, o, 'triangle', 510, 1170, 0.3, 0.2 * v);
});
export const playBlocked = with_((c, o, v) => {
  tone(c, o, 'triangle', 1700, 820, 0.4, 0.5 * v);
  tone(c, o, 'sine', 420, 640, 0.2, 0.4 * v);
});
export const playSlow = with_((c, o, v) => {
  tone(c, o, 'triangle', 300, 120, 0.32, 0.5 * v);
  tone(c, o, 'square', 150, 60, 0.3, 0.12 * v);
});
export const playJar = steps([[0, (c, o, v) => tone(c, o, 'sine', 170, 620, 0.17, 0.8 * v)], [190, (c, o, v) => { tone(c, o, 'sine', 340, 210, 0.08, 0.7 * v); tone(c, o, 'sine', 1900, 1850, 0.16, 0.2 * v); }]]);
export const playGun = with_((c, o, v) => {
  tone(c, o, 'sine', 240, 90, 0.1, 0.7 * v);
  tone(c, o, 'square', 1300, 700, 0.05, 0.2 * v);
});
export const playSundown = steps([[0, 110], [500, 82]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'sine', hz * 2, hz * 1.98, 1.4, 0.6 * v); tone(c, o, 'triangle', hz * 3.1, hz * 3, 0.9, 0.3 * v); }]));
export const playDuel = steps([[0, 330], [240, 440], [480, 330], [720, 440], [960, 330]].map(([ms, hz]) => [ms, (c, o, v) => { tone(c, o, 'triangle', hz, hz, 0.26, 0.5 * v); tone(c, o, 'sine', hz * 2, hz * 2, 0.16, 0.16 * v); }]));
// The cow has a few moods. `hz` is her voice, `mouth` how far it opens, both as
// [seconds, value]; the last time is where she's done.
const MOOS = {
  classic: { hz: [[0, 118], [0.25, 172], [0.8, 164], [1.3, 104]], mouth: [[0, 260], [0.4, 820], [1.3, 320]] },
  lazy: { hz: [[0, 98], [0.4, 136], [1.1, 128], [1.7, 84]], mouth: [[0, 220], [0.7, 600], [1.7, 240]] },
  asking: { hz: [[0, 122], [0.35, 142], [0.7, 150], [1, 206]], mouth: [[0, 260], [0.5, 640], [1, 900]] },
  short: { hz: [[0, 126], [0.15, 160], [0.55, 112]], mouth: [[0, 260], [0.2, 700], [0.55, 300]] },
  mumble: { hz: [[0, 108], [0.2, 124], [0.65, 96]], mouth: [[0, 200], [0.3, 360], [0.65, 210]] },
};
const BIG = ['classic', 'lazy', 'asking'];
const SMALL = ['short', 'mumble', 'asking'];
let lastMoo = null;
// Never the same mood twice in a row, and never quite the same pitch.
const moo = (moods) => with_((c, o, v) => {
  const left = moods.filter((m) => m !== lastMoo);
  lastMoo = left[Math.floor(Math.random() * left.length)];
  const { hz, mouth } = MOOS[lastMoo];
  const pitch = 0.92 + Math.random() * 0.16;
  const end = hz.at(-1)[0];
  const t = c.currentTime;
  const osc = c.createOscillator();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  const glide = (param, points, k = 1) => points.forEach(([at, x]) => param[at ? 'linearRampToValueAtTime' : 'setValueAtTime'](x * k, t + at));
  osc.type = 'sawtooth';
  glide(osc.frequency, hz, pitch);
  f.type = 'lowpass';
  f.Q.value = 4;
  glide(f.frequency, mouth);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.6 * v, t + 0.12);
  g.gain.setValueAtTime(0.6 * v, t + end * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, t + end + 0.05);
  osc.connect(f).connect(g).connect(o);
  osc.start(t);
  osc.stop(t + end + 0.1);
});
export const playMoo = moo(BIG);
export const playSmallMoo = moo(SMALL); // between bounties, where she's heard a lot
const pluck = (hz) => (c, o, v) => {
  tone(c, o, 'sawtooth', hz, hz, 0.24, 0.16 * v);
  tone(c, o, 'triangle', hz, hz, 0.34, 0.42 * v);
};
// Off at a gallop.
export const playWon = steps([[0, 294], [110, 294], [220, 392], [440, 494], [550, 494], [660, 440], [880, 587], [1060, 784]].map(([ms, hz]) => [ms, pluck(hz)]));

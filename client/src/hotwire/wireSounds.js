// Hot Wire's sounds, all synthesized (no files). One-shots take a volume so the
// TV can sit a little under the phones.
import { useEffect } from 'react';
import { playable, whenSound } from '../audio/sound.js';
import { buffer, tone, hiss } from '../audio/synth.js';

// Crackle: short random clicks with a fast decay, `rate` of them per second.
const CRACKLE_RATE = [16, 38, 85];
const crackleLoop = (ctx, stage) => buffer(ctx, `crackle${stage}`, 2.4, (d, sr) => {
  const clicks = Math.round(2.4 * CRACKLE_RATE[stage]);
  for (let c = 0; c < clicks; c++) {
    const at = Math.floor(Math.random() * d.length);
    const amp = 0.25 + Math.random() ** 3 * 0.75;
    const len = Math.floor(sr * (0.002 + Math.random() * 0.012));
    for (let i = 0; i < len; i++) d[(at + i) % d.length] += (Math.random() * 2 - 1) * amp * (1 - i / len) ** 2;
  }
});

export function playZap(vol = 1) {
  const a = playable();
  if (!a) return;
  tone(a.ctx, a.out, 'sawtooth', 2400, 140, 0.24, 0.35 * vol);
  tone(a.ctx, a.out, 'square', 900, 70, 0.18, 0.16 * vol);
  hiss(a.ctx, a.out, 'bandpass', 5200, 900, 0.22, 0.5 * vol);
}
export function playBoom(vol = 1) {
  const a = playable();
  if (!a) return;
  tone(a.ctx, a.out, 'sine', 150, 28, 1.1, 0.95 * vol);
  tone(a.ctx, a.out, 'sawtooth', 220, 40, 0.35, 0.35 * vol); // the part small phone speakers can play
  hiss(a.ctx, a.out, 'lowpass', 6000, 90, 1.3, 0.9 * vol);
}
export function playWrong(vol = 1) {
  const a = playable();
  if (!a) return;
  tone(a.ctx, a.out, 'square', 150, 110, 0.3, 0.32 * vol);
  tone(a.ctx, a.out, 'sawtooth', 157, 104, 0.3, 0.26 * vol);
}
export function playStatic(vol = 1) {
  const a = playable();
  if (!a) return;
  hiss(a.ctx, a.out, 'highpass', 1200, 4200, 0.45, 0.42 * vol);
  tone(a.ctx, a.out, 'square', 620, 95, 0.4, 0.12 * vol);
}
// The dots of a line climb a scale, so the shown and the drawn line sound alike.
// One note per dot, up to the longest pattern (8, on Extra hard).
const DOT_HZ = [392, 440, 523, 587, 659, 784, 880, 1047];
export function playDot(i, vol = 1) {
  const a = playable();
  if (!a) return;
  const hz = DOT_HZ[i] ?? DOT_HZ.at(-1);
  tone(a.ctx, a.out, 'triangle', hz, hz, 0.16, 0.4 * vol);
}

// The crackle loop: on while `on`, denser as the stage goes up. Pausing, passing
// the wire or a dropped connection turns `on` off, which cuts it at once.
export function useCrackle(on, stage = 0, vol = 1) {
  useEffect(() => {
    if (!on) return undefined;
    let stop = null;
    const cancel = whenSound((ctx, out) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.04);
      g.connect(out);
      const src = ctx.createBufferSource();
      src.buffer = crackleLoop(ctx, stage);
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 700;
      src.connect(hp);
      hp.connect(g);
      // mains hum under it, a little higher each stage
      const hum = ctx.createOscillator();
      const humFilter = ctx.createBiquadFilter();
      const humGain = ctx.createGain();
      hum.type = 'sawtooth';
      hum.frequency.value = 100 + stage * 25;
      humFilter.type = 'bandpass';
      humFilter.frequency.value = 420 + stage * 200;
      humGain.gain.value = 0.1 + stage * 0.05;
      hum.connect(humFilter);
      humFilter.connect(humGain);
      humGain.connect(g);
      src.start(0, Math.random() * 2);
      hum.start();
      stop = () => {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(0, ctx.currentTime);
        src.stop();
        hum.stop();
        g.disconnect();
      };
    });
    return () => { cancel(); stop?.(); };
  }, [on, stage, vol]);
}

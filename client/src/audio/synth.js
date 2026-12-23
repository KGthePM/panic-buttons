// Building blocks for synthesized sounds (no audio files). Every game's sounds
// are made from these.
const buffers = new WeakMap(); // ctx -> { name: AudioBuffer }
export function buffer(ctx, name, seconds, fill) {
  if (!buffers.has(ctx)) buffers.set(ctx, {});
  const cache = buffers.get(ctx);
  if (!cache[name]) {
    cache[name] = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate);
    fill(cache[name].getChannelData(0), ctx.sampleRate);
  }
  return cache[name];
}
const noise = (ctx) => buffer(ctx, 'noise', 1.5, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });

export function env(ctx, out, peak, seconds, attack = 0.004) {
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  g.connect(out);
  return g;
}
export function tone(ctx, out, type, from, to, seconds, peak) {
  const o = ctx.createOscillator();
  const t = ctx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  o.connect(env(ctx, out, peak, seconds));
  o.start(t);
  o.stop(t + seconds + 0.02);
}
export function hiss(ctx, out, type, from, to, seconds, peak, q = 0.8) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const t = ctx.currentTime;
  s.buffer = noise(ctx);
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + seconds);
  s.connect(f);
  f.connect(env(ctx, out, peak, seconds));
  s.start(t, Math.random() * 0.5);
  s.stop(t + seconds + 0.02);
}

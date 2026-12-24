// Where a sewer dweller is on the TV at any moment, from its pop and the
// server's clock alone. Nothing to keep in step, and pausing just works.
import { LEAD, RUMBLE } from './sewer-state.js';

export const W = 1920;
export const H = 968;
export const GROUND = 392; // the middle of the manholes
export const TUNNEL = 706; // where dwellers walk
const MARGIN = 130; // out of sight past the edge of the screen
export const ZIP = { drop: 90, run: 420, climb: 140 };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (t) => Math.min(1, Math.max(0, t));

// Your left on your phone is left on the TV, so the ring runs right to left.
export function columns(ring, total = ring.length) {
  const w = W / total;
  const rx = Math.min(118, w * 0.4);
  return { w, rx, ry: rx * 0.3, size: Math.min(236, w * 0.88), x: Object.fromEntries(ring.map((id, i) => [id, Math.round((total - i - 0.5) * w)])) };
}

// Below the street: { x, y, scale, tilt } or null.
export function underPose(p, now, cols, ring) {
  const x = cols.x[p.id];
  if (x === undefined) return null;
  const { done } = p;
  if (done?.why === 'hit' && done.stolen) return zipPose(p, now - done.at, x, cols, ring);
  if (done || now >= p.at) return null;
  const t = now - (p.at - LEAD);
  if (t < 0) return null;
  const climb = Math.max(p.rumble ?? RUMBLE, 300); // the rest of a burst has no rumble
  const walk = LEAD - climb;
  if (t < walk) {
    const from = x < W / 2 ? -MARGIN : W + MARGIN;
    return { x: lerp(from, x, t / walk), y: TUNNEL - Math.abs(Math.sin(t / 75)) * 26, scale: 0.72, tilt: Math.sin(t / 75) * 9 };
  }
  const k = clamp((t - walk) / climb);
  return { x: x + Math.sin(t / 22) * 6, y: lerp(TUNNEL, GROUND + 60, k * k * (3 - 2 * k)), scale: 0.72, tilt: Math.sin(t / 40) * 7 };
}

// Yanked: down, through the pipe to the neighbor who got it, and up. The ring
// has no ends, so the pipe goes off one side of the screen and in at the other.
function zipPose(p, t, x, cols, ring) {
  const to = cols.x[p.done.by];
  const { drop, run, climb } = ZIP;
  if (to === undefined || t < 0 || t > drop + run + climb) return null;
  if (t < drop) return { x, y: lerp(GROUND + 60, TUNNEL, t / drop), scale: 0.72, tilt: 0 };
  if (t > drop + run) return { x: to, y: lerp(TUNNEL, GROUND + 60, (t - drop - run) / climb), scale: 0.72, tilt: 0 };
  const left = ring[(ring.indexOf(p.id) + 1) % ring.length] === p.done.by;
  const span = W + 2 * MARGIN;
  let dx = to - x;
  if (left && dx > 0) dx -= span;
  if (!left && dx < 0) dx += span;
  const at = x + (dx * (t - drop)) / run;
  return { x: ((at + MARGIN) % span + span) % span - MARGIN, y: TUNNEL, scale: 0.72, tilt: left ? -80 : 80 };
}

// Out of the manhole: { up: 0..1, squash: 1..0.25 } or null.
export function overPose(p, now) {
  const t = now - p.at;
  const { done } = p;
  if (t < 0 || done?.why === 'stuck' || p.kind === 'fake') return null;
  if (done?.why === 'hit' && !done.stolen) {
    const s = now - done.at;
    return s < 420 ? { up: 1, squash: Math.max(0.28, 1 - s / 70) } : null;
  }
  const end = Math.min(p.window, done?.stolen ? done.at - p.at : Infinity);
  const rise = 1 - (1 - clamp(t / 90)) ** 3;
  const up = t < end ? rise : 1 - (t - end) / 110;
  return up > 0 ? { up, squash: 1 - 0.22 * (p.slaps ?? 0) } : null;
}

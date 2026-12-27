// Crater Crashers on the TV: where everything is drawn. The server says where the buggies are
// 20 times a second (crater:live, in crater-race.js); this fills in what's between, so they
// glide. All in the race's own units, which are also the drawing's. No DOM in here.
import { LANES } from './drive.js';

export const VIEW = { w: 1600, h: 807, top: 322, lane: 88 }; // what the TV shows, and where the road is
export const laneY = (y) => VIEW.top + (y + 0.7) * VIEW.lane; // where the wheels are
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (from, to, dt, speed) => from + (to - from) * (1 - Math.exp(-speed * dt));

const AHEAD = 110; // ms it goes on by itself without a word. A bit more than one update
const FAR = 400; // this far off is a new place, not a movement

// push: something the server said, at `now` on this screen's clock. step: once a frame.
export function makeMotion() {
  let last = null;
  let was = null;
  let offset = null; // from this screen's clock to the race's
  let at = null;
  const buggies = new Map(); // id -> { x, y, h, v, look, bubble, done }
  return {
    buggies,
    get live() { return last; },
    push(live, now) {
      if (!live || (last && live.t < last.t)) return;
      if (last && live.t > last.t) was = last;
      last = live;
      const off = live.t - now;
      // Wifi makes some come late: believe a part of it. After a pause, all of it.
      offset = offset === null || Math.abs(off - offset) > 250 ? off : offset + (off - offset) * 0.15;
    },
    step(now) {
      if (!last) return this;
      const dt = at === null ? 0 : clamp((now - at) / 1000, 0, 0.1);
      at = now;
      const ahead = clamp(now + offset - last.t, -50, AHEAD) / 1000;
      const waits = ahead >= AHEAD / 1000; // no word for too long: no further on its own
      const gap = was ? (last.t - was.t) / 1000 : 0;
      const before = new Map(was?.b.map((b) => [b[0], b[1]]));
      const here = new Set();
      for (const [id, x, y, h, look, bubble] of last.b) {
        here.add(id);
        const v = gap > 0 && before.has(id) && look !== 'spin' ? Math.max(0, (x - before.get(id)) / gap) : 0;
        const to = x + v * ahead;
        const s = buggies.get(id);
        if (!s || Math.abs(to - s.x) > FAR) { buggies.set(id, { x: to, y, h, v, look, bubble }); continue; }
        // Never backwards: it would look like reverse gear.
        s.x = Math.max(s.x, ease(s.x + (waits ? 0 : v * dt), to, dt, 9));
        s.y = ease(s.y, y, dt, 20);
        s.h = ease(s.h, h, dt, 28);
        s.v = ease(s.v, v, dt, 8);
        s.look = look;
        s.bubble = bubble;
      }
      for (const id of buggies.keys()) if (!here.has(id)) buggies.delete(id);
      return this;
    },
    // What counts down on the server, like a meteor: how long since the last word.
    since: (now) => (last && offset !== null ? clamp(now + offset - last.t, 0, AHEAD) : 0),
  };
}

// The camera: the middle of the pack, but the leader always sees 650 ahead.
export function cameraFor(buggies, length) {
  const all = [...buggies.values()];
  const going = all.filter((b) => b.look !== 'done');
  const xs = (going.length ? going : all).map((b) => b.x);
  if (!xs.length) return -500;
  const lead = Math.max(...xs);
  return clamp(Math.max((lead + Math.min(...xs)) / 2 - 700, lead - 950), -500, length - 1_050);
}

// Who comes first in the drawing: the top lane, and in a lane always the same order.
export const drawOrder = (buggies, seatOf) => [...buggies].map(([id, b]) => [clamp(Math.round(b.y), 0, LANES - 1), seatOf(id), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , id]) => id);

// Arrows for whoever is off the screen: apart from each other, however many are in one lane.
export function spread(list, gap, bottom) {
  const out = [...list].sort((a, b) => a.y - b.y).map((o) => ({ ...o }));
  out.forEach((o, i) => { if (i) o.y = Math.max(o.y, out[i - 1].y + gap); });
  const over = (out.at(-1)?.y ?? 0) - bottom;
  if (over > 0) for (let i = out.length - 1, most = bottom; i >= 0; i--, most -= gap) out[i].y = Math.min(out[i].y, most);
  return out;
}

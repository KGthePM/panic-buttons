// Crater Crashers: one race. See docs/SPEC-crater-crashers.md, the box at the top wins.
// It knows nothing about the room, the phones or the points: that's crater-crashers.js.
//
// - Everything goes by the race's own time (race.t), so a pause stops it all by itself.
// - Times are in ms and count down to 0. Speeds are a second.
// - A racer has a lane and a y, which slides there. What they hit goes by the lane.
// - The heat is a secret: only meOf (their own phone) has it. Never put it in liveOf or tell.
// - The numbers are in client/src/crater/: drive.js, items.js and tracks.js.
import { BUMP, DRIVE, GRID, KEEP, LANES, WARN, helpFor } from '../../client/src/crater/drive.js';
import { BOX_BACK, ITEMS, SKY_COW, oddsFor } from '../../client/src/crater/items.js';
import { onRoad } from '../../client/src/crater/tracks.js';

const STEP = 25; // ms. Longer ones are cut up, so a slow PC doesn't change the race
const NOSE = 8; // the front wheels are this far ahead of x

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const less = (ms, by) => Math.max(0, ms - by);

export function newRace({ track, ids, rng, tell = () => {} }) {
  const race = {
    track, rng, tell, // tell(what, more): something the TV should know
    t: 0, seq: 0,
    craters: onRoad(track, 'O'),
    cows: [], // { n, x, y, by, falls, walk }: walk is when a cow of the herd sets off
    boxes: track.boxes.flatMap((x) => Array.from({ length: LANES }, (_, lane) => ({ x, lane, back: 0 }))),
    meteors: [], // { n, by, left } and on (somebody) or x and lane (a ring on the road)
    herd: null, // { side, comes }
    shower: null, // when the next rings come
    racers: rng.shuffle(ids).map((id, i) => ({
      id, lane: i % LANES, y: i % LANES, x: -GRID.row * Math.floor(i / LANES), v: 0,
      heat: 0, gas: false, seen: 0,
      stall: 0, spin: 0, air: 0, rest: 0, turbo: 0, bump: 0,
      bubble: false, item: null,
      hop: 0, want: 0, wantFor: 0, // a tap or a swipe that can't happen yet
      time: null, // at the flag
      skyCow: false, // used
      streak: 0,
      log: { stalls: 0, craters: 0, cows: 0, meteors: 0, saved: 0, bumps: 0, jumps: 0, streak: 0, landed: 0, trapped: 0, used: {}, heat: 0 },
    })),
  };
  for (const { x, lane } of onRoad(track, 'c')) addCow(race, { x, y: lane });
  return race;
}
const addCow = (race, cow) => { race.cows.push({ n: ++race.seq, by: null, falls: 0, walk: null, ...cow }); };

// ---------- who is where ----------
export const racerOf = (race, id) => race.racers.find((r) => r.id === id);
const going = (race) => race.racers.filter((r) => r.time === null);
// At the flag first, and then by how far they are.
const compare = (a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || b.x - a.x;
export const order = (race) => [...race.racers].sort(compare);
export const placeOf = (race, r) => 1 + race.racers.filter((q) => compare(q, r) < 0).length;
export const allHome = (race) => !going(race).length;
const inLane = (o, lane) => Math.abs((o.y ?? o.lane) - lane) < 0.5;
// The next crater or cow in a lane.
export function nextThing(race, r, lane = r.lane) {
  let best = null;
  for (const list of [race.craters, race.cows]) for (const o of list) if (o.x > r.x + 20 && inLane(o, lane) && (!best || o.x < best.x)) best = o;
  return best;
}
export const isCow = (o) => o.y !== undefined;
// The meteor that's about to hit them, if they stay on the ground.
export const meteorFor = (race, r) => race.meteors.find((m) => (m.on ? m.on === r.id : m.lane === r.lane && Math.abs(r.x + (r.v * m.left) / 1000 - m.x) < race.track.shower.wide + 60));

// ---------- what phones do ----------
const free = (r) => r.time === null && !r.stall && !r.spin;
export function gas(race, r, on) {
  r.gas = on && r.time === null;
  r.seen = race.t;
}
// Any other word from a phone that's holding also says it's still there.
const heard = (race, r) => { r.seen = race.t; };
export function jump(race, r) { heard(race, r); r.hop = KEEP.jump; }
export function changeLane(race, r, by) {
  heard(race, r);
  r.want = clamp(r.want + by, 1 - LANES, LANES - 1);
  r.wantFor = KEEP.lane;
}
export function useItem(race, r) {
  heard(race, r);
  const { item } = r;
  if (!item || !free(r)) return;
  if (item === 'meteor') {
    const on = order(race).find((q) => q.time === null && q !== r); // first place's own goes to second
    if (!on) return;
    race.meteors.push({ n: ++race.seq, by: r.id, on: on.id, left: ITEMS.meteor.warn });
    race.tell('meteor', { by: r.id, on: on.id });
  }
  if (item === 'turbo') r.turbo = ITEMS.turbo.ms;
  if (item === 'bubble') r.bubble = true;
  if (item === 'cow') addCow(race, { x: r.x - ITEMS.cow.behind, y: r.lane, by: r.id });
  if (item !== 'meteor') race.tell(item, { by: r.id });
  r.item = null;
  r.log.used[item] = (r.log.used[item] ?? 0) + 1;
}
export const canSkyCow = (race, r) => r.time !== null && !r.skyCow && !allHome(race);
export function skyCow(race, r, lane) {
  if (!canSkyCow(race, r)) return;
  const [lead] = order(race).filter((q) => q.time === null);
  r.skyCow = true;
  addCow(race, { x: Math.min(lead.x + SKY_COW.ahead, race.track.length - 40), y: lane, by: r.id, falls: SKY_COW.falls, sky: true });
  race.tell('skyCow', { by: r.id, lane });
}

// ---------- the race goes on ----------
export function step(race, ms) {
  for (let left = ms; left > 0; left -= STEP) small(race, Math.min(STEP, left));
}
function small(race, ms) {
  race.t += ms;
  const racing = going(race);
  if (racing.length) { herd(race, racing); shower(race, racing); }
  const lead = Math.max(...racing.map((r) => r.x));
  for (const r of racing) drive(race, r, ms, lead);
  for (const r of race.racers) if (r.time !== null) { r.v *= Math.exp((-1.2 * ms) / 1000); r.x += (r.v * ms) / 1000; }
  // By when they really crossed it, not by who comes first in the list.
  const home = racing.filter((r) => r.x >= race.track.length);
  for (const r of home) {
    r.time = race.t - ((r.x - race.track.length) / r.v) * 1000;
    Object.assign(r, { gas: false, stall: 0, spin: 0, air: 0, turbo: 0, bubble: false, item: null });
  }
  for (const r of home.sort(compare)) race.tell('finish', { id: r.id, place: placeOf(race, r) });
  for (const b of race.boxes) b.back = less(b.back, ms);
  for (const c of race.cows) c.falls = less(c.falls, ms);
  for (const m of race.meteors) { m.left -= ms; if (m.left <= 0) land(race, m); }
  race.meteors = race.meteors.filter((m) => m.left > 0);
}

function drive(race, r, ms, lead) {
  const s = ms / 1000;
  if (r.gas && race.t - r.seen > DRIVE.silent) r.gas = false;
  r.y += clamp(r.lane - r.y, -ms / DRIVE.lane, ms / DRIVE.lane);
  r.bump = less(r.bump, ms);
  if (r.air) { r.air = less(r.air, ms); if (!r.air) r.rest = DRIVE.rest; } else r.rest = less(r.rest, ms);

  if (r.stall || r.spin) {
    r.v *= Math.exp(-DRIVE.stallBrake * s);
    r.heat = less(r.heat, DRIVE.cool * s);
    r.spin = less(r.spin, ms);
    if (r.stall) { r.stall = less(r.stall, ms); if (!r.stall) r.heat = DRIVE.stallTo; }
  } else engine(race, r, ms, lead);
  r.hop = less(r.hop, ms);
  r.wantFor = less(r.wantFor, ms);
  if (!r.wantFor) r.want = 0;
  r.log.heat += r.heat * ms;

  const was = r.x;
  r.x += r.v * s;
  const over = (o) => o.x > was + NOSE && o.x <= r.x + NOSE && inLane(o, r.lane);
  if (r.air) {
    for (const list of [race.craters, race.cows]) for (const o of list) if (!o.falls && over(o)) cleared(r);
  } else if (!r.spin) touch(race, r, over);
}
function engine(race, r, ms, lead) {
  const s = ms / 1000;
  const top = (r.turbo ? ITEMS.turbo.speed : DRIVE.speed * (1 + (DRIVE.hot * r.heat) / 100)) * helpFor(lead - r.x);
  if (r.gas || r.turbo) r.v += (top - r.v) * (1 - Math.exp(-DRIVE.pickUp * s));
  else r.v *= Math.exp(-DRIVE.coast * s);
  if (r.turbo) r.turbo = less(r.turbo, ms);
  else r.heat = clamp(r.heat + (r.gas ? DRIVE.heatUp : -DRIVE.cool) * s, 0, 100);
  if (r.heat >= 100) {
    r.stall = DRIVE.stall;
    r.log.stalls += 1;
    race.tell('stall', { id: r.id });
  } else if (r.air) return;
  else if (r.hop && !r.rest) {
    r.air = DRIVE.air;
    r.hop = 0;
    r.log.jumps += 1;
    race.tell('jump', { id: r.id });
  } else if (r.want && Math.abs(r.y - r.lane) < 0.01) { // one lane after the other
    r.lane = clamp(r.lane + Math.sign(r.want), 0, LANES - 1);
    r.want -= Math.sign(r.want);
  }
}
function cleared(r) {
  r.streak += 1;
  r.log.streak = Math.max(r.log.streak, r.streak);
}

// On the ground: craters, cows, boxes and whoever is in front.
function touch(race, r, over) {
  if (race.craters.some(over)) { hit(race, r, 'crater'); return; }
  const cow = race.cows.find((c) => !c.falls && over(c));
  if (cow) {
    race.cows = race.cows.filter((c) => c !== cow);
    const by = cow.by === r.id ? null : racerOf(race, cow.by);
    if (hit(race, r, 'cow', by?.id, cow.sky) && by) by.log.trapped += 1;
    return;
  }
  const box = !r.item && race.boxes.find((b) => !b.back && over(b));
  if (box) {
    box.back = BOX_BACK;
    const odds = oddsFor(placeOf(race, r), race.racers.length);
    r.item = race.rng.pick(Object.entries(odds).flatMap(([item, n]) => Array(n).fill(item)));
    race.tell('box', { id: r.id });
  }
  const q = !r.bump && race.racers.find((o) => o !== r && o.time === null && !o.air && o.lane === r.lane && o.x - r.x > BUMP.from && o.x - r.x < BUMP.to && r.v - o.v > BUMP.faster);
  if (!q) return;
  r.v = q.v;
  r.bump = BUMP.again;
  r.log.bumps += 1;
  race.tell('bump', { id: r.id, on: q.id });
}
// True if they spin. why: crater, cow or meteor. by: whose cow or meteor it was. sky: the cow fell.
const LOGS = { crater: 'craters', cow: 'cows', meteor: 'meteors' };
function hit(race, r, why, by = null, sky = false) {
  r.streak = 0;
  r.log[LOGS[why]] += 1;
  if (r.bubble) {
    r.bubble = false;
    r.log.saved += 1;
    race.tell('pop', { id: r.id, why, by });
    return false;
  }
  Object.assign(r, { spin: DRIVE.spin, v: 0, turbo: 0 });
  race.tell('spin', { id: r.id, why, by, ...(sky && { sky }) });
  return true;
}

// ---------- meteors, the shower and the herd ----------
function land(race, m) {
  const under = going(race).filter((r) => (m.on ? r.id === m.on : r.lane === m.lane && Math.abs(r.x - m.x) < race.track.shower.wide));
  race.tell('land', { n: m.n });
  for (const r of under) {
    if (r.air) cleared(r);
    else if (hit(race, r, 'meteor', m.by) && m.by && racerOf(race, m.by)) racerOf(race, m.by).log.landed += 1;
  }
}
// Rings on the road, where people in the section will be when they land.
function shower(race, racing) {
  const s = race.track.shower;
  if (!s || race.t < (race.shower ?? 0)) return;
  const inside = racing.filter((r) => r.x >= s.from && r.x < s.to);
  if (!inside.length) return;
  if (race.shower === null) race.tell('shower');
  race.shower = race.t + s.every;
  for (const lane of race.rng.shuffle([...Array(LANES).keys()]).slice(0, s.rings)) {
    const r = race.rng.pick(inside);
    race.meteors.push({ n: ++race.seq, by: null, on: null, lane, x: r.x + (r.v * s.warn) / 1000 + race.rng.int(-s.near, s.near), left: s.warn });
  }
}
function herd(race, racing) {
  const h = race.track.herd;
  if (!h) return;
  if (!race.herd) {
    if (!racing.some((r) => r.x >= h.at - h.near)) return;
    race.herd = { side: race.rng.int(0, 1), comes: race.t + h.warn };
    for (let i = 0; i < h.cows; i++) addCow(race, { x: h.at + i * h.apart, y: -1, walk: race.herd.comes + i * h.after });
    race.tell('herd', { x: h.at, side: race.herd.side, in: h.warn });
  }
  // In over the first few lanes, and back out.
  const there = h.lanes * h.walk;
  for (const c of race.cows) {
    if (c.walk === null) continue;
    const y = -1 + (there - Math.abs(clamp(race.t - c.walk, 0, 2 * there) - there)) / h.walk;
    c.y = race.herd.side ? LANES - 1 - y : y;
  }
  race.cows = race.cows.filter((c) => c.walk === null || race.t < c.walk + 2 * there);
}

// ---------- for the screens ----------
const lookOf = (r) => (r.time !== null ? 'done' : r.spin ? 'spin' : r.stall ? 'stall' : r.turbo ? 'turbo' : 'go');
const dec = (n) => Math.round(n * 100) / 100;
// 20 times a second, to the TV. b: the buggies, best first: [id, x, y, how high (0 to 1), look,
// bubble]. c: cows [n, x, y, still falling (1 to 0)]. m: meteors [n, x, y, ms left, on whom].
// off: boxes that are gone, by number: row by row, from the top lane.
export function liveOf(race) {
  return {
    t: Math.round(race.t),
    b: order(race).map((r) => [r.id, Math.round(r.x), dec(r.y), r.air ? dec(Math.sin((r.air / DRIVE.air) * Math.PI)) : 0, lookOf(r), r.bubble ? 1 : 0]),
    c: race.cows.map((c) => [c.n, Math.round(c.x), dec(c.y), dec(c.falls / SKY_COW.falls)]),
    m: race.meteors.map((m) => { const at = m.on ? racerOf(race, m.on) : m; return [m.n, Math.round(at.x), dec(at.y ?? at.lane), Math.round(m.left), m.on]; }),
    off: race.boxes.flatMap((b, i) => (b.back ? [i] : [])),
  };
}
function warnOf(race, r) {
  if (r.time !== null) return null;
  if (meteorFor(race, r)) return 'meteor';
  const soon = (o, ms) => o && (o.x - r.x) / Math.max(r.v, 60) < ms / 1000;
  const thing = nextThing(race, r);
  if (soon(thing, WARN.danger)) return isCow(thing) ? 'cow' : 'crater';
  return !r.item && race.boxes.some((b) => !b.back && b.lane === r.lane && b.x > r.x && soon(b, WARN.box)) ? 'box' : null;
}
// Only for their own phone. ready: they can jump. skyCow: they may drop one.
export function meOf(race, r) {
  return {
    heat: Math.round(r.heat), place: placeOf(race, r), item: r.item, look: lookOf(r), bubble: r.bubble,
    air: !!r.air, ready: free(r) && !r.air && !r.rest, warn: warnOf(race, r), skyCow: canSkyCow(race, r),
  };
}

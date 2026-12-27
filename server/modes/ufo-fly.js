// This UFO Will Blow, round 4: fly it home, and the landing. Some of you are rockets, the
// others have a cannon and close the holes. See docs/SPEC-ufo.md, section 6.
//
// How it runs:
// - One loop (tick, 20 times a second) moves everything and sends it to the TV (ufo:live).
//   Phones never get that. room:state only goes out when something really changes.
// - Everything goes by the round's own time (rd.t), so a pause stops it all by itself.
// - rd.far is how far they flew. Rocks have a place on the way (at) and never move.
// - Three stretches (legs). In between there's empty space, a count from 3, and new seats.
// - The ship can fly itself (rd.auto): at the start, after a swap and after a pause. It
//   can't be hit then.
// - A rocket whose phone is gone flies along with the others. Holes and cannons only go to
//   people who are here. Somebody who drops out or comes back needs no code of their own.
// - After the last gap everybody has the red button: press on the 1, all together.
import { SILENT, count, isHere, isOn, pay, tell } from './ufo-shared.js';
import { levelOf } from '../../client/src/ufo/ufo-state.js';
import { BEAT_MS, GLOW, HOLD_HOLE, HOLES, SHIP, SPEED, WINDOW, colX, gunAt, shipAt, sideX, swing } from '../../client/src/ufo/fly-state.js';

export const FLY_TICK = 50;
export const LEGS = [3, 3, 2]; // gaps in each stretch
export const GAPS = LEGS.reduce((a, b) => a + b, 0);
export const CRASH = { cost: 3_000, safe: 1_200 }; // after a crash nothing hits for a moment
export const LEAK = { cost: 1_000, every: 3_000 }; // an open hole
export const MISS = { cost: 4_000, tries: 3 }; // the red button
export const AUTO = 2_000; // the ship flies itself for this long
export const COUNT = 3_000; // 3, 2, 1, swap
const FIRST = 1_800; // from there to the first gap: time to get the feel of it
const APART = [0, 1_250, 1_190, 0, 1_120, 1_060, 0, 1_000]; // between two gaps
const WIDE = [1.35, 1.25, 1.15, 1.1, 1, 1, 1, 1];
export const GAP = 150; // half of it, as far as the ends of the ship may be off
const GAP_Y = [370, 670];
const STEP = [95, 235]; // how much higher or lower the next one is
const NEAR = 70; // this close to the rocks is in between them
// What a side does with none, one of two, or all of its rockets on. Down is plus.
const LIFT = { none: 600, half: 130, full: -810 };
const LEVEL = 2.4; // the ship pulls itself straight a bit
const FASTEST = 510;
const SILENT_FOR = 1_000; // no word from a holding phone for this long: it let go
const RELOAD = 650;
const SHOT = 2_000; // a second
const AIMED = 34; // so much next to a rock is still a hit
const SEEN = 60; // what people see on the TV is this old
const LATE = 400; // a tap can be under way for this long
const GRACE = 250; // the last button may still arrive
export const LAND = { first: 2_600, again: 1_500 }; // before the count starts

export const rocketsFor = (n) => (n >= 6 ? 4 : 2);
// Glowing rocks in a gap, by the number of cannons. One person alone gets a rest in between.
export const glowsFor = (guns, k) => (guns <= 1 ? guns * (k % 2) : [1, 2, 3, 3, 4][Math.min(guns, 6) - 2]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const least = (ids, value) => { const low = Math.min(...ids.map(value)); return ids.filter((id) => value(id) === low); };

// ---------- the start ----------
export function newFly(room, crew) {
  const { rng } = room;
  const rd = {
    fly: true,
    crew, t: 0, last: 0, seq: 0,
    y: { l: SHIP.mid, r: SHIP.mid }, v: { l: 0, r: 0 },
    far: 0,
    auto: AUTO, // until then it flies itself
    leg: 0,
    seats: [], // { side, i, by }
    next: null, // the seats after this count
    swapAt: null,
    flown: new Map(crew.map((id) => [id, 0])), // how often somebody had a rocket
    guns: [], // who has a cannon now
    cols: [], // the gaps: { n, at, y, half, hit, done }
    glows: [], // { n, at, y }
    shots: [], // { n, x, y, vx, vy }
    fired: new Map(),
    holds: new Map(), // id -> { from, seen }
    holes: [], // { n, x, by, at: since they have it, leak: when it costs again }
    safe: 0,
    gap: levelOf(room.settings).gap,
    lastY: rng.int(...GAP_Y),
    done: 0, need: GAPS,
    land: null, // { one, tries, presses: id -> how far off, open }
    bots: new Map(),
    sig: '',
    log: { crash: 0, glow: 0, shots: 0, smashed: 0, leaks: 0, shut: 0, off: [] },
  };
  rd.seats = deal(room, rd, crew);
  rd.guns = crew.filter((id) => !rd.seats.some((s) => s.by === id));
  makeLeg(room, rd, SPEED * ((AUTO + FIRST) / 1000));
  return rd;
}
export function startFly(room) {
  room.roundData.last = Date.now();
  room.roundData.sig = '';
}

// Whoever has flown least gets a rocket, so everybody does at least once.
function deal(room, rd, here) {
  const { rng } = room;
  const n = Math.min(here.length, rocketsFor(here.length));
  const now = new Set(rd.seats.map((s) => s.by));
  const line = rng.shuffle(here).sort((a, b) => rd.flown.get(a) - rd.flown.get(b) || now.has(a) - now.has(b));
  const people = rng.shuffle(line.slice(0, n));
  for (const id of people) rd.flown.set(id, rd.flown.get(id) + 1);
  const sides = rocketsFor(here.length) === 4 ? ['l', 'l', 'r', 'r'] : ['l', 'r'];
  return sides.map((side, k) => ({ side, i: k % (sides.length / 2), by: people[k] ?? null }));
}
// The rocks of a stretch, the first ones this far away.
function makeLeg(room, rd, away) {
  const { rng } = room;
  const from = LEGS.slice(0, rd.leg).reduce((a, b) => a + b, 0);
  let at = rd.far + away;
  // The cannons there will be: the swap may still be coming.
  const pilots = new Set((rd.next ?? rd.seats).map((s) => s.by));
  const guns = rd.crew.filter((id) => isHere(room, id) && !pilots.has(id)).length;
  for (let k = from; k < from + LEGS[rd.leg]; k++) {
    if (k > from) at += APART[k];
    const by = rng.int(...STEP);
    const ways = [-by, by].map((d) => rd.lastY + d).filter((y) => y >= GAP_Y[0] && y <= GAP_Y[1]);
    const y = ways.length ? rng.pick(ways) : clamp(rd.lastY + (rd.lastY > SHIP.mid ? -by : by), ...GAP_Y);
    const half = Math.round(GAP * WIDE[k] * rd.gap);
    const before = rd.lastY;
    rd.lastY = y;
    rd.cols.push({ n: ++rd.seq, at: Math.round(at), y, half, hit: false, done: false });
    // Up to three in the gap itself, the fourth on the way there.
    const glows = glowsFor(guns, k);
    const inside = Math.min(3, glows);
    const row = inside === 3 ? half * 0.68 : half * 0.5;
    for (let g = 0; g < inside; g++) rd.glows.push({ n: ++rd.seq, at: Math.round(at + (g % 2) * 40), y: Math.round(y + (g - (inside - 1) / 2) * row * (inside === 2 ? 1.6 : 1)) });
    if (glows > 3) rd.glows.push({ n: ++rd.seq, at: Math.round(at - 420), y: Math.round((before + y) / 2) });
  }
}

// ---------- who does what ----------
const seatOf = (rd, id) => rd.seats.find((s) => s.by === id);
const holeOf = (rd, id) => rd.holes.find((h) => h.by === id);
const holding = (rd, id) => !!id && rd.holds.has(id);
const auto = (rd) => rd.t < rd.auto || !!rd.land;
function settle(room, now) {
  const rd = room.roundData;
  rd.guns = rd.land ? [] : rd.crew.filter((id) => isHere(room, id, now) && !seatOf(rd, id));
  for (const [id, h] of rd.holds) if (rd.t - h.seen > SILENT_FOR || !isOn(room, id)) rd.holds.delete(id);
  // Nobody left to shoot or to close holes: then there are none.
  if (!rd.guns.length) { rd.holes = []; if (!rd.land) rd.glows = []; return; }
  for (const h of rd.holes) if (!rd.guns.includes(h.by)) giveHole(room, h);
}
function giveHole(room, h) {
  const rd = room.roundData;
  const count = (id) => rd.holes.filter((q) => q !== h && q.by === id).length;
  h.by = room.rng.pick(least(rd.guns, count));
  h.at = rd.t;
}
function newHole(room) {
  const rd = room.roundData;
  if (!rd.guns.length || rd.holes.length >= Math.min(HOLES.length, rd.guns.length)) return;
  const free = HOLES.filter((x) => !rd.holes.some((h) => h.x === x));
  const h = { n: ++rd.seq, x: free[0], by: null, at: rd.t, leak: rd.t + LEAK.every };
  rd.holes.push(h);
  giveHole(room, h);
  tell(room, 'hole', { by: h.by });
}

// ---------- what phones do ----------
// at: when it happened, by the clock everybody shares, in the round's own time.
const when = (rd, at) => { const now = Date.now(); return rd.t + (now - rd.last) - (Number.isFinite(at) ? clamp(now - at, 0, LATE) : 0); };
// A rocket, or a thumb on a hole. Also from player:still, so a finger that stayed down
// through a pause carries on.
export function holdFly(room, id) {
  const rd = room.roundData;
  if (room.timer.paused || rd.land || !(seatOf(rd, id) || holeOf(rd, id))) return SILENT;
  const known = rd.holds.get(id);
  rd.holds.set(id, { from: known?.from ?? rd.t, seen: rd.t });
  return SILENT;
}
export function letGoFly(room, id) {
  room.roundData.holds.delete(id);
  return SILENT;
}
export function fire(room, id, { at } = {}) {
  const rd = room.roundData;
  const i = rd.guns.indexOf(id);
  if (i < 0 || room.timer.paused || holeOf(rd, id) || rd.t - (rd.fired.get(id) ?? -RELOAD) < RELOAD) return SILENT;
  rd.fired.set(id, rd.t);
  const a = (swing(when(rd, at) - SEEN, i) * Math.PI) / 180;
  rd.shots.push({ n: ++rd.seq, by: id, ...gunAt(rd.y, i), vx: Math.cos(a) * SHOT, vy: Math.sin(a) * SHOT });
  rd.log.shots += 1;
  tell(room, 'shot', { by: id });
  return SILENT;
}
// The red button. One press every try, and it counts from when the thumb came down.
export function press(room, id, { at } = {}) {
  const rd = room.roundData;
  const { land } = rd;
  if (!land || land.open || room.timer.paused || !rd.crew.includes(id) || land.presses.has(id)) return SILENT;
  const off = when(rd, at) - land.one;
  if (off < -2 * BEAT_MS) return SILENT; // it isn't counting yet: just a nervous thumb
  land.presses.set(id, Math.round(off));
  tell(room, 'press', { by: id });
  return {};
}

// ---------- the ship ----------
function steer(room, side, dt) {
  const rd = room.roundData;
  const other = rd.y[side === 'l' ? 'r' : 'l'];
  const y = rd.y[side];
  const mine = rd.seats.filter((s) => s.side === side);
  const people = mine.filter((s) => s.by && isOn(room, s.by));
  if (auto(rd) || !people.length) {
    // By itself: to the next gap, or level with whoever still flies the other side.
    const alone = !auto(rd) && rd.seats.some((s) => s.side !== side && s.by && isOn(room, s.by));
    const to = alone ? other : aimFor(rd, side);
    const with_ = alone ? rd.v[side === 'l' ? 'r' : 'l'] : 0; // as fast as they go
    rd.v[side] += clamp((to - y) * 16 - (rd.v[side] - with_) * 7, -1_500, 1_500) * dt;
  } else {
    // A rocket without a phone does what the one next to it does.
    const on = people.filter((s) => holding(rd, s.by)).length;
    rd.v[side] += ((on === people.length ? LIFT.full : on ? LIFT.half : LIFT.none) + (other - y) * LEVEL) * dt;
    rd.v[side] *= 1 - 0.5 * dt;
  }
  rd.v[side] = clamp(rd.v[side], -FASTEST, FASTEST);
}
// Where that side has to be next.
const aimFor = (rd, side) => (rd.land ? SHIP.mid : rd.cols.find((c) => colX(c.at, rd.far) > sideX[side] - NEAR - 15)?.y ?? SHIP.mid);
function move(room, dt) {
  const rd = room.roundData;
  for (let k = 0; k < 3; k++) { // small steps, or it would bounce
    const s = dt / 3_000;
    steer(room, 'l', s);
    steer(room, 'r', s);
    for (const side of ['l', 'r']) {
      rd.y[side] += rd.v[side] * s;
      if (rd.y[side] < SHIP.top) { rd.y[side] = SHIP.top; rd.v[side] = Math.max(60, rd.v[side]); }
      if (rd.y[side] > SHIP.low) { rd.y[side] = SHIP.low; rd.v[side] = Math.min(-120, rd.v[side]); }
    }
  }
  rd.far += (SPEED * dt) / 1000;
}
const PARTS = [-SHIP.half, -SHIP.half / 2, 0, SHIP.half / 2, SHIP.half];
function crash(room, what) {
  const rd = room.roundData;
  rd.safe = rd.t + CRASH.safe;
  rd.v.l *= -0.4;
  rd.v.r *= -0.4;
  pay(room, CRASH.cost);
  rd.sig = '';
  tell(room, what, { cost: CRASH.cost });
  newHole(room);
}
function rocks(room) {
  const rd = room.roundData;
  const safe = () => auto(rd) || rd.t < rd.safe;
  for (const c of rd.cols) {
    const x = colX(c.at, rd.far);
    if (!c.hit && !safe() && PARTS.some((dx) => Math.abs(x - SHIP.x - dx) < NEAR && Math.abs(shipAt(rd.y, dx) - c.y) > c.half)) {
      c.hit = true;
      rd.log.crash += 1;
      crash(room, 'crash');
    }
    if (!c.done && x < sideX.l - NEAR) { c.done = true; rd.done += 1; tell(room, 'gap', { done: rd.done }); }
  }
  for (const g of [...rd.glows]) {
    const x = colX(g.at, rd.far);
    const dx = clamp(x - SHIP.x, -SHIP.half, SHIP.half);
    if (Math.hypot(x - SHIP.x - dx, g.y - shipAt(rd.y, dx)) > GLOW + 30) { if (x < -100) rd.glows = rd.glows.filter((q) => q !== g); continue; }
    rd.glows = rd.glows.filter((q) => q !== g); // it breaks on the ship
    if (!safe()) { rd.log.glow += 1; crash(room, 'bump'); }
  }
  rd.cols = rd.cols.filter((c) => colX(c.at, rd.far) > -200);
}
function shoot(room, dt) {
  const rd = room.roundData;
  const s = dt / 1000;
  rd.shots = rd.shots.filter((b) => {
    // Along the whole way it went, or a fast one would jump over a rock.
    for (let k = 1; k <= 4; k++) {
      const [x, y] = [b.x + (b.vx * s * k) / 4, b.y + (b.vy * s * k) / 4];
      const g = rd.glows.find((q) => Math.hypot(colX(q.at, rd.far) - x, q.y - y) < GLOW + AIMED);
      if (!g) continue;
      rd.glows = rd.glows.filter((q) => q !== g);
      rd.log.smashed += 1;
      tell(room, 'smash', { by: b.by, x: Math.round(colX(g.at, rd.far)), y: g.y });
      return false;
    }
    b.x += b.vx * s;
    b.y += b.vy * s;
    return b.x < 2_000 && b.y > -50 && b.y < 1_050;
  });
}
function holes(room) {
  const rd = room.roundData;
  for (const h of [...rd.holes]) {
    const by = rd.holds.get(h.by);
    // Somebody with two holes does them one after the other.
    if (by && holeOf(rd, h.by) === h && rd.t - Math.max(h.at, by.from) >= HOLD_HOLE) {
      rd.holes = rd.holes.filter((q) => q !== h);
      rd.holds.delete(h.by);
      rd.log.shut += 1;
      tell(room, 'shut', { by: h.by });
    } else if (rd.t >= h.leak) {
      h.leak += LEAK.every;
      rd.log.leaks += 1;
      pay(room, LEAK.cost);
      rd.sig = '';
      tell(room, 'leak');
    }
  }
}

// ---------- between the stretches ----------
function legs(room, now) {
  const rd = room.roundData;
  if (rd.swapAt !== null) {
    if (rd.t < rd.swapAt) return;
    rd.seats = rd.next;
    rd.next = rd.swapAt = null;
    rd.holds.clear();
    rd.auto = rd.t + AUTO;
    settle(room, now);
    tell(room, 'seats');
    return;
  }
  if (rd.done < LEGS.slice(0, rd.leg + 1).reduce((a, b) => a + b, 0)) return;
  if (rd.leg === LEGS.length - 1) {
    rd.land = { one: rd.t + LAND.first + 2 * BEAT_MS, tries: 0, presses: new Map(), open: null };
    Object.assign(rd, { holes: [], shots: [], glows: [] });
    rd.holds.clear();
    settle(room, now);
    tell(room, 'button');
    return;
  }
  rd.leg += 1;
  rd.next = deal(room, rd, rd.crew.filter((id) => isHere(room, id, now)));
  rd.swapAt = rd.t + COUNT;
  makeLeg(room, rd, SPEED * ((COUNT + AUTO + FIRST) / 1000));
}
// True when the parachute is open.
function landing(room) {
  const rd = room.roundData;
  const { land } = rd;
  if (rd.t < land.one + WINDOW + GRACE) return false;
  // Whoever's phone just dropped doesn't count against the others.
  const on = rd.crew.filter((id) => isOn(room, id));
  if (!on.length) { again(rd); return false; }
  const off = on.map((id) => land.presses.get(id));
  rd.log.off.push(off.filter((o) => o !== undefined).map((o) => o).join(' '));
  if (off.every((o) => o !== undefined && Math.abs(o) <= WINDOW)) { land.open = 'straight'; return true; }
  land.tries += 1;
  for (const id of on) if (land.presses.get(id) < -WINDOW) count(room, id, 'early');
  pay(room, MISS.cost);
  // Too early is worth a joke, too late is just late.
  tell(room, 'missed', { cost: MISS.cost, early: off.some((o) => o < -WINDOW) });
  if (land.tries >= MISS.tries) { land.open = 'sideways'; return true; }
  again(rd);
  return false;
}
function again(rd) {
  rd.land.one = rd.t + LAND.again + 2 * BEAT_MS;
  rd.land.presses.clear();
  rd.sig = '';
}

// After a pause the ship flies itself for a moment, and the red button counts again.
export function resumeFly(room) {
  const rd = room.roundData;
  rd.last = Date.now();
  rd.auto = Math.max(rd.auto, rd.t + AUTO);
  rd.holds.clear();
  if (rd.land && !rd.land.open) again(rd);
  rd.sig = '';
}

// ---------- the loop ----------
// True when they're home.
export function tickFly(room) {
  const rd = room.roundData;
  const now = Date.now();
  const dt = Math.min(150, Math.max(0, now - rd.last)); // a busy PC makes no jumps
  rd.last = now;
  rd.t += dt;
  settle(room, now);
  botsWork(room);
  move(room, dt);
  if (rd.land) { if (landing(room)) return true; } else {
    shoot(room, dt);
    rocks(room);
    holes(room);
    legs(room, now);
  }
  if (room.tvSockets.size) room.io.to([...room.tvSockets]).emit('ufo:live', liveFly(room));
  // Only when something changed that isn't in there.
  const sig = JSON.stringify([rd.leg, rd.done, rd.seats, rd.next, rd.guns, rd.cols.map((c) => [c.n, c.hit]), rd.glows.map((g) => g.n), rd.holes.map((h) => [h.n, h.by, sinceOf(rd, h)]), rd.auto > rd.t, rd.land?.one, rd.last - rd.t]);
  if (sig !== rd.sig) { rd.sig = sig; room.broadcast(); }
  return false;
}
export function flyLog(rd) {
  const { crash: hit, glow, shots, smashed, leaks, shut, off } = rd.log;
  return `${rd.done} of ${rd.need} gaps, ${hit} crashes, ${glow} glowing rocks hit, ${smashed} shot with ${shots} shots, holes: ${shut} closed and ${leaks}s lost, red button: ${off.map((o) => `[${o}]`).join(' ') || 'never'} ms off${rd.land?.open ? `, ${rd.land.open}` : ''}`;
}

// ---------- for the screens ----------
const sinceOf = (rd, h) => { const by = rd.holds.get(h.by); return by && holeOf(rd, h.by) === h ? Math.max(h.at, by.from) : null; };
// 20 times a second, to the TV. y: the two sides, far: the way, g: where the cannons point,
// s: shots, f: whose rocket is on, x: just hit something.
export function liveFly(room) {
  const rd = room.roundData;
  return {
    y: [Math.round(rd.y.l), Math.round(rd.y.r)],
    far: Math.round(rd.far),
    g: rd.guns.map((_, i) => Math.round(swing(rd.t, i) * 10) / 10),
    s: rd.shots.map((b) => [b.n, Math.round(b.x), Math.round(b.y)]),
    f: rd.seats.map((s) => (auto(rd) || !s.by || !isOn(room, s.by) ? 2 : holding(rd, s.by) ? 1 : 0)),
    x: rd.t < rd.safe ? 1 : 0,
  };
}
export function flyView(room) {
  const rd = room.roundData;
  const real = (t) => (t === null ? null : rd.last + (t - rd.t)); // the round's time on the shared clock
  const { land } = rd;
  return {
    leg: rd.leg,
    seats: rd.seats,
    next: rd.next,
    guns: rd.guns,
    auto: auto(rd),
    swapAt: real(rd.swapAt),
    cols: rd.cols.map(({ n, at, y, half, hit }) => ({ n, at, y, half, hit })),
    glows: rd.glows,
    holes: rd.holes.map((h) => ({ n: h.n, x: h.x, by: h.by, since: real(sinceOf(rd, h)) })),
    land: land && { one: real(land.one), tries: land.tries, pressed: [...land.presses.keys()], open: land.open },
    live: liveFly(room), // for a TV that was just opened
  };
}

// ---------- dev bots ----------
// All guesses. t: slower above 1. aim: how far off they fly, in pixels. shoot: how often
// they fire when a rock is in front. press: how far off the 1 they are, in ms, and early:
// how often somebody can't wait.
export const flySkill = { t: 1, aim: 45, shoot: 0.55, press: 170, early: 0.03 };
function botsWork(room) {
  const rd = room.roundData;
  const { rng } = room;
  const bell = () => rng.next() + rng.next() + rng.next() - 1.5; // mostly near 0, never past 1.5
  for (const id of rd.crew) {
    if (!room.botPlays(id)) continue;
    const mind = rd.bots.get(id) ?? { at: 0, off: 0, col: null, hole: null, one: null };
    rd.bots.set(id, mind);
    if (rd.land) {
      if (mind.one !== rd.land.one) Object.assign(mind, { one: rd.land.one, at: rd.land.one + (rng.next() < flySkill.early ? -BEAT_MS : bell() * 2 * flySkill.press) });
      if (rd.t >= mind.at) room.act(id, 'player:press', { at: Date.now() });
      continue;
    }
    const seat = seatOf(rd, id);
    if (seat) {
      if (rd.holds.has(id)) rd.holds.get(id).seen = rd.t;
      if (rd.t < mind.at) continue;
      mind.at = rd.t + rng.int(80, 200) * flySkill.t;
      const col = rd.cols.find((c) => colX(c.at, rd.far) > sideX[seat.side] - NEAR);
      if (col?.n !== mind.col) Object.assign(mind, { col: col?.n, off: bell() * 1.6 * flySkill.aim });
      const up = rd.y[seat.side] - (col?.y ?? SHIP.mid) - mind.off + rd.v[seat.side] * 0.36 > 0;
      if (up !== rd.holds.has(id)) room.act(id, up ? 'player:hold' : 'player:letGo');
      continue;
    }
    const hole = holeOf(rd, id);
    if (hole) {
      if (mind.hole !== hole.n) Object.assign(mind, { hole: hole.n, at: rd.t + rng.int(500, 1_100) * flySkill.t });
      if (rd.t >= mind.at) room.act(id, 'player:hold');
      continue;
    }
    const i = rd.guns.indexOf(id);
    if (i < 0 || rd.t < mind.at) continue;
    const from = gunAt(rd.y, i);
    const a = swing(rd.t - SEEN, i);
    const seen = rd.glows.some((g) => {
      const dx = colX(g.at, rd.far) - from.x;
      if (dx < 120 || dx > 1_200) return false;
      const lead = dx * (1 - SPEED / (SHOT + SPEED));
      return Math.abs((Math.atan2(g.y - from.y, lead) * 180) / Math.PI - a) < 5;
    });
    if (!seen) continue;
    mind.at = rd.t + rng.int(400, 900) * flySkill.t;
    if (rng.next() < flySkill.shoot) room.act(id, 'player:fire', { at: Date.now() });
  }
}

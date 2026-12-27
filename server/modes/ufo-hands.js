// This UFO Will Blow, round 2: all hands. Everybody's hand is on the TV, and they do
// jobs together that nobody can do alone. See docs/SPEC-ufo.md, section 4.
//
// How it runs:
// - Phones are touchpads: they send how far a thumb went (move) and taps (grab, let go).
// - One loop (tick, 20 times a second) moves everything and sends it to the TV (ufo:live).
//   Phones never get that. room:state only goes out when something really changes.
// - Everything goes by the round's own time (rd.t), so a pause stops it all by itself.
// - A job is a list of slots, the things to grab. for: who should, by: who does. Anybody
//   may take anything: then they swap jobs with whoever it was for.
// - fit() makes the slots match the people who are here. Somebody who drops out or comes
//   back needs no code of their own.
//
// From 6 players there are two machines (bays). Both have two jobs of their own, and
// then there's one long snake through both.
import { SILENT, isHere, isOn, longest, pay, tell } from './ufo-shared.js';
import { LEVELS, levelOf } from '../../client/src/ufo/ufo-state.js';
import { BIN, CRATE, HAND_Y, MAGNET, PULL, SLOT, gripsX, homes, inside, middles, reach, slotAt, socketAt, under } from '../../client/src/ufo/hands-state.js';

export const HANDS_TICK = 50;
export const OUCH = { cost: 3_000, dizzy: 1_200 };
const holdFor = ({ lid }) => ({ tired: lid - 2_000, slam: lid }); // how long a lid can be held open
export const HOLD = holdFor(LEVELS.captain);
export const GAIN = { x: 3.3, y: 3 }; // a phone's width moves your hand 3.3 times as far
const FAST = 400; // more than this in one message is nonsense
export const GRAB = 135; // this close is close enough
const OWN = 60;
const OPEN = 0.6; // the lid: far enough up to get in and out
const SHUT = 0.25; // and here it hits fingers
const SAG = [0.09, 0.3]; // how fast it sinks if nobody lifts, a second: fresh and tired
const LIFT = 210; // so much hand for the whole way up
const TUG = 300; // so much hand for a full pull. A gentle one gets there too, only slower
const STRETCH = 185; // the magnet got this far away from a hand: it slips out
const LEASH = 150; // ...but a quick thumb can't tear it out by itself
const MAGNET_SPEED = 620;
const BREAK = 900; // between two jobs
const most = (n) => Math.ceil(n * 0.6 - 1e-9);
export const liftersFor = most; // of so many handles
export const carriersFor = (n) => Math.max(Math.min(3, n), most(n));
export const pullersFor = (n) => Math.max(Math.min(2, n), most(n));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const go = (v, to, step) => (Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step);
const HEAVY = ['dead', 'fresh', 'wires', 'magnet']; // what a machine can have before the snake

// ---------- the start ----------
export function newHands(room, crew) {
  const { rng } = room;
  const two = crew.length >= 6;
  const people = rng.shuffle(crew);
  const half = Math.ceil(people.length / 2);
  // With two machines the four jobs are split, so both sides have something else to look at.
  const kinds = rng.shuffle(HEAVY);
  const bay = (list, i) => ({
    crew: list,
    // The old battery has to come out before the new one goes in.
    todo: kinds.slice(i * 2, i * 2 + 2).sort((a, b) => (a === 'fresh' && b === 'dead' ? 1 : a === 'dead' && b === 'fresh' ? -1 : 0)),
    job: null,
    startAt: 0,
    free: false, // done here: they may reach over
    here: '',
  });
  const rd = {
    hands: new Map(), // id -> { x, y, home, bay, dizzy: until, shut: until }
    crew, two, t: 0, last: 0, seq: 0,
    hold: holdFor(levelOf(room.settings)),
    bays: two ? [bay(people.slice(0, half), 0), bay(people.slice(half), 1)] : [bay(people, 0)],
    snake: false, // the last job has begun
    done: 0, need: two ? 5 : 3,
    hadBattery: new Set(),
    bots: new Map(),
    goals: {},
    sig: '',
    log: { ouch: 0, slams: 0, drops: 0, times: [] },
  };
  rd.bays.forEach((b, i) => homes(b.crew.length, two, i).forEach((at, k) => rd.hands.set(b.crew[k], { ...at, home: at.x, bay: i, dizzy: 0, shut: 0 })));
  return rd;
}
export function startHands(room) {
  const rd = room.roundData;
  rd.last = Date.now();
  settle(room, rd.last);
  rd.sig = '';
}

// ---------- jobs ----------
const jobsOn = (rd) => rd.bays.map((b) => b.job).filter(Boolean);
const slotOf = (rd, id) => { for (const job of jobsOn(rd)) { const s = job.slots.find((q) => q.by === id); if (s) return { job, s }; } return null; };
const heldIn = (job, k) => job.slots.filter((s) => s.k === k && s.by);
const slotsIn = (job, k) => job.slots.filter((s) => s.k === k);
const drop = (job) => { for (const s of job.slots) s.by = null; };
const whoIn = (rd, job) => (job.kind === 'snake' ? rd.crew : rd.bays[job.bay].crew);
const bringHome = (job) => { const at = job.kind === 'dead' ? SLOT : CRATE; job.thing = { x: job.cx + at.x, y: at.y }; };

function newJob(room, bay, kind) {
  const rd = room.roundData;
  const cx = middles(rd.two)[bay];
  const job = { id: ++rd.seq, kind, bay, cx, two: rd.two, slots: [], from: rd.t };
  if (kind === 'dead' || kind === 'fresh') {
    Object.assign(job, { lid: 0, up: false, strain: 0, creaked: false, placed: false, putter: null });
    bringHome(job);
    job.slots.push({ k: 'bat', i: 0, for: null, by: null });
  }
  if (kind === 'magnet') Object.assign(job, { mag: { x: cx + MAGNET.from.x, y: MAGNET.from.y }, air: false });
  if (kind === 'snake') job.pull = 0;
  if (kind === 'wires') {
    const n = Math.max(2, whoIn(rd, job).filter((id) => isHere(room, id)).length);
    job.slots = tangle(room.rng, n);
  }
  rd.bays[bay].job = job;
  fit(room, job, Date.now());
}
// Wires that cross, and none that has to wait for more than two others in a row.
export function tangle(rng, n) {
  for (let i = 0; ; i++) {
    const to = rng.shuffle([...Array(n).keys()]);
    const rank = rng.shuffle([...Array(n).keys()]);
    const slots = to.map((t, k) => ({ k: 'plug', i: k, to: t, rank: rank[k], for: null, by: null, done: false }));
    const deep = (s) => 1 + Math.max(0, ...under(slots, s).map(deep));
    const depth = Math.max(...slots.map(deep));
    const alone = slots.filter((s) => !slots.some((q) => under(slots, s).includes(q) || under(slots, q).includes(s))).length;
    if (depth >= 2 && depth <= 3 && (alone <= n % 2 || i > 300)) return slots;
  }
}
// The slots for whoever is here, and everybody gets one.
function fit(room, job, now) {
  const rd = room.roundData;
  const here = whoIn(rd, job).filter((id) => isHere(room, id, now));
  for (const s of job.slots) {
    if (s.by && !isHere(room, s.by, now)) letGo(room, job, s, true);
    if (s.for && !here.includes(s.for)) s.for = null;
  }
  // As many as there are people. Those somebody has in their hand stay.
  const resize = (k, n) => {
    const all = slotsIn(job, k).sort((a, b) => !!b.by - !!a.by);
    while (all.length < n) all.push({ k, i: 0, for: null, by: null, ...(k === 'h' ? { lift: 0 } : k === 'tail' ? { tug: 0 } : {}) });
    const keep = all.slice(0, n).sort((a, b) => a.i - b.i);
    keep.forEach((s, i) => { s.i = i; });
    job.slots = [...keep, ...job.slots.filter((s) => s.k !== k)];
  };
  if (job.kind === 'dead' || job.kind === 'fresh') resize('h', here.length < 2 ? 0 : Math.min(4, here.length - 1));
  if (job.kind === 'magnet') resize('mag', Math.max(1, here.length));
  if (job.kind === 'snake') resize('tail', Math.max(1, here.length));
  const mine = (id) => job.slots.filter((s) => s.for === id && !s.done).length;
  const open = () => job.slots.filter((s) => !s.for && !s.done);
  // On the long snake everybody pulls on their own side.
  let people = room.rng.shuffle(here.filter((id) => !mine(id)));
  if (job.kind === 'snake') people.sort((a, b) => rd.hands.get(a).x - rd.hands.get(b).x);
  // Not the same person at the battery every time.
  const bat = open().find((s) => s.k === 'bat');
  if (bat && people.length) {
    bat.for = people.find((id) => !rd.hadBattery.has(id)) ?? people[0];
    rd.hadBattery.add(bat.for);
    people = people.filter((id) => id !== bat.for);
  }
  for (const id of people) { const s = open()[0]; if (s) s.for = id; }
  for (const s of open()) if (here.length) s.for = here.reduce((a, b) => (mine(b) < mine(a) ? b : a));
}
function finishJob(room, job) {
  const rd = room.roundData;
  const b = rd.bays[job.bay];
  drop(job);
  b.job = null;
  b.startAt = rd.t + BREAK;
  rd.done += 1;
  rd.log.times.push(`${job.kind} ${((rd.t - job.from) / 1000).toFixed(0)}s`);
  tell(room, 'job', { kind: job.kind, done: rd.done });
  if (job.kind !== 'snake' && !b.todo.length) b.free = true;
}
// The next job where there's none. True once the snake is out.
function nextJobs(room) {
  const rd = room.roundData;
  if (rd.done >= rd.need) return true;
  if (rd.snake) return false;
  rd.bays.forEach((b, i) => { if (!b.job && b.todo.length && rd.t >= b.startAt) newJob(room, i, b.todo.shift()); });
  if (rd.bays.every((b) => !b.job && !b.todo.length && rd.t >= b.startAt)) {
    rd.snake = true;
    for (const b of rd.bays) b.free = true;
    newJob(room, 0, 'snake');
    tell(room, 'snake');
  }
  return false;
}
// Who works where. A side with nobody left, or one person alone, gets somebody from the
// other one.
function settle(room, now) {
  const rd = room.roundData;
  const here = (b) => b.crew.filter((id) => isHere(room, id, now));
  if (rd.two && !rd.snake) for (const [i, b] of rd.bays.entries()) {
    const other = rd.bays[1 - i];
    if (b.free || here(b).length > 1) continue;
    const can = here(other).filter((id) => !slotOf(rd, id));
    if (here(other).length < (other.free || !here(b).length ? 2 : 4) || !can.length) continue;
    const id = room.rng.pick(can);
    other.crew = other.crew.filter((q) => q !== id);
    b.crew.push(id);
    rd.hands.get(id).bay = i;
    tell(room, 'over', { by: id });
  }
  for (const b of rd.bays) {
    const key = (rd.snake ? rd.crew.filter((id) => isHere(room, id, now)) : here(b)).join();
    if (key === b.here) continue;
    b.here = key;
    if (b.job) fit(room, b.job, now);
  }
  for (const h of rd.hands.values()) { const [a, z] = reach(rd.two, h.bay, rd.bays[h.bay].free); h.x = clamp(h.x, a, z); }
}

// ---------- hands ----------
// Where a hand really is: on a handle or a tail it goes where that goes.
export function handAt(rd, id) {
  const h = rd.hands.get(id);
  const has = slotOf(rd, id);
  if (has?.s.k === 'h') return slotAt(has.job, has.s);
  if (has?.s.k === 'tail') { const at = slotAt(has.job, has.s); return { x: at.x + has.s.tug * 45, y: at.y }; }
  return { x: h.x, y: h.y };
}
const carrying = (job) => job.slots.some((s) => s.k === 'bat' && s.by);
function follow(rd, id) {
  const h = rd.hands.get(id);
  const has = slotOf(rd, id);
  if (has?.s.k === 'bat') has.job.thing = { x: h.x, y: h.y - 14 };
}
export function move(room, id, { dx, dy }) {
  const rd = room.roundData;
  const h = rd.hands.get(id);
  if (!h || room.timer.paused || rd.t < h.dizzy || !Number.isFinite(dx) || !Number.isFinite(dy)) return SILENT;
  const [mx, my] = [clamp(dx, -FAST, FAST) * GAIN.x, clamp(dy, -FAST, FAST) * GAIN.y];
  const has = slotOf(rd, id);
  const s = has?.s;
  if (s?.k === 'h') { s.lift = clamp(s.lift - my / LIFT, 0, 1); return SILENT; }
  // Back to the left is a thumb getting ready for the next pull.
  if (s?.k === 'tail') { s.tug = clamp(s.tug + Math.max(0, mx) / TUG, 0, 1); return SILENT; }
  const [a, z] = reach(rd.two, h.bay, rd.bays[h.bay].free);
  h.x = clamp(h.x + mx, a, z);
  h.y = clamp(h.y + my, ...HAND_Y);
  if (s?.k === 'mag') {
    const grip = slotAt(has.job, s);
    const k = LEASH / Math.max(LEASH, near(h, grip));
    Object.assign(h, { x: grip.x + (h.x - grip.x) * k, y: grip.y + (h.y - grip.y) * k });
  }
  follow(rd, id);
  return SILENT;
}
// Can this be grabbed now? Not what's behind a lid.
const canTake = (job, s) => !s.by && !s.done && !(s.k === 'bat' && (job.placed || (job.lid < OPEN && inside(job.thing, job.cx))));
export function tap(room, id) {
  const rd = room.roundData;
  const h = rd.hands.get(id);
  if (!h || room.timer.paused || rd.t < h.dizzy) return SILENT;
  h.shut = rd.t + 220; // it always closes for a moment, so you see that your tap arrived
  const has = slotOf(rd, id);
  if (has) { Object.assign(h, handAt(rd, id)); letGo(room, has.job, has.s); return SILENT; }
  // The nearest thing, but rather your own: that one you may miss by a bit more.
  const all = jobsOn(rd).flatMap((job) => job.slots.filter((q) => canTake(job, q)).map((q) => ({ job, s: q, far: near(h, slotAt(job, q)) - (q.for === id ? OWN : 0) })));
  const [best] = all.filter((c) => c.far < GRAB - (c.s.for === id ? OWN / 2 : 0)).sort((x, y) => x.far - y.far);
  if (!best) return SILENT;
  const { job, s } = best;
  if (s.for !== id) { // they swap
    const mine = job.slots.find((q) => q.for === id && !q.by && !q.done);
    if (mine) { mine.for = s.for; s.for = id; }
  }
  s.by = id;
  if (s.k === 'h') { s.lift = Math.max(0, job.lid - 0.1); s.since = rd.t; }
  if (s.k === 'tail') s.tug = 0;
  if (s.k === 'bat') follow(rd, id);
  tell(room, 'grab', { by: id });
  return SILENT;
}
// gone: their phone is, so nothing is judged.
function letGo(room, job, s, gone = false) {
  const rd = room.roundData;
  const id = s.by;
  const h = rd.hands.get(id);
  s.by = null;
  if (s.k === 'bat') {
    if (job.kind === 'dead' && !gone && near(h, { x: job.cx + BIN.x, y: BIN.y }) < 150) { finishJob(room, job); return; }
    if (!inside(job.thing, job.cx)) { job.thing.y = Math.max(job.thing.y, 690); return; } // it lies where it fell
    if (job.kind === 'fresh' && !gone && job.lid >= OPEN) {
      Object.assign(job, { placed: true, putter: id, thing: { x: job.cx + SLOT.x, y: SLOT.y } });
      tell(room, 'putin', { by: id });
    } else bringHome(job);
  }
  if (s.k === 'plug' && !gone) {
    const to = socketAt(job, s);
    if (near(h, to) > 95) return;
    if (under(job.slots, s).length) { tell(room, 'under', { by: id }); return; }
    s.done = true;
    tell(room, 'plugged', { by: id });
    if (slotsIn(job, 'plug').every((q) => q.done)) finishJob(room, job);
  }
}

// ---------- the loop ----------
function lid(room, job, dt) {
  const rd = room.roundData;
  const handles = slotsIn(job, 'h');
  const held = handles.filter((s) => s.by);
  const strong = held.length > 0 && held.length >= liftersFor(handles.length);
  // A phone that just dropped keeps holding: letting go slowly beats a slam.
  for (const s of held) if (job.up) longest(room, s.by, 'hold', rd.t - s.since);
  for (const s of held) if (isOn(room, s.by)) s.lift = clamp(s.lift - (SAG[job.strain > rd.hold.tired ? 1 : 0] * dt) / 1000, 0, 1);
  const to = !handles.length ? 1 : strong ? held.reduce((a, s) => a + s.lift, 0) / held.length : 0;
  job.lid = go(job.lid, to, ((to > job.lid ? 3 : strong ? 1.5 : 5) * dt) / 1000);
  if (job.lid >= OPEN) job.up = true;
  if (job.lid > SHUT && job.up && handles.length) job.strain += dt;
  if (job.strain > rd.hold.tired && !job.creaked) { job.creaked = true; tell(room, 'creak'); }
  if (job.strain >= rd.hold.slam) for (const s of held) { Object.assign(rd.hands.get(s.by), slotAt(job, s)); s.by = null; }
  if (!job.up || job.lid > SHUT) return;
  // It's down again, on whatever was in the way.
  Object.assign(job, { up: false, strain: 0, creaked: false });
  for (const s of handles) s.lift = 0;
  rd.log.slams += 1;
  const hit = [...rd.hands].filter(([id, h]) => isOn(room, id) && inside(h, job.cx) && !handles.some((s) => s.by === id));
  for (const [id, h] of hit) {
    const s = slotOf(rd, id)?.s;
    if (s) s.by = null;
    Object.assign(h, { dizzy: rd.t + OUCH.dizzy, y: 850 });
  }
  if (!job.placed && !carrying(job) && inside(job.thing, job.cx)) bringHome(job);
  if (hit.length) { rd.log.ouch += hit.length; pay(room, OUCH.cost); tell(room, 'ouch', { who: hit.map(([id]) => id), cost: OUCH.cost }); }
  else tell(room, 'slam');
}
function battery(room, job, dt) {
  lid(room, job, dt);
  if (job.placed && !(isHere(room, job.putter) && inside(handAt(room.roundData, job.putter), job.cx))) finishJob(room, job);
}
function magnet(room, job, dt) {
  const rd = room.roundData;
  const grips = slotsIn(job, 'mag');
  const off = gripsX(grips.length);
  const { mag, cx } = job;
  // Whoever is too far away loses it.
  for (const s of grips) if (s.by && near(handAt(rd, s.by), slotAt(job, s)) > STRETCH) { tell(room, 'slip', { by: s.by }); s.by = null; }
  const held = grips.filter((s) => s.by);
  const over = Math.abs(mag.x - cx) < MAGNET.wall;
  const ground = over ? MAGNET.top : MAGNET.floor;
  if (held.length < carriersFor(grips.length)) {
    if (job.air && mag.y < ground - 40) { drop(job); rd.log.drops += 1; tell(room, 'thud'); }
    job.air = false;
    mag.y = Math.min(ground, mag.y + (1_500 * dt) / 1000);
    return;
  }
  job.air = true;
  const to = held.reduce((a, s) => { const h = rd.hands.get(s.by); return { x: a.x + (h.x - off[s.i]) / held.length, y: a.y + (h.y + 58) / held.length }; }, { x: 0, y: 0 });
  const far = near(mag, to);
  const k = far ? Math.min(1, (MAGNET_SPEED * dt) / 1000 / far) : 0;
  const x = mag.x + (to.x - mag.x) * k;
  let y = Math.min(mag.y + (to.y - mag.y) * k, MAGNET.floor);
  if (over) y = Math.min(y, MAGNET.top);
  mag.y = y;
  // The machine is in the way: only over the top.
  if (Math.abs(x - cx) >= MAGNET.wall || y <= MAGNET.top) mag.x = clamp(x, cx - 420, cx + 420);
  if (near(mag, { x: cx + MAGNET.to.x, y: MAGNET.to.y }) < 100) finishJob(room, job);
}
function snake(room, job, dt) {
  const tails = slotsIn(job, 'tail');
  const held = tails.filter((s) => s.by);
  const pulling = held.filter((s) => s.tug > 0.15);
  const all = pulling.length >= pullersFor(tails.length);
  job.pull = clamp(job.pull + ((all ? 150 * (pulling.reduce((a, s) => a + s.tug, 0) / pulling.length) : -45) * dt) / 1000, 0, PULL);
  for (const s of tails) s.tug = Math.max(0, s.tug - (0.4 * dt) / 1000);
  if (job.pull >= PULL) finishJob(room, job);
}
const STEP = { dead: battery, fresh: battery, magnet, snake };

// True when the round is over.
export function tickHands(room) {
  const rd = room.roundData;
  const now = Date.now();
  const dt = Math.min(150, Math.max(0, now - rd.last)); // a busy PC makes no jumps
  rd.last = now;
  rd.t += dt;
  settle(room, now);
  if (nextJobs(room)) return true;
  botsWork(room, dt);
  for (const job of jobsOn(rd)) STEP[job.kind]?.(room, job, dt);
  for (const id of rd.hands.keys()) follow(rd, id);
  if (room.tvSockets.size) room.io.to([...room.tvSockets]).emit('ufo:live', live(room));
  // Only when something changed that isn't in there.
  rd.goals = Object.fromEntries(rd.crew.filter((id) => isHere(room, id, now)).map((id) => { const { code, who } = goalOf(room, id); return [id, who ? { code, who } : { code }]; }));
  const sig = JSON.stringify([rd.goals, jobsOn(rd).map(shape), rd.done, rd.bays.map((b) => [b.free, b.crew])]);
  if (sig !== rd.sig) { rd.sig = sig; room.broadcast(); }
  return false;
}

// ---------- what somebody has to do ----------
// at: where, for the bots. who: whose wire has to go first.
export function goalOf(room, id) {
  const rd = room.roundData;
  const has = slotOf(rd, id);
  if (has) return doing(rd, has.job, has.s);
  const jobs = jobsOn(rd);
  const mine = jobs.map((job) => ({ job, s: job.slots.find((s) => s.for === id && !s.done && !s.by) })).find((m) => m.s);
  const bite = jobs.find((job) => job.placed && job.putter === id);
  if (bite) return { code: 'out', at: { x: bite.cx, y: 850 } };
  if (!mine) return { code: jobs.length && rd.bays[rd.hands.get(id).bay].free ? 'help' : jobs.some((job) => whoIn(rd, job).includes(id)) ? 'cheer' : 'wait' };
  const { job, s } = mine;
  const at = slotAt(job, s);
  if (s.k !== 'bat') return { code: { h: 'handle', plug: 'plug', mag: 'magnet', tail: 'tail' }[s.k], at };
  if (job.placed) return { code: 'cheer' };
  if (inside(job.thing, job.cx) && job.lid < OPEN) return { code: 'waitlid', at: { x: at.x, y: 860 } };
  return { code: job.kind, at };
}
function doing(rd, job, s) {
  if (s.k === 'h') return { code: job.strain > rd.hold.tired ? 'tired' : heldIn(job, 'h').length < liftersFor(slotsIn(job, 'h').length) ? 'waitlift' : 'lift' };
  if (s.k === 'bat') {
    if (job.kind === 'dead') return { code: 'bin', at: { x: job.cx + BIN.x, y: BIN.y } };
    return job.lid >= OPEN ? { code: 'putin', at: { x: job.cx + SLOT.x, y: SLOT.y } } : { code: 'waitlid', at: { x: job.cx + CRATE.x, y: 720 } };
  }
  if (s.k === 'plug') {
    const first = under(job.slots, s);
    const to = socketAt(job, s);
    return first.length ? { code: 'under', who: first[0].by ?? first[0].for, at: { x: to.x, y: to.y + 130 } } : { code: 'socket', at: to };
  }
  if (s.k === 'mag') return { code: heldIn(job, 'mag').length < carriersFor(slotsIn(job, 'mag').length) ? 'waitmag' : 'carry' };
  return { code: 'pull' };
}

// ---------- for the screens ----------
const shape = (job) => ({ id: job.id, kind: job.kind, bay: job.bay, cx: job.cx, two: job.two, placed: !!job.placed, tired: !!job.creaked, slots: job.slots.map(({ k, i, to, rank, for: f, by, done }) => ({ k, i, for: f, by, ...(k === 'plug' ? { to, rank, done } : {}) })) });
const round = (p) => [Math.round(p.x), Math.round(p.y)];
// 20 times a second, to the TV. h: [x, y, 1 closed, 2 dizzy]. j: what moves in every job.
export function live(room) {
  const rd = room.roundData;
  const h = {};
  for (const [id, o] of rd.hands) if (isHere(room, id)) h[id] = [...round(handAt(rd, id)), rd.t < o.dizzy ? 2 : rd.t < o.shut || slotOf(rd, id) ? 1 : 0];
  const j = {};
  for (const job of jobsOn(rd)) j[job.id] = { ...(job.lid !== undefined ? { lid: Math.round(job.lid * 1000) / 1000, thing: round(job.thing), tired: job.strain > rd.hold.tired ? 1 : 0 } : {}), ...(job.mag ? { mag: round(job.mag) } : {}), ...(job.pull !== undefined ? { pull: Math.round(job.pull) } : {}) };
  return { h, j };
}
export function handsView(room) {
  const rd = room.roundData;
  return {
    two: rd.two,
    snake: rd.snake,
    bays: rd.bays.map(({ crew, free }) => ({ crew, free })),
    jobs: jobsOn(rd).map(shape),
    home: Object.fromEntries([...rd.hands].map(([id, h]) => [id, Math.round(h.home)])),
    goals: rd.goals,
    live: live(room), // for a TV that was just opened
  };
}

// ---------- dev bots ----------
// All guesses. t: slower above 1. slip: how often a holder lets go for no good reason, a second.
export const handSkill = { t: 1, slip: 0.012 };
const HIT = 30; // close enough for a bot to tap
function botsWork(room, dt) {
  const rd = room.roundData;
  const { rng } = room;
  for (const id of rd.crew) {
    if (!room.botPlays(id)) continue;
    const h = rd.hands.get(id);
    const mind = rd.bots.get(id) ?? { key: '', at: 0, speed: 0.8 + rng.next() * 0.4 };
    rd.bots.set(id, mind);
    const goal = goalOf(room, id);
    const key = goal.code + (slotOf(rd, id)?.job.id ?? '');
    // Something new to do: it takes a moment to notice.
    if (key !== mind.key) Object.assign(mind, { key, at: rd.t + rng.int(250, 700) * handSkill.t });
    if (rd.t < mind.at || rd.t < h.dizzy) continue;
    const step = (900 * mind.speed * dt) / 1000 / handSkill.t;
    const toward = (at, v = step) => {
      const far = near(h, at);
      const k = far ? Math.min(1, v / far) : 0;
      move(room, id, { dx: ((at.x - h.x) * k) / GAIN.x, dy: ((at.y - h.y) * k) / GAIN.y });
      return far < HIT;
    };
    const { code, at } = goal;
    const s = slotOf(rd, id)?.s;
    if (['handle', 'plug', 'magnet', 'tail', 'dead', 'fresh', 'bin', 'putin', 'socket'].includes(code)) {
      // Not into a machine that's about to bite.
      const job = jobsOn(rd).find((q) => q.slots.some((x) => x.k === 'bat' && (x.by === id || x.for === id)));
      if (['dead', 'putin'].includes(code) && job?.strain > rd.hold.tired - 900) toward({ x: job.cx + (code === 'putin' ? CRATE.x : 0), y: code === 'putin' ? 720 : 860 });
      else if (toward(at)) { tap(room, id); mind.at = rd.t + rng.int(150, 400) * handSkill.t; }
    } else if (code === 'waitlid' || code === 'under' || code === 'out') toward(at);
    else if (code === 'lift' || code === 'waitlift' || code === 'tired') {
      if (s.lift < 0.95) move(room, id, { dx: 0, dy: -(dt * 0.25) / handSkill.t });
      if (code === 'lift' && rng.next() < (handSkill.slip * dt) / 1000) tap(room, id);
    } else if (code === 'carry') {
      const { mag, cx } = slotOf(rd, id).job;
      const x = mag.x - cx;
      const to = x < -MAGNET.wall + 5 && mag.y > MAGNET.top - 20 ? { x: -MAGNET.wall - 60, y: MAGNET.top - 60 } : x < MAGNET.wall + 20 ? { x: MAGNET.to.x, y: MAGNET.top - 60 } : MAGNET.to;
      const way = near({ x, y: mag.y }, to) || 1;
      const grip = slotAt(slotOf(rd, id).job, s);
      toward({ x: grip.x + ((to.x - x) / way) * 80, y: grip.y + ((to.y - mag.y) / way) * 80 }, step * 0.6);
    } else if (code === 'pull') move(room, id, { dx: (dt * 0.16) / handSkill.t, dy: 0 });
  }
}

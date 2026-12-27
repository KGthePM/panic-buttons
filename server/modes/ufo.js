// This UFO Will Blow. The ship is in pieces and the clock is running: a crew that fixes
// it together, and flies it home. See docs/SPEC-ufo.md. Round 1, the repair line, is in here.
// Round 2, all hands: ufo-hands.js. Round 3, start the ship: ufo-start.js. Round 4, fly it
// home, and the landing: ufo-fly.js.
//
// How the repair line runs:
// - Every phone is a machine. A part needs a few of them, in any order, and then it goes
//   into the engine. People flick parts to each other, so a part is on a phone or in the air.
// - The phone timer is the ship's clock. A mistake makes it shorter (pay).
// - One loop (tick) moves everything else. Every deadline is a server time, so a pause
//   only shifts them all.
// - settle() decides who works which machine, on every tick. Somebody who drops out or
//   comes back needs no code of their own.
// - Phones do the work and say when it's done, the server checks it.
//
// There are no secrets in this round: everybody may see everything.

import { AWAY, SILENT, clockLeft, crewHere, isHere, isOn, pay, tell } from './ufo-shared.js';
import { HANDS_TICK, handsView, move, newHands, startHands, tap, tickHands } from './ufo-hands.js';
import { START_TICK, newStart, startLog, startPrivate, startStart, startView, tickStart, tryIt } from './ufo-start.js';
import { FLY_TICK, fire, flyLog, flyView, holdFly, letGoFly, newFly, press, resumeFly, startFly, tickFly } from './ufo-fly.js';
import { INTRO } from '../engine/host.js';
import { LEVELS, PRESS, levelOf } from '../../client/src/ufo/ufo-state.js';

export { AWAY };
export const CLOCK = LEVELS.captain.clock; // the first round, and every one after it
const REST_MS = 10_000;
const OVER_MS = 4_000; // it runs, or it blows
const HOME_MS = 6_000; // the landing
export const STARS = [40_000, 20_000, 0]; // home with this much left: 3, 2 or 1
export const starsFor = (ms) => STARS.length - STARS.findIndex((s) => ms >= s);
export const TICK = 100;
export const FLY_MS = 600; // from phone to phone
export const COST = { burnt: 3_000, bomb: 6_000, floor: 2_000, vent: 8_000 };
export const VENT_BONUS = 5_000;

export const WORKS = ['hammer', 'oven', 'drill', 'paint']; // what a part can need
export const OVEN = { from: 1_300, green: LEVELS.captain.green }; // it's done after `from`, and burnt when green is over
const QUICKEST = { hammer: 120, drill: 200, paint: 200 }; // nobody works faster than this
const SLACK = 80; // a phone draws the green zone, and may be a frame off
export const MOST_WAITING = 4; // next to the one on the machine

export const FUSE = 9_000;
const FUSE_GRACE = 150; // slow wifi
const BOMB_FIRST = 14_000;
const BOMB_EVERY = [13_000, 19_000];
export const VENT = { from: 10_000, hold: 3_000 }; // this long to get there, and to hold together
const VENT_FIRST = [3_000, 5_000]; // after the swap
const VENT_NEXT = [12_000, 15_000];
const NO_BOMB = 5_000; // this close to a vent no bomb comes, or the vent would have to wait
const SILENT_FOR = 1_000; // no word from a holding phone for this long: it let go

const SPAWN_AFTER = 900; // without work for this long: here's a new lump
const SPAWN_BORED = 2_500; // ...or even if there are enough parts already
const spawnGap = (n) => Math.min(700, 3_500 / n);
const SAME = 3; // the first repairs all want the same part

// ---------- what depends on the number of players ----------
const LINE = ['hammer', 'oven', 'engine', 'airlock', 'drill', 'paint', 'hammer', 'oven', 'drill', 'paint'];
// One machine each. With three, somebody has two.
export const machinesFor = (n) => (n <= 3 ? [['hammer'], ['oven'], ['engine', 'airlock']] : LINE.slice(0, n).map((kind) => [kind]));
export const needFor = (n) => (n <= 4 ? 6 : n <= 6 ? 8 : n <= 8 ? 10 : 12);
export const ventersFor = (n) => (n <= 4 ? 2 : 3);
const RECIPES = [['hammer', 'oven'], ['hammer'], ['oven'], ['oven', 'drill'], ['hammer', 'drill'], ['hammer', 'paint'], ['drill', 'paint']];
// First: the part everybody learns with, through every machine there is. Then: what else
// the engine can want. Never a part that no machine can make.
export function recipesFor(n) {
  const have = WORKS.filter((k) => machinesFor(n).flat().includes(k));
  const count = (k) => machinesFor(n).flat().filter((x) => x === k).length;
  const can = RECIPES.filter((r) => r.every((k) => have.includes(k)) && (have.length < 3 || r.length > 1));
  // With two hammers and two ovens, twice as many parts that only need those.
  return { first: have, then: can.flatMap((r) => Array(Math.min(...r.map(count))).fill(r)) };
}
const socketsFor = (n) => (n <= 4 ? 2 : n <= 6 ? 3 : 4); // what the engine wants at the same time
// In play. Past the first number a lump only comes for somebody who has waited a while.
const enoughParts = (n) => n + 1;
const mostParts = (n) => 2 * n + 4;
const keyOf = (recipe) => recipe.join('+');

const ignore = () => SILENT;
// Fingers are still busy when a phase ends. That's not worth an error message.
const IGNORE_TOUCH = Object.fromEntries(['flick', 'pick', 'work', 'slam', 'throw', 'hold', 'still', 'letGo', 'move', 'tap', 'try', 'fire', 'press'].map((t) => [`player:${t}`, ignore]));

// ---------- who is here, and who has what ----------
const machinesOf = (rd, id) => rd.units.filter((u) => u.by === id).flatMap((u) => u.kinds);
const has = (rd, id, kind) => rd.units.some((u) => u.by === id && u.kinds.includes(kind));
const heldBy = (rd, id) => rd.parts.filter((p) => p.at === id);
const loadOf = (rd, id) => rd.parts.filter((p) => p.at === id || p.fly?.to === id).length;
const venting = (rd, id) => !!rd.vent?.who.includes(id);
const least = (ids, value) => { const low = Math.min(...ids.map(value)); return ids.filter((id) => value(id) === low); };
const isDone = (p) => !p.bomb && !p.todo.length;
export const fits = (rd, p) => isDone(p) && rd.wants.some((w) => keyOf(w) === keyOf(p.recipe));
// Is there anything for this part to do on that phone? The airlock takes everything.
const takes = (rd, id, p) => p.bomb || machinesOf(rd, id).some((k) => k === 'airlock' || (k === 'engine' ? isDone(p) : p.todo.includes(k)));

// ---------- machines ----------
function dealLine(room, crew) {
  const n = crew.length;
  const rd = room.roundData = newLine(crew);
  const ids = room.rng.shuffle(crew);
  rd.units = machinesFor(n).map((kinds, i) => ({ u: i, kinds, owner: ids[i] ?? null, by: ids[i] ?? null }));
  rd.need = needFor(n);
  const { first, then } = recipesFor(n);
  rd.plan = Array.from({ length: SAME }, () => first);
  while (rd.plan.length < rd.need + 2 * mostParts(n)) rd.plan.push(...room.rng.shuffle(then));
  rd.wants = rd.plan.splice(0, socketsFor(n));
  settle(room, Date.now());
}
// Everybody gets another machine than they had.
function swap(room, now) {
  const rd = room.roundData;
  const was = new Map(rd.units.map((u) => [u.owner, keyOf(u.kinds)]));
  let line = rd.units.map((u) => u.owner);
  for (let i = 0; i < 500; i++) {
    line = room.rng.shuffle(line);
    if (rd.units.every((u, k) => was.get(line[k]) !== keyOf(u.kinds))) break;
  }
  rd.units.forEach((u, k) => { u.owner = u.by = line[k]; });
  rd.swapped = true;
  rd.ventAt = now + room.rng.int(...VENT_FIRST);
  settle(room, now);
  tell(room, 'swap');
}
// Everybody works their own machine. Those of somebody who's away go to whoever has the
// fewest, and their parts go along. True if anything changed.
function settle(room, now) {
  const rd = room.roundData;
  const here = crewHere(room, now);
  if (!here.length) return false; // every phone just dropped: wait and see
  let changed = false;
  const load = new Map(here.map((id) => [id, 0]));
  const give = (u, id) => { if (u.by !== id) { u.by = id; changed = true; } load.set(id, load.get(id) + 1); };
  const away = rd.units.filter((u) => { const home = load.has(u.owner); if (home) give(u, u.owner); return !home; });
  const loose = away.filter((u) => { const stays = u.by !== u.owner && load.has(u.by); if (stays) give(u, u.by); return !stays; });
  for (const u of loose) give(u, room.rng.pick(least(least(here, (id) => load.get(id)), (id) => loadOf(rd, id))));
  for (const p of rd.parts) if (p.at && !load.has(p.at)) { p.at = heir(room, p.at, here); p.since = now; changed = true; }
  return changed;
}
// Who gets the parts of somebody who's away: whoever has their machine, if there's room.
function heir(room, id, here) {
  const rd = room.roundData;
  if (here.includes(id)) return id;
  const next = rd.units.find((u) => u.owner === id)?.by;
  return here.includes(next) && loadOf(rd, next) <= MOST_WAITING ? next : room.rng.pick(least(here, (q) => loadOf(rd, q)));
}

// ---------- parts ----------
const send = (p, from, to, now, back = false) => { p.at = null; p.fly = { from, to, at: now, land: now + FLY_MS, back }; };
function land(room, p, now) {
  const rd = room.roundData;
  const { from, to, back } = p.fly;
  const here = crewHere(room, now);
  const who = here.length ? heir(room, to, here) : to;
  if (!back && from && from !== who && here.includes(from) && !takes(rd, who, p)) {
    send(p, who, from, now, true);
    tell(room, 'notme', { by: who, to: from });
    return;
  }
  p.fly = null;
  p.at = who;
  p.since = now;
  // A bomb goes to the front, everything else waits its turn.
  rd.parts = rd.parts.filter((q) => q !== p);
  if (p.bomb) rd.parts.unshift(p); else rd.parts.push(p);
  // Nobody can work while they hold a vent, so nothing falls then. And finished parts
  // never do: they may have to wait until the engine wants them.
  const mine = heldBy(rd, who);
  if (mine.length <= MOST_WAITING + 1 || venting(rd, who)) return;
  const old = mine.slice(1).find((q) => !q.bomb && !isDone(q));
  if (!old) return;
  rd.parts = rd.parts.filter((q) => q !== old);
  rd.log.floor += 1;
  pay(room, COST.floor);
  tell(room, 'floor', { by: who, cost: COST.floor });
}
// Ready for work: nothing here and nothing on its way.
const idle = (room) => { const rd = room.roundData; return rd.crew.filter((id) => isOn(room, id) && !loadOf(rd, id) && !venting(rd, id)); };

// What the engine is going to want and nobody is making yet. Parts that got lost come
// back this way too. now: the engine has a place open for it. Otherwise it's one of the
// next few, whichever keeps the machines equally busy.
function missing(rd) {
  const have = rd.parts.filter((p) => !p.bomb).map((p) => keyOf(p.recipe));
  const uncovered = (r) => { const i = have.indexOf(keyOf(r)); if (i >= 0) have.splice(i, 1); return i < 0; };
  const open = rd.wants.filter(uncovered);
  if (open.length) return { recipe: open[0], now: true };
  const next = rd.plan.filter(uncovered).slice(0, 5);
  if (!next.length) return null;
  const queue = (kind) => rd.parts.filter((p) => p.todo.includes(kind)).length / rd.units.filter((u) => u.kinds.includes(kind)).length;
  const busy = (r) => Math.max(...r.map(queue));
  return { recipe: next.reduce((a, b) => (busy(b) < busy(a) ? b : a)), now: false };
}
function newLumps(room, now) {
  const rd = room.roundData;
  const n = rd.crew.length;
  if (now - rd.lumpAt < spawnGap(n)) return false;
  const next = missing(rd);
  if (!next) return false;
  const waited = idle(room).filter((id) => now - rd.quiet.get(id) >= SPAWN_AFTER).sort((a, b) => rd.quiet.get(a) - rd.quiet.get(b));
  let to = null;
  const bored = waited.length && now - rd.quiet.get(waited[0]) >= SPAWN_BORED;
  if (waited.length && (next.now || rd.parts.length < (bored ? mostParts(n) : enoughParts(n)))) [to] = waited;
  // The engine wants one and nobody has a free hand: it has to come from somewhere.
  else if (next.now && now - rd.lumpAt > 2_500) {
    const on = rd.crew.filter((id) => isOn(room, id) && loadOf(rd, id) <= MOST_WAITING);
    if (on.length) to = room.rng.pick(least(on, (id) => loadOf(rd, id)));
  }
  if (!to) return false;
  rd.lumpAt = now;
  const p = { n: ++room.gameData.seq, recipe: next.recipe, todo: [...next.recipe], bomb: null, at: null, fly: null, since: now };
  rd.parts.push(p);
  send(p, null, to, now);
  return true;
}
function newBomb(room, now) {
  const rd = room.roundData;
  if (now < rd.bombAt || rd.vent || (rd.ventAt && rd.ventAt - now < NO_BOMB) || rd.parts.some((p) => p.bomb)) return false;
  // Not to whoever can throw it out at once, if it can be helped. That's no fun.
  const on = rd.crew.filter((id) => isOn(room, id) && loadOf(rd, id) < MOST_WAITING);
  const far = on.filter((id) => !has(rd, id, 'airlock'));
  if (!on.length) return false;
  const to = room.rng.pick(far.length ? far : on);
  const p = { n: ++room.gameData.seq, recipe: [], todo: [], bomb: now + FLY_MS + FUSE, at: null, fly: null, since: now };
  rd.parts.push(p);
  send(p, null, to, now);
  tell(room, 'bomb', { by: to });
  return true;
}
// What goes in the place that just came free. A finished part that has been waiting for
// its turn comes first, or they'd pile up in front of the engine.
function nextWant(rd) {
  const open = rd.wants.map(keyOf);
  const over = rd.parts.filter(isDone).map((p) => keyOf(p.recipe)).filter((k) => { const i = open.indexOf(k); if (i >= 0) open.splice(i, 1); return i < 0; });
  const at = rd.plan.findIndex((r) => over.includes(keyOf(r)));
  return rd.plan.splice(Math.max(0, at), 1)[0];
}
const nextBomb = (room, now) => { const [a, b] = BOMB_EVERY; const rd = room.roundData; rd.bombAt = now + room.rng.int(a, b) * (rd.crew.length > 6 ? 0.75 : 1); };
const remove = (rd, p) => { rd.parts = rd.parts.filter((q) => q !== p); };

// ---------- what phones do ----------
// The part, if they have it and can use their hands.
function inHand(room, id, n) {
  const rd = room.roundData;
  if (room.timer.paused || venting(rd, id)) return null;
  return rd.parts.find((p) => p.n === n && p.at === id) ?? null;
}
// To a machine, not to a person: with two ovens it goes to whoever has less waiting.
function flick(room, id, { n, to }) {
  const rd = room.roundData;
  const p = inHand(room, id, n);
  if (!p) return SILENT;
  const there = [...new Set(rd.units.filter((u) => u.kinds.includes(to) && u.by && u.by !== id).map((u) => u.by))];
  if (!there.length) return SILENT;
  const on = there.filter((q) => isOn(room, q));
  send(p, id, room.rng.pick(least(on.length ? on : there, (q) => loadOf(rd, q))), Date.now());
  return {};
}
// This one first.
function pick(room, id, { n }) {
  const rd = room.roundData;
  const p = inHand(room, id, n);
  if (!p) return SILENT;
  rd.parts = [p, ...rd.parts.filter((q) => q !== p)];
  return {};
}
// held: how long it was in the oven, by the phone's own clock, so slow wifi burns nothing.
function work(room, id, { n, kind, held }) {
  const rd = room.roundData;
  const p = inHand(room, id, n);
  if (!p || p.bomb || !has(rd, id, kind) || !p.todo.includes(kind)) return SILENT;
  const had = Date.now() - p.since;
  if (kind === 'oven') {
    if (!Number.isFinite(held) || held < OVEN.from - SLACK || held > had + 500) return SILENT;
    if (held > OVEN.from + levelOf(room.settings).green + SLACK) {
      p.todo = [...p.recipe]; // a cold lump again
      rd.log.burnt += 1;
      pay(room, COST.burnt);
      tell(room, 'burnt', { by: id, cost: COST.burnt });
      return {};
    }
  } else if (had < QUICKEST[kind]) return SILENT;
  p.todo = p.todo.filter((k) => k !== kind);
  tell(room, 'worked', { by: id, kind });
  return {};
}
function slam(room, id, { n }) {
  const rd = room.roundData;
  const p = inHand(room, id, n);
  if (!p || p.bomb || !has(rd, id, 'engine')) return SILENT;
  if (!fits(rd, p)) { // out it comes, and to the back of the line
    rd.parts = [...rd.parts.filter((q) => q !== p), p];
    tell(room, 'nofit', { by: id });
    return {};
  }
  remove(rd, p);
  rd.wants.splice(rd.wants.findIndex((w) => keyOf(w) === keyOf(p.recipe)), 1);
  rd.wants.push(nextWant(rd));
  rd.done += 1;
  tell(room, 'fixed', { by: id, done: rd.done });
  if (rd.done >= rd.need) return finish(room, 'fixed');
  if (!rd.swapped && rd.done >= rd.need / 2) swap(room, Date.now());
  return {};
}
function throwOut(room, id, { n }) {
  const rd = room.roundData;
  const p = inHand(room, id, n);
  if (!p || !has(rd, id, 'airlock')) return SILENT;
  remove(rd, p);
  if (p.bomb) { rd.log.out += 1; nextBomb(room, Date.now()); } else rd.log.lost += 1;
  tell(room, p.bomb ? 'out' : 'lost', { by: id });
  return {};
}

// ---------- the vent ----------
function newVent(room, now) {
  const rd = room.roundData;
  if (!rd.ventAt || now < rd.ventAt || rd.vent || rd.parts.some((p) => p.bomb)) return false;
  const on = rd.crew.filter((id) => isOn(room, id));
  if (on.length < 2) return false;
  rd.vent = { at: now, end: now + VENT.from, who: room.rng.shuffle(on).slice(0, ventersFor(rd.crew.length)), hands: new Map(), since: null };
  rd.ventAt = null;
  tell(room, 'vent');
  return true;
}
// Also from player:still, so a finger that stayed down through a pause carries on.
function hold(room, id, { at }) {
  const { vent } = room.roundData;
  if (room.timer.paused || !vent?.who.includes(id)) return SILENT;
  const now = Date.now();
  const known = vent.hands.get(id);
  // When the finger went down, by the clock everybody shares: a slow phone isn't late.
  const from = known?.from ?? (Number.isFinite(at) ? Math.max(vent.at, now - 400, Math.min(now, at)) : now);
  vent.hands.set(id, { from, seen: now });
  return known ? SILENT : {};
}
const letGo = (room, id) => (room.roundData.vent?.hands.delete(id) ? {} : SILENT);
function vents(room, now) {
  const rd = room.roundData;
  const { vent } = rd;
  if (!vent) return newVent(room, now);
  let changed = false;
  for (const [id, h] of vent.hands) if (now - h.seen > SILENT_FOR) { vent.hands.delete(id); changed = true; }
  // A phone that just dropped doesn't count against the others.
  const on = vent.who.filter((id) => isOn(room, id));
  const since = on.length && on.every((id) => vent.hands.has(id)) ? Math.max(...on.map((id) => vent.hands.get(id).from)) : null;
  if (since !== vent.since) { vent.since = since; changed = true; }
  const held = since !== null && now - since >= VENT.hold;
  // Whoever is holding when the time is up may finish.
  if (!held && on.length && (now < vent.end || since !== null)) return changed;
  for (const id of vent.who) for (const p of heldBy(rd, id)) p.since = now;
  rd.vent = null;
  rd.ventsLeft -= 1;
  if (rd.ventsLeft > 0) rd.ventAt = now + room.rng.int(...VENT_NEXT);
  rd.bombAt = Math.max(rd.bombAt, now + 4_000);
  if (on.length) {
    pay(room, held ? -VENT_BONUS : COST.vent);
    rd.log.vents[held ? 0 : 1] += 1;
    tell(room, held ? 'vented' : 'steam', { cost: held ? -VENT_BONUS : COST.vent });
  }
  return true;
}

// ---------- the loop ----------
function loop(room) {
  room.after(TICK, () => {
    if (room.phase !== 'REPAIR') return;
    tick(room);
    if (room.phase === 'REPAIR') loop(room);
  });
}
function handsLoop(room) {
  room.after(HANDS_TICK, () => {
    if (room.phase !== 'HANDS') return;
    if (tickHands(room)) room.setPhase(finishHands(room, 'fixed').to);
    else handsLoop(room);
  });
}
function startLoop(room) {
  room.after(START_TICK, () => {
    if (room.phase !== 'START') return;
    tickStart(room);
    if (room.phase === 'START') startLoop(room);
  });
}
function flyLoop(room) {
  room.after(FLY_TICK, () => {
    if (room.phase !== 'FLY') return;
    if (tickFly(room)) room.setPhase(finishFly(room, 'home').to);
    else flyLoop(room);
  });
}
function startClock(room) {
  const g = room.gameData;
  g.clock += levelOf(room.settings).clock[room.round === 1 ? 'start' : room.round < ROUNDS.length ? 'added' : 'flight'];
  room.startTimer(g.clock, { raw: true });
}
function tick(room) {
  const rd = room.roundData;
  const now = Date.now();
  let changed = settle(room, now);
  for (const p of rd.parts.filter((q) => q.fly && now >= q.fly.land)) { land(room, p, now); changed = true; }
  for (const p of rd.parts.filter((q) => q.bomb && now >= q.bomb + FUSE_GRACE)) {
    remove(rd, p);
    nextBomb(room, now);
    rd.log.boom += 1;
    pay(room, COST.bomb);
    tell(room, 'boom', { by: p.at ?? p.fly.to, cost: COST.bomb });
    changed = true;
  }
  changed = vents(room, now) || changed;
  changed = newBomb(room, now) || changed;
  changed = newLumps(room, now) || changed;
  // Who has something to do? For new lumps, and for tuning.
  const free = idle(room);
  for (const id of rd.crew) {
    if (!free.includes(id)) rd.quiet.set(id, now);
    else rd.log.wait = Math.max(rd.log.wait, now - rd.quiet.get(id));
  }
  if (changed) room.broadcast();
  botsWork(room, now);
}
// A round is over. It runs (fixed), they're home, or everything blew up.
function close(room, outcome, more) {
  const g = room.gameData;
  g.clock = outcome === 'boom' ? 0 : clockLeft(room);
  g.outcome = outcome;
  g.tally = { ...g.tally, ...more };
  return { to: 'OVER' };
}
function finish(room, outcome) {
  const { log, crew, done, need } = room.roundData;
  console.log(`⏱ UFO ${room.roomCode} repair line (${crew.length} players): ${outcome} with ${(clockLeft(room) / 1000).toFixed(0)}s left, ${done} of ${need} fixed, burnt ${log.burnt}, bombs ${log.out} out and ${log.boom} off, thrown away ${log.lost}, on the floor ${log.floor}, vents ${log.vents[0]} held and ${log.vents[1]} not, longest wait ${(log.wait / 1000).toFixed(1)}s`);
  return close(room, outcome, { fixed: done, need, burnt: log.burnt, out: log.out, boom: log.boom, floor: log.floor, steam: log.vents[1] });
}
function finishHands(room, outcome) {
  const { log, crew, done, need } = room.roundData;
  console.log(`⏱ UFO ${room.roomCode} all hands (${crew.length} players): ${outcome} with ${(clockLeft(room) / 1000).toFixed(0)}s left, ${done} of ${need} jobs (${log.times.join(', ')}), lid slammed ${log.slams} times, ${log.ouch} hands squashed, magnet dropped ${log.drops}`);
  return close(room, outcome, { jobs: done, ouch: log.ouch });
}
function finishStart(room, outcome) {
  const rd = room.roundData;
  console.log(`⏱ UFO ${room.roomCode} start the ship (${rd.crew.length} players): ${outcome} with ${(clockLeft(room) / 1000).toFixed(0)}s left, ${startLog(rd)}`);
  return close(room, outcome, { started: rd.done, wrong: rd.log.wrong });
}
function finishFly(room, outcome) {
  const rd = room.roundData;
  const res = close(room, outcome, { crashes: rd.log.crash + rd.log.glow, smashed: rd.log.smashed, holes: rd.log.shut });
  const g = room.gameData;
  g.stars = outcome === 'home' ? starsFor(g.clock) : 0;
  g.landed = rd.land?.open ?? null;
  console.log(`⏱ UFO ${room.roomCode} fly it home (${rd.crew.length} players): ${outcome} with ${(g.clock / 1000).toFixed(0)}s left, ${g.stars} stars, ${flyLog(rd)}`);
  return res;
}

// ---------- dev bots ----------
// How good they are, all guesses. t: slower above 1. slip: to the wrong machine. burn: forgets the oven.
export const botSkill = { t: 1, slip: 0.05, burn: 0.05 };
const BOT_MS = { hammer: [900, 1_600], oven: [1_900, 2_800], drill: [1_500, 2_400], paint: [1_500, 2_400], slam: [700, 1_400], throw: [600, 1_100], flick: [700, 1_300] };
// The next thing to do with one of these parts: [what, part, more].
function botPlan(room, id, held) {
  const rd = room.roundData;
  const mine = machinesOf(rd, id);
  const elsewhere = (k) => rd.units.some((u) => u.by && u.by !== id && u.kinds.includes(k));
  for (const p of held) {
    if (p.bomb) return mine.includes('airlock') ? ['throw', p] : ['flick', p, 'airlock'];
    const job = p.todo.find((k) => mine.includes(k));
    if (job) return ['work', p, job];
    if (p.todo.length) { const to = p.todo.filter(elsewhere); if (to.length) return ['flick', p, room.rng.pick(to)]; continue; }
    if (!mine.includes('engine')) return ['flick', p, 'engine'];
    if (fits(rd, p)) return ['slam', p];
  }
  return null; // finished parts that have to wait for their turn
}
function botsWork(room, now) {
  const rd = room.roundData;
  const { rng } = room;
  const { t, slip, burn } = botSkill;
  for (const id of rd.crew) {
    if (room.phase !== 'REPAIR') return;
    if (!room.botPlays(id)) continue;
    if (venting(rd, id)) {
      if (rd.vent.hands.has(id)) hold(room, id, {});
      else if (now - rd.vent.at > 900 * t && rng.next() < 0.12) room.act(id, 'player:hold', { at: now });
      continue;
    }
    const plan = botPlan(room, id, heldBy(rd, id));
    if (!plan) { rd.bots.delete(id); continue; }
    const [what, p, more] = plan;
    const key = `${p.n} ${what} ${what === 'work' ? more : ''}`;
    const busy = rd.bots.get(id);
    if (busy?.key !== key) { const [a, b] = BOT_MS[what === 'work' ? more : what]; rd.bots.set(id, { key, at: now + rng.int(a, b) * t }); continue; }
    if (now < busy.at) continue;
    rd.bots.delete(id);
    if (what === 'work') room.act(id, 'player:work', { n: p.n, kind: more, held: more === 'oven' ? OVEN.from + levelOf(room.settings).green * (rng.next() < burn ? 1.2 : 0.5) : undefined });
    else if (what === 'flick') room.act(id, 'player:flick', { n: p.n, to: rng.next() < slip ? rng.pick(LINE) : more });
    else room.act(id, `player:${what}`, { n: p.n });
  }
}

// ---------- the mode ----------
// The rounds in order: what everybody gets in the rest before it, and its phase.
const ROUNDS = [
  { phase: 'REPAIR', deal: dealLine },
  { phase: 'HANDS', deal: (room, crew) => { room.roundData = newHands(room, crew); } },
  { phase: 'START', deal: (room, crew) => { room.roundData = newStart(room, crew); } },
  { phase: 'FLY', deal: (room, crew) => { room.roundData = newFly(room, crew); } },
];
const roundOf = (room) => ROUNDS[room.round - 1];
const newLine = (crew) => ({
  crew,
  units: [], // { u, kinds, owner, by: who works it now }
  need: 0,
  done: 0,
  wants: [], // the open places in the engine: a recipe each
  plan: [], // what it wants after that
  parts: [], // { n, recipe, todo, bomb: when it goes off, at: whose phone, fly: { from, to, at, land, back }, since }
  swapped: false,
  vent: null, // { at, end, who, hands: id -> { from, seen }, since: when they all held }
  ventAt: null,
  ventsLeft: 0,
  bombAt: 0,
  lumpAt: 0,
  quiet: new Map(), // id -> last had something to do
  bots: new Map(),
  pausedAt: null,
  log: { burnt: 0, out: 0, boom: 0, lost: 0, floor: 0, vents: [0, 0], wait: 0 },
});

// Somebody who's really here, if there is anybody. The one it was stays, if they still are.
function pickPresser(room) {
  const g = room.gameData;
  const all = room.activePlayers().map((p) => p.id);
  if (all.includes(g.presser)) return;
  const on = all.filter((id) => isOn(room, id));
  g.presser = room.rng.pick(on.length ? on : all) ?? null;
}

export const ufoMode = {
  id: 'ufo',
  name: 'This UFO Will Blow',
  music: 'sugar-rush',
  minPlayers: 3,
  maxPlayers: 10,
  bots: false, // it's all about yelling at each other, so people only (dev rooms still get bots)
  // Everybody wins or loses together: 2 points a star. Null if the host ended it.
  crew: (room) => (['home', 'boom'].includes(room.gameData.outcome) ? 2 * room.gameData.stars : null),
  settings: [{
    key: 'difficulty', label: 'Difficulty', default: 'captain', options: Object.keys(LEVELS),
    optionLabels: { cadet: 'Cadet', captain: 'Captain', commander: 'Commander' },
    validate: (v) => typeof v === 'string' && Object.hasOwn(LEVELS, v),
  }],

  newGame() {
    return {
      clock: 0, // what's left from the round before: it carries over
      seq: 0,
      outcome: null, // fixed (a round), home or boom; null if the host ended it
      stars: 0,
      landed: null, // straight or sideways
      tally: null,
      presser: null, // who pressed the button that said DO NOT PRESS
      stats: {}, // id -> what they did, for the awards (ufo-shared.js)
    };
  },

  firstPhase: 'PRESS',
  hostWaits: ['INTRO', 'REST', 'OVER'], // nobody talks while they work

  onPlayerDisconnected(room, id) {
    room.roundData?.vent?.hands?.delete(id);
  },
  onPlayerKicked(room) {
    if (room.phase === 'OVER') return;
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (room.phase === 'PRESS') pickPresser(room);
    if (room.roundData?.units) settle(room, Date.now());
  },

  quietIn: ['PRESS'], // the radio goes quiet too, and then the alarm

  phases: {
    INTRO,

    // There's a button that says DO NOT PRESS. One of them presses it, and nobody finds
    // out why. When what happens is in PRESS (ufo-state.js).
    PRESS: {
      onEnter(room) {
        pickPresser(room);
        room.startTimer(PRESS.ms, { raw: true });
      },
      onTimeout: () => ({ to: 'REST' }),
      actions: IGNORE_TOUCH,
    },

    // What comes next, and your first machine or side. The clock stands still.
    REST: {
      onEnter(room) {
        room.round += 1;
        room.gameData.outcome = null;
        for (const p of room.seats()) if (p.connected) p.pending = false; // walked in since the last round
        roundOf(room).deal(room, room.activePlayers().map((p) => p.id));
        room.startTimer(REST_MS);
      },
      onTimeout(room) {
        return { to: crewHere(room).length > 1 ? roundOf(room).phase : 'GAME_END' };
      },
      actions: IGNORE_TOUCH,
    },

    REPAIR: {
      onEnter(room) {
        const rd = room.roundData;
        const now = Date.now();
        startClock(room);
        settle(room, now);
        // The first lumps come at once, one after the other.
        for (const id of rd.crew) rd.quiet.set(id, now - SPAWN_AFTER);
        rd.bombAt = now + BOMB_FIRST;
        rd.ventsLeft = rd.need > 6 ? 2 : 1;
        loop(room);
      },
      // No time left, or the host's Skip: that one counts as fixed.
      onTimeout(room) {
        return finish(room, clockLeft(room) <= 50 ? 'boom' : 'fixed');
      },
      onPause(room) {
        const rd = room.roundData;
        rd.pausedAt = Date.now();
        if (rd.vent) { rd.vent.hands.clear(); rd.vent.since = null; }
      },
      // Everything still has the time it had left.
      onResume(room) {
        const rd = room.roundData;
        const by = Date.now() - rd.pausedAt;
        for (const p of rd.parts) {
          p.since += by;
          if (p.bomb) p.bomb += by;
          if (p.fly) { p.fly.at += by; p.fly.land += by; }
        }
        if (rd.vent) { rd.vent.at += by; rd.vent.end += by; }
        if (rd.ventAt) rd.ventAt += by;
        rd.bombAt += by;
        rd.lumpAt += by;
        for (const [id, at] of rd.quiet) rd.quiet.set(id, at + by);
        for (const b of rd.bots.values()) b.at += by;
        loop(room);
      },
      actions: { 'player:flick': flick, 'player:pick': pick, 'player:work': work, 'player:slam': slam, 'player:throw': throwOut, 'player:hold': hold, 'player:still': hold, 'player:letGo': letGo, 'player:move': ignore, 'player:tap': ignore, 'player:try': ignore, 'player:fire': ignore, 'player:press': ignore },
    },

    HANDS: {
      onEnter(room) {
        startClock(room);
        startHands(room);
        handsLoop(room);
      },
      onTimeout(room) {
        return finishHands(room, clockLeft(room) <= 50 ? 'boom' : 'fixed');
      },
      onResume(room) {
        room.roundData.last = Date.now();
        handsLoop(room);
      },
      actions: { ...IGNORE_TOUCH, 'player:move': move, 'player:tap': tap },
    },

    START: {
      onEnter(room) {
        startClock(room);
        startStart(room);
        startLoop(room);
      },
      onTimeout(room) {
        return finishStart(room, clockLeft(room) <= 50 ? 'boom' : 'fixed');
      },
      onResume(room) {
        room.roundData.last = Date.now();
        startLoop(room);
      },
      actions: { ...IGNORE_TOUCH, 'player:try': (room, id, p) => { const res = tryIt(room, id, p); return res.over ? finishStart(room, 'fixed') : res; } },
    },

    FLY: {
      onEnter(room) {
        startClock(room);
        startFly(room);
        flyLoop(room);
      },
      onTimeout(room) {
        return finishFly(room, clockLeft(room) <= 50 ? 'boom' : 'home');
      },
      onResume(room) {
        resumeFly(room);
        flyLoop(room);
      },
      actions: { ...IGNORE_TOUCH, 'player:hold': holdFly, 'player:still': holdFly, 'player:letGo': letGoFly, 'player:fire': fire, 'player:press': press },
    },

    // It runs, or it blows. After that the next round, if there is one.
    OVER: {
      onEnter(room) { room.startTimer(room.gameData.outcome === 'home' ? HOME_MS : OVER_MS, { raw: true }); },
      onTimeout(room) { return { to: room.gameData.outcome === 'fixed' && room.round < ROUNDS.length ? 'REST' : 'GAME_END' }; },
      actions: IGNORE_TOUCH,
    },

    GAME_END: {
      onEnter(room) { room.roundData = null; },
      actions: IGNORE_TOUCH,
    },
  },

  // left: the seconds that carry over, once a round is done. parts: whoever has several
  // works on the first one.
  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { outcome: g.outcome ?? null, stars: g.stars ?? 0, landed: g.landed ?? null, left: g.clock ?? 0, tally: g.tally ?? null, crew: rd?.crew ?? [], units: [], parts: [], wants: [], done: rd?.done ?? 0, need: rd?.need ?? 0, swapped: !!rd?.swapped, vent: null };
    out.presser = ['PRESS', 'GAME_END'].includes(room.phase) ? g.presser ?? null : null;
    out.stats = room.phase === 'GAME_END' ? g.stats ?? {} : null;
    out.hands = rd?.hands instanceof Map ? handsView(room) : null;
    out.start = rd?.board ? startView(room) : null;
    out.fly = rd?.fly ? flyView(room) : null;
    if (!rd || out.hands || out.start || out.fly) return out;
    out.units = rd.units.map(({ u, kinds, by }) => ({ u, kinds, by }));
    if (room.phase === 'REST') return out;
    out.wants = rd.wants;
    out.parts = rd.parts.map(({ n, recipe, todo, bomb, at, fly }) => ({ n, recipe, todo, bomb, at, fly }));
    if (rd.vent) out.vent = { at: rd.vent.at, end: rd.vent.end, who: rd.vent.who, hands: [...rd.vent.hands.keys()], since: rd.vent.since };
    return out;
  },
  privateView(room, id) {
    const rd = room.roundData;
    return { working: !!rd?.crew.includes(id), ...(rd?.board ? startPrivate(room, id) : {}) };
  },
};

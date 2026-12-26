// Don't Move. Hold your phone to run at the Night Watchman, let go before it
// turns around. See docs/SPEC-dont-move.md (the box at the top wins).
//
// How a run is judged:
// - The phone sends player:hold, then player:still every BEAT ms while the finger
//   is down, then player:letGo. Each carries `at`, the server time it happened.
// - Nobody is caught on a guess. A runner is caught when their own phone says the
//   finger was still down after the guard faced them, plus GRACE. So slow wifi
//   can't get you caught, and a phone that went silent just stops.
// - Distance follows from those times. Phones never send a position.
//
// Two secrets: when the guard turns next, and when it will look away. Clients
// learn each one only LEAD ms ahead (move:guard, move:back). A whistle stays
// secret until the guard looks, and who blew it until the round is over.

import { INTRO } from '../engine/host.js';

const RACES = 4;
const MS = { ready: 3_000, suddenReady: 4_500, finish: 2_500, break: 5_000, choose: 10_000, chosen: 3_000 };
const ROUND_MS = 100_000; // then whoever got farthest takes it
export const TRACK = 100;
const WALK = 1; // track units a second
const SPRINT = 3;
const SPEED_UP = 1.5; // seconds from walk to sprint

export const LEAD = 500; // guard moves are announced this long ahead
export const BEAT = 200;
export const GRACE = 100; // letting go this late still counts
export const SETTLE = 1_000; // no word from a phone this long after the look began: it's gone
export const STUCK = 15_000; // no real finger stays down this long
const PHOTO = 250; // a quicker finisher may still be on its way
const OLDEST = 1_500; // a message can't claim to be older than this

// First round to final. Hard comes mostly from looking more often: people need
// about 450 ms to let go, so a much shorter warning would only be unfair.
// fakes: the chance after a real turn. Never two in a row, so 1 in 3 makes 1 in 4
// overall. gapMin, gapMax: its back is turned this long. look: and it looks so long.
const WARN = [1_000, 900, 800, 700, 600];
// sprint: a run this long wins an item.
const NORMAL = { sprint: 3_000, warn: WARN, fakes: 1 / 3, gapMin: 2_000, gapMax: [6_000, 5_500, 5_000, 4_500, 4_000], look: [2_000, 4_000] };
const LEVELS = {
  gentle: { ...NORMAL, warn: WARN.map((ms) => ms * 1.5), fakes: 0 },
  normal: NORMAL,
  hard: { sprint: 2_000, warn: [600, 560, 520, 480, 450], fakes: 1 / 3, gapMin: 700, gapMax: [3_000, 2_800, 2_600, 2_400, 2_200], look: [1_200, 2_500] },
  extra: { sprint: 1_700, warn: [500, 475, 450, 425, 400], fakes: 1 / 2, gapMin: 600, gapMax: [2_800, 2_600, 2_400, 2_200, 2_000], look: [1_000, 2_000] },
};
const level = (room) => LEVELS[room.settings.difficulty];
export const BOOST = 2; // last round's closest call runs this much faster until the first look
const WHISTLE_WAIT = 1_000; // with LEAD, it turns within 1.5 s
export const LOCKOUT = 3_000; // Handicap: whoever last place picked can't run this long
// The items. Our own: a tire knocks over whoever is just ahead, a mirror bounces
// the laser off once, a rocket is a burst of speed.
export const STUN = 1_200;
export const ROCKET = { k: 3, ms: 2_000 };
const POINTS = [5, 4, 3, 2, 1];

const SILENT = { silent: true };
const ignore = () => SILENT; // touches that cross a phase change are normal
const IGNORE_TOUCH = { 'player:hold': ignore, 'player:still': ignore, 'player:letGo': ignore, 'player:whistle': ignore, 'player:item': ignore };

// ---------- running ----------
const RAMP = ((WALK + SPRINT) / 2) * SPEED_UP; // covered by the time you sprint
export function runDistance(ms) {
  const t = Math.max(0, ms) / 1000;
  if (t >= SPEED_UP) return RAMP + SPRINT * (t - SPEED_UP);
  return WALK * t + ((SPRINT - WALK) * t * t) / (2 * SPEED_UP);
}
// The other way round: ms of holding to cover d.
export function runTime(d) {
  if (d >= RAMP) return (SPEED_UP + (d - RAMP) / SPRINT) * 1000;
  const a = (SPRINT - WALK) / (2 * SPEED_UP);
  return ((-WALK + Math.sqrt(WALK * WALK + 4 * a * Math.max(0, d))) / (2 * a)) * 1000;
}

const newRunner = () => ({
  d: 0, // where they stand; while running, where this run began
  // Finger down since, last heard of, times the speed, and how far into the
  // speeding up it already was (a rocket goes off in the middle of a run).
  hold: null, // { from, seen, k, ramp }
  item: null, // tire, mirror or rocket
  stun: null, // knocked over until
  rocket: null, // burning until
  savedIn: null, // the turn the mirror was good for
  fast: null, // has the boost since. See isFast
  lastAt: 0, // nothing they send can be older than what they sent before
  caught: 0,
  caughtIn: null, // the turn that caught them: grey until it looks away
  out: null, // Sudden Death: { n, d }
  finishedAt: null,
});
const covered = (ramp, ms) => runDistance(ramp + Math.max(0, ms)) - runDistance(ramp);
// Nobody moves while the guard looks, not even in the grace time.
function placeAt(room, r, t) {
  if (!r.hold) return r.d;
  const face = room.roundData.look?.face ?? Infinity;
  const until = face > r.hold.from ? Math.min(t, face) : t;
  return Math.min(TRACK, r.d + r.hold.k * covered(r.hold.ramp, until - r.hold.from));
}
// The boost lasts until the guard has really looked.
const isFast = (room, r, t) => {
  const { look } = room.roundData;
  return !!r.fast && !(look && look.face > r.fast && t >= look.face);
};
const speedOf = (room, r, t) => (r.rocket && t < r.rocket ? ROCKET.k : isFast(room, r, t) ? BOOST : 1);
const newHold = (room, r, from) => ({ from, seen: from, k: speedOf(room, r, from), ramp: 0 });
// Another speed from `at` on, in the middle of a run.
function changeSpeed(room, id, at) {
  const r = room.roundData.runners.get(id);
  if (!r.hold) return;
  const { from, seen, ramp } = r.hold;
  r.d = placeAt(room, r, at);
  r.hold = { from: at, seen, k: speedOf(room, r, at), ramp: ramp + Math.max(0, at - from) };
  sendRun(room, id, at);
}
function dropBoost(rd, id) {
  rd.runners.get(id).fast = null;
  if (rd.boost === id) rd.boost = null;
}
function sendRun(room, id, at) {
  const r = room.roundData.runners.get(id);
  room.emitRoom('move:run', { id, d: r.d, on: !!r.hold, k: r.hold?.k ?? 1, ramp: r.hold?.ramp ?? 0, at });
}
function stop(room, id, at) {
  const r = room.roundData.runners.get(id);
  if (!r.hold) return;
  r.d = placeAt(room, r, at);
  r.hold = null;
  sendRun(room, id, at);
}
// The server ended a run the phone may think is still going: press again.
const tellStopped = (room, id) => room.privateTo(id, 'move:stop', {});

// When this touch happened, on the server's clock.
function touchTime(r, payload) {
  const now = Date.now();
  const at = Number.isFinite(payload?.at) ? payload.at : now;
  r.lastAt = Math.min(now, Math.max(at, r.lastAt, now - OLDEST));
  return r.lastAt;
}
const runnerFor = (room, id) => {
  const r = room.roundData.runners.get(id);
  return r && !r.out && !r.finishedAt && !room.timer.paused ? r : null;
};

function hold(room, id, payload) {
  const r = runnerFor(room, id);
  if (!r) return SILENT;
  let from = touchTime(r, payload);
  if (isLocked(room.roundData, id, from + GRACE) || isDown(room, id, from + GRACE)) return SILENT;
  if (r.hold) stop(room, id, r.hold.seen); // its letGo got lost
  const { look } = room.roundData;
  if (look && from >= look.face && !(look.back && from >= look.back)) {
    const early = look.back && from >= look.back - GRACE;
    if (!early) {
      if (r.caughtIn !== look.n) catchRunner(room, id, look);
      return SILENT;
    }
    from = look.back;
  }
  r.hold = newHold(room, r, from);
  sendRun(room, id, from);
  return SILENT;
}

function still(room, id, payload) {
  const r = runnerFor(room, id);
  if (!r) return SILENT;
  const t = touchTime(r, payload);
  if (!r.hold) { if (!isDown(room, id, t)) tellStopped(room, id); } // the tire's news is on its way
  else seenHolding(room, id, r, t);
  return SILENT;
}

function letGo(room, id, payload) {
  const r = runnerFor(room, id);
  if (!r) return SILENT;
  const t = touchTime(r, payload);
  if (!r.hold || !seenHolding(room, id, r, t)) return SILENT;
  noteLetGo(room, id, r, t);
  stop(room, id, t);
  return SILENT;
}

// Their phone says the finger was down until t. False if that ended the run.
function seenHolding(room, id, r, t) {
  const { look } = room.roundData;
  const { from } = r.hold;
  const end = Math.min(t, from + STUCK);
  const facing = look && from < look.face;
  // Reaching the guard before it faces you beats being caught.
  if (placeAt(room, r, end) >= TRACK) {
    finish(room, id, r, from + runTime((TRACK - r.d) / r.hold.k + runDistance(r.hold.ramp)) - r.hold.ramp);
    return false;
  }
  if (facing && end > look.face + GRACE) {
    catchRunner(room, id, look);
    return false;
  }
  r.hold.seen = Math.max(r.hold.seen, end);
  winItem(room, id, r, facing ? Math.min(end, look.face) : end);
  if (end < t) {
    stop(room, id, end);
    tellStopped(room, id);
    return false;
  }
  return true;
}

function noteLetGo(room, id, r, t) {
  const rd = room.roundData;
  const g = room.gameData;
  const { from } = r.hold;
  const { look, fake } = rd;
  if (look && from < look.face && t >= look.at) {
    const margin = Math.round(look.face - t); // below 0: saved by the grace
    const l = rd.timing.get(id) ?? { n: 0, sum: 0, grace: 0 };
    rd.timing.set(id, { n: l.n + 1, sum: l.sum + margin, grace: l.grace + (margin < 0 ? 1 : 0) });
    const call = { id, margin, n: look.n, d: placeAt(room, r, t) };
    if (!rd.closest || margin < rd.closest.margin) rd.closest = call;
    if (!g.closest || margin < g.closest.margin) g.closest = call;
  }
  if (fake && from < fake.at && t >= fake.at && t <= fake.face) {
    statsOf(g, id).fakes += 1;
  }
}

function catchRunner(room, id, look) {
  const rd = room.roundData;
  const r = rd.runners.get(id);
  const d = placeAt(room, r, look.face);
  r.hold = null;
  r.rocket = null;
  if (r.item === 'mirror') {
    Object.assign(r, { d, item: null, caughtIn: look.n, savedIn: look.n });
    room.emitRoom('move:saved', { id, n: look.n, d });
    return;
  }
  r.fast = null;
  r.caught += 1;
  r.caughtIn = look.n;
  statsOf(room.gameData, id).caught += 1;
  if (look.by && look.by !== id) rd.goodWhistles.add(look.by);
  r.d = isFinal(room) ? d : 0;
  if (isFinal(room)) r.out = { n: look.n, d };
  else rd.whistled.delete(id); // every catch in a race earns a whistle; they don't add up
  room.emitRoom('move:caught', { id, n: look.n, d, out: !!r.out });
  sendPrivate(room, id); // they have a whistle now, and in the final they're a Spotter
  if (r.out && look.settled) checkFinal(room); // or wait for the others in this look
}

function finish(room, id, r, at) {
  const first = !finishers(room).length;
  r.finishedAt = at;
  r.d = TRACK;
  r.hold = null;
  sendRun(room, id, at);
  if (first) room.after(PHOTO, () => endRound(room, 'finish'));
}
const finishers = (room) => [...room.roundData.runners.values()].filter((r) => r.finishedAt);

// ---------- the guard ----------
const step = (room) => Math.min(room.round, RACES + 1) - 1;
const warnMs = (room) => level(room).warn[step(room)];

// Only the newest plan counts: a whistle replaces the one before it.
function plan(room, ms, fn) {
  const rd = room.roundData;
  const n = ++rd.planSeq;
  room.after(ms, () => { if (n === rd.planSeq) fn(); });
}
// The guard's back is turned from `from` on. Pick the next turn, tell nobody.
function planTurn(room, from) {
  const { gapMin, gapMax } = level(room);
  const at = from + room.rng.int(gapMin, gapMax[step(room)]);
  Object.assign(room.roundData, { awayFrom: from, nextAt: at });
  plan(room, at - LEAD - Date.now(), () => {
    const rd = room.roundData;
    const { fakes } = level(room);
    const fake = fakes > 0 && !rd.lastFake && room.rng.next() < fakes;
    if (fake) startFake(room, at);
    else startTurn(room, at);
  });
}
function newMove(room, kind, at) {
  const move = { n: ++room.gameData.moveSeq, kind, at, face: at + warnMs(room), back: null };
  room.roundData.guard = move;
  room.roundData.lastFake = kind === 'fake';
  return move;
}
const guardView = ({ n, kind, at, face, back }) => ({ n, kind, at, face, back });

function startFake(room, at) {
  const rd = room.roundData;
  rd.fake = newMove(room, 'fake', at);
  room.emitRoom('move:guard', guardView(rd.fake));
  planTurn(room, rd.fake.face);
}
// by: whoever whistled for it.
function startTurn(room, at, by = null) {
  const rd = room.roundData;
  const look = Object.assign(newMove(room, 'turn', at), { by, settled: false });
  rd.look = look;
  room.emitRoom('move:guard', guardView(look));
  if (by) room.after(look.face - Date.now(), () => room.emitRoom('move:whistle', {}));
  room.after(look.face + SETTLE - Date.now(), () => settleLook(room, look));
  const back = look.face + room.rng.int(...level(room).look);
  plan(room, back - LEAD - Date.now(), () => {
    look.back = back;
    room.emitRoom('move:back', { n: look.n, at: back });
    planTurn(room, back);
  });
}
// By now every phone we can still hear has told us. The silent ones just stop.
function settleLook(room, look) {
  look.settled = true;
  for (const [id, r] of room.roundData.runners) {
    if (!r.hold || r.hold.from >= look.face) continue;
    stop(room, id, r.hold.seen);
    tellStopped(room, id);
  }
  checkFinal(room);
}

// ---------- Sudden Death and the whistle ----------
const isFinal = (room) => room.roundData.type === 'sudden';
const standing = (room) => [...room.roundData.runners].filter(([, r]) => !r.out);
function checkFinal(room) {
  if (room.phase === 'LIVE' && isFinal(room) && !finishers(room).length && standing(room).length <= 1) endRound(room, 'last');
}
// Out, or walked in during the final.
function isSpotter(room, id) {
  if (!isFinal(room)) return false;
  const r = room.roundData.runners.get(id);
  return !r || !!r.out;
}
function guardBusy(rd, now = Date.now()) {
  const m = rd.guard;
  return rd.whistling || (!!m && now < (m.kind === 'fake' ? m.face : m.back ?? Infinity));
}
// Spotters get one. In a race it's for whoever was caught, to trip up the others.
function hasWhistle(room, id) {
  const rd = room.roundData;
  if (rd.whistled.has(id)) return false;
  if (isFinal(room)) return isSpotter(room, id);
  const r = rd.runners.get(id);
  return !!r && r.caught > 0 && !r.finishedAt;
}
// It turns round for real, soon. While it's busy a tap does nothing and the
// whistle isn't used up. Never sooner than it could by itself, or many whistles in
// turn would leave no time to run, and never later than it was going to anyway.
function whistle(room, id) {
  const rd = room.roundData;
  if (room.phase !== 'LIVE' || room.timer.paused || !hasWhistle(room, id) || guardBusy(rd)) return SILENT;
  rd.whistled.add(id);
  rd.whistling = id;
  sendPrivate(room, id);
  const soon = Math.max(Date.now() + LEAD + room.rng.int(0, WHISTLE_WAIT), rd.awayFrom + level(room).gapMin);
  const at = Math.min(soon, rd.nextAt);
  plan(room, at - LEAD - Date.now(), () => {
    rd.whistling = null;
    startTurn(room, at, id);
  });
  return SILENT;
}
const sendPrivate = (room, id) => room.privateTo(id, 'player:private', room.privateSnapshot(id));

// ---------- the items ----------
const isLooking = ({ look }, t) => !!look && t >= look.face && !(look.back && t >= look.back);
const isDown = (room, id, t) => {
  const stun = room.roundData.runners.get(id)?.stun;
  return !!stun && isLocked({ lock: { id, until: stun }, look: room.roundData.look }, id, t);
};
function setItem(room, id, item) {
  room.roundData.runners.get(id).item = item;
  room.emitRoom('move:item', { id, item });
}
// Everybody still running, whoever is ahead first.
function field(room, now = Date.now()) {
  return [...room.roundData.runners].filter(([, r]) => !r.out && !r.finishedAt)
    .map(([id, r]) => ({ id, d: placeAt(room, r, now) })).sort((a, b) => b.d - a.d);
}
// Once per run, one at a time. Mirrors are rare: with many
// of them hardly anybody gets caught any more. They're likeliest in front.
function winItem(room, id, r, t) {
  if (!room.settings.items || r.item || r.hold.won) return;
  if (r.hold.ramp + t - r.hold.from < level(room).sprint) return;
  r.hold.won = true;
  const list = field(room);
  const mine = list.find((x) => x.id === id).d;
  const back = list.filter((x) => x.d > mine).length / Math.max(1, list.length - 1); // 0 first, 1 last
  const odds = { tire: 0.6 + back, rocket: 0.6 + back, mirror: 0.15 };
  let x = room.rng.next() * Object.values(odds).reduce((a, b) => a + b, 0);
  setItem(room, id, Object.keys(odds).find((k) => (x -= odds[k]) < 0) ?? 'mirror');
}
// A tire goes for whoever is just ahead, or for the leader whoever is closest behind.
function tireRolls(room, id, now) {
  const list = field(room, now);
  const mine = list.find((x) => x.id === id)?.d;
  return { mine, target: list.filter((x) => x.d > mine).at(-1) ?? list.find((x) => x.id !== id) };
}
// A bot keeps its tire while a teammate is in the way.
function botAimsWell(room, id, now) {
  if (room.teamOf(id) === null || room.roundData.runners.get(id).item !== 'tire') return true;
  const { target } = tireRolls(room, id, now);
  return !target || room.teamOf(target.id) !== room.teamOf(id);
}
// A tap. The mirror works by itself. Nothing happens while the guard looks.
function useItem(room, id) {
  const r = runnerFor(room, id);
  const now = Date.now();
  if (!r || isLooking(room.roundData, now)) return SILENT;
  if (r.item === 'rocket') {
    if (isLocked(room.roundData, id, now) || isDown(room, id, now)) return SILENT;
    setItem(room, id, null);
    r.rocket = now + ROCKET.ms;
    changeSpeed(room, id, now);
    if (r.hold) r.hold.won = true; // the rest of this run wins nothing
    const { rocket } = r;
    room.after(ROCKET.ms, () => {
      // Held into the look: that run is about to be judged.
      if (r.rocket !== rocket || isLooking(room.roundData, rocket)) return;
      r.rocket = null;
      changeSpeed(room, id, rocket);
      if (r.hold) r.hold.won = true;
    });
  }
  if (r.item === 'tire') {
    const { mine, target } = tireRolls(room, id, now);
    if (!target) return SILENT;
    setItem(room, id, null);
    const hit = room.roundData.runners.get(target.id);
    stop(room, target.id, now);
    Object.assign(hit, { stun: now + STUN, rocket: null });
    room.emitRoom('move:tire', { by: id, id: target.id, from: mine, to: target.d, until: hit.stun });
  }
  return SILENT;
}

// ---------- the handicap ----------
// Locked out of the start. If the guard is turning or looking when the time is
// up, it lasts until it looks away, or a finger that's down would be caught.
export function isLocked({ lock, look }, id, t) {
  if (lock?.id !== id) return false;
  return t < lock.until || (!!look && look.at < lock.until && !(look.back && t >= look.back));
}
// Lowest score, then caught the most, then luck. Nobody while all are level.
function lastPlace(room) {
  const list = room.activePlayers().filter((p) => p.connected || p.bot);
  const low = Math.min(...list.map((p) => p.score));
  if (list.every((p) => p.score === low)) return null;
  const caught = (p) => statsOf(room.gameData, p.id).caught;
  const last = list.filter((p) => p.score === low);
  const most = Math.max(...last.map(caught));
  return room.rng.pick(last.filter((p) => caught(p) === most)).id;
}
function lockOut(room, id, payload) {
  const h = room.roundData.handicap;
  const target = room.activePlayers().find((p) => p.id === payload?.id);
  if (room.timer.paused || h?.by !== id || h.target || !target || target.id === id) return SILENT;
  h.target = target.id;
  // Time to see who it is, no longer.
  if (room.timer.endsAt - Date.now() > room.scaleMs(MS.chosen)) room.startTimer(MS.chosen);
  return {};
}
// A bot picks whoever leads.
function botLocksOut(room) {
  const by = room.roundData.handicap?.by;
  if (!by) return;
  room.after(room.scaleMs(2_000), () => {
    if (!room.botPlays(by)) return;
    const others = room.activePlayers().filter((p) => p.id !== by);
    const them = room.foes(by, others.map((p) => p.id));
    const [first] = others.filter((p) => them.includes(p.id)).sort((a, b) => b.score - a.score);
    if (first) room.act(by, 'player:lockOut', { id: first.id });
  });
}

// ---------- scoring ----------
const statsOf = (g, id) => (g.stats[id] ??= { caught: 0, fakes: 0 });

// Best first. Finishers, then whoever is still in by distance, then the last out.
function compare([, a], [, b]) {
  if (a.finishedAt || b.finishedAt) return (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity);
  if (!a.out !== !b.out) return a.out ? 1 : -1;
  if (a.out && a.out.n !== b.out.n) return b.out.n - a.out.n;
  return b.d - a.d;
}
function scoreRound(room, why) {
  const rd = room.roundData;
  const final = isFinal(room);
  for (const [id, r] of rd.runners) if (r.hold) stop(room, id, r.hold.seen);
  const list = [...rd.runners].sort(compare);
  let place = 0;
  const order = list.map(([id, r], i) => {
    if (i === 0 || compare(list[i - 1], list[i]) !== 0) place = i + 1; // level: same place, same points
    // Standing still at the start line all round earns nothing. Outlasting
    // everybody in Sudden Death does.
    const earned = r.d > 0 || (final && (r.out || why === 'last'));
    const points = earned ? (POINTS[place - 1] ?? 1) * (final ? 2 : 1) : 0;
    const coldFeet = !final && !r.caught && r.d >= TRACK / 2;
    return { id, place, d: r.d, points, coldFeet, whistle: false };
  });
  // Nobody hears who whistled before this.
  for (const id of rd.goodWhistles) {
    const row = order.find((o) => o.id === id);
    if (row) row.whistle = true;
    else if (room.players.get(id)?.kicked === false) order.push({ id, place: null, d: 0, points: 0, coldFeet: false, whistle: true });
  }
  for (const o of order) room.players.get(o.id).score += o.points + (o.coldFeet ? 1 : 0) + (o.whistle ? 1 : 0);
  rd.result = { why, order, closest: rd.closest };
  logTiming(room);
}
function endRound(room, why) {
  if (room.phase !== 'LIVE') return;
  scoreRound(room, why);
  room.setPhase('FINISH');
}
function logTiming(room) {
  const parts = [...room.roundData.timing].map(([id, l]) =>
    `${room.players.get(id)?.name ?? id} let go ${Math.round(l.sum / l.n)}ms early, grace used ${l.grace} of ${l.n}`);
  if (parts.length) console.log(`⏱ Don't Move ${room.roomCode} r${room.round}: ${parts.join('; ')}`);
}
// Top score, then caught the fewest times. Still level: they share it.
function leaders(room) {
  const ids = room.activePlayers().map((p) => p.id);
  const score = (id) => room.players.get(id).score;
  const caught = (id) => room.gameData.stats[id]?.caught ?? 0;
  const most = Math.max(0, ...ids.map(score));
  const top = ids.filter((id) => most > 0 && score(id) === most);
  const fewest = Math.min(...top.map(caught));
  return top.filter((id) => caught(id) === fewest);
}

// ---------- dev bots ----------
// The engine's bot tick is too slow for this, so bots think along with BEAT.
function botsRun(room) {
  const rd = room.roundData;
  const { rng } = room;
  room.after(BEAT / 2, () => {
    const now = Date.now();
    for (const p of room.activePlayers()) {
      if (!room.botPlays(p.id) || room.phase !== 'LIVE') continue;
      if (isSpotter(room, p.id)) { if (rng.next() < 0.02) whistle(room, p.id); continue; }
      if (hasWhistle(room, p.id) && rng.next() < 0.02) whistle(room, p.id);
      if (rd.runners.get(p.id)?.item && rng.next() < 0.06 && botAimsWell(room, p.id, now)) useItem(room, p.id);
      const m = rd.guard;
      const b = rd.bots.get(p.id) ?? { n: null, letGoAt: Infinity, wait: rng.int(150, 600) };
      rd.bots.set(p.id, b);
      if (m && m.n !== b.n) {
        b.n = m.n;
        const slow = rng.next() < 0.08 ? 700 : 0;
        b.letGoAt = m.kind === 'turn' || rng.next() < 0.35 ? m.at + rng.int(300, 650) + slow : Infinity;
        b.wait = rng.int(200, 700);
      }
      if (rd.runners.get(p.id)?.hold) {
        (now >= b.letGoAt ? letGo : still)(room, p.id, { at: now });
      } else {
        const free = !m ? rd.startedAt : m.kind === 'fake' ? m.face : m.back;
        if (free && now >= free + b.wait) hold(room, p.id, { at: now });
      }
    }
    if (room.phase === 'LIVE') botsRun(room);
  });
}

// ---------- the mode ----------
export const dontMoveMode = {
  id: 'dont-move',
  name: "Don't Move",
  music: 'night-shift',
  quietIn: ['READY', 'LIVE'], // footsteps and the siren are the game
  hostWaits: ['INTRO', 'READY', 'FINISH', 'BREAK'], // Nell gets to finish her sentence
  minPlayers: 3,
  maxPlayers: 10,

  settings: [
    // See LEVELS.
    {
      key: 'difficulty', label: 'Difficulty', options: Object.keys(LEVELS), default: 'normal',
      optionLabels: { gentle: 'Gentle (slower, no fakes)', normal: 'Normal', hard: 'Hard (looks far more often)', extra: 'Extra hard (good luck)' },
      validate: (v) => Object.hasOwn(LEVELS, v),
    },
    { key: 'items', label: 'Items', default: true, optionLabels: { false: 'Off', true: 'On: long runs win items' }, validate: (v) => typeof v === 'boolean' },
    { key: 'handicap', label: 'Handicap', default: false, optionLabels: { false: 'Off', true: 'On: last place locks someone out' }, validate: (v) => typeof v === 'boolean' },
  ],

  newGame() {
    return {
      moveSeq: 0,
      stats: {}, // playerId -> { caught, fakes }
      closest: null, // the latest anybody let go and got away with it
      winners: null,
    };
  },

  firstPhase: 'READY',

  onPlayerDisconnected(room, id) {
    const r = room.phase === 'LIVE' ? room.roundData.runners.get(id) : null;
    if (r?.hold) stop(room, id, r.hold.seen);
  },
  onPlayerKicked(room, id) {
    const g = room.gameData;
    const rd = room.roundData;
    delete g.stats[id];
    if (g.closest?.id === id) g.closest = null;
    if (!rd) { // during the intro
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    rd.runners.delete(id);
    rd.goodWhistles.delete(id);
    if (rd.closest?.id === id) rd.closest = null;
    if (rd.lock?.id === id) rd.lock = null;
    if (rd.handicap?.by === id) rd.handicap = null;
    else if (rd.handicap?.target === id) rd.handicap.target = null;
    if (rd.result) {
      rd.result.order = rd.result.order.filter((o) => o.id !== id);
      if (rd.result.closest?.id === id) rd.result.closest = null;
    }
    if (room.activePlayers().length < 2) room.setPhase('GAME_END');
    else checkFinal(room);
  },

  phases: {
    INTRO,

    // On the start line, guard's back turned.
    READY: {
      onEnter(room) {
        room.round += 1;
        for (const p of room.seats()) if (p.connected) p.pending = false;
        const type = room.round > RACES ? 'sudden' : 'race';
        // A phone that's away can still come back into a race. In Sudden Death
        // it would outlast everybody by not being there.
        const closest = room.roundData?.result?.closest?.id; // of the round before
        const { by, target } = room.roundData?.handicap ?? {};
        const racers = room.activePlayers().filter((p) => type === 'race' || p.connected);
        room.roundData = {
          type,
          startedAt: null,
          runners: new Map(racers.map((p) => [p.id, newRunner()])),
          boost: racers.some((p) => p.id === closest) ? closest : null, // who starts extra fast
          // Picked by last place after the round before: { id, by, until }
          lock: racers.some((p) => p.id === target) ? { id: target, by, until: null } : null,
          handicap: null, // after this round: { by, target }
          planSeq: 0,
          guard: null, // the last move everyone was told about
          look: null, // the last real turn
          fake: null, // the last fake
          lastFake: false,
          awayFrom: null, // its back is turned since
          nextAt: null, // when it moves next: a secret
          whistled: new Set(), // who used theirs up
          whistling: null, // who, between the tap and the turn; never public
          goodWhistles: new Set(),
          closest: null,
          timing: new Map(),
          bots: new Map(),
          result: null,
        };
        room.startTimer(type === 'sudden' ? MS.suddenReady : MS.ready);
      },
      onTimeout(room) {
        const { runners } = room.roundData;
        for (const p of room.activePlayers()) if (p.connected && !runners.has(p.id)) runners.set(p.id, newRunner());
        return { to: runners.size > 1 ? 'LIVE' : 'GAME_END' };
      },
      actions: IGNORE_TOUCH,
    },

    LIVE: {
      onEnter(room) {
        room.startTimer(ROUND_MS);
        go(room);
        const { runners, boost, lock, startedAt } = room.roundData;
        if (lock) lock.until = startedAt + LOCKOUT;
        if (boost) runners.get(boost).fast = startedAt;
      },
      // Time's up, or the host's Skip.
      onTimeout(room) {
        scoreRound(room, finishers(room).length ? 'finish' : 'time');
        return { to: 'FINISH' };
      },
      // Everyone stops, unharmed, and the guard forgets what it was up to.
      onPause(room) {
        const rd = room.roundData;
        for (const [id, r] of rd.runners) if (r.hold) stop(room, id, r.hold.seen);
        const m = rd.guard;
        const cutOff = rd.whistling ?? (m?.by && Date.now() < m.face ? m.by : null);
        if (cutOff) rd.whistled.delete(cutOff);
        // Once it has looked, the boost doesn't come back.
        for (const [id, r] of rd.runners) if (!isFast(room, r, Date.now())) dropBoost(rd, id);
        for (const r of rd.runners.values()) Object.assign(r, { stun: null, rocket: null });
        if (rd.lock) rd.lock.left = Math.max(0, rd.lock.until - Date.now());
        Object.assign(rd, { guard: null, look: null, fake: null, whistling: null });
      },
      onResume(room) {
        if (finishers(room).length) { endRound(room, 'finish'); return; }
        const { lock } = room.roundData;
        if (lock) lock.until = Date.now() + lock.left;
        go(room);
        checkFinal(room);
      },
      actions: { 'player:hold': hold, 'player:still': still, 'player:letGo': letGo, 'player:whistle': whistle, 'player:item': useItem },
    },

    // The moment itself: who tapped the guard out, or who was left.
    FINISH: {
      onEnter(room) {
        room.startTimer(MS.finish);
      },
      onTimeout(room) {
        return { to: isFinal(room) ? 'GAME_END' : 'BREAK' };
      },
      actions: IGNORE_TOUCH,
    },

    // Standings and the closest call again.
    BREAK: {
      onEnter(room) {
        const by = room.settings.handicap ? lastPlace(room) : null;
        room.roundData.handicap = by && { by, target: null };
        room.startTimer(by ? MS.choose : MS.break);
        botLocksOut(room);
      },
      onResume: botLocksOut,
      onTimeout() {
        return { to: 'READY' };
      },
      actions: { ...IGNORE_TOUCH, 'player:lockOut': lockOut },
    },

    GAME_END: {
      onEnter(room) {
        room.gameData.winners = leaders(room);
        room.gameData.result = room.roundData?.result ?? null;
        room.roundData = null;
      },
      actions: IGNORE_TOUCH,
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { sprint: room.settings.items ? level(room).sprint : null, races: RACES, track: TRACK, roundType: null, runners: {}, guard: null, boost: null, lock: null, handicap: null, result: null, end: null };
    if (room.phase === 'GAME_END') out.end = { winners: g.winners ?? [], stats: g.stats, closest: g.closest, result: g.result };
    if (!rd) return out;
    out.roundType = rd.type;
    // from: running since then, starting at d (see runDistance).
    out.runners = Object.fromEntries([...rd.runners].map(([id, r]) => [id, {
      d: r.d, from: r.hold?.from ?? null, k: r.hold?.k ?? 1, ramp: r.hold?.ramp ?? 0, item: r.item, stun: r.stun, savedIn: r.savedIn, caught: r.caught, caughtIn: r.caughtIn, out: !!r.out, finished: !!r.finishedAt,
    }]));
    out.guard = rd.guard && guardView(rd.guard);
    const b = rd.runners.get(rd.boost);
    out.boost = b && (room.phase === 'READY' || (room.phase === 'LIVE' && isFast(room, b, Date.now()))) ? rd.boost : null;
    out.lock = rd.lock && { id: rd.lock.id, by: rd.lock.by, until: rd.lock.until };
    out.handicap = rd.handicap;
    out.result = rd.result;
    return out;
  },

  privateView(room, id) {
    const rd = room.roundData;
    return { spotter: !!rd && isSpotter(room, id), whistle: !!rd && hasWhistle(room, id) };
  },
};

// Backs turned, everybody may run from now on.
function go(room) {
  const rd = room.roundData;
  rd.startedAt = Date.now();
  rd.bots.clear();
  for (const r of rd.runners.values()) r.lastAt = rd.startedAt;
  planTurn(room, rd.startedAt + NORMAL.gapMin - level(room).gapMin); // Hard too: time for the boost
  if (room.activePlayers().some((p) => p.bot)) botsRun(room);
}

// Hot Wire. A live wire jumps from phone to phone on a hidden fuse; with a
// bigger table there are two, each with its own fuse.
// The holder redraws a short pattern on a 3x3 grid of dots, then picks who gets it. Whoever holds it
// at the boom loses a life; last one standing wins. See docs/SPEC-hot-wire.md.
//
// Two things to know:
// - The fuses are secrets. They run on a hidden engine timer, and nothing sent to
//   a client may carry a length, end time or remaining time.
// - Lines and passes are fast. They return SILENT and send small events
//   (wire:pass, wire:jam to the room; wire:hold to the holder only) instead of
//   the full room state. The snapshot still has everything a reconnect needs.

import { INTRO } from '../engine/host.js';

const MS = {
  arm: 1_500,
  boom: 2_500,
  break: 3_000,
  step: 180, // the spark's time from one dot to the next
  stepSlow: 480,
  rest: 200, // the whole line stays up this long
  restSlow: 700,
  lead: 150, // after the wire lands, before the first dot
};
// Longer patterns take longer to show, draw and redo, so the fuse grows with
// them: every level should give about as many passes a round as Normal.
const FUSE_MS = {
  easy: [15_000, 35_000],
  normal: [15_000, 35_000],
  hard: [18_000, 42_000],
  extra: [20_000, 47_000],
};
// Every round burns a little faster than the one before, down to a floor. Only
// the round number counts, which everybody can see: the fuse stays a secret.
const SHRINK = 0.05;
const SHRINK_FLOOR = 0.6;
export const shrink = (round) => Math.max(SHRINK_FLOOR, 1 - SHRINK * (Math.max(1, round) - 1));
const SLOW_FUSE = 1.25; // Slow patterns, at any level that has a pattern
const CLUTCH_MS = 2_000;
// With this many still in, a second wire lights a little after the first. Both
// blow, and each takes a life. A fixed wait, so it says nothing about the fuses.
export const TWO_WIRES = 6;
export const SECOND_WIRE_MS = 6_000;

// Speed-up marks, as a share of the fuse. Jittered a little each round: at
// exactly 60% and 85%, the gap between the two marks would give away the end.
const MARKS = [0.6, 0.85];
const MARK_JITTER = 0.05;

const MAX_LAG_MS = 10_000; // tap delays outside 0..this are bad clocks, not slow wifi

// The pattern lock: dots 0-8, left to right, top to bottom.
const DOTS = 9;
// Side by side or diagonal. Lines only join neighbours, so a line can never
// run over a dot that isn't part of it.
export function neighbours(a, b) {
  const dx = Math.abs((a % 3) - (b % 3));
  const dy = Math.abs(Math.floor(a / 3) - Math.floor(b / 3));
  return a !== b && dx <= 1 && dy <= 1;
}

// Dots added to the 4/5/6 pattern, per difficulty. Easy has no pattern at all.
const EXTRA_DOTS = { normal: 0, hard: 1, extra: 2 };
// Later rounds start on longer patterns: one dot more from each of these rounds,
// up to Extra hard. Normal goes 4, 5, 6; Hard 5, 6; Extra hard stays at 6.
const STEP_UP_ROUNDS = [3, 5];
// Which level's patterns and fuse this round plays with.
function roundLevel(room) {
  const { difficulty } = room.settings;
  if (difficulty === 'easy') return difficulty;
  const steps = STEP_UP_ROUNDS.filter((r) => room.round >= r).length;
  return ['normal', 'hard', 'extra'][Math.min(2, EXTRA_DOTS[difficulty] + steps)];
}
const isEasy = (room) => room.settings.difficulty === 'easy';

const SILENT = { silent: true };
// Late, duplicate or out-of-turn wire messages are dropped without an error:
// they are normal when a tap crosses a boom on the network.
const ignore = () => SILENT;
const IGNORE_WIRE = { 'player:wireTap': ignore, 'player:wireDraw': ignore, 'player:wirePass': ignore, 'player:jam': ignore };

// 3 lives each runs past 20 minutes at 10 players; 2 from 7 up keeps it near 9-14.
export function autoLives(playerCount) {
  return playerCount >= 7 ? 2 : 3;
}

// ---------- players ----------
function livesOf(room, id) {
  return room.gameData.lives.get(id) ?? 0;
}
function living(room) {
  return room.activePlayers().filter((p) => livesOf(room, p.id) > 0);
}
function isSpark(room, id) {
  return room.gameData.lives.has(id) && livesOf(room, id) <= 0;
}

function dealLives(room) {
  const g = room.gameData;
  const players = room.activePlayers();
  if (!g.maxLives) {
    g.maxLives = room.settings.lives === 'auto' ? autoLives(players.length) : room.settings.lives;
    for (const p of players) g.lives.set(p.id, g.maxLives);
    return;
  }
  // Late joiners start level with whoever is closest to going out.
  const lowest = Math.min(g.maxLives, ...living(room).map((p) => livesOf(room, p.id)));
  for (const p of players) if (!g.lives.has(p.id)) g.lives.set(p.id, lowest);
}

// ---------- fuses ----------
// Times in here are "round time": ms since the wire went live, not counting
// pauses. One hidden engine timer runs to whatever happens next (the second wire
// lights, a wire speeds up or blows), so pause and resume just work.
function roundTime(room) {
  const t = room.timer;
  const left = t.paused ? t.remainingMs ?? 0 : (t.endsAt ?? 0) - Date.now();
  return room.roundData.until - left;
}
function schedule(room, from) {
  const rd = room.roundData;
  const next = rd.wires.map((w) => (w.stage < 2 ? w.marks[w.stage] : w.end));
  if (rd.pending !== null) next.push(rd.pending);
  rd.until = Math.min(...next);
  room.startTimer(Math.max(0, rd.until - from), { raw: true, hidden: true });
}
function newWire(room, lit) {
  const rd = room.roundData;
  const { slowPatterns } = room.settings;
  const stretch = slowPatterns && !isEasy(room) ? SLOW_FUSE : 1;
  const total = room.scaleMs(Math.round(room.rng.int(...FUSE_MS[roundLevel(room)]) * stretch * shrink(room.round)));
  const marks = MARKS.map((m) => lit + Math.round(total * (m + (room.rng.next() * 2 - 1) * MARK_JITTER)));
  const wire = {
    id: ++rd.wireSeq, total, marks, end: lit + total,
    stage: 0, // 0 calm, 1 after ~60% of the fuse, 2 after ~85%
    holderId: null, fromId: null, since: 0, n: 0,
    step: null, // null while it waits behind the holder's other wire
    pattern: [], openAt: 0, tries: 0,
    passes: 0, clutch: new Set(),
  };
  rd.wires.push(wire);
  return wire;
}
// A new wire lands on a random living player who isn't holding one, the last
// loser included: leaving them out makes the start predictable with few players
// left, and strictly alternating with two.
function landWire(room, wire) {
  const alive = living(room);
  const free = alive.filter((p) => !front(room, p.id));
  const online = free.filter((p) => p.connected);
  give(room, wire, room.rng.pick(online.length ? online : free.length ? free : alive).id);
  if (front(room, wire.holderId) === wire) sendHold(room, wire.holderId, 'landed');
}
function fuseLeft(room, wire) {
  return wire.end - roundTime(room);
}
function patternLength(room, wire) {
  const burned = 1 - fuseLeft(room, wire) / wire.total;
  const base = burned >= 0.8 ? 6 : burned >= 0.5 ? 5 : 4;
  return base + EXTRA_DOTS[roundLevel(room)];
}

// ---------- holding a wire ----------
// Somebody with both wires deals with one at a time: the one they got first.
function front(room, playerId) {
  return room.roundData?.wires.filter((w) => w.holderId === playerId).sort((a, b) => a.since - b.since)[0] ?? null;
}

function dealPattern(room, wire) {
  const length = patternLength(room, wire);
  const all = Array.from({ length: DOTS }, (_, dot) => dot);
  for (;;) {
    const out = [room.rng.pick(all)];
    while (out.length < length) {
      const open = all.filter((dot) => !out.includes(dot) && neighbours(dot, out.at(-1)));
      if (!open.length) break; // boxed in: start over
      out.push(room.rng.pick(open));
    }
    if (out.length === length) return out;
  }
}

// Starts a fresh step for the holder. `n` tags it: a message that carries an
// older n belongs to a pattern or a hold that is already over.
function dealHold(room, wire) {
  wire.n = ++room.gameData.holdSeq;
  wire.tries = 0; // lines snapped by a Jam
  if (isEasy(room)) {
    wire.step = 'press';
    wire.pattern = [];
    wire.openAt = 0;
  } else {
    wire.step = 'pattern';
    wire.pattern = dealPattern(room, wire);
    wire.openAt = Date.now() + MS.lead + wire.pattern.length * stepMs(room) + restMs(room);
  }
}
function stepMs(room) {
  return room.settings.slowPatterns ? MS.stepSlow : MS.step;
}
function restMs(room) {
  return room.settings.slowPatterns ? MS.restSlow : MS.rest;
}
// A Jam snaps the line once it is this many dots long.
function snapLength(wire) {
  return Math.ceil(wire.pattern.length / 2);
}

// Deals the holder's front wire, if it has been waiting. True if it was.
function takeUp(room, playerId) {
  const wire = front(room, playerId);
  if (!wire || wire.step) return false;
  dealHold(room, wire);
  return true;
}
function give(room, wire, toId, fromId = null) {
  Object.assign(wire, { holderId: toId, fromId, step: null, since: ++room.gameData.holdSeq });
  wire.n = wire.since;
  takeUp(room, toId);
}
// Moves a wire on and tells everybody who needs to know.
function move(room, wire, toId) {
  const fromId = wire.holderId;
  give(room, wire, toId, fromId);
  room.emitRoom('wire:pass', { w: wire.id, from: fromId, to: toId, n: wire.n });
  if (front(room, toId) === wire) sendHold(room, toId, 'landed');
}
// After a wire has left them: the other one, if they have both.
function nextWire(room, playerId) {
  if (takeUp(room, playerId)) sendHold(room, playerId, 'landed');
}

// Who the holder may pass to: every other living player, whoever just passed it
// to them included. Hiding that one left so few choices that the next was easy to guess.
export function passTargets(room, holderId = room.roundData.wires[0].holderId) {
  const others = living(room).filter((p) => p.id !== holderId);
  // A dropped phone can't pass, so handing it the wire would freeze it there.
  const online = others.filter((p) => p.connected);
  return (online.length ? online : others).map((p) => p.id);
}

function holdView(room, wire) {
  return {
    w: wire.id,
    n: wire.n,
    step: wire.step, // 'pattern' | 'press' (Easy) | 'pick'
    pattern: wire.step === 'pattern' ? wire.pattern : null,
    tries: wire.tries,
    // Dots until a waiting Jam snaps the line. A Jam that lands after this was
    // sent snaps it at the last dot instead: the server decides either way.
    snapAt: wire.step === 'pattern' && jamWaiting(room, wire.holderId) ? snapLength(wire) : null,
    leadMs: MS.lead,
    stepMs: stepMs(room),
    restMs: restMs(room),
    targets: wire.step === 'pick' ? passTargets(room, wire.holderId) : null,
  };
}
// `why`: 'landed' | 'wrong' | 'jammed' | 'pick', for the phone's sound and motion.
function sendHold(room, playerId, why) {
  room.privateTo(playerId, 'wire:hold', { why, ...holdView(room, front(room, playerId)) });
}

// The holder's wire, only if this message is for its current step, and in time.
// Everything else is ignored. A message that reaches us after the fuse ran out
// loses to the boom even if the timer callback hasn't run yet.
function liveHold(room, playerId, payload, steps) {
  const wire = front(room, playerId);
  if (!wire || wire.n !== payload?.n || !steps.includes(wire.step)) return null;
  if (room.timer.paused || fuseLeft(room, wire) <= 0) return null;
  return wire;
}

// Spends the player's Jam, if they have one waiting this round.
function jamWaiting(room, playerId) {
  return room.roundData.jams.get(playerId)?.used === false;
}
function takeJam(room, playerId) {
  if (!jamWaiting(room, playerId)) return false;
  room.roundData.jams.get(playerId).used = true;
  return true;
}

function noteLag(room, playerId, at) {
  const lag = Date.now() - at;
  if (typeof at !== 'number' || !(lag >= 0 && lag <= MAX_LAG_MS)) return;
  const l = room.roundData.lag.get(playerId) ?? { n: 0, sum: 0, max: 0 };
  room.roundData.lag.set(playerId, { n: l.n + 1, sum: l.sum + lag, max: Math.max(l.max, lag) });
}
function logLag(room) {
  const parts = [...room.roundData.lag].map(([id, l]) =>
    `${room.players.get(id)?.name ?? id} ${Math.round(l.sum / l.n)}ms (max ${Math.round(l.max)}ms)`);
  if (parts.length) console.log(`⏱ Hot Wire ${room.roomCode} r${room.round} tap delay: ${parts.join(', ')}`);
}

// ---------- actions while the wire is live ----------
// Easy's Pass button.
function wireTap(room, playerId, payload) {
  const h = liveHold(room, playerId, payload, ['press']);
  if (!h) return SILENT;
  noteLag(room, playerId, payload.at);
  // There is no line to snap here: a Jam makes the first Pass tap fizzle.
  if (takeJam(room, playerId)) {
    dealHold(room, h);
    sendHold(room, playerId, 'jammed');
    return SILENT;
  }
  h.step = 'pick';
  sendHold(room, playerId, 'pick');
  return SILENT;
}

// The line the holder drew. The phone sends it when it reaches the last dot, at
// the first wrong dot, or where a Jam snaps it.
function wireDraw(room, playerId, payload) {
  const h = liveHold(room, playerId, payload, ['pattern']);
  // `i` is which try this is, so a repeated message can't count against the next one.
  if (!h || Date.now() < h.openAt || payload.i !== h.tries) return SILENT;
  const { path } = payload;
  if (!Array.isArray(path) || path.length < 1 || path.length > DOTS) return SILENT;
  const right = path.length <= h.pattern.length && path.every((dot, i) => dot === h.pattern[i]);
  if (right && path.length < snapLength(h)) return SILENT; // still being drawn
  if (right && takeJam(room, playerId)) {
    h.tries += 1;
    noteLag(room, playerId, payload.at);
    sendHold(room, playerId, 'jammed'); // same pattern, drawn again from the start
    return SILENT;
  }
  if (right && path.length < h.pattern.length) return SILENT;
  noteLag(room, playerId, payload.at);
  if (right) {
    h.step = 'pick';
    sendHold(room, playerId, 'pick');
  } else {
    dealHold(room, h);
    sendHold(room, playerId, 'wrong');
  }
  return SILENT;
}

function wirePass(room, playerId, payload) {
  const h = liveHold(room, playerId, payload, ['pick']);
  if (!h) return SILENT;
  if (!passTargets(room, playerId).includes(payload.targetId)) {
    sendHold(room, playerId, 'pick'); // the list changed under them (a drop): show the current one
    return SILENT;
  }
  noteLag(room, playerId, payload.at);
  if (fuseLeft(room, h) < CLUTCH_MS) h.clutch.add(playerId); // kept secret until the round ends
  h.passes += 1;
  move(room, h, payload.targetId);
  nextWire(room, playerId);
  return SILENT;
}

function jam(room, playerId, payload) {
  const rd = room.roundData;
  if (!isSpark(room, playerId)) return { error: { code: 'NOT_ALLOWED', message: 'Only Sparks can jam.' } };
  if (room.timer.paused || rd.jamBy.has(playerId) || livesOf(room, payload?.targetId) <= 0
      || !living(room).some((p) => p.id === payload.targetId)) return SILENT;
  rd.jamBy.set(playerId, payload.targetId);
  // Two Sparks on one player still snap a single line; both can score.
  if (!rd.jams.has(payload.targetId)) {
    rd.jams.set(payload.targetId, { used: false });
    room.emitRoom('wire:jam', { targetId: payload.targetId }); // never says who
  }
  room.privateTo(playerId, 'wire:jammed', { targetId: payload.targetId });
  return SILENT;
}

// ---------- boom ----------
function blow(room, wire) {
  const g = room.gameData;
  const rd = room.roundData;
  const id = wire.holderId;
  const left = livesOf(room, id) - 1;
  g.lives.set(id, left);
  rd.wires.splice(rd.wires.indexOf(wire), 1);
  // A Jam scores once, even if its target blows up twice in a round.
  const again = rd.booms.some((b) => b.id === id);
  const jammedBy = again ? [] : [...rd.jamBy].filter(([, targetId]) => targetId === id).map(([sparkId]) => sparkId);
  rd.booms.push({ w: wire.id, id, livesLeft: left, out: left <= 0 });
  g.booms.push({ round: room.round, id, livesLeft: left, passes: wire.passes, jammedBy }); // sent at GAME_END only
  for (const pid of wire.clutch) rd.clutch.add(pid);
  // Jam points wait for the end screen: on the scoreboard now, they would show
  // the table who jammed whom.
  for (const sparkId of jammedBy) g.jamPoints[sparkId] = (g.jamPoints[sparkId] ?? 0) + 1;
}

// The other wire, after one has blown on somebody who had both, or left the round.
function afterFirstBoom(room, id) {
  if (livesOf(room, id) > 0) { nextWire(room, id); return; }
  // Out: whatever else they held jumps on.
  for (const wire of room.roundData.wires.filter((w) => w.holderId === id)) {
    move(room, wire, room.rng.pick(passTargets(room, id)));
  }
}

function endRound(room) {
  const g = room.gameData;
  const rd = room.roundData;
  const hit = new Set(rd.booms.map((b) => b.id));
  const deltas = {};
  const bump = (pid, n) => { deltas[pid] = (deltas[pid] ?? 0) + n; };
  for (const p of living(room)) if (!hit.has(p.id)) bump(p.id, 1);
  for (const pid of rd.clutch) if (room.players.has(pid)) bump(pid, 1);
  award(room, deltas);
  rd.roundResult = { winner: null, deltas };
  g.roundHistory.push({ round: room.round, winner: null, deltas });
  rd.wires = [];
  rd.pending = null;
  logLag(room);
  return { to: 'BOOM' };
}

// Whatever is due at this point of the round. `skipped`: the host blew it all now.
function burn(room, skipped) {
  const rd = room.roundData;
  const now = skipped ? Infinity : rd.until;
  if (!skipped && rd.pending !== null && rd.pending <= now) {
    landWire(room, newWire(room, rd.pending));
    rd.pending = null;
  }
  for (const wire of [...rd.wires]) {
    while (wire.stage < 2 && wire.marks[wire.stage] <= now) wire.stage += 1; // the broadcast after this is the "speed up" signal
    if (wire.end > now) continue;
    blow(room, wire);
    if (gameOver(room)) return endRound(room); // nothing left for the other wire to decide
    afterFirstBoom(room, rd.booms.at(-1).id);
  }
  if (skipped || (!rd.wires.length && rd.pending === null)) return endRound(room);
  schedule(room, now);
  return null;
}

function award(room, deltas) {
  for (const [id, n] of Object.entries(deltas)) {
    const p = room.players.get(id);
    if (p) p.score += n;
  }
}

// One player left, or one team.
function gameOver(room) {
  const alive = living(room);
  return alive.length <= 1 || room.oneTeam(alive.map((p) => p.id));
}

function scoreFinal(room) {
  const g = room.gameData;
  if (g.finalDeltas) return;
  const alive = living(room);
  // Also reached by the host's End game, where nobody has won yet.
  if (alive.length === 1) g.winner = alive[0].id;
  g.finalDeltas = { ...g.jamPoints };
  if (gameOver(room)) for (const { id } of alive) g.finalDeltas[id] = (g.finalDeltas[id] ?? 0) + 5;
  award(room, g.finalDeltas);
}

// ---------- the mode ----------
export const hotWireMode = {
  id: 'hot-wire',
  name: 'Hot Wire',
  music: 'cold-sweat',
  hostWaits: ['INTRO', 'BOOM', 'BREAK'], // the Leftys get to finish, unless the wire is live
  minPlayers: 3,
  maxPlayers: 10,

  settings: [
    {
      key: 'difficulty', label: 'Difficulty',
      options: ['easy', 'normal', 'hard', 'extra'], default: 'normal',
      optionLabels: { easy: 'Easy (no pattern)', normal: 'Normal', hard: 'Hard', extra: 'Extra hard' },
      validate: (v) => ['easy', 'normal', 'hard', 'extra'].includes(v),
    },
    { key: 'slowPatterns', label: 'Slow patterns', default: false, validate: (v) => typeof v === 'boolean' },
    {
      // 'auto' = 3 lives up to 6 players, 2 from 7 (autoLives).
      key: 'lives', label: 'Lives',
      options: ['auto', 1, 2, 3], default: 'auto',
      validate: (v) => ['auto', 1, 2, 3].includes(v),
    },
  ],

  newGame() {
    return {
      lives: new Map(), // playerId -> lives left; 0 = a Spark
      maxLives: null,
      holdSeq: 0,
      booms: [], // every boom in order, for the end screen's replay strip
      jamPoints: {},
      winner: null,
      finalDeltas: null,
      roundHistory: [],
    };
  },

  firstPhase: 'ARM',

  // Team Panic: lives, so the last team standing always wins.
  teamCounts: (room, id) => livesOf(room, id),
  teamCountsWhat: 'lives',

  // For Total Panic: whoever is still in, by lives, then the last ones out first.
  places(room) {
    const { lives, booms, winner } = room.gameData;
    if (!winner && !booms.length) return null;
    const ids = room.activePlayers().map((p) => p.id).filter((id) => lives.has(id));
    const alive = [3, 2, 1].map((n) => ids.filter((id) => lives.get(id) === n));
    const outAt = (id) => booms.findLastIndex((b) => b.id === id);
    return [...alive, ...ids.filter((id) => lives.get(id) <= 0).sort((a, b) => outAt(b) - outAt(a)).map((id) => [id])].filter((g) => g.length);
  },

  // ---------- lifecycle ----------
  // A dropped holder keeps the wire and the fuse keeps burning (spec §7), so
  // there is no onPlayerDisconnected. A kicked holder is gone for good: the
  // wire jumps to someone else and nobody loses a life for it.
  onPlayerKicked(room, playerId) {
    if (room.phase === 'INTRO') { // no lives dealt yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    if (gameOver(room)) {
      room.setPhase('GAME_END');
      return;
    }
    for (const wire of (room.roundData?.wires ?? []).filter((w) => w.holderId === playerId)) {
      move(room, wire, room.rng.pick(passTargets(room, playerId)));
    }
  },

  // ---------- dev-mode bot behaviour (see Room.botsAct) ----------
  botAct(room, playerId) {
    const rd = room.roundData;
    if (room.phase !== 'LIVE' || room.timer.paused) return null;
    if (isSpark(room, playerId)) {
      return rd.jamBy.has(playerId) ? null
        : { type: 'player:jam', payload: { targetId: room.rng.pick(room.foes(playerId, living(room).map((p) => p.id))) } };
    }
    const h = front(room, playerId);
    if (!h) return null;
    if (h.step === 'pick') return { type: 'player:wirePass', payload: { n: h.n, targetId: room.rng.pick(room.foes(playerId, passTargets(room, playerId))) } };
    if (h.step === 'press') return { type: 'player:wireTap', payload: { n: h.n } };
    if (Date.now() < h.openAt) return null;
    // Now and then a bot starts on the wrong dot.
    const path = room.rng.next() < 0.2 ? [(h.pattern[0] + 1) % DOTS] : h.pattern;
    return { type: 'player:wireDraw', payload: { n: h.n, i: h.tries, path } };
  },

  // ---------- phases ----------
  phases: {
    INTRO,

    // The TV shows the wire sparking; nobody holds it yet.
    ARM: {
      onEnter(room) {
        room.round += 1;
        for (const p of room.players.values()) if (p.connected) p.pending = false; // an absent late joiner keeps waiting
        dealLives(room);
        room.roundData = {
          two: living(room).length >= TWO_WIRES,
          wires: [], // the live ones: a blown wire is gone
          wireSeq: 0,
          pending: null, // when the second wire lights (round time)
          until: 0, // the round time the engine timer is running to
          clutch: new Set(), // of the wires that have blown
          jams: new Map(), // jammed playerId -> { used }
          jamBy: new Map(), // sparkId -> playerId; never public
          lag: new Map(),
          booms: [], // this round's, in order
          roundResult: null,
        };
        room.startTimer(MS.arm);
      },
      onTimeout() {
        return { to: 'LIVE' };
      },
      actions: IGNORE_WIRE,
    },

    LIVE: {
      onEnter(room) {
        const rd = room.roundData;
        rd.pending = rd.two ? room.scaleMs(SECOND_WIRE_MS) : null;
        const wire = newWire(room, 0);
        schedule(room, 0);
        landWire(room, wire);
      },
      onTimeout(room) {
        // The host's Skip lands here with the timer still running: blow it now.
        return burn(room, !!room.timerHandle || room.timer.paused);
      },
      actions: { 'player:wireTap': wireTap, 'player:wireDraw': wireDraw, 'player:wirePass': wirePass, 'player:jam': jam },
    },

    BOOM: {
      onEnter(room) {
        room.startTimer(MS.boom);
      },
      onTimeout(room) {
        return { to: gameOver(room) ? 'GAME_END' : 'BREAK' };
      },
      actions: IGNORE_WIRE,
    },

    // Scoreboard. The host can pause here for a breather.
    BREAK: {
      onEnter(room) {
        room.startTimer(MS.break);
      },
      onTimeout() {
        return { to: 'ARM' };
      },
      onNext() {
        return 'ARM';
      },
      actions: IGNORE_WIRE,
    },

    GAME_END: {
      onEnter(room) {
        scoreFinal(room);
        room.roundData = null;
      },
      actions: IGNORE_WIRE,
    },
  },

  // ---------- views ----------
  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { lives: null, maxLives: g.maxLives, outIds: [], wire: null, two: false, boom: null, booms: [], clutch: [], roundResult: null, end: null };
    if (room.phase === 'LOBBY' || room.phase === 'COUNTDOWN') return out;
    const seated = room.activePlayers().filter((p) => g.lives.has(p.id));
    out.lives = Object.fromEntries(seated.map((p) => [p.id, livesOf(room, p.id)]));
    out.outIds = seated.filter((p) => isSpark(room, p.id)).map((p) => p.id);

    if (room.phase === 'GAME_END') {
      out.end = { winner: g.winner, finalDeltas: g.finalDeltas ?? {}, booms: g.booms, jamPoints: g.jamPoints };
      out.roundResult = { winner: g.winner, deltas: g.finalDeltas ?? {} };
      return out;
    }
    if (!rd) return out;
    out.two = rd.two;
    out.wire = {
      // `n` is the same tag as on wire:pass, to drop events older than this snapshot.
      list: rd.wires.map((w) => ({ id: w.id, holderId: w.holderId, fromId: w.fromId, n: w.n, stage: w.stage })),
      jammed: [...rd.jams.keys()],
    };
    out.booms = rd.booms;
    // Not before the round is over: with a wire still live, a clutch or a point would say something about it.
    if (room.phase === 'BOOM' || room.phase === 'BREAK') {
      out.boom = rd.booms.at(-1) ?? null;
      out.clutch = [...rd.clutch];
      out.roundResult = rd.roundResult;
    }
    return out;
  },

  privateView(room, playerId) {
    const p = room.players.get(playerId);
    const rd = room.roundData;
    const out = { lives: null, spark: false, hold: null, jam: null };
    if (!p) return out;
    if (!room.gameData.lives.has(playerId)) return out;
    out.lives = livesOf(room, playerId);
    out.spark = isSpark(room, playerId);
    if (!rd) return out;
    const wire = front(room, playerId);
    if (wire) out.hold = holdView(room, wire);
    if (out.spark) {
      const target = rd.jamBy.get(playerId) ?? null;
      out.jam = {
        targetId: target,
        ready: room.phase === 'LIVE' && !target,
        targets: living(room).map((q) => q.id),
        hit: rd.booms.some((b) => b.id === target) ? true : room.phase === 'LIVE' || !rd.booms.length ? null : false,
      };
    }
    return out;
  },
};

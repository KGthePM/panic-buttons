// Hot Wire. A live wire jumps from phone to phone on a hidden fuse.
// The holder redraws a short pattern on a 3x3 grid of dots, then picks who gets it. Whoever holds it
// at the boom loses a life; last one standing wins. See docs/SPEC-hot-wire.md.
//
// Two things to know:
// - The fuse is a secret. It runs on a hidden engine timer, and nothing sent to
//   a client may carry its length, end time or remaining time.
// - Lines and passes are fast. They return SILENT and send small events
//   (wire:pass, wire:jam to the room; wire:hold to the holder only) instead of
//   the full room state. The snapshot still has everything a reconnect needs.

import { INTRO } from '../engine/host.js';

const MS = {
  arm: 2_500,
  boom: 2_500,
  break: 4_000,
  step: 260, // the spark's time from one dot to the next
  stepSlow: 480,
  rest: 380, // the whole line stays up this long
  restSlow: 700,
  lead: 300, // after the wire lands, before the first dot
};
// Longer patterns take longer to show, draw and redo, so the fuse grows with
// them: every level should give about as many passes a round as Normal.
const FUSE_MS = {
  easy: [20_000, 50_000],
  normal: [20_000, 50_000],
  hard: [24_000, 60_000],
  extra: [27_000, 68_000],
};
const SLOW_FUSE = 1.25; // Slow patterns, at any level that has a pattern
const CLUTCH_MS = 2_000;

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

// ---------- fuse ----------
function lightFuse(room) {
  const { slowPatterns } = room.settings;
  const stretch = slowPatterns && !isEasy(room) ? SLOW_FUSE : 1;
  const total = room.scaleMs(Math.round(room.rng.int(...FUSE_MS[roundLevel(room)]) * stretch));
  const [a, b] = MARKS.map((m) => Math.round(total * (m + (room.rng.next() * 2 - 1) * MARK_JITTER)));
  // One engine timer runs the fuse in three stretches, so pause/resume just works.
  room.roundData.fuse = { total, stretches: [a, b - a, total - b] };
  room.roundData.stage = 0;
  burnStretch(room);
}
function burnStretch(room) {
  const { fuse, stage } = room.roundData;
  room.startTimer(fuse.stretches[stage], { raw: true, hidden: true });
}
function fuseLeft(room) {
  const { fuse, stage } = room.roundData;
  const t = room.timer;
  const now = t.paused ? t.remainingMs ?? 0 : (t.endsAt ?? 0) - Date.now();
  return now + fuse.stretches.slice(stage + 1).reduce((sum, ms) => sum + ms, 0);
}
function patternLength(room) {
  const burned = 1 - fuseLeft(room) / room.roundData.fuse.total;
  const base = burned >= 0.8 ? 6 : burned >= 0.5 ? 5 : 4;
  return base + EXTRA_DOTS[roundLevel(room)];
}

// ---------- holding the wire ----------
function dealPattern(room) {
  const length = patternLength(room);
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
function dealHold(room) {
  const h = room.roundData.hold;
  h.n = ++room.gameData.holdSeq;
  h.tries = 0; // lines snapped by a Jam
  if (isEasy(room)) {
    h.step = 'press';
    h.pattern = [];
    h.openAt = 0;
  } else {
    h.step = 'pattern';
    h.pattern = dealPattern(room);
    h.openAt = Date.now() + MS.lead + h.pattern.length * stepMs(room) + restMs(room);
  }
}
function stepMs(room) {
  return room.settings.slowPatterns ? MS.stepSlow : MS.step;
}
function restMs(room) {
  return room.settings.slowPatterns ? MS.restSlow : MS.rest;
}
// A Jam snaps the line once it is this many dots long.
function snapLength(h) {
  return Math.ceil(h.pattern.length / 2);
}

function giveWire(room, toId, fromId = null) {
  const rd = room.roundData;
  rd.hold = { holderId: toId, fromId };
  dealHold(room);
}

// Who the holder may pass to: every other living player, whoever just passed it
// to them included. Hiding that one left so few choices that the next was easy to guess.
export function passTargets(room) {
  const { holderId } = room.roundData.hold;
  const others = living(room).filter((p) => p.id !== holderId);
  // A dropped phone can't pass, so handing it the wire would freeze the round.
  const online = others.filter((p) => p.connected);
  return (online.length ? online : others).map((p) => p.id);
}

function holdView(room) {
  const h = room.roundData.hold;
  return {
    n: h.n,
    step: h.step, // 'pattern' | 'press' (Easy) | 'pick'
    pattern: h.step === 'pattern' ? h.pattern : null,
    tries: h.tries,
    // Dots until a waiting Jam snaps the line. A Jam that lands after this was
    // sent snaps it at the last dot instead: the server decides either way.
    snapAt: h.step === 'pattern' && jamWaiting(room, h.holderId) ? snapLength(h) : null,
    leadMs: MS.lead,
    stepMs: stepMs(room),
    restMs: restMs(room),
    targets: h.step === 'pick' ? passTargets(room) : null,
  };
}
// `why`: 'landed' | 'wrong' | 'jammed' | 'pick', for the phone's sound and motion.
function sendHold(room, why) {
  room.privateTo(room.roundData.hold.holderId, 'wire:hold', { why, ...holdView(room) });
}

// The current hold, only if this message is from the holder, for this step, and
// in time. Everything else is ignored. A message that reaches us after the fuse
// ran out loses to the boom even if the timer callback hasn't run yet.
function liveHold(room, playerId, payload, steps) {
  const h = room.roundData?.hold;
  if (!h || h.holderId !== playerId || h.n !== payload?.n || !steps.includes(h.step)) return null;
  if (room.timer.paused || fuseLeft(room) <= 0) return null;
  return h;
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
    dealHold(room);
    sendHold(room, 'jammed');
    return SILENT;
  }
  h.step = 'pick';
  sendHold(room, 'pick');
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
    sendHold(room, 'jammed'); // same pattern, drawn again from the start
    return SILENT;
  }
  if (right && path.length < h.pattern.length) return SILENT;
  noteLag(room, playerId, payload.at);
  if (right) {
    h.step = 'pick';
    sendHold(room, 'pick');
  } else {
    dealHold(room);
    sendHold(room, 'wrong');
  }
  return SILENT;
}

function wirePass(room, playerId, payload) {
  const h = liveHold(room, playerId, payload, ['pick']);
  if (!h) return SILENT;
  if (!passTargets(room).includes(payload.targetId)) {
    sendHold(room, 'pick'); // the list changed under them (a drop): show the current one
    return SILENT;
  }
  noteLag(room, playerId, payload.at);
  const rd = room.roundData;
  if (fuseLeft(room) < CLUTCH_MS) rd.clutch.add(playerId); // kept secret until the boom
  rd.passes += 1;
  giveWire(room, payload.targetId, playerId);
  room.emitRoom('wire:pass', { from: playerId, to: payload.targetId, n: rd.hold.n });
  sendHold(room, 'landed');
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
function blow(room) {
  const g = room.gameData;
  const rd = room.roundData;
  const id = rd.hold.holderId;
  const left = livesOf(room, id) - 1;
  g.lives.set(id, left);
  rd.boom = { id, livesLeft: left, out: left <= 0 };
  const jammedBy = [...rd.jamBy].filter(([, targetId]) => targetId === id).map(([sparkId]) => sparkId);
  g.booms.push({ round: room.round, id, livesLeft: left, passes: rd.passes, jammedBy }); // sent at GAME_END only

  const deltas = {};
  const bump = (pid, n) => { deltas[pid] = (deltas[pid] ?? 0) + n; };
  for (const p of living(room)) if (p.id !== id) bump(p.id, 1);
  for (const pid of rd.clutch) if (room.players.has(pid)) bump(pid, 1);
  award(room, deltas);
  rd.roundResult = { winner: null, deltas };
  g.roundHistory.push({ round: room.round, winner: null, deltas });

  // Jam points wait for the end screen: on the scoreboard now, they would show
  // the table who jammed whom.
  for (const sparkId of jammedBy) g.jamPoints[sparkId] = (g.jamPoints[sparkId] ?? 0) + 1;
  rd.hold = null;
  logLag(room);
  return { to: 'BOOM' };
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
    if (room.roundData?.hold?.holderId === playerId) {
      const to = room.rng.pick(passTargets(room));
      giveWire(room, to);
      room.emitRoom('wire:pass', { from: playerId, to, n: room.roundData.hold.n });
      sendHold(room, 'landed');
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
    const h = rd.hold;
    if (h.holderId !== playerId) return null;
    if (h.step === 'pick') return { type: 'player:wirePass', payload: { n: h.n, targetId: room.rng.pick(room.foes(playerId, passTargets(room))) } };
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
          fuse: null,
          stage: 0, // 0 calm, 1 after ~60% of the fuse, 2 after ~85%
          hold: null,
          passes: 0,
          clutch: new Set(),
          jams: new Map(), // jammed playerId -> { used }
          jamBy: new Map(), // sparkId -> playerId; never public
          lag: new Map(),
          boom: null,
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
        lightFuse(room);
        const alive = living(room);
        // Fully random, the last loser included: leaving them out makes the start
        // predictable with few players left, and strictly alternating with two.
        const online = alive.filter((p) => p.connected);
        giveWire(room, room.rng.pick(online.length ? online : alive).id);
        sendHold(room, 'landed');
      },
      onTimeout(room) {
        // The host's Skip lands here with the timer still running: blow it now.
        const skipped = !!room.timerHandle || room.timer.paused;
        if (skipped || room.roundData.stage >= 2) return blow(room);
        room.roundData.stage += 1; // the broadcast after this is the "speed up" signal
        burnStretch(room);
        return null;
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
    const out = { lives: null, maxLives: g.maxLives, outIds: [], wire: null, boom: null, clutch: [], roundResult: null, end: null };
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
    out.wire = {
      holderId: rd.hold?.holderId ?? null,
      fromId: rd.hold?.fromId ?? null,
      n: rd.hold?.n ?? null, // same tag as wire:pass, to drop events older than this snapshot
      stage: rd.stage,
      jammed: [...rd.jams.keys()],
    };
    if (rd.boom) {
      out.boom = rd.boom;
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
    if (rd.hold?.holderId === playerId) out.hold = holdView(room);
    if (out.spark) {
      const target = rd.jamBy.get(playerId) ?? null;
      out.jam = {
        targetId: target,
        ready: room.phase === 'LIVE' && !target,
        targets: living(room).map((q) => q.id),
        hit: rd.boom ? rd.boom.id === target : null,
      };
    }
    return out;
  },
};

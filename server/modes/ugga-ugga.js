// Ugga Ugga. A tribe of space cavemen runs home with a T. rex behind it. You see a
// danger and its cave word, somebody else has the button for it, so yell.
// See docs/SPEC-ugga-ugga.md. This is Phase 1: words, the boulder and the mouth.
// Still to come: creatures, growls, rocks and meat.
//
// How a leg runs:
// - One loop (tick) moves everything. Every deadline is a server time, so a pause
//   only shifts them all.
// - The phase timer is the running that's left. At a boulder nobody runs, so it stops
//   there: rd.left keeps what was left.
// - settle() decides who holds which word and who the Boss is. It runs on every tick,
//   so somebody who is grabbed, drops out or comes back needs no code of their own.
//
// The secrets: a danger (whose, what, which word), who has which word, and how many
// hands the boulder needs. Each goes to one phone only (privateView). Everyone else
// sees that a danger is up, and who is pushing.
import { drawWords } from './ugga-words.js';

export const LEGS = ['day', 'dusk', 'night'];
export const LEG_MS = 60_000;
const REST_MS = 10_000;
const HOME_MS = { base: 4_000, each: 600 }; // the headcount, one by one
export const TICK = 100;
const NEAR_EVERY = 250;
const NEVER = 60 * 60_000;

export const START = 20; // how close the T. rex is, in %
export const NEAR = { miss: 12, wrong: 6, stuck: 1.5, hit: -3, boulder: -30, rest: -20 }; // stuck: a second
export const AFTER_GRAB = 40;
export const GRACE = 150; // a word this late still counts: slow wifi
export const LATE = 700; // a word for a danger that just ended costs nothing
export const OFF_MS = 1_000; // a wrong word's button is off for this long
export const AWAY = 3_000; // a phone gone for this long: its words go to others
export const HOLD_MS = 2_000; // the right number of hands, for this long
const SILENT_FOR = 1_000; // no word from a pushing phone for this long: it let go
const MOST_WORDS = 4;
const MOST_CARDS = 2;
const LUCK = 2_000; // so nobody can tell whose turn it is
const SOFT_START = 10_000; // the day begins with one danger at a time

export const PICS = ['branch', 'hole', 'log', 'mud', 'swamp', 'rock'];
export const DIFFICULTY = {
  stroll: { time: [10_000, 9_000, 8_000], pause: 1.5, alike: false },
  chase: { time: [7_000, 6_000, 5_000], pause: 1, alike: true },
  stampede: { time: [5_500, 4_500, 4_000], pause: 0.7, alike: true },
};
// Per size of the tribe: dangers at once by day, dusk and night, how much longer the
// pauses are, and word buttons before a Hunter's extra one.
export const paceOf = (n) => (
  n <= 3 ? { slots: [1, 1, 2], pause: 1.5, words: 3 }
    : n === 4 ? { slots: [1, 1, 2], pause: 1, words: 3 }
      : n <= 6 ? { slots: [1, 2, 2], pause: 1, words: 2 }
        : n <= 8 ? { slots: [2, 3, 3], pause: 1, words: 2 }
          : { slots: [2, 3, 4], pause: 1, words: 2 });
const PAUSE = [[2_000, 4_000], [1_500, 3_000], [1_000, 2_000]];
// Boulders, by how long the tribe has been running in that leg.
export const BOULDERS = [[[10_000, 45_000]], [[10_000, 45_000]], [[10_000, 25_000], [30_000, 45_000]]];
export const mouthful = (n) => (n <= 4 ? 1 : n <= 8 ? 2 : 3);

const SILENT = { silent: true };
const ignore = () => SILENT;
// Fingers are still busy when a phase ends. That's not worth an error message.
const IGNORE_TOUCH = Object.fromEntries(['word', 'hold', 'still', 'letGo'].map((t) => [`player:${t}`, ignore]));

// ---------- who is where ----------
const seatOf = (room, id) => { const p = room.players.get(id); return p && !p.kicked ? p : null; };
const isOn = (room, id) => !!seatOf(room, id)?.connected;
// A short wifi blip doesn't count as being away.
const isHere = (room, id, now = Date.now()) => { const p = seatOf(room, id); return !!p && (p.connected || now - p.goneAt < AWAY); };
const tribe = (room, now) => room.roundData.tribe.filter((id) => isHere(room, id, now));
const inMouth = (room, id) => room.gameData.mouth.includes(id);
const freeOnes = (room, now) => tribe(room, now).filter((id) => !inMouth(room, id));
const wordsOf = (room, id) => room.roundData.words.filter((w) => w.by === id);
const statsOf = (g, id) => (g.stats[id] ??= { hits: 0, calls: 0, wrong: 0, grabbed: 0 });
const count = (room, id, what) => { if (room.players.has(id)) statsOf(room.gameData, id)[what] += 1; };
const closer = (room, by) => { room.gameData.near = Math.min(100, Math.max(0, room.gameData.near + by)); };

// New words and a new Boss for the next leg. Whoever is in the mouth or away gets
// words too: settle() lends them out until they're back.
function deal(room) {
  const g = room.gameData;
  for (const p of room.seats()) if (p.connected) p.pending = false; // walked in during the last leg
  const ids = room.activePlayers().map((p) => p.id);
  const rd = newLeg(ids);
  room.roundData = rd;
  const now = Date.now();
  rd.size = tribe(room, now).length;
  const free = freeOnes(room, now);
  const fresh = free.filter((id) => !g.bosses.includes(id));
  if (free.length) rd.boss = rd.bossBy = room.rng.pick(fresh.length ? fresh : free);
  g.bosses.push(rd.boss);
  const { words } = paceOf(ids.length);
  const sizes = ids.map((id) => Math.min(MOST_WORDS, words + (id === rd.boss ? 0 : 1)));
  const drawn = drawWords(room.rng, sizes.reduce((a, b) => a + b, 0), { alike: level(room).alike && room.round === LEGS.length, before: g.words });
  g.words.push(drawn);
  const pile = room.rng.shuffle(drawn);
  ids.forEach((id, i) => { for (const word of pile.splice(0, sizes[i])) rd.words.push({ word, owner: id, by: id }); });
  settle(room, now);
}
const level = (room) => DIFFICULTY[room.settings.difficulty];
const timeFor = (room) => level(room).time[room.round - 1];

// Everybody holds their own words. Those of somebody in the mouth or away are lent
// to whoever has the fewest, and rest if all phones are full. True if anything changed.
function settle(room, now) {
  const rd = room.roundData;
  const g = room.gameData;
  let changed = false;

  // People can drop out until too few are left to run. Then it has to let go.
  const here = tribe(room, now);
  const eaten = here.filter((id) => inMouth(room, id)).sort((a, b) => g.mouth.indexOf(a) - g.mouth.indexOf(b));
  while (eaten.length && here.length - eaten.length < Math.min(2, here.length - 1)) {
    const id = eaten.shift();
    g.mouth = g.mouth.filter((m) => m !== id);
    room.emitRoom('ugga:freed', { ids: [id] });
    changed = true;
  }

  const load = new Map(freeOnes(room, now).map((id) => [id, 0]));
  const callerOf = (w) => rd.dangers.find((d) => d.word === w.word)?.caller;
  const fits = (w, id) => load.has(id) && load.get(id) < MOST_WORDS && callerOf(w) !== id;
  const give = (w, id) => {
    if (w.by !== id) { w.by = id; changed = true; }
    if (id) load.set(id, load.get(id) + 1);
  };
  const away = rd.words.filter((w) => { const home = fits(w, w.owner); if (home) give(w, w.owner); return !home; });
  const loose = away.filter((w) => { const stays = w.by !== w.owner && fits(w, w.by); if (stays) give(w, w.by); return !stays; });
  loose.sort((a, b) => !!callerOf(b) - !!callerOf(a)); // what somebody is yelling right now goes first
  for (const w of loose) {
    const can = [...load.keys()].filter((id) => fits(w, id));
    const least = Math.min(...can.map((id) => load.get(id)));
    give(w, can.length ? room.rng.pick(can.filter((id) => load.get(id) === least)) : null);
  }

  // A danger whose word moved gets its time back. Nobody left to yell or hit it: gone.
  for (const d of [...rd.dangers]) {
    const by = rd.words.find((w) => w.word === d.word).by;
    if (!by || !isHere(room, d.caller, now)) { over(room, d, now); changed = true; } else if (by !== d.by) {
      Object.assign(d, { by, at: now, end: now + timeFor(room), bot: null });
      changed = true;
    }
  }

  const boss = load.has(rd.boss) ? rd.boss : load.has(rd.bossBy) ? rd.bossBy : load.size ? room.rng.pick([...load.keys()]) : null;
  if (boss !== rd.bossBy) { rd.bossBy = boss; changed = true; }

  for (const [id, seen] of rd.hands) if (!load.has(id) || now - seen > SILENT_FOR) { rd.hands.delete(id); changed = true; }
  if (rd.boulder && load.size < 2) { clearPath(room, now, 'gone'); changed = true; } else if (rd.boulder && rd.boulder.need > load.size - 1) {
    rd.boulder.need = load.size - 1; // always possible without the Boss
    changed = true;
  }
  return changed;
}

// ---------- dangers ----------
// The next one goes to two people who have been quiet longest, with some luck in it.
function startDanger(room, slot, now) {
  const rd = room.roundData;
  const waited = new Map(rd.tribe.filter((id) => isOn(room, id)).map((id) => [id, now - rd.quiet.get(id) + room.rng.next() * LUCK]));
  const line = [...waited.keys()].sort((a, b) => waited.get(b) - waited.get(a));
  const cards = (id) => rd.dangers.filter((d) => d.caller === id).length;
  // Not a word that was up a moment ago: a late tap would hit the new one.
  const wordFor = (id) => {
    const can = inMouth(room, id) ? [] : wordsOf(room, id).filter((w) => !rd.dangers.some((d) => d.word === w.word) && !(now - rd.ended.get(w.word) < 3_000));
    return can.length ? room.rng.pick(can).word : null;
  };
  for (let j = 1; j < line.length; j++) for (let i = 0; i < j; i++) {
    const pair = [line[i], line[j]];
    for (const [caller, by] of room.rng.next() < 0.5 ? [pair, [...pair].reverse()] : [[...pair].reverse(), pair]) {
      const word = cards(caller) < MOST_CARDS ? wordFor(by) : null;
      if (!word) continue;
      slot.next = null;
      rd.dangers.push({ n: ++room.gameData.seq, slot, caller, by, word, pic: room.rng.pick(PICS), at: now, end: now + timeFor(room), bot: null });
      return true;
    }
  }
  slot.next = now + 1_000;
  return false;
}
function pauseMs(room) {
  const [a, b] = PAUSE[room.round - 1];
  return room.rng.int(a, b) * paceOf(room.roundData.size).pause * level(room).pause;
}
// Hit, missed or gone: its place is free again after a pause.
function over(room, d, now) {
  const rd = room.roundData;
  rd.dangers = rd.dangers.filter((x) => x !== d);
  rd.ended.set(d.word, now);
  d.slot.next = now + pauseMs(room);
}
function miss(room, d, now) {
  over(room, d, now);
  // Not their fault: a phone just dropped, and its words haven't moved yet.
  if (!isOn(room, d.caller) || !isOn(room, d.by)) return;
  closer(room, NEAR.miss);
  room.roundData.log.missed += 1;
  room.emitRoom('ugga:missed', { n: d.n, pic: d.pic, near: room.gameData.near });
}

function tapWord(room, id, { word }) {
  const rd = room.roundData;
  const w = rd.words.find((x) => x.word === word && x.by === id);
  if (!w || room.timer.paused) return SILENT;
  const now = Date.now();
  rd.hands.delete(id); // the hand is off the boulder, even if that message got lost
  if (rd.off.get(word) > now) return SILENT;
  const d = rd.dangers.find((x) => x.word === word);
  if (d) {
    over(room, d, now);
    closer(room, NEAR.hit);
    count(room, id, 'hits');
    count(room, d.caller, 'calls');
    rd.log.hits.push(now - d.at);
    room.emitRoom('ugga:hit', { n: d.n, by: id, caller: d.caller, pic: d.pic, near: room.gameData.near });
    return {};
  }
  if (now - rd.ended.get(word) <= LATE) return SILENT; // just too late is no crime
  rd.off.set(word, now + OFF_MS);
  closer(room, NEAR.wrong);
  count(room, id, 'wrong');
  rd.log.wrong += 1;
  room.emitRoom('ugga:wrong', { by: id, near: room.gameData.near });
  return {};
}

// ---------- the boulder ----------
function startBoulder(room, now) {
  const rd = room.roundData;
  const most = freeOnes(room, now).length - 1;
  if (most < 1) return false; // nobody to push it
  rd.boulder = { at: now, need: room.rng.int(Math.min(2, most), most), since: null, bot: null };
  rd.left = Math.max(0, room.timer.endsAt - now);
  room.startTimer(NEVER, { raw: true, hidden: true }); // nobody runs, but it can still be paused
  return true;
}
// why: rolled, stamped (by the T. rex) or gone (too few people left)
function clearPath(room, now, why) {
  const rd = room.roundData;
  rd.log.stuck += now - rd.boulder.at;
  rd.boulder = null;
  rd.hands.clear();
  room.startTimer(rd.left, { raw: true });
  const freed = why === 'rolled' ? room.gameData.mouth : [];
  if (why === 'rolled') {
    closer(room, NEAR.boulder);
    room.gameData.mouth = [];
    room.gameData.boulders += 1;
  }
  room.emitRoom('ugga:boulder', { why, freed, near: room.gameData.near });
}
// Also from player:still, so a finger that stayed down through a pause carries on.
function push(room, id) {
  const rd = room.roundData;
  if (room.timer.paused || !rd.boulder || !freeOnes(room).includes(id)) return SILENT;
  const known = rd.hands.has(id);
  rd.hands.set(id, Date.now());
  return known ? SILENT : {};
}
const letGo = (room, id) => (room.roundData.hands.delete(id) ? {} : SILENT);

// ---------- the T. rex ----------
function caught(room, now) {
  const g = room.gameData;
  const here = tribe(room, now);
  const free = freeOnes(room, now);
  const can = free.filter((id) => isOn(room, id));
  if (!can.length) { g.near = 99; return; } // every phone just dropped: wait and see
  if (here.length - free.length >= mouthful(here.length) || free.length < 2) { finish(room, 'extinct'); return; }
  const fresh = can.filter((id) => !g.grabbed.includes(id));
  const id = room.rng.pick(fresh.length ? fresh : can);
  g.mouth.push(id);
  g.grabbed.push(id);
  g.near = AFTER_GRAB;
  count(room, id, 'grabbed');
  room.roundData.log.grabs += 1;
  if (room.roundData.boulder) clearPath(room, now, 'stamped');
  room.emitRoom('ugga:grabbed', { who: id, near: g.near });
  settle(room, now);
}

function finish(room, outcome) {
  const g = room.gameData;
  logLeg(room);
  // Whoever is away doesn't count either way.
  const here = tribe(room, Date.now());
  g.home = outcome === 'home' ? room.rng.shuffle(here.filter((id) => !inMouth(room, id))) : [];
  g.missing = here.filter((id) => !g.home.includes(id));
  g.outcome = outcome;
  g.stars = outcome === 'home' ? Math.max(1, 3 - g.missing.length) : 0;
  room.setPhase('HOME');
}

// ---------- the leg's loop ----------
function loop(room) {
  room.after(TICK, () => {
    if (room.phase !== 'LEG') return;
    tick(room);
    if (room.phase === 'LEG') loop(room);
  });
}
function tick(room) {
  const rd = room.roundData;
  const g = room.gameData;
  const now = Date.now();
  const dt = (now - rd.last) / 1000;
  rd.last = now;
  let changed = settle(room, now);

  for (const [word, until] of rd.off) if (until <= now) { rd.off.delete(word); changed = true; }
  for (const d of [...rd.dangers]) if (now >= d.end + GRACE) { miss(room, d, now); changed = true; }

  if (rd.boulder) {
    closer(room, NEAR.stuck * dt);
    const right = rd.hands.size === rd.boulder.need;
    if (!right) rd.boulder.since = null;
    else rd.boulder.since ??= now;
    if (right && now - rd.boulder.since >= HOLD_MS) { clearPath(room, now, 'rolled'); settle(room, now); changed = true; }
  } else if (rd.boulders.length && LEG_MS - (room.timer.endsAt - now) >= rd.boulders[0]) {
    rd.boulders.shift();
    changed = startBoulder(room, now) || changed;
  }

  if (g.near >= 100) { caught(room, now); changed = true; }
  if (room.phase !== 'LEG') return;

  for (const slot of rd.slots) if (slot.next !== null && now >= slot.next) changed = startDanger(room, slot, now) || changed;

  // Who has something to do? For dealing, and for the simulation.
  for (const id of rd.tribe) {
    const busy = !isOn(room, id) || rd.dangers.some((d) => d.caller === id || d.by === id) || (rd.boulder && !inMouth(room, id));
    if (busy) rd.quiet.set(id, now);
    else rd.log.wait = Math.max(rd.log.wait, now - rd.quiet.get(id));
  }

  if (rd.tribe.some((id) => room.isBot(id))) botsWork(room, now);
  if (room.phase !== 'LEG') return;
  if (changed) room.broadcast();
  if (rd.boulder && now - rd.sentAt >= NEAR_EVERY) {
    rd.sentAt = now;
    room.emitRoom('ugga:near', { near: g.near });
  }
}
function logLeg(room) {
  const { log, size } = room.roundData;
  const avg = log.hits.length ? `${(log.hits.reduce((a, b) => a + b, 0) / log.hits.length / 1000).toFixed(1)}s each` : 'none';
  console.log(`⏱ Ugga Ugga ${room.roomCode} ${LEGS[room.round - 1]} (${size} players, ${room.settings.difficulty}): hits ${log.hits.length} (${avg}), missed ${log.missed}, wrong ${log.wrong}, grabbed ${log.grabs}, at boulders ${Math.round(log.stuck / 1000)}s, longest wait ${(log.wait / 1000).toFixed(1)}s, T. rex ${Math.round(room.gameData.near)}%`);
}

// ---------- dev bots, and the tribes in scripts/sim-ugga-ugga.mjs ----------
// How good they are, all guesses. t: slower above 1. deaf: doesn't hear a yell.
// slip: hits a wrong word first. count: the Boss's yell is misunderstood.
export const botSkill = { t: 1, deaf: 0.15, slip: 0.08, count: 0.25 };
function botsWork(room, now) {
  const rd = room.roundData;
  const { rng } = room;
  const { t, deaf, slip, count: muddle } = botSkill;
  const isBot = (id) => room.botPlays(id);
  // The more people are yelling, the harder it is.
  const noise = 1 + 0.15 * Math.max(0, rd.dangers.length - 1) + (rd.boulder ? 0.2 : 0);
  const alike = room.round === LEGS.length && level(room).alike ? 2 : 1;
  const after = (a, b) => now + (a + rng.next() * (b - a)) * t * noise;
  const act = (id, type, payload = {}) => { if (room.phase === 'LEG') room.act(id, `player:${type}`, payload); };

  // They hear the caller at once, whoever that is.
  for (const d of [...rd.dangers]) {
    d.bot ??= { at: after(1_500, 3_500), slip: rng.next() < slip * alike * noise };
    if (!isBot(d.by) || now < d.bot.at) continue;
    if (rng.next() < deaf * noise) { d.bot.at = after(1_200, 2_200); continue; } // "WHAT?"
    if (rd.hands.has(d.by)) { act(d.by, 'letGo'); d.bot.at = now + 400 * t; continue; }
    const others = wordsOf(room, d.by).filter((w) => !rd.dangers.some((x) => x.word === w.word));
    if (d.bot.slip && others.length) {
      d.bot = { at: after(1_000, 1_800), slip: false };
      act(d.by, 'word', { word: rng.pick(others).word });
    } else act(d.by, 'word', { word: d.word });
  }

  const { boulder } = rd;
  if (!boulder) return;
  for (const id of rd.hands.keys()) if (isBot(id)) act(id, 'still');
  boulder.bot ??= after(1_500, 2_500);
  if (now < boulder.bot) return;
  boulder.bot = after(700, 1_200);
  // The Boss yells "two more!", and not exactly two people move.
  const more = boulder.need - rd.hands.size + (rng.next() < muddle * noise ? rng.pick([-1, 1]) : 0);
  if (rd.hands.size === boulder.need && rng.next() > muddle * 0.3) return;
  const busy = new Set(rd.dangers.map((d) => d.by));
  const idle = rng.shuffle(freeOnes(room, now).filter((id) => isBot(id) && !rd.hands.has(id) && id !== rd.bossBy));
  idle.sort((a, b) => busy.has(a) - busy.has(b));
  if (more > 0) for (const id of idle.slice(0, more)) act(id, 'hold');
  if (more < 0) for (const id of rng.shuffle([...rd.hands.keys()].filter(isBot)).slice(0, -more)) act(id, 'letGo');
}

// ---------- the mode ----------
const newLeg = (ids) => ({
  tribe: ids,
  size: ids.length, // who was here when it was dealt
  boss: null, // whose job it is, and bossBy: who does it now
  bossBy: null,
  words: [], // { word, owner, by: who has the button now, or null }
  dangers: [], // { n, slot, caller, by, word, pic, at, end }
  slots: [], // { next: when a danger may start here, null while one is on }
  ended: new Map(), // word -> when its last danger was over
  off: new Map(), // word -> until
  quiet: new Map(), // id -> last had something to do
  boulders: [], // still to come, in ms of running
  boulder: null, // { at, need, since: when the number of hands became right }
  hands: new Map(), // id -> last heard of
  left: LEG_MS, // running left, while a boulder is in the way
  last: 0,
  sentAt: 0,
  pausedAt: null,
  log: { hits: [], missed: 0, wrong: 0, grabs: 0, stuck: 0, wait: 0 },
});

export const uggaUggaMode = {
  id: 'ugga-ugga',
  name: 'Ugga Ugga',
  music: 'heavy-boots',
  minPlayers: 3,
  maxPlayers: 10,
  bots: false, // it's all about yelling at each other, so people only (dev rooms still get bots)
  devOnly: true, // not finished: only dev rooms can pick it, and it's never in Total Panic

  settings: [{
    key: 'difficulty', label: 'Difficulty', default: 'chase', options: Object.keys(DIFFICULTY),
    optionLabels: { stroll: 'Stroll', chase: 'Chase', stampede: 'Stampede' },
    validate: (v) => typeof v === 'string' && Object.hasOwn(DIFFICULTY, v),
  }],

  newGame() {
    return {
      near: START,
      mouth: [], // who is in it, longest first
      grabbed: [], // everybody it ever got
      bosses: [], // one per leg
      words: [], // one list per leg
      seq: 0,
      boulders: 0,
      stats: {},
      outcome: null, // home or extinct; null if the host ended it
      stars: 0,
      home: [], // in the order they run in
      missing: [],
    };
  },

  firstPhase: 'REST',

  onPlayerDisconnected(room, id) {
    room.roundData?.hands.delete(id);
  },
  onPlayerKicked(room, id) {
    const g = room.gameData;
    delete g.stats[id];
    g.mouth = g.mouth.filter((m) => m !== id);
    if (room.phase === 'HOME') return;
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (room.phase === 'REST') settle(room, Date.now()); // in a leg the next tick does it
  },

  phases: {
    // New words and a new Boss, also before the first leg.
    REST: {
      onEnter(room) {
        room.round += 1;
        if (room.round > 1) closer(room, NEAR.rest);
        deal(room);
        room.startTimer(REST_MS);
      },
      onTimeout(room) {
        return { to: tribe(room).length > 1 ? 'LEG' : 'GAME_END' };
      },
      actions: IGNORE_TOUCH,
    },

    LEG: {
      onEnter(room) {
        const rd = room.roundData;
        const now = Date.now();
        room.startTimer(LEG_MS, { raw: true }); // boulders are planned by this clock, so never faster
        rd.last = now;
        for (const id of rd.tribe) rd.quiet.set(id, now);
        rd.boulders = BOULDERS[room.round - 1].map(([a, b]) => room.rng.int(a, b));
        rd.slots = Array.from({ length: paceOf(rd.size).slots[room.round - 1] }, (_, i) => ({
          next: now + room.rng.int(1_000, 2_000) + (i ? (room.round === 1 ? SOFT_START : i * 1_200) : 0),
        }));
        settle(room, now);
        loop(room);
      },
      // Made it, or the host's Skip.
      onTimeout(room) {
        if (room.round < LEGS.length) { logLeg(room); return { to: 'REST' }; }
        if (tribe(room).length) finish(room, 'home');
        else return { to: 'GAME_END' };
        return {};
      },
      onPause(room) {
        room.roundData.pausedAt = Date.now();
        room.roundData.hands.clear();
      },
      // Everything still has the time it had left.
      onResume(room) {
        const rd = room.roundData;
        const by = Date.now() - rd.pausedAt;
        rd.last += by;
        rd.sentAt += by;
        for (const d of rd.dangers) { d.at += by; d.end += by; if (d.bot) d.bot.at += by; }
        for (const s of rd.slots) if (s.next !== null) s.next += by;
        for (const times of [rd.ended, rd.off, rd.quiet]) for (const [key, at] of times) times.set(key, at + by);
        if (rd.boulder) { rd.boulder.at += by; rd.boulder.since = null; if (rd.boulder.bot) rd.boulder.bot += by; }
        loop(room);
      },
      actions: { 'player:word': tapWord, 'player:hold': push, 'player:still': push, 'player:letGo': letGo },
    },

    // The cave, and the headcount. Or the museum.
    HOME: {
      onEnter(room) {
        room.startTimer(HOME_MS.base + HOME_MS.each * room.gameData.home.length);
      },
      onTimeout() {
        return { to: 'GAME_END' };
      },
      actions: IGNORE_TOUCH,
    },

    GAME_END: {
      onEnter(room) {
        room.roundData = null;
      },
      actions: IGNORE_TOUCH,
    },
  },

  // boss: everybody should know whom to listen to. How many hands is the secret.
  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { legs: LEGS, near: g.near ?? START, mouth: g.mouth ?? [], boss: null, dangers: [], boulder: null, outcome: g.outcome ?? null, stars: g.stars ?? 0, home: g.home ?? [], missing: g.missing ?? [], end: null };
    if (room.phase === 'GAME_END') out.end = { stats: g.stats, boulders: g.boulders };
    if (!rd) return out;
    out.boss = rd.bossBy;
    if (room.phase !== 'LEG') return out;
    out.dangers = rd.dangers.map(({ n, at, end }) => ({ n, at, end }));
    if (rd.boulder) out.boulder = { hands: [...rd.hands.keys()], left: rd.left };
    return out;
  },

  privateView(room, id) {
    const rd = room.roundData;
    if (!rd) return {};
    const eaten = inMouth(room, id);
    const out = { running: rd.tribe.includes(id), eaten, role: eaten || !rd.tribe.includes(id) ? null : rd.bossBy === id ? 'boss' : 'hunter', words: [], cards: [] };
    if (room.timer.paused || !['REST', 'LEG'].includes(room.phase)) return out;
    out.words = wordsOf(room, id).map((w) => ({ word: w.word, lent: w.owner !== id, off: rd.off.get(w.word) ?? null }));
    if (room.phase !== 'LEG') return out;
    out.cards = rd.dangers.filter((d) => d.caller === id).map(({ n, word, pic, at, end }) => ({ n, word, pic, at, end }));
    // Pushing hides the number: the Boss counts or pushes.
    if (rd.boulder && rd.bossBy === id && !rd.hands.has(id)) out.need = rd.boulder.need;
    return out;
  },
};

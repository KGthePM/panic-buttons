// Ugga Ugga. A tribe of space cavemen runs home with a T. rex behind it. You see a
// danger and its cave word, somebody else has the button for it, so yell.
// See docs/SPEC-ugga-ugga.md.
//
// How a leg runs:
// - One loop (tick) moves everything. Every deadline is a server time, so a pause
//   only shifts them all.
// - The phase timer is the running that's left. At a boulder nobody runs, so it stops
//   there: rd.left keeps what was left.
// - settle() decides who holds which word and who does which job. It runs on every
//   tick, so somebody who is grabbed, drops out or comes back needs no code of their own.
//
// Three kinds of danger. The caller always sees it, and by is who can stop it:
// - plain: the caller sees the word too.
// - creature: the caller sees a picture, and the Shaman's book (reader) has the word.
// - growl: no word at all, but a side for whoever has the torch.
//
// The secrets: a danger (whose, what, which word or side), who has which word, the book,
// how many hands the boulder needs, and whether the mouth is open. Each goes only to the
// phone it's for (privateView). Everyone else sees that a danger is up, who has which
// job, and who is pushing.
import { INTRO } from '../engine/host.js';
import { drawWords, oddPart } from './ugga-words.js';

export const LEGS = ['day', 'dusk', 'night'];
export const LEG_MS = 60_000;
const REST_MS = 10_000;
const HOME_MS = { base: 4_000, each: 600 }; // the headcount, one by one
export const TICK = 100;
const NEAR_EVERY = 250;
const NEVER = 60 * 60_000;

export const START = 20; // how close the T. rex is, in %
export const NEAR = { miss: 25, wrong: 12, stuck: 1.5, hit: -2, boulder: -30, rest: -20 }; // stuck: a second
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
const SOFT_START = 7_000; // the day begins with one danger at a time

export const PICS = ['branch', 'hole', 'log', 'mud', 'swamp', 'rock'];
export const CREATURES = ['eyes', 'jetpack', 'dish', 'neck', 'horn', 'wings', 'heads', 'spikes'];
export const SIDES = ['left', 'right'];
export const BOOK = [4, 5, 6]; // creatures in the book by day, at dusk and at night
export const CREATURE_MORE = 3_000; // three people have to talk
// What share of the dangers is a creature or a growl.
export const SHARE = { creature: [1 / 5, 1 / 4, 1 / 3], growl: [0, 1 / 5, 1 / 5] };
export const DIFFICULTY = {
  stroll: { time: [10_000, 9_000, 8_000], open: 3_000, pause: 1.5, alike: false },
  chase: { time: [7_000, 6_000, 5_000], open: 2_000, pause: 1, alike: true },
  stampede: { time: [5_500, 4_500, 4_000], open: 1_500, pause: 0.7, alike: true },
};
// Per size of the tribe: dangers at once by day, dusk and night, and word buttons
// before a Hunter's extra one.
// bite: how much harder a miss or a wrong word counts. A small tribe misses less often.
const pace = (slots, words, bite) => ({ slots, words, bite });
const PACE = {
  3: pace([1, 1, 2], 3, 1.4),
  4: pace([1, 2, 2], 3, 1.4),
  5: pace([2, 2, 3], 2, 1.3),
  6: pace([2, 2, 3], 2, 1.3),
  7: pace([2, 3, 3], 2, 1.3),
  8: pace([2, 3, 3], 2, 1.4),
  9: pace([3, 3, 4], 2, 1.1),
  10: pace([3, 4, 4], 2, 1.1),
};
export const paceOf = (n) => PACE[Math.max(3, n)];
export const LEG_BITE = [0.5, 1, 1.25]; // the day is for learning

const PAUSE = [[1_000, 2_500], [1_000, 2_500], [800, 1_800]];
// Boulders, by how long the tribe has been running in that leg.
export const BOULDERS = [[[10_000, 45_000]], [[10_000, 45_000]], [[10_000, 25_000], [30_000, 45_000]]];
export const mouthful = (n) => (n <= 4 ? 1 : n <= 8 ? 2 : 3);
// The jobs on top of words, by size. Everybody else is a Hunter, with an extra word.
export const jobsFor = (n) => ['boss', 'torch', ...(n >= 3 ? ['shaman'] : []), ...(n >= 7 ? ['torch'] : []), ...(n >= 9 ? ['shaman'] : [])];

// One throw each per game. A rock frees somebody, but only while the mouth is open.
export const MOUTH_EVERY = [4_000, 6_000]; // from one opening to the next
export const ROCK_GRACE = 300; // yelling and wifi take time
export const EAT_MS = 5_000; // meat: it comes no closer, and nothing new starts

const SILENT = { silent: true };
const ignore = () => SILENT;
// Fingers are still busy when a phase ends. That's not worth an error message.
const IGNORE_TOUCH = Object.fromEntries(['word', 'torch', 'rock', 'meat', 'hold', 'still', 'letGo'].map((t) => [`player:${t}`, ignore]));

// ---------- who is where ----------
const seatOf = (room, id) => { const p = room.players.get(id); return p && !p.kicked ? p : null; };
const isOn = (room, id) => !!seatOf(room, id)?.connected;
// A short wifi blip doesn't count as being away.
const isHere = (room, id, now = Date.now()) => { const p = seatOf(room, id); return !!p && (p.connected || now - p.goneAt < AWAY); };
const tribe = (room, now) => room.roundData.tribe.filter((id) => isHere(room, id, now));
const inMouth = (room, id) => room.gameData.mouth.includes(id);
const freeOnes = (room, now) => tribe(room, now).filter((id) => !inMouth(room, id));
const eatenHere = (room, now) => { const here = tribe(room, now); return room.gameData.mouth.filter((id) => here.includes(id)); }; // longest first
const wordsOf = (room, id) => room.roundData.words.filter((w) => w.by === id);
const holding = (rd, role) => rd.jobs.filter((j) => j.role === role && j.by);
const bossOf = (rd) => holding(rd, 'boss')[0]?.by ?? null;
const eating = (room, now = Date.now()) => now < room.roundData.eatUntil;
const statsOf = (g, id) => (g.stats[id] ??= { hits: 0, calls: 0, wrong: 0, grabbed: 0, freed: 0, bonks: 0, inside: 0, tooMany: 0, fastest: null, rescue: null });
const count = (room, id, what, by = 1) => { if (room.players.has(id)) statsOf(room.gameData, id)[what] += by; };
// Their best so far: better(new, old) says if this one is.
const record = (room, id, what, n, better) => { if (!room.players.has(id)) return; const s = statsOf(room.gameData, id); if (s[what] === null || better(n, s[what])) s[what] = n; };
// While it eats it comes no closer, whatever happens.
const closer = (room, by) => { if (by > 0 && room.roundData && eating(room)) return; room.gameData.near = Math.min(100, Math.max(0, room.gameData.near + by)); };

// What a miss or a wrong word costs, for this many people in this leg.
export const harm = (room, what) => NEAR[what] * paceOf(room.roundData.size).bite * LEG_BITE[room.round - 1];

// New words and new jobs for the next leg. Whoever is in the mouth or away gets them
// too: settle() lends them out until they're back.
function deal(room) {
  const g = room.gameData;
  for (const p of room.seats()) if (p.connected) p.pending = false; // walked in during the last leg
  const ids = room.activePlayers().map((p) => p.id);
  const rd = newLeg(ids);
  room.roundData = rd;
  const now = Date.now();
  rd.size = tribe(room, now).length;
  dealThrows(room, ids);
  const roles = dealRoles(room, ids, freeOnes(room, now));
  g.roles.push(roles);
  const leg = room.round - 1;
  // By day nothing growls, so whoever will have the torch has an extra word instead.
  const special = (id) => roles.has(id) && !(roles.get(id) === 'torch' && !SHARE.growl[leg]);
  const { words } = paceOf(ids.length);
  const sizes = ids.map((id) => Math.min(MOST_WORDS, words + (special(id) ? 0 : 1)));
  const drawn = drawWords(room.rng, sizes.reduce((a, b) => a + b, 0), { alike: level(room).alike && room.round === LEGS.length, before: g.words });
  g.words.push(drawn);
  rd.alike = level(room).alike && room.round === LEGS.length;
  const pile = room.rng.shuffle(drawn);
  ids.forEach((id, i) => { for (const word of pile.splice(0, sizes[i])) rd.words.push({ word, owner: id, by: id }); });
  for (const id of ids) if (special(id)) rd.jobs.push({ role: roles.get(id), owner: id, by: id, book: [], sides: [] });
  const torches = rd.jobs.filter((j) => j.role === 'torch');
  room.rng.shuffle(SIDES).forEach((side, i) => torches[i % torches.length]?.sides.push(side));
  writeBook(room);
  settle(room, now);
}
// id -> job, without the Hunters. The best of many draws: nobody gets a job twice, and
// it goes to somebody who can do it right now, if either can be helped.
function dealRoles(room, ids, free) {
  const jobs = jobsFor(ids.length);
  const had = (id, role) => room.gameData.roles.filter((r) => r.get(id) === role).length;
  const hunted = (id) => room.gameData.roles.filter((r) => !r.has(id)).length;
  let best = null;
  for (let i = 0; i < 200; i++) {
    const line = room.rng.shuffle(ids);
    const cost = line.reduce((sum, id, k) => sum + (jobs[k] ? 10 * had(id, jobs[k]) + (free.includes(id) ? 0 : 20) : hunted(id)), 0);
    if (!best || cost < best.cost) best = { cost, line };
    if (!cost) break;
  }
  return new Map(jobs.slice(0, ids.length).map((role, k) => [best.line[k], role]));
}
// Which creature is which word. Never a word of the Shaman who has to read it out, and
// spread over as many phones as possible.
function writeBook(room) {
  const rd = room.roundData;
  const shamans = rd.jobs.filter((j) => j.role === 'shaman');
  if (!shamans.length) return;
  const taken = [];
  room.rng.shuffle(CREATURES).slice(0, BOOK[room.round - 1]).forEach((creature, i) => {
    const job = shamans[i % shamans.length];
    const load = (w) => taken.filter((t) => t.owner === w.owner).length;
    const can = rd.words.filter((w) => w.owner !== job.owner && !taken.includes(w));
    if (!can.length) return;
    const least = Math.min(...can.map(load));
    const w = room.rng.pick(can.filter((x) => load(x) === least));
    taken.push(w);
    job.book.push({ creature, word: w.word });
  });
}
// A rock or meat for everybody who has none yet: about half of each.
function dealThrows(room, ids) {
  const { throws } = room.gameData;
  const has = (what) => [...throws.values()].filter((t) => t.what === what).length;
  for (const id of room.rng.shuffle(ids.filter((q) => !throws.has(q)))) {
    const more = has('rock') - has('meat') || room.rng.pick([-1, 1]);
    throws.set(id, { what: more > 0 ? 'meat' : 'rock', used: false });
  }
}
const level = (room) => DIFFICULTY[room.settings.difficulty];
const timeFor = (room, kind) => level(room).time[room.round - 1] + (kind === 'creature' ? CREATURE_MORE : 0);

// Everybody holds their own words and job. Those of somebody in the mouth or away are lent
// to whoever has the fewest. Words rest if all phones are full. True if anything changed.
function settle(room, now) {
  const rd = room.roundData;
  const g = room.gameData;
  let changed = false;

  // People can drop out until too few are left to run. Then it has to let go.
  const here = tribe(room, now);
  const eaten = eatenHere(room, now);
  while (eaten.length && here.length - eaten.length < Math.min(2, here.length - 1)) {
    const id = eaten.shift();
    g.mouth = g.mouth.filter((m) => m !== id);
    room.emitRoom('ugga:freed', { ids: [id] });
    changed = true;
  }

  const load = new Map(freeOnes(room, now).map((id) => [id, 0]));
  const live = (w) => rd.dangers.find((d) => d.word === w.word);
  // Never on the phone of whoever yells it, or reads it out of the book.
  const fits = (w, id) => { const d = live(w); return load.has(id) && load.get(id) < MOST_WORDS && d?.caller !== id && d?.reader !== id; };
  const give = (w, id) => {
    if (w.by !== id) { w.by = id; changed = true; }
    if (id) load.set(id, load.get(id) + 1);
  };
  const away = rd.words.filter((w) => { const home = fits(w, w.owner); if (home) give(w, w.owner); return !home; });
  const loose = away.filter((w) => { const stays = w.by !== w.owner && fits(w, w.by); if (stays) give(w, w.by); return !stays; });
  loose.sort((a, b) => !!live(b) - !!live(a)); // what somebody is yelling right now goes first
  for (const w of loose) {
    const can = [...load.keys()].filter((id) => fits(w, id));
    const least = Math.min(...can.map((id) => load.get(id)));
    give(w, can.length ? room.rng.pick(can.filter((id) => load.get(id) === least)) : null);
  }

  // The jobs. Not to somebody who is already the caller or the hitter of a danger that
  // needs this job, if there's anybody else.
  const busy = (job, id) => rd.dangers.some((d) => (d.caller === id || (d.kind === 'creature' && rd.words.find((w) => w.word === d.word).by === id))
    && (d.kind === 'creature' ? job.book.some((b) => b.creature === d.pic) : d.kind === 'growl' && job.role === 'torch'));
  const jobs = new Map([...load.keys()].map((id) => [id, 0]));
  const hand = (job, id) => {
    if (job.by !== id) { job.by = id; changed = true; }
    if (id) jobs.set(id, jobs.get(id) + 1);
  };
  const stays = (job, id) => jobs.has(id) && !busy(job, id);
  const open = rd.jobs.filter((j) => { const home = stays(j, j.owner); if (home) hand(j, j.owner); return !home; });
  for (const j of open) {
    if (j.by !== j.owner && stays(j, j.by)) { hand(j, j.by); continue; }
    const free = [...jobs.keys()].filter((id) => !busy(j, id));
    const can = free.length ? free : [...jobs.keys()];
    const least = Math.min(...can.map((id) => jobs.get(id)));
    hand(j, can.length ? room.rng.pick(can.filter((id) => jobs.get(id) === least)) : null);
  }

  // A danger whose word or job moved gets its time back. If it can't be solved by the
  // right number of different people any more, it's gone.
  for (const d of [...rd.dangers]) {
    const who = whoFor(rd, d);
    if (!who || !isHere(room, d.caller, now)) { over(room, d, now); changed = true; } else if (who.by !== d.by || who.reader !== d.reader) {
      Object.assign(d, who, { at: now, end: now + timeFor(room, d.kind), bot: null });
      changed = true;
    }
  }

  for (const [id, seen] of rd.hands) if (!load.has(id) || now - seen > SILENT_FOR) { rd.hands.delete(id); changed = true; }
  if (rd.boulder && load.size < 2) { clearPath(room, now, 'gone'); changed = true; } else if (rd.boulder && rd.boulder.need > load.size - 1) {
    rd.boulder.need = load.size - 1; // always possible without the Boss
    changed = true;
  }
  return changed;
}

// ---------- dangers ----------
// Who stops this one, and who has to read for it. Null: nobody can right now.
function whoFor(rd, { kind, caller, word, pic, side }) {
  if (kind === 'growl') {
    const torches = holding(rd, 'torch');
    const by = torches.find((j) => j.sides.includes(side))?.by;
    return by && !torches.some((j) => j.by === caller) ? { by, reader: null } : null;
  }
  const by = rd.words.find((w) => w.word === word)?.by;
  if (!by || by === caller) return null;
  if (kind === 'plain') return { by, reader: null };
  const reader = holding(rd, 'shaman').find((j) => j.book.some((b) => b.creature === pic))?.by;
  return reader && reader !== by && reader !== caller ? { by, reader } : null;
}
// The next one goes to two people who have been quiet longest, with some luck in it.
function startDanger(room, slot, now) {
  const rd = room.roundData;
  const leg = room.round - 1;
  const { rng } = room;
  const waited = new Map(rd.tribe.filter((id) => isOn(room, id)).map((id) => [id, now - rd.quiet.get(id) + rng.next() * LUCK]));
  const line = [...waited.keys()].sort((a, b) => waited.get(b) - waited.get(a));
  const callers = line.filter((id) => rd.dangers.filter((d) => d.caller === id).length < MOST_CARDS);
  // Not a word that was up a moment ago: a late tap would hit the new one.
  const rested = (key) => !(now - rd.ended.get(key) < 3_000);
  const words = rd.words.filter((w) => w.by && rested(w.word) && !rd.dangers.some((d) => d.word === w.word)).map((w) => w.word);
  const about = {
    plain: () => words.map((word) => ({ kind: 'plain', word, pic: null, side: null })),
    creature: () => holding(rd, 'shaman').flatMap((j) => j.book).filter((b) => words.includes(b.word)).map((b) => ({ kind: 'creature', word: b.word, pic: b.creature, side: null })),
    growl: () => SIDES.filter(rested).map((side) => ({ kind: 'growl', word: null, pic: null, side })),
  };
  // Only one creature and one growl at a time, so whoever is behind its share catches up.
  const sofar = Object.values(rd.log.kinds).reduce((sum, [n]) => sum + n, 0);
  const chance = (k) => SHARE[k][leg] * (rd.log.kinds[k][0] < SHARE[k][leg] * sofar ? 2 : 0.6);
  const roll = rng.next();
  const [c, g] = [chance('creature'), chance('growl')];
  let kind = roll < c ? 'creature' : roll < c + g ? 'growl' : 'plain';
  if (rd.dangers.some((d) => d.kind === kind)) kind = 'plain';
  for (const k of new Set([kind, 'plain'])) {
    const can = [];
    for (const what of about[k]()) for (const caller of callers) {
      const who = whoFor(rd, { ...what, caller });
      if (!who || !waited.has(who.by) || (who.reader && !waited.has(who.reader))) continue;
      const [a, b] = [line.indexOf(caller), line.indexOf(who.by)];
      can.push({ ...what, caller, ...who, rank: Math.max(a, b) * 100 + Math.min(a, b) });
    }
    if (!can.length) continue;
    const best = Math.min(...can.map((x) => x.rank));
    const { rank, ...d } = rng.pick(can.filter((x) => x.rank === best));
    slot.next = null;
    rd.dangers.push({ ...d, n: ++room.gameData.seq, slot, pic: d.pic ?? (k === 'plain' ? rng.pick(PICS) : null), at: now, end: now + timeFor(room, k), bot: null });
    rd.log.kinds[k][0] += 1;
    return true;
  }
  slot.next = now + 1_000;
  return false;
}
function pauseMs(room) {
  const [a, b] = PAUSE[room.round - 1];
  return room.rng.int(a, b) * level(room).pause;
}
// Hit, missed or gone: its place is free again after a pause.
function over(room, d, now) {
  const rd = room.roundData;
  rd.dangers = rd.dangers.filter((x) => x !== d);
  rd.ended.set(d.word ?? d.side, now);
  d.slot.next = now + pauseMs(room);
}
function miss(room, d, now) {
  over(room, d, now);
  // Not their fault: a phone just dropped, and its words haven't moved yet.
  if (![d.caller, d.by, d.reader].every((id) => id === null || isOn(room, id))) return;
  closer(room, harm(room, 'miss'));
  room.roundData.log.missed += 1;
  room.roundData.log.kinds[d.kind][1] += 1;
  room.emitRoom('ugga:missed', { n: d.n, kind: d.kind, pic: d.pic, near: room.gameData.near });
}

function tapWord(room, id, { word }) {
  return room.roundData.words.some((w) => w.word === word && w.by === id) ? answer(room, id, word) : SILENT;
}
function shine(room, id, { to }) {
  return holding(room.roundData, 'torch').some((j) => j.by === id && j.sides.includes(to)) ? answer(room, id, to) : SILENT;
}
// key: a word, or a side for the torch.
function answer(room, id, key) {
  const rd = room.roundData;
  if (room.timer.paused) return SILENT;
  const now = Date.now();
  rd.hands.delete(id); // the hand is off the boulder, even if that message got lost
  if (rd.off.get(key) > now) return SILENT;
  const d = rd.dangers.find((x) => (x.word ?? x.side) === key);
  if (d) {
    over(room, d, now);
    closer(room, NEAR.hit);
    count(room, id, 'hits');
    count(room, d.caller, 'calls');
    record(room, id, 'fastest', now - d.at, (a, b) => a < b);
    rd.log.hits.push(now - d.at);
    room.emitRoom('ugga:hit', { n: d.n, by: id, caller: d.caller, kind: d.kind, pic: d.pic, near: room.gameData.near });
    return {};
  }
  if (now - rd.ended.get(key) <= LATE) return SILENT; // just too late is no crime
  rd.off.set(key, now + OFF_MS);
  closer(room, harm(room, 'wrong'));
  count(room, id, 'wrong');
  rd.log.wrong += 1;
  room.emitRoom('ugga:wrong', { by: id, torch: SIDES.includes(key), near: room.gameData.near });
  return {};
}

// ---------- rocks and meat ----------
// Takes it out of their hands, or null if they can't throw now.
function throwOne(room, id, what) {
  const t = room.gameData.throws.get(id);
  if (room.timer.paused || t?.what !== what || t.used || !freeOnes(room).includes(id)) return null;
  room.roundData.hands.delete(id);
  t.used = true;
  return t;
}
const isOpen = (room, now, grace = 0) => { const { jaw } = room.roundData; return !!jaw && now >= jaw.at && now < jaw.end + grace; };
function throwRock(room, id) {
  const g = room.gameData;
  if (!eatenHere(room).length || !throwOne(room, id, 'rock')) return SILENT; // nobody to free: they keep it
  const now = Date.now();
  const freed = isOpen(room, now, ROCK_GRACE) ? eatenHere(room)[0] : null;
  count(room, id, freed ? 'freed' : 'bonks');
  if (freed) record(room, id, 'rescue', { near: Math.round(g.near), who: freed }, (a, b) => a.near > b.near);
  room.roundData.log.rocks[freed ? 0 : 1] += 1;
  if (freed) { g.mouth = g.mouth.filter((m) => m !== freed); settle(room, now); }
  room.emitRoom('ugga:rock', { by: id, freed });
  return {};
}
function throwMeat(room, id) {
  if (eating(room) || !throwOne(room, id, 'meat')) return SILENT; // one piece at a time
  const rd = room.roundData;
  const now = Date.now();
  rd.eatUntil = now + EAT_MS;
  for (const s of rd.slots) if (s.next !== null) s.next = Math.max(s.next, rd.eatUntil + room.rng.int(0, 1_000));
  rd.log.meat += 1;
  room.emitRoom('ugga:meat', { by: id });
  return {};
}
// The mouth opens every now and then, as long as somebody is in it. True if it just
// opened or closed.
function chew(room, now) {
  const rd = room.roundData;
  const { rng } = room;
  const was = !!rd.jaw?.open;
  if (!eatenHere(room, now).length) rd.jaw = null;
  else {
    const from = (at) => { rd.jaw = { at, end: at + level(room).open, open: false }; };
    if (!rd.jaw) from(now + rng.int(2_000, 4_000));
    else if (now >= rd.jaw.end + ROCK_GRACE) from(Math.max(now, rd.jaw.at + rng.int(...MOUTH_EVERY)));
    rd.jaw.open = isOpen(room, now);
  }
  return was !== !!rd.jaw?.open;
}

// ---------- the boulder ----------
function startBoulder(room, now) {
  const rd = room.roundData;
  const most = freeOnes(room, now).length - 1;
  if (most < 1) return false; // nobody to push it
  // With only two to push, one hand can be right too. Otherwise there's nothing to work out.
  rd.boulder = { at: now, need: room.rng.int(most > 2 ? 2 : 1, most), since: null, bot: null };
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
  if (!known && rd.hands.size > rd.boulder.need) { count(room, id, 'tooMany'); rd.log.over += 1; }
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
  for (const id of g.mouth) count(room, id, 'inside', dt * 1000);
  let changed = settle(room, now);
  changed = chew(room, now) || changed;

  for (const [key, until] of rd.off) if (until <= now) { rd.off.delete(key); changed = true; }
  if (rd.eatUntil && now >= rd.eatUntil) { rd.eatUntil = 0; changed = true; }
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

  if (!eating(room, now)) for (const slot of rd.slots) if (slot.next !== null && now >= slot.next) changed = startDanger(room, slot, now) || changed;

  // Who has something to do? For dealing, and for the simulation.
  for (const id of rd.tribe) {
    const busy = !isOn(room, id) || rd.dangers.some((d) => [d.caller, d.by, d.reader].includes(id)) || (rd.boulder && !inMouth(room, id));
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
  room.gameData.last = { wrong: log.wrong, over: log.over };
  const avg = log.hits.length ? `${(log.hits.reduce((a, b) => a + b, 0) / log.hits.length / 1000).toFixed(1)}s each` : 'none';
  console.log(`⏱ Ugga Ugga ${room.roomCode} ${LEGS[room.round - 1]} (${size} players, ${room.settings.difficulty}): hits ${log.hits.length} (${avg}), missed ${log.missed}, wrong ${log.wrong}, grabbed ${log.grabs}, creatures ${log.kinds.creature[0]} (${log.kinds.creature[1]} missed), growls ${log.kinds.growl[0]} (${log.kinds.growl[1]} missed), rocks ${log.rocks[0]} in and ${log.rocks[1]} off its nose, meat ${log.meat}, at boulders ${Math.round(log.stuck / 1000)}s, longest wait ${(log.wait / 1000).toFixed(1)}s, T. rex ${Math.round(room.gameData.near)}%`);
}

// ---------- dev bots, and the tribes in scripts/sim-ugga-ugga.mjs ----------
// How good they are, all guesses. t: slower above 1. deaf: doesn't hear a yell.
// slip: hits a wrong word first, or shines the wrong way. count: the Boss's yell is
// misunderstood. aim: throws a rock while the mouth is open, and remembers to at all.
export const botSkill = { t: 1, deaf: 0.15, slip: 0.08, count: 0.25, aim: 0.5 };
function botsWork(room, now) {
  const rd = room.roundData;
  const { rng } = room;
  const { t, deaf, slip, count: muddle, aim } = botSkill;
  const isBot = (id) => room.botPlays(id);
  // The more people are yelling, the harder it is.
  const noise = 1 + 0.15 * Math.max(0, rd.dangers.length - 1) + (rd.boulder ? 0.2 : 0);
  const alike = room.round === LEGS.length && level(room).alike ? 2 : 1;
  const after = (a, b) => now + (a + rng.next() * (b - a)) * t * noise;
  const act = (id, type, payload = {}) => { if (room.phase === 'LEG') room.act(id, `player:${type}`, payload); };

  // They hear the caller at once, whoever that is.
  for (const d of [...rd.dangers]) {
    // A creature takes one more yell, a growl one word less to find.
    d.bot ??= { at: d.kind === 'creature' ? after(2_800, 5_500) : d.kind === 'growl' ? after(1_200, 2_800) : after(1_500, 3_500), slip: rng.next() < slip * (d.word ? alike : 1) * noise };
    if (!isBot(d.by) || now < d.bot.at) continue;
    // A creature is yelled twice, so it's misheard twice as easily.
    if (rng.next() < deaf * noise * (d.kind === 'creature' ? 1.8 : 1)) { d.bot.at = after(1_200, 2_200); continue; } // "WHAT?"
    if (rd.hands.has(d.by)) { act(d.by, 'letGo'); d.bot.at = now + 400 * t; continue; }
    const others = d.word ? wordsOf(room, d.by).map((w) => w.word).filter((w) => !rd.dangers.some((x) => x.word === w))
      : rd.jobs.filter((j) => j.by === d.by).flatMap((j) => j.sides).filter((side) => side !== d.side);
    const tap = (key) => (d.word ? act(d.by, 'word', { word: key }) : act(d.by, 'torch', { to: key }));
    if (d.bot.slip && others.length) {
      d.bot = { at: after(1_000, 1_800), slip: false };
      tap(rng.pick(others));
    } else tap(d.word ?? d.side);
  }

  // "NOW!" One of them throws, sometimes too late.
  const left = (what) => freeOnes(room, now).filter((id) => isBot(id) && room.gameData.throws.get(id)?.what === what && !room.gameData.throws.get(id).used);
  if (rd.jaw?.open && rd.botThrow.jaw !== rd.jaw) rd.botThrow = { jaw: rd.jaw, at: rng.next() < aim ? after(700, 2_800) : null };
  if (rd.botThrow.at && now >= rd.botThrow.at) {
    const can = left('rock');
    rd.botThrow.at = null;
    if (can.length) act(rng.pick(can), 'rock');
  }
  // Meat when it gets close: within a few seconds, if they think of it.
  if (room.gameData.near > 75 && !eating(room, now)) {
    const can = left('meat');
    if (can.length && rng.next() < (aim * TICK) / 2_500) act(rng.pick(can), 'meat');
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
  const idle = rng.shuffle(freeOnes(room, now).filter((id) => isBot(id) && !rd.hands.has(id) && id !== bossOf(rd)));
  idle.sort((a, b) => busy.has(a) - busy.has(b));
  if (more > 0) for (const id of idle.slice(0, more)) act(id, 'hold');
  if (more < 0) for (const id of rng.shuffle([...rd.hands.keys()].filter(isBot)).slice(0, -more)) act(id, 'letGo');
}

// ---------- the mode ----------
const newLeg = (ids) => ({
  tribe: ids,
  size: ids.length, // who was here when it was dealt
  alike: false, // words that sound alike this leg
  jobs: [], // { role, owner, by: who does it now, book: [{ creature, word }], sides }
  words: [], // { word, owner, by: who has the button now, or null }
  dangers: [], // { n, slot, kind, caller, by, reader, word, side, pic, at, end }
  slots: [], // { next: when a danger may start here, null while one is on }
  ended: new Map(), // word or side -> when its last danger was over
  off: new Map(), // word or side -> until
  quiet: new Map(), // id -> last had something to do
  boulders: [], // still to come, in ms of running
  boulder: null, // { at, need, since: when the number of hands became right }
  hands: new Map(), // id -> last heard of
  jaw: null, // while somebody is in the mouth: when it opens and closes
  botThrow: {}, // when a bot throws its rock at this opening
  eatUntil: 0, // busy with a piece of meat
  left: LEG_MS, // running left, while a boulder is in the way
  last: 0,
  sentAt: 0,
  pausedAt: null,
  log: { hits: [], missed: 0, wrong: 0, over: 0, grabs: 0, stuck: 0, wait: 0, meat: 0, rocks: [0, 0], kinds: { plain: [0, 0], creature: [0, 0], growl: [0, 0] } },
});

export const uggaUggaMode = {
  id: 'ugga-ugga',
  name: 'Ugga Ugga',
  music: 'primal',
  minPlayers: 3,
  maxPlayers: 10,
  bots: false, // it's all about yelling at each other, so people only (dev rooms still get bots)
  // One tribe: the same for all of them. Null if the host ended it.
  crew: (room) => (room.gameData.outcome ? 2 * room.gameData.stars : null),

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
      roles: [], // one Map per leg: id -> job, without the Hunters
      throws: new Map(), // id -> { what: rock or meat, used }
      words: [], // one list per leg
      seq: 0,
      boulders: 0,
      stats: {},
      last: null, // the leg before this rest, for the hosts: wrong words, and one hand too many
      outcome: null, // home or extinct; null if the host ended it
      stars: 0,
      home: [], // in the order they run in
      missing: [],
    };
  },

  firstPhase: 'REST',
  hostWaits: ['INTRO', 'REST', 'HOME'], // nobody talks while they run

  onPlayerDisconnected(room, id) {
    room.roundData?.hands.delete(id);
  },
  onPlayerKicked(room, id) {
    const g = room.gameData;
    delete g.stats[id];
    g.throws.delete(id);
    g.mouth = g.mouth.filter((m) => m !== id);
    if (room.phase === 'HOME') return;
    if (room.phase === 'INTRO' && room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (room.phase === 'REST') settle(room, Date.now()); // in a leg the next tick does it
  },

  phases: {
    INTRO,

    // New words and new jobs, also before the first leg.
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
        if (rd.jaw) { rd.jaw.at += by; rd.jaw.end += by; }
        if (rd.botThrow.at) rd.botThrow.at += by;
        if (rd.eatUntil) rd.eatUntil += by;
        for (const times of [rd.ended, rd.off, rd.quiet]) for (const [key, at] of times) times.set(key, at + by);
        if (rd.boulder) { rd.boulder.at += by; rd.boulder.since = null; if (rd.boulder.bot) rd.boulder.bot += by; }
        loop(room);
      },
      actions: { 'player:word': tapWord, 'player:torch': shine, 'player:rock': throwRock, 'player:meat': throwMeat, 'player:hold': push, 'player:still': push, 'player:letGo': letGo },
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

  // boss, shamans, torches: everybody should know whom to ask. What they know is the secret.
  // growl: the TV's torch flickers, without a side.
  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { legs: LEGS, near: g.near ?? START, mouth: g.mouth ?? [], boss: null, shamans: [], torches: [], dangers: [], boulder: null, eating: null, outcome: g.outcome ?? null, stars: g.stars ?? 0, home: g.home ?? [], missing: g.missing ?? [], end: null };
    if (room.phase === 'GAME_END') out.end = { stats: g.stats, boulders: g.boulders };
    if (!rd) return out;
    const who = (role) => [...new Set(holding(rd, role).map((j) => j.by))];
    Object.assign(out, { boss: bossOf(rd), shamans: who('shaman'), torches: who('torch') });
    if (room.phase === 'REST') out.last = g.last;
    if (room.phase !== 'LEG') return out;
    out.dangers = rd.dangers.map(({ n, kind, at, end }) => ({ n, growl: kind === 'growl', at, end }));
    if (rd.boulder) out.boulder = { hands: [...rd.hands.keys()], left: rd.left };
    if (rd.eatUntil) out.eating = rd.eatUntil;
    return out;
  },

  privateView(room, id) {
    const rd = room.roundData;
    if (!rd) return {};
    const eaten = inMouth(room, id);
    const running = rd.tribe.includes(id);
    const mine = rd.jobs.filter((j) => j.by === id).sort((a, b) => (b.owner === id) - (a.owner === id));
    const roles = mine.map((j) => ({ role: j.role, lent: j.owner !== id }));
    // A Hunter who takes over a job is still a Hunter, but the job is what's news.
    const out = { running, eaten, roles: eaten || !running ? [] : roles.length ? roles : [{ role: 'hunter', lent: false }], words: [], cards: [], book: [], torch: [], throw: null, open: null };
    if (room.timer.paused || !['REST', 'LEG'].includes(room.phase)) return out;
    const thing = room.gameData.throws.get(id);
    if (thing && !thing.used) out.throw = thing.what;
    // Words that sound alike: how many letters to look at.
    const odd = (word) => (rd.alike ? { odd: oddPart(word) } : {});
    out.words = wordsOf(room, id).map((w) => ({ word: w.word, ...odd(w.word), lent: w.owner !== id, off: rd.off.get(w.word) ?? null }));
    out.book = mine.flatMap((j) => j.book).map((b) => ({ ...b, ...odd(b.word) }));
    out.torch = SIDES.filter((side) => mine.some((j) => j.sides.includes(side))).map((side) => ({ side, off: rd.off.get(side) ?? null }));
    if (room.phase !== 'LEG') return out;
    // A creature's word is the Shaman's to know.
    out.cards = rd.dangers.filter((d) => d.caller === id).map(({ n, kind, word, pic, side, at, end }) => ({ n, kind, pic, at, end, ...(kind === 'plain' ? { word, ...odd(word) } : kind === 'growl' ? { side } : {}) }));
    if (eaten && rd.jaw?.open) out.open = { at: rd.jaw.at, end: rd.jaw.end };
    // Pushing hides the number: the Boss counts or pushes.
    if (rd.boulder && bossOf(rd) === id && !rd.hands.has(id)) out.need = rd.boulder.need;
    return out;
  },
};

// Mayday. The whole room crews one sinking ship. What one person needs to know is
// on someone else's phone. See docs/SPEC-mayday.md (the box at the top wins).
//
// How a storm runs:
// - One loop (tick) moves everything: it starts problems, lands waves, burns, leaks
//   and pumps. Every deadline is a server time, so a pause only shifts them all.
// - Phones send what was tapped. The rudder is judged when a wave or rock lands.
//
// The secrets: wave and rock sides, monsters, codes and which station burns. Each
// goes only to the phone of the station that may know (privateView). The TV and
// everyone else see that something is up, and where the leaks are (publicProblems).

import { INTRO } from '../engine/host.js';

const STORMS = 3;
export const MAX_CREW = 8;
const MS = { calm: 10_000, storm: 75_000, finale: 6_000 };
export const TICK = 100;
const WATER_EVERY = 250; // how often the water level goes out
export const GRACE = 150; // a rudder tap this late still counts: slow wifi
const SILENT_FOR = 1_000; // no word from a pumping phone for this long: it let go

export const LEAK_RATE = 1; // % per second for each open leak
export const PUMP_RATE = 2; // % per second when the whole crew holds, shared evenly
export const HIT = { wave: 12, monster: 12, rock: 15 };
const DRAIN = 20; // points, in a calm break
export const DOWN_MS = 2_000;
export const RELOAD = 1_000;
export const LOST = 1_500; // looked at the wrong station: tapping through them all is slower than listening
const NEW_PATCH = 5_000; // no new leak or fire this close to the end of a storm
const CLASH = 1_500;

export const DIFFICULTY = {
  calm: { wave: 6_000, monster: 10_000, rock: 10_000, fire: 16_000, pause: 1.5 },
  rough: { wave: 3_000, monster: 5_000, rock: 5_000, fire: 8_000, pause: 1 },
  hurricane: { wave: 2_500, monster: 4_000, rock: 4_000, fire: 6_000, pause: 0.7 },
};
// Per crew size: problems at once in storms 1 to 3, and how much longer the pauses are.
export const PACE = {
  2: { slots: [1, 1, 2], pause: 1.5 },
  3: { slots: [1, 2, 2], pause: 1.5 },
  4: { slots: [1, 2, 2], pause: 1 },
  5: { slots: [1, 2, 3], pause: 1.5 },
  6: { slots: [1, 2, 3], pause: 1 },
  7: { slots: [2, 3, 3], pause: 1.25 },
  8: { slots: [2, 3, 3], pause: 1 },
};
const PAUSE = [[3_000, 6_000], [2_000, 5_000], [1_000, 3_000]];
const WEIGHT = { leak: 2, sea: 1.5, fire: 1, rock: 1 };

export const SPOTS = ['bow', 'middle', 'stern'];
export const COLORS = 4;
// One row per crew size, one list of stations per person.
const SOLO = ['lookout', 'helm', 'radio', 'patcher', 'firefighter', 'navigator', 'patcher2', 'lookout2'];
export const crewTable = (n) => {
  if (n === 2) return [['lookout', 'radio'], ['helm', 'patcher']];
  if (n === 3) return [['lookout'], ['helm', 'patcher'], ['radio']];
  return SOLO.slice(0, n).map((key) => [key]);
};
export const jobOf = (key) => key.replace(/\d$/, '');
const TALKS = [['lookout', 'helm'], ['radio', 'patcher'], ['navigator', 'helm']];
export const mustTalk = (a, b) => TALKS.some((pair) => pair.includes(jobOf(a)) && pair.includes(jobOf(b)) && jobOf(a) !== jobOf(b));

const SILENT = { silent: true };
const ignore = () => SILENT;
// Fingers are still busy when a phase ends. That's not worth an error message.
const TOUCHES = ['hold', 'still', 'letGo', 'rudder', 'cannon', 'patch', 'search', 'douse'];
const IGNORE_TOUCH = Object.fromEntries(TOUCHES.map((t) => [`player:${t}`, ignore]));

const isHere = (room, id) => { const p = room.players.get(id); return !!p && !p.kicked && p.connected; };
const level = (room) => DIFFICULTY[room.settings.difficulty];
const statsOf = (g, id) => (g.stats[id] ??= { pumped: 0, seas: 0, monsters: 0, patches: 0, fires: 0, down: 0 });
const count = (room, id, what, n = 1) => { if (id && room.players.has(id)) statsOf(room.gameData, id)[what] += n; };

// ---------- who does what ----------
// A station belongs to its owner. While they're away, `sub` may stand in.
const holderOf = (room, s) => [s.owner, s.sub].find((id) => id && isHere(room, id)) ?? null;
const held = (room, id) => room.roundData.stations.filter((s) => holderOf(room, s) === id).map((s) => s.key);
const holds = (room, id, job) => held(room, id).some((key) => jobOf(key) === job);
const staffed = (room, job) => room.roundData.stations.filter((s) => jobOf(s.key) === job).map((s) => holderOf(room, s)).filter(Boolean);
// Everyone who can pump: the crew, and people who walked in since the last swap.
function aboard(room) {
  const owners = new Set(room.roundData.stations.map((s) => s.owner));
  const here = room.seats().filter((p) => p.connected).map((p) => p.id);
  return [...here.filter((id) => owners.has(id)), ...here.filter((id) => !owners.has(id))].slice(0, MAX_CREW);
}

// New jobs for everyone who's here. Nobody keeps theirs, and nobody gets one
// they've had before if that can be helped.
function deal(room) {
  const { jobs } = room.gameData;
  const here = room.seats().filter((p) => p.connected);
  const crew = [...here.filter((p) => !p.pending), ...here.filter((p) => p.pending)].slice(0, MAX_CREW);
  for (const p of crew) p.pending = false;
  if (crew.length < 2) return [];
  const table = crewTable(crew.length);
  const cost = (id, keys) => keys.reduce((sum, key) => {
    const had = jobs[id] ?? [];
    return sum + (had.at(-1)?.includes(jobOf(key)) ? 20 : 0) + (had.flat().includes(jobOf(key)) ? 1 : 0);
  }, 0);
  let best = null;
  for (let i = 0; i < 400 && best?.sum !== 0; i++) {
    const ids = room.rng.shuffle(crew.map((p) => p.id));
    const sum = ids.reduce((n, id, j) => n + cost(id, table[j]), 0);
    if (!best || sum < best.sum) best = { ids, sum };
  }
  best.ids.forEach((id, i) => (jobs[id] ??= []).push(table[i].map(jobOf)));
  return best.ids.flatMap((id, i) => table[i].map((key) => ({ key, owner: id, sub: null })));
}

// Hands every empty station to someone who may have it, least busy first.
function fillStations(room) {
  const rd = room.roundData;
  const burning = rd.problems.find((p) => p.kind === 'fire')?.station;
  const clash = (a, b) => mustTalk(a, b) || (a === burning && jobOf(b) === 'firefighter') || (b === burning && jobOf(a) === 'firefighter');
  let left = 0;
  for (const s of rd.stations) {
    if (holderOf(room, s)) continue;
    const free = room.rng.shuffle(aboard(room)).filter((id) => !held(room, id).some((key) => clash(key, s.key)));
    free.sort((a, b) => held(room, a).length - held(room, b).length);
    if (free.length) s.sub = free[0];
    else left += 1;
  }
  return left;
}
function reassign(room, id) {
  if (id !== room.hostId) return { error: { code: 'NOT_ALLOWED', message: 'Only the host can do that.' } };
  if (room.timer.paused) return { error: { code: 'WRONG_PHASE', message: 'Resume first.' } };
  if (fillStations(room)) room.toast('Nobody is free for that station until the next swap.', 'warn');
  return {};
}

// ---------- can they do anything? ----------
const isDown = (rd, id, now = Date.now()) => (rd.down.get(id) ?? 0) > now;
const inSmoke = (room, id) => {
  const fire = room.roundData.problems.find((p) => p.kind === 'fire' && p.smoke);
  return !!fire && held(room, id).includes(fire.station);
};
const canAct = (room, id) => !room.timer.paused && !isDown(room.roundData, id) && !inSmoke(room, id);
const find = (room, kind) => room.roundData.problems.find((p) => p.kind === kind);

// Working a station means the hand is off the pump, even if that message got lost.
const station = (job, fn) => (room, id, payload) => {
  if (!canAct(room, id) || !holds(room, id, job)) return SILENT;
  room.roundData.pumping.delete(id);
  return fn(room, id, payload) ?? SILENT;
};

// ---------- pumping ----------
// Also from player:still, so a finger that stayed down through a pause carries on.
function hold(room, id) {
  if (!room.timer.paused && aboard(room).includes(id)) room.roundData.pumping.set(id, Date.now());
  return SILENT;
}
function letGo(room, id) {
  room.roundData.pumping.delete(id);
  return SILENT;
}
const pumpers = (room, crew = aboard(room)) => crew.filter((id) => room.roundData.pumping.has(id) && canAct(room, id));

// ---------- the stations at work ----------
const rudder = station('helm', (room, id, { to }) => {
  if (!['left', 'center', 'right'].includes(to) || room.roundData.rudder === to) return SILENT;
  room.roundData.rudder = to;
  return {};
});

const cannon = station('lookout', (room, id) => {
  const rd = room.roundData;
  const monster = find(room, 'monster');
  if (!monster || Date.now() < rd.reloadAt) return SILENT;
  const hit = rd.rudder === 'center';
  room.emitRoom('mayday:cannon', { by: id, hit });
  if (!hit) {
    rd.reloadAt = Date.now() + RELOAD;
    return {};
  }
  count(room, id, 'monsters');
  land(room, monster, true);
  return {};
});

function newCode(room, old = null) {
  const length = room.round >= STORMS ? 4 : 3;
  for (;;) {
    const code = Array.from({ length }, () => room.rng.int(0, COLORS - 1));
    if (code.some((c) => c !== code[0]) && code.join() !== old?.join()) return code;
  }
}
// Each Patcher's side of the ship. Middle is for both.
function spotsOf(room, id) {
  if (!room.roundData.stations.some((s) => s.key === 'patcher2')) return holds(room, id, 'patcher') ? SPOTS : [];
  const keys = held(room, id);
  return SPOTS.filter((spot) => keys.includes('patcher') && spot !== 'stern' || keys.includes('patcher2') && spot !== 'bow');
}
// The phone sends the whole code once the last color is tapped. `v` says which
// code it was answering: one the other Patcher just used up is simply dropped.
const patch = station('patcher', (room, id, { n, v, code }) => {
  const leak = room.roundData.problems.find((p) => p.kind === 'leak' && p.n === n);
  if (!leak || leak.v !== v || !Array.isArray(code) || code.length !== leak.code.length || !spotsOf(room, id).includes(leak.spot)) return SILENT;
  if (code.join() !== leak.code.join()) {
    leak.code = newCode(room, leak.code);
    leak.v += 1;
    room.emitRoom('mayday:wrong', { n, spot: leak.spot, by: id });
    return {};
  }
  const ms = Date.now() - leak.at;
  const radio = staffed(room, 'radio')[0] ?? null;
  const g = room.gameData;
  count(room, id, 'patches');
  if (!g.fastest || ms < g.fastest.ms) g.fastest = { ms, patcher: id, radio };
  room.roundData.log.patches.push(ms);
  room.emitRoom('mayday:patched', { n, spot: leak.spot, by: id, ms });
  done(room, leak);
  return {};
});

const search = station('firefighter', (room, id, { station: key }) => {
  const fire = find(room, 'fire');
  if (!fire || fire.found || Date.now() < fire.searchAt) return SILENT;
  if (!room.roundData.stations.some((s) => s.key === key)) return SILENT;
  fire.found = fire.station === key;
  if (!fire.found) {
    fire.searchAt = Date.now() + LOST;
    room.privateTo(id, 'mayday:nothing', { station: key });
  }
  return {};
});
const douse = station('firefighter', (room, id, { n, flame }) => {
  const fire = find(room, 'fire');
  if (!fire?.found || fire.n !== n || !fire.flames.includes(flame)) return SILENT;
  fire.flames = fire.flames.filter((f) => f !== flame);
  if (!fire.flames.length) {
    count(room, id, 'fires');
    room.emitRoom('mayday:doused', { n, station: fire.station, by: id });
    done(room, fire);
  }
  return {};
});

// ---------- problems ----------
const SEA = ['wave', 'monster'];
const typeOf = (p) => (SEA.includes(p.kind) ? 'sea' : p.kind);
export const rudderFor = (p) => (p.kind === 'monster' ? 'center' : p.kind === 'wave' ? p.side : p.side === 'left' ? 'right' : 'left');

function pauseMs(room) {
  const [a, b] = PAUSE[room.round - 1];
  return room.rng.int(a, b) * PACE[room.roundData.size].pause * level(room).pause;
}

// What could start now. Null if it makes no sense at this moment.
function draft(room, type, now) {
  const rd = room.roundData;
  const live = rd.problems.filter((p) => typeOf(p) === type);
  const left = room.timer.endsAt - now;
  const at = { at: now };
  if (type === 'leak') {
    const free = SPOTS.filter((spot) => !live.some((p) => p.spot === spot));
    if (!free.length || left < NEW_PATCH) return null;
    return { ...at, kind: 'leak', spot: room.rng.pick(free), code: newCode(room), v: 1 };
  }
  if (live.length || !rd.stations.length) return null;
  if (type === 'fire') {
    const fighters = staffed(room, 'firefighter');
    const can = rd.stations.filter((s) => holderOf(room, s) && !fighters.includes(holderOf(room, s)) && jobOf(s.key) !== 'firefighter');
    if (!can.length || left < NEW_PATCH) return null;
    const flames = Array.from({ length: room.rng.int(3, 5) }, (_, i) => i);
    return { ...at, kind: 'fire', station: room.rng.pick(can).key, end: now + level(room).fire, smoke: false, found: false, searchAt: 0, flames };
  }
  const kind = type === 'rock' ? 'rock' : room.rng.next() < 1 / 3 ? 'monster' : 'wave';
  const end = now + level(room)[kind];
  if (left < end - now + GRACE + 2 * TICK) return null;
  const other = rd.problems.find((p) => p.kind !== 'fire' && p.end && typeOf(p) !== type);
  if (room.round < STORMS && other && Math.abs(other.end - end) < CLASH) return null;
  return { ...at, kind, side: kind === 'monster' ? null : room.rng.pick(['left', 'right']), end };
}

function startProblem(room, slot, now) {
  const rd = room.roundData;
  const has = (job) => rd.stations.some((s) => jobOf(s.key) === job);
  const open = ['leak', 'sea', ...(has('firefighter') ? ['fire'] : []), ...(has('navigator') ? ['rock'] : [])];
  const inSet = slot.more > 0;
  const types = inSet ? ['sea'] : open;
  while (types.length) {
    let r = room.rng.next() * types.reduce((sum, t) => sum + WEIGHT[t], 0);
    const type = types.find((t) => (r -= WEIGHT[t]) < 0) ?? types[0];
    const p = draft(room, type, now);
    if (!p) { types.splice(types.indexOf(type), 1); continue; }
    if (inSet) slot.more -= 1;
    else if (type === 'sea' && room.round >= STORMS) slot.more = room.rng.int(0, 2);
    slot.next = null;
    rd.problems.push({ n: ++room.gameData.seq, slot, ...p });
    return true;
  }
  slot.more = 0;
  slot.next = now + 1_000;
  return false;
}
// Solved or over: its place is free again after a pause. In storm 3 the sea comes in sets.
function done(room, problem) {
  const rd = room.roundData;
  rd.problems = rd.problems.filter((p) => p !== problem);
  problem.slot.next = Date.now() + (problem.slot.more > 0 ? 500 : pauseMs(room));
}

// A wave, monster or rock gets here, or the cannon got the monster.
function land(room, p, ok) {
  const rd = room.roundData;
  let down = null;
  if (ok && SEA.includes(p.kind)) {
    const saw = lookoutsFor(room, p);
    for (const id of new Set([...saw, ...staffed(room, 'helm')])) count(room, id, 'seas');
    if (p.kind === 'monster') for (const id of staffed(room, 'helm')) count(room, id, 'monsters');
  }
  if (ok && p.kind === 'monster') room.gameData.monsters += 1;
  if (!ok) {
    addWater(room, HIT[p.kind]);
    rd.log.hits += 1;
    const up = SEA.includes(p.kind) ? aboard(room).filter((id) => !isDown(rd, id)) : [];
    if (up.length) {
      down = room.rng.pick(up);
      rd.down.set(down, Date.now() + DOWN_MS);
      count(room, down, 'down');
    }
  }
  room.emitRoom('mayday:landed', { n: p.n, kind: p.kind, side: p.side, ok, down, water: room.gameData.water });
  done(room, p);
}
const addWater = (room, by) => { room.gameData.water = Math.min(100, Math.max(0, room.gameData.water + by)); };

// With two Lookouts, one watches each side. Both see a monster.
function sees(room, key, p) {
  if (p.kind === 'monster') return true;
  if (!room.roundData.stations.some((s) => s.key === 'lookout2')) return true;
  return p.side === (key === 'lookout' ? 'left' : 'right');
}
function lookoutsFor(room, p) {
  return room.roundData.stations.filter((s) => jobOf(s.key) === 'lookout' && sees(room, s.key, p)).map((s) => holderOf(room, s)).filter(Boolean);
}

// ---------- the storm's loop ----------
function loop(room) {
  room.after(TICK, () => {
    if (room.phase !== 'STORM') return;
    tick(room);
    if (room.phase === 'STORM') loop(room);
  });
}
function tick(room) {
  const rd = room.roundData;
  const g = room.gameData;
  const now = Date.now();
  const dt = (now - rd.last) / 1000;
  rd.last = now;
  let changed = false;

  for (const s of rd.stations) if (s.sub && isHere(room, s.owner)) { s.sub = null; changed = true; }
  for (const [id, until] of rd.down) if (until <= now) { rd.down.delete(id); changed = true; }
  for (const [id, seen] of rd.pumping) if (now - seen > SILENT_FOR) rd.pumping.delete(id);

  for (const p of [...rd.problems]) {
    if (p.kind === 'fire') {
      if (!p.smoke && now >= p.end) { p.smoke = true; changed = true; }
    } else if (p.end && now >= p.end + GRACE) {
      land(room, p, p.kind !== 'monster' && rd.rudder === rudderFor(p));
      changed = true;
    } else if (!p.shown && isShown(room, p, now)) {
      p.shown = true;
      changed = true;
    }
  }

  // Water in, water out. Only what was really there counts as pumped.
  const leaks = rd.problems.filter((p) => p.kind === 'leak').length;
  const crew = aboard(room);
  const pumping = pumpers(room, crew);
  const flood = leaks * LEAK_RATE * dt;
  const out = Math.min(g.water + flood, (pumping.length * PUMP_RATE * dt) / Math.max(1, crew.length));
  for (const id of pumping) count(room, id, 'pumped', out / pumping.length);
  addWater(room, flood - out);
  if (g.water >= 100) { finish(room, 'sunk'); return; }

  for (const slot of rd.slots) if (slot.next !== null && now >= slot.next) changed = startProblem(room, slot, now) || changed;
  if (room.activePlayers().some((p) => p.bot)) botsWork(room, now);
  if (room.phase !== 'STORM') return;
  if (changed) room.broadcast();
  if (now - rd.sentAt >= WATER_EVERY) {
    rd.sentAt = now;
    room.emitRoom('mayday:water', { water: g.water, pumping });
  }
}

function finish(room, outcome) {
  const g = room.gameData;
  g.outcome = outcome;
  g.stars = outcome === 'rescued' ? (g.water < 30 ? 3 : g.water < 60 ? 2 : 1) : 0;
  logStorm(room);
  room.setPhase('FINALE');
}
function logStorm(room) {
  const { log, size } = room.roundData;
  const avg = log.patches.length ? `${(log.patches.reduce((a, b) => a + b, 0) / log.patches.length / 1000).toFixed(1)}s each` : 'none';
  console.log(`⏱ Mayday ${room.roomCode} storm ${room.round} (${size} crew, ${room.settings.difficulty}): water ${Math.round(room.gameData.water)}%, patches ${log.patches.length} (${avg}), hits ${log.hits}`);
}

// ---------- views ----------
// A monster needs more notice than a wave. If the TV showed it that early,
// everybody could tell which it is.
const isShown = (room, p, now = Date.now()) => p.kind !== 'monster' || now >= p.end - level(room).wave;
function publicProblems(room) {
  return room.roundData.problems.filter((p) => isShown(room, p)).map((p) => {
    const type = typeOf(p);
    if (type === 'leak') return { n: p.n, type, spot: p.spot, at: p.at };
    if (type === 'fire') return { n: p.n, type, at: p.at, end: p.end, smoke: p.smoke };
    return { n: p.n, type, at: p.kind === 'monster' ? p.end - level(room).wave : p.at, end: p.end };
  });
}
function endView(g) {
  const top = (what) => {
    const most = Math.max(0, ...Object.values(g.stats).map((s) => s[what]));
    return most ? { ids: Object.keys(g.stats).filter((id) => g.stats[id][what] === most), n: Math.round(most) } : null;
  };
  return {
    outcome: g.outcome, stars: g.stars, water: g.water, monsters: g.monsters, fastest: g.fastest,
    pumped: top('pumped'), seas: top('seas'), down: top('down'), stats: g.stats,
  };
}

// ---------- dev bots, and the crews in scripts/sim-mayday.mjs ----------
// How good they are, all guesses. t: slower above 1. miss: steers wrong.
// typo: wrong code. pump: how much of their free time they pump.
export const botSkill = { t: 1, miss: 0.15, typo: 0.12, pump: 0.65 };
function botsWork(room, now) {
  const rd = room.roundData;
  const { rng } = room;
  const { t, miss, typo, pump } = botSkill;
  const isBot = (id) => room.botPlays(id);
  const noise = 1 + 0.12 * Math.max(0, rd.problems.length - 1);
  const after = (a, b) => now + (a + rng.next() * (b - a)) * t * noise;
  const act = (id, type, payload = {}) => { if (room.phase === 'STORM') room.act(id, `player:${type}`, payload); };
  const busy = new Set();

  // They hear the caller at once, whoever that is, unless nobody is calling.
  const helm = staffed(room, 'helm')[0];
  const steer = rd.problems.filter((p) => ['sea', 'rock'].includes(typeOf(p))).sort((a, b) => a.end - b.end)[0];
  if (steer) {
    for (const id of steer.kind === 'rock' ? staffed(room, 'navigator') : lookoutsFor(room, steer)) busy.add(id);
    if (helm) busy.add(helm);
    steer.bot ??= { at: after(1_000, 1_900), wrong: rng.next() < miss * noise };
    if (isBot(helm) && !steer.bot.done && now >= steer.bot.at && canAct(room, helm)) {
      steer.bot.done = true;
      const right = rudderFor(steer);
      act(helm, 'rudder', { to: steer.bot.wrong ? rng.pick(['left', 'center', 'right'].filter((d) => d !== right)) : right });
      for (const p of rd.problems) if (p.bot?.by === helm) p.bot.at += 1_000;
    }
    if (steer.kind === 'monster' && rd.rudder === 'center') {
      steer.bot.fire ??= after(300, 900);
      const gunner = lookoutsFor(room, steer).find((id) => isBot(id) && canAct(room, id));
      if (gunner && now >= steer.bot.fire) act(gunner, 'cannon');
    }
  }

  const radio = staffed(room, 'radio')[0];
  const leaks = rd.problems.filter((p) => p.kind === 'leak');
  if (leaks.length && radio) busy.add(radio);
  for (const id of new Set(staffed(room, 'patcher'))) {
    const mine = leaks.find((p) => p.bot?.by === id) ?? leaks.find((p) => !p.bot && spotsOf(room, id).includes(p.spot));
    if (!mine) continue;
    busy.add(id);
    if (!isBot(id)) continue;
    mine.bot ??= { by: id, at: after(1_000 + mine.code.length * 1_100, 2_600 + mine.code.length * 1_100) };
    if (!radio || !canAct(room, radio) || !canAct(room, id)) { mine.bot.at += TICK; continue; }
    if (now < mine.bot.at) continue;
    const wrong = rng.next() < typo;
    const code = wrong ? mine.code.map((c) => (c + 1) % COLORS) : mine.code;
    mine.bot.at = after(1_000 + mine.code.length * 1_100, 1_500 + mine.code.length * 1_100);
    act(id, 'patch', { n: mine.n, v: mine.v, code });
  }

  const fire = find(room, 'fire');
  const fighter = staffed(room, 'firefighter')[0];
  if (fire && fighter) {
    busy.add(fighter);
    fire.bot ??= { at: after(2_000, 4_000) };
    if (isBot(fighter) && now >= fire.bot.at && canAct(room, fighter)) {
      fire.bot.at = after(300, 700);
      if (fire.found) act(fighter, 'douse', { n: fire.n, flame: fire.flames[0] });
      else act(fighter, 'search', { station: fire.station });
    }
  }

  for (const p of room.activePlayers()) {
    if (!isBot(p.id)) continue;
    const b = rd.bots.get(p.id) ?? { until: 0, pump: false };
    if (now >= b.until) Object.assign(b, { until: now + rng.int(700, 2_000), pump: rng.next() < pump });
    rd.bots.set(p.id, b);
    act(p.id, b.pump && !busy.has(p.id) ? 'hold' : 'letGo');
  }
}

// ---------- the mode ----------
const newRound = (stations) => ({
  stations,
  size: new Set(stations.map((s) => s.owner)).size,
  rudder: 'center',
  problems: [],
  slots: [], // { next: when a problem may start here, null while one is on; more: waves left in a set }
  pumping: new Map(), // id -> last heard of
  down: new Map(), // id -> until
  reloadAt: 0,
  last: 0,
  sentAt: 0,
  pausedAt: null,
  drained: null,
  dealtAt: 0, // when the reels start: a calm can get longer, so its end doesn't say
  bots: new Map(),
  log: { patches: [], hits: 0 },
});

export const maydayMode = {
  id: 'mayday',
  name: 'Mayday',
  music: 'tick-tock',
  minPlayers: 3,
  maxPlayers: MAX_CREW,
  bots: false, // it's all about talking to each other, so people only (dev rooms still get bots)

  settings: [{
    key: 'difficulty', label: 'Difficulty', default: 'rough', options: Object.keys(DIFFICULTY),
    optionLabels: { calm: 'Calm Seas', rough: 'Rough', hurricane: 'Hurricane' },
    validate: (v) => typeof v === 'string' && Object.hasOwn(DIFFICULTY, v),
  }],

  newGame() {
    return {
      water: 0,
      seq: 0,
      jobs: {}, // playerId -> the jobs they had, one list per storm
      stats: {},
      fastest: null, // { ms, patcher, radio }
      monsters: 0,
      outcome: null, // rescued or sunk; null if the host ended it
      stars: 0,
    };
  },

  firstPhase: 'CALM',
  hostWaits: ['INTRO', 'CALM', 'FINALE'], // Miles gets to finish, unless there's a storm

  // For Total Panic: 2 points a star for everybody, nothing for sinking.
  crew: (room) => (room.gameData.outcome ? 2 * room.gameData.stars : null),

  onPlayerDisconnected(room, id) {
    room.roundData?.pumping.delete(id);
  },
  onPlayerKicked(room, id) {
    const g = room.gameData;
    const rd = room.roundData;
    delete g.stats[id];
    delete g.jobs[id];
    if (g.fastest && [g.fastest.patcher, g.fastest.radio].includes(id)) g.fastest = null;
    if (!rd) { // no stations yet, or it's over
      if (room.phase === 'INTRO' && room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    rd.pumping.delete(id);
    rd.down.delete(id);
    if (room.phase === 'FINALE') return;
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    fillStations(room); // they aren't coming back
  },

  phases: {
    INTRO,

    // New stations, and before storms 2 and 3 a chance to breathe.
    CALM: {
      onEnter(room) {
        const g = room.gameData;
        room.round += 1;
        const rd = newRound(deal(room));
        if (room.round > 1) {
          rd.drained = { from: g.water };
          addWater(room, -DRAIN);
        }
        rd.dealtAt = Date.now();
        room.roundData = rd;
        room.startTimer(MS.calm);
      },
      onTimeout(room) {
        return { to: aboard(room).length > 1 && room.roundData.stations.length ? 'STORM' : 'GAME_END' };
      },
      actions: { ...IGNORE_TOUCH, 'player:reassign': reassign },
    },

    STORM: {
      onEnter(room) {
        const rd = room.roundData;
        const now = Date.now();
        room.startTimer(MS.storm);
        rd.last = now;
        rd.slots = Array.from({ length: PACE[rd.size].slots[room.round - 1] }, (_, i) => ({ next: now + room.rng.int(2_000, 4_000) + i * 2_000, more: 0 }));
        loop(room);
      },
      // Made it, or the host's Skip.
      onTimeout(room) {
        if (room.round < STORMS) { logStorm(room); return { to: 'CALM' }; }
        finish(room, 'rescued');
        return {};
      },
      onPause(room) {
        room.roundData.pausedAt = Date.now();
        room.roundData.pumping.clear();
      },
      // Everything still has the time it had left.
      onResume(room) {
        const rd = room.roundData;
        const by = Date.now() - rd.pausedAt;
        rd.last += by;
        rd.sentAt += by;
        rd.reloadAt += by;
        for (const p of rd.problems) {
          p.at += by;
          if (p.end) p.end += by;
          if (p.searchAt) p.searchAt += by;
          if (p.bot) { p.bot.at += by; if (p.bot.fire) p.bot.fire += by; }
        }
        for (const s of rd.slots) if (s.next !== null) s.next += by;
        for (const [id, until] of rd.down) rd.down.set(id, until + by);
        loop(room);
      },
      actions: {
        'player:hold': hold,
        'player:still': hold,
        'player:letGo': letGo,
        'player:rudder': rudder,
        'player:cannon': cannon,
        'player:patch': patch,
        'player:search': search,
        'player:douse': douse,
        'player:reassign': reassign,
      },
    },

    // The rescue boat pulls up, or the ship goes under.
    FINALE: {
      onEnter(room) {
        room.startTimer(MS.finale);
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

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { storms: STORMS, water: g.water ?? 0, stations: [], rudder: 'center', problems: [], pumping: [], down: {}, drained: null, dealtAt: null, outcome: g.outcome ?? null, stars: g.stars ?? 0, end: null };
    if (room.phase === 'GAME_END') out.end = endView(g);
    if (!rd) return out;
    // by: null means nobody is there, and the host can tap Reassign.
    out.stations = rd.stations.map((s) => ({ key: s.key, owner: s.owner, by: holderOf(room, s) }));
    out.rudder = rd.rudder;
    out.drained = rd.drained;
    out.dealtAt = rd.dealtAt;
    out.down = Object.fromEntries(rd.down);
    if (room.phase === 'STORM') Object.assign(out, { problems: publicProblems(room), pumping: pumpers(room) });
    return out;
  },

  // Everything secret is in here, station by station.
  privateView(room, id) {
    const rd = room.roundData;
    if (!rd) return {};
    const keys = held(room, id);
    const out = { stations: keys, aboard: aboard(room).includes(id), downUntil: rd.down.get(id) ?? null, smoke: false };
    if (room.phase !== 'STORM' || room.timer.paused) return out;
    out.smoke = inSmoke(room, id);
    if (!canAct(room, id)) return out;
    const jobs = new Set(keys.map(jobOf));
    const fire = find(room, 'fire');
    if (fire && keys.includes(fire.station)) out.burning = { n: fire.n, station: fire.station, end: fire.end };
    if (jobs.has('lookout')) {
      out.seas = rd.problems.filter((p) => SEA.includes(p.kind) && lookoutsFor(room, p).includes(id)).map(({ n, kind, side, end }) => ({ n, kind, side, end }));
      out.reloadAt = rd.reloadAt;
    }
    if (jobs.has('navigator')) out.rocks = rd.problems.filter((p) => p.kind === 'rock').map(({ n, side, end }) => ({ n, side, end }));
    const leaks = rd.problems.filter((p) => p.kind === 'leak');
    if (jobs.has('radio')) out.codes = leaks.map(({ n, spot, code, v }) => ({ n, spot, code, v }));
    if (jobs.has('patcher')) {
      out.spots = spotsOf(room, id);
      out.leaks = leaks.filter((p) => out.spots.includes(p.spot)).map(({ n, spot, code, v }) => ({ n, spot, v, length: code.length }));
    }
    if (jobs.has('firefighter')) out.fire = fire ? { n: fire.n, found: fire.found, searchAt: fire.searchAt, flames: fire.found ? fire.flames : null } : null;
    return out;
  },
};

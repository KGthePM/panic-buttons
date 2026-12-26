// Last Rocket Out. Musical chairs on a melting planet: when the lava goes calm,
// tap a rock. There's always one too few. See docs/SPEC-last-rocket-out.md, the
// box at the top wins.
//
// A game is a few runs, a run is a few jumps, one phase (JUMP) per jump:
// - The lava churns for a hidden while, maybe burps (a fake), then goes calm.
//   All of that is server/engine/quick-tap.js.
// - A tap on a rock is a claim. The rock greys out everywhere at once and the
//   player is "in the air" until slow wifi has had its chance. Then the quickest
//   claim lands and the others bounce off and may jump again.
// - An early tap is a slip: your rocks show up SLIP ms after everyone else's.
//
// Taps return SILENT and send small events (lava:*). Secrets: when the lava goes
// calm or burps next, and which Spectator sent a burp.
import {
  SLIP, WIFI, canForce, earlyTap, firstTap, forceFake, noteTap, reaction, signalNow, startWait, timingText,
} from '../engine/quick-tap.js';
import { INTRO } from '../engine/host.js';

const MS = {
  ready: 3_500, // on the shore
  splash: 2_500,
  launch: 6_000, // the rocket leaves, then the standings
  backstop: 60_000, // no jump takes this long; the timer is there for pause and skip
};
const ERUPTION = [3_000, 9_000];
const FINAL_ERUPTION = [6_000, 12_000];
const CALM = 3_000;
const GENTLE_CALM = 5_000;
// A calm always follows a burp, so 1 in 3 here makes 1 in 4 quiet moments a burp.
const BURP_ODDS = 1 / 3;
export const TIE = 20;
const POINTS = [10, 6, 4, 3, 2, 1]; // by place, then nothing
const EMPTY_MAX = 2; // this many calms in a row without a single jump: they share the rocket
const LETTERS = 'ABCDEFGHI';
// Rocks lie on a grid with empty spots, so there's no place to aim at beforehand.
export const spotsFor = (rocks) => (rocks <= 4 ? 6 : 12);

const SILENT = { silent: true };
const ignore = () => SILENT; // taps that cross a phase change are normal
const IGNORE_TAPS = { 'player:jump': ignore, 'player:early': ignore, 'player:burp': ignore };

const statsOf = (g, id) => (g.stats[id] ??= { fastestTaps: 0, best: null, slips: 0, burped: 0 });
const isOut = (room, id) => !!room.roundData?.out?.some((o) => o.id === id);
const isFinal = (rd) => rd.alive.length === 2;
const landedOn = (j, id) => [...j.rocks].find(([, k]) => k.owner === id)?.[0] ?? null;
const inAir = (j, id) => [...j.rocks].find(([, k]) => !k.owner && k.claims.some((c) => c.id === id))?.[0] ?? null;

// ---------- one jump ----------
const blankJump = () => ({
  wait: null,
  calm: null, // { n, at, until, final } once it's announced
  rocks: new Map(), // letter -> { claims: [{ id, t }], owner }
  spots: {}, // playerId -> { letter: place on the grid }
  late: new Map(), // who slipped -> how much later their rocks show up
  early: [],
  bonus: {}, // Spectators' points, paid when the jump is over
  tapped: new Set(), // for the log: only first taps say how quick someone is
});

// Also after a pause and when nobody jumped: a new eruption, and no slips.
function erupt(room) {
  const rd = room.roundData;
  room.clearEvents();
  room.startTimer(MS.backstop, { raw: true, hidden: true });
  const final = isFinal(rd);
  const [min, max] = final ? FINAL_ERUPTION : ERUPTION;
  rd.jump = blankJump();
  rd.jump.wait = startWait(room, {
    min, max,
    odds: final || room.settings.gentle ? 0 : BURP_ODDS,
    onFake: (f) => {
      room.emitRoom('lava:burp', burpView(f));
      botsFallForIt(room, f);
    },
    onSignal: (at) => goCalm(room, at),
  });
  botsWait(room);
}
const burpView = ({ at, until, by }) => ({ at, until, sent: !!by }); // never who

function goCalm(room, at) {
  const rd = room.roundData;
  const j = rd.jump;
  const letters = [...LETTERS.slice(0, rd.alive.length - 1)];
  const until = at + (room.settings.gentle ? GENTLE_CALM : CALM);
  j.calm = { n: ++room.gameData.calmSeq, at, until, final: isFinal(rd) };
  for (const letter of letters) j.rocks.set(letter, { claims: [], owner: null });
  const grid = [...Array(spotsFor(letters.length)).keys()];
  for (const id of rd.alive) {
    const places = room.rng.shuffle(grid);
    j.spots[id] = Object.fromEntries(letters.map((letter, i) => [letter, places[i]]));
  }
  for (const e of j.early) rd.log.push(`${room.players.get(e.id)?.name} ${e.fake ? 'fell for a burp' : `early by ${Math.round(at - e.at)}ms`}`);
  room.emitRoom('lava:calm', { ...j.calm, rocks: letters });
  for (const id of rd.alive) room.privateTo(id, 'lava:spots', { n: j.calm.n, spots: j.spots[id], late: j.late.get(id) ?? 0 });
  room.after(until + WIFI - Date.now(), () => moveOn(room));
  for (const id of rd.alive) botLeaps(room, id, botReaction(room, id) + (j.late.get(id) ?? 0));
}

// ---------- taps ----------
function early(room, id, payload) {
  const rd = room.roundData;
  const j = rd.jump;
  if (room.timer.paused || !rd.alive.includes(id)) return SILENT;
  // Again while waiting for your rocks: that wait starts over.
  if (j.calm && payload.n === j.calm.n) {
    const { r } = payload;
    const late = j.late.get(id);
    if (!late || !(r < late) || reaction(j.calm.at, r) === null) return SILENT;
    slip(room, id, r + SLIP);
    return SILENT;
  }
  const tap = earlyTap(j.wait, payload.at);
  if (!tap || j.late.has(id) || landedOn(j, id) || inAir(j, id)) return SILENT;
  slip(room, id, SLIP);
  statsOf(room.gameData, id).slips += 1;
  j.early.push({ id, ...tap });
  const by = tap.fake?.by;
  if (by) {
    j.bonus[by] = (j.bonus[by] ?? 0) + 1;
    statsOf(room.gameData, by).burped += 1;
  }
  return SILENT;
}
function slip(room, id, late) {
  const j = room.roundData.jump;
  j.late.set(id, late);
  room.emitRoom('lava:slip', { id, n: j.calm?.n ?? null, late });
}

function jump(room, id, payload) {
  const rd = room.roundData;
  const j = rd.jump;
  if (room.timer.paused || !j.calm || payload.n !== j.calm.n || !rd.alive.includes(id)) return SILENT;
  const rock = j.rocks.get(payload.rock);
  if (!rock || landedOn(j, id) || inAir(j, id)) return SILENT; // one jump at a time
  const t = reaction(j.calm.at, payload.r, j.late.get(id) ?? 0);
  const inTime = t !== null && j.calm.at + t <= j.calm.until;
  if (inTime) noteJump(room, id, payload);
  if (!inTime || rock.owner) {
    room.privateTo(id, 'lava:bounce', { n: j.calm.n, rock: payload.rock });
    return SILENT;
  }
  rock.claims.push({ id, t });
  room.emitRoom('lava:leap', { n: j.calm.n, rock: payload.rock, id });
  room.after(j.calm.at + t + WIFI - Date.now(), () => {
    settle(room, payload.rock);
    if ([...j.rocks.values()].every((k) => k.owner)) moveOn(room);
  });
  return SILENT;
}

// Playtest log. A tap that was quicker than the winner's but arrived after the
// rock was gone means WIFI is too short.
function noteJump(room, id, { rock, r }) {
  const rd = room.roundData;
  const j = rd.jump;
  const t = (j.late.get(id) ?? 0) + r;
  if (!j.tapped.has(id)) noteTap(rd.timing, id, r, Date.now() - (j.calm.at + t));
  j.tapped.add(id);
  const k = j.rocks.get(rock);
  if (k.owner && t < k.t) rd.tooSlow += 1;
}
// It arrived when the jump was already over.
function missedJump(room, id, payload) {
  const j = room.roundData.jump;
  if (j.calm && payload.n === j.calm.n && j.rocks.has(payload.rock) && j.spots[id] && !landedOn(j, id)
    && reaction(j.calm.at, payload.r) !== null) noteJump(room, id, payload);
  return SILENT;
}
function logRun(room) {
  const { timing, changed, tooSlow, log } = room.roundData;
  const parts = [...timingText(room, timing), `${changed} rocks changed hands`, `${tooSlow} quicker taps came too late`, ...log];
  console.log(`⏱ Last Rocket Out ${room.roomCode} run ${room.round}: ${parts.join('; ')}`);
}

function settle(room, letter) {
  const rd = room.roundData;
  const g = room.gameData;
  const j = rd.jump;
  const rock = j.rocks.get(letter);
  if (rock.owner || !rock.claims.length) return;
  const win = firstTap(rock.claims, TIE, (id) => statsOf(g, id).fastestTaps);
  const lost = rock.claims.filter((c) => c !== win);
  Object.assign(rock, { owner: win.id, t: win.t });
  if (rock.claims[0] !== win) rd.changed += 1;
  for (const c of lost) {
    const ms = Math.round(Math.abs(c.t - win.t));
    const call = { by: win.id, over: c.id, ms };
    if (!j.closest || ms < j.closest.ms) j.closest = call;
    if (!g.closest || ms < g.closest.ms) g.closest = call;
  }
  room.emitRoom('lava:land', { n: j.calm.n, rock: letter, id: win.id, bounced: lost.map((c) => c.id) });
  for (const c of lost) botLeaps(room, c.id, Date.now() - j.calm.at + botReaction(room, c.id));
}

function burp(room, id) {
  const rd = room.roundData;
  if (room.timer.paused || !isOut(room, id) || isFinal(rd) || !forceFake(room, rd.jump.wait, id)) return SILENT;
  // Only the Spectators hear that it's used up. The others must not see it coming.
  for (const o of rd.out) room.privateTo(o.id, 'lava:burpUsed', { mine: o.id === id });
  return SILENT;
}

const AFTER_JUMP = { ...IGNORE_TAPS, 'player:jump': missedJump };

// ---------- the jump is over ----------
function moveOn(room) {
  const to = endJump(room);
  if (to) room.setPhase(to); else room.broadcast();
}
// Returns the next phase, or null when the jump starts over.
function endJump(room) {
  const rd = room.roundData;
  const g = room.gameData;
  const j = rd.jump;
  for (const letter of j.rocks.keys()) settle(room, letter);
  const landed = rd.alive.filter((id) => landedOn(j, id));
  const fallen = rd.alive.filter((id) => !landed.includes(id));
  const deltas = { ...j.bonus };

  if (!landed.length) {
    pay(room, deltas);
    rd.empty += 1;
    if (rd.empty >= EMPTY_MAX) return launch(room, rd.alive);
    erupt(room);
    return null;
  }
  rd.empty = 0;
  const [quick] = [...j.rocks.values()].filter((k) => k.owner).sort((a, b) => a.t - b.t);
  const s = statsOf(g, quick.owner);
  s.fastestTaps += 1;
  deltas[quick.owner] = (deltas[quick.owner] ?? 0) + 1;
  for (const k of j.rocks.values()) if (k.owner) statsOf(g, k.owner).best = Math.min(statsOf(g, k.owner).best ?? Infinity, Math.round(k.t));
  pay(room, deltas);
  // Fell in together: they share the place.
  for (const id of fallen) rd.out.push({ id, place: landed.length + 1 });
  rd.alive = landed;
  rd.result = {
    final: j.calm.final, landed, fallen, deltas,
    rocks: Object.fromEntries([...j.rocks].map(([letter, k]) => [letter, k.owner])),
    fastest: { id: quick.owner, ms: Math.round(quick.t) },
    closest: j.closest ?? null,
    fooled: j.early.filter((e) => e.fake).map((e) => e.id), // by a burp
  };
  return landed.length > 1 && !room.oneTeam(landed) ? 'SPLASH' : launch(room, landed);
}
function pay(room, deltas) {
  for (const [id, n] of Object.entries(deltas)) room.players.get(id).score += n;
}

// winners: one, or more when nobody would jump or only one team is left. They split the top places' points.
function launch(room, winners) {
  const rd = room.roundData;
  const g = room.gameData;
  const share = Math.round(winners.reduce((sum, _, i) => sum + (POINTS[i] ?? 0), 0) / winners.length);
  rd.order = [
    ...winners.map((id) => ({ id, place: 1, points: share })),
    ...rd.out.map((o) => ({ ...o, points: POINTS[o.place - 1] ?? 0 })).sort((a, b) => a.place - b.place),
  ];
  pay(room, Object.fromEntries(rd.order.map((o) => [o.id, o.points])));
  for (const id of winners) g.runsWon[id] = (g.runsWon[id] ?? 0) + 1;
  return 'LAUNCH';
}

// Most points, then most runs won. Still level: they share it.
function leaders(room) {
  const { runsWon } = room.gameData;
  const top = (list, val) => {
    const best = Math.max(...list.map(val));
    return list.filter((x) => val(x) === best);
  };
  const scored = room.seats().filter((p) => p.score > 0);
  return scored.length ? top(top(scored, (p) => p.score), (p) => runsWon[p.id] ?? 0).map((p) => p.id) : [];
}

// ---------- bots ----------
// Some quick, some slow, for the whole game. They see what a person would see.
const BOT_LOOKS = 120; // ms between choosing a rock and touching it
const between = (room, a, b) => a + (b - a) * room.rng.next();
const skillOf = (room, id) => (room.gameData.bots[id] ??= {
  mid: between(room, 320, 460), spread: between(room, 60, 110), fooled: between(room, 0.03, 0.2),
});
function botReaction(room, id) {
  const { mid, spread } = skillOf(room, id);
  return Math.round(Math.min(650, Math.max(300, mid + spread * between(room, -1, 1))));
}
// t: ms after the calm.
function botLeaps(room, id, t) {
  const { jump: j } = room.roundData;
  const { calm } = j;
  if (!room.botPlays(id)) return;
  room.after(calm.at + t - BOT_LOOKS - Date.now(), () => {
    const free = [...j.rocks].filter(([, k]) => !k.claims.length).map(([letter]) => letter);
    if (!free.length) return;
    const rock = room.rng.pick(free);
    room.after(BOT_LOOKS, () => {
      if (room.botPlays(id)) jump(room, id, { n: calm.n, rock, r: Date.now() - calm.at - (j.late.get(id) ?? 0) });
    });
  });
}
const botTaps = (room, id, ms) => room.after(ms, () => { if (room.botPlays(id)) early(room, id, { at: Date.now() }); });
function botsFallForIt(room, f) {
  for (const id of room.roundData.alive) {
    if (room.botPlays(id) && room.rng.next() < skillOf(room, id).fooled) botTaps(room, id, f.at + botReaction(room, id) - Date.now());
  }
}
function botsWait(room) {
  const { alive, out } = room.roundData;
  for (const id of alive) if (room.botPlays(id) && room.rng.next() < 0.02) botTaps(room, id, between(room, 1_200, 2_800));
  const burpers = out.filter((o) => room.botPlays(o.id));
  if (!burpers.length || room.rng.next() > 0.35) return;
  const { id } = room.rng.pick(burpers);
  room.after(between(room, 800, 5_000), () => { if (room.botPlays(id)) burp(room, id); });
}

// ---------- the mode ----------
// Everyone who's here plays. A phone that's away is in from the next run.
function gather(room) {
  for (const p of room.seats()) p.pending = !p.connected;
  room.roundData.alive = room.activePlayers().map((p) => p.id);
}

export const lastRocketOutMode = {
  id: 'last-rocket-out',
  name: 'Last Rocket Out',
  music: 'sunburn',
  quietIn: ['JUMP'], // the rumble and the sudden quiet are the game
  hostWaits: ['INTRO', 'READY', 'SPLASH', 'LAUNCH'], // Sunny gets to finish, unless it's a jump
  minPlayers: 3,
  maxPlayers: 10,

  settings: [
    { key: 'runs', label: 'Runs', options: [1, 3, 5], default: 3, validate: (v) => [1, 3, 5].includes(v) },
    // Spectators can still burp.
    { key: 'gentle', label: 'Gentle mode', default: false, optionLabels: { false: 'Off', true: 'On: no burps, more time' }, validate: (v) => typeof v === 'boolean' },
  ],

  newGame() {
    return {
      calmSeq: 0,
      stats: {}, // see statsOf
      runsWon: {},
      closest: null, // two taps on one rock: { by, over, ms }
      bots: {},
      winners: null,
      order: null, // of the last run
    };
  },

  firstPhase: 'READY',

  onPlayerKicked(room, id) {
    if (room.phase === 'INTRO') { // no run yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    const g = room.gameData;
    const rd = room.roundData;
    delete g.stats[id];
    delete g.runsWon[id];
    if ([g.closest?.by, g.closest?.over].includes(id)) g.closest = null;
    const wasAlive = rd.alive.includes(id);
    rd.alive = rd.alive.filter((q) => q !== id);
    rd.out = rd.out.filter((o) => o.id !== id);
    delete rd.jump.bonus[id];
    if (g.order) g.order = g.order.filter((o) => o.id !== id);
    if (rd.order) rd.order = rd.order.filter((o) => o.id !== id);
    rd.result = null; // its names and rocks may be theirs
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (!wasAlive || !['JUMP', 'SPLASH'].includes(room.phase)) return;
    if (rd.alive.length < 2 || room.oneTeam(rd.alive)) room.setPhase(launch(room, rd.alive));
    // One rock too many now, so this jump starts over. A paused one does anyway.
    else if (room.phase === 'JUMP' && !room.timer.paused) erupt(room);
  },

  phases: {
    INTRO,

    // On the shore, before the first jump of a run.
    READY: {
      onEnter(room) {
        room.round += 1;
        room.roundData = {
          alive: [],
          out: [], // who fell in: { id, place }
          jumps: 0,
          empty: 0,
          jump: blankJump(),
          result: null, // of the last jump
          order: null, // when the run is over: { id, place, points }
          timing: new Map(),
          log: [],
          changed: 0,
          tooSlow: 0,
        };
        gather(room);
        room.startTimer(MS.ready);
      },
      onTimeout(room) {
        gather(room);
        return { to: room.roundData.alive.length > 1 ? 'JUMP' : 'GAME_END' };
      },
      actions: IGNORE_TAPS,
    },

    JUMP: {
      onEnter(room) {
        room.roundData.jumps += 1;
        room.roundData.result = null;
        erupt(room);
      },
      // The host's Skip: first the calm, then the end of the jump.
      onTimeout(room) {
        if (!room.roundData.jump.wait) erupt(room); // skipped while paused
        const { wait, calm } = room.roundData.jump;
        if (calm && Date.now() >= calm.at) {
          const to = endJump(room);
          return to ? { to } : {};
        }
        room.startTimer(MS.backstop, { raw: true, hidden: true });
        signalNow(room, wait);
        return {};
      },
      onPause(room) {
        room.roundData.jump = blankJump();
      },
      onResume: erupt,
      actions: { 'player:jump': jump, 'player:early': early, 'player:burp': burp },
    },

    // Whoever has no rock falls in, and the rocks behind sink.
    SPLASH: {
      onEnter(room) {
        room.startTimer(MS.splash);
      },
      onTimeout() {
        return { to: 'JUMP' };
      },
      actions: AFTER_JUMP,
    },

    LAUNCH: {
      onEnter(room) {
        room.gameData.order = room.roundData.order;
        room.startTimer(MS.launch);
      },
      onTimeout(room) {
        logRun(room);
        return { to: room.round < room.settings.runs ? 'READY' : 'GAME_END' };
      },
      actions: AFTER_JUMP,
    },

    GAME_END: {
      onEnter(room) {
        room.gameData.winners = leaders(room);
        room.roundData = null;
      },
      actions: IGNORE_TAPS,
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = {
      runs: room.settings.runs, runsWon: g.runsWon, alive: [], out: [], jumps: 0, final: false, replay: false,
      from: null, burp: null, calm: null, slipped: [], result: null, order: null, end: null,
    };
    if (room.phase === 'GAME_END') out.end = { winners: g.winners ?? [], stats: g.stats, closest: g.closest, order: g.order };
    if (!rd?.jump) return out; // nor during the intro
    const j = rd.jump;
    const lastBurp = j.wait?.fakes.at(-1);
    Object.assign(out, {
      alive: rd.alive, out: rd.out, jumps: rd.jumps, result: rd.result, order: rd.order,
      final: room.phase === 'JUMP' && isFinal(rd),
      replay: room.phase === 'JUMP' && rd.empty > 0, // nobody jumped, so once more
      from: j.wait?.from ?? null, // the eruption began: early taps count SETTLE_IN later
      burp: lastBurp && lastBurp.until > Date.now() ? burpView(lastBurp) : null,
      calm: j.calm && { ...j.calm, rocks: Object.fromEntries([...j.rocks].map(([letter, k]) => [letter, { owner: k.owner, jumping: k.owner ? [] : k.claims.map((c) => c.id) }])) },
      slipped: [...j.late.keys()],
    });
    return out;
  },

  privateView(room, id) {
    const rd = room.roundData;
    if (!rd?.jump) return { spectator: false, canBurp: false, late: 0, spots: null };
    const j = rd.jump;
    return {
      spectator: isOut(room, id),
      canBurp: room.phase === 'JUMP' && isOut(room, id) && !isFinal(rd) && canForce(j.wait),
      late: j.late.get(id) ?? 0,
      spots: j.spots[id] ?? null, // letter -> place on the grid (spotsFor)
    };
  },
};

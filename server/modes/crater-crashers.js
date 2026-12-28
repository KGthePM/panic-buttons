// Crater Crashers: a race across the moon, three tracks, most points wins. The phone is the
// wheel. See docs/SPEC-crater-crashers.md, the box at the top wins.
//
// This is the game around it: the grid, the clock, the points and who gets to see what. The
// race itself is crater-race.js, the bots are crater-bots.js, and the numbers and tracks are
// in client/src/crater/.
//
// How it runs, as in round 4 of This UFO Will Blow:
// - One loop, 20 times a second, moves everything and sends it to the TV (crater:live). What
//   happened goes there too (crater:did). Phones get neither.
// - A phone gets crater:me, 10 times a second at most: its own heat and its own warning.
// - room:state only goes out when somebody finishes or the phase changes.
// - Secret: the heat. Only privateView and crater:me have it.
// - The phase timer is a limit nobody sees, until the first one is home: then it's the
//   seconds the others have left. It's also what makes pause and skip work.
import { TRACKS } from '../../client/src/crater/tracks.js';
import { LANES } from '../../client/src/crater/drive.js';
import { firstBuggy, isBuggy } from '../../client/src/crater/buggies.js';
import { INTRO } from '../engine/host.js';
import { botsDrive } from './crater-bots.js';
import { allHome, canSkyCow, changeLane, gas, jump, liveOf, meOf, newRace, order, placeOf, racerOf, skyCow, step, useItem } from './crater-race.js';

export const TICK = 50;
const ME_EVERY = 100; // to the phones
export const MS = {
  grid: 3_000, // 3, 2, 1, go. Also after a pause
  limit: 150_000, // nobody needs this long
  window: 15_000, // for the others, once the first one is home
  results: 8_000,
};
export const POINTS = [10, 6, 4, 3, 2, 1]; // by place, then nothing

const SILENT = { silent: true };
const ignore = () => SILENT; // thumbs are still busy when a phase ends

// ---------- what phones do ----------
// While it stands still nothing counts. A thumb that stays down says so again in a moment.
const drives = (fn) => (room, id, payload) => {
  const rd = room.roundData;
  const r = racerOf(rd.race, id);
  if (r && !room.timer.paused && Date.now() >= rd.goAt) fn(rd.race, r, payload);
  return SILENT;
};
const hold = drives((race, r) => gas(race, r, true));
const ACTIONS = {
  'player:hold': hold,
  'player:still': hold,
  'player:letGo': drives((race, r) => gas(race, r, false)),
  'player:jump': drives((race, r) => jump(race, r)),
  'player:lane': drives((race, r, { by }) => { if (by === 1 || by === -1) changeLane(race, r, by); }),
  'player:use': drives((race, r) => useItem(race, r)),
  'player:skyCow': drives((race, r, { lane }) => { if (Number.isInteger(lane) && lane >= 0 && lane < LANES && canSkyCow(race, r)) skyCow(race, r, lane); }),
};
// In the lobby: which buggy. It stays theirs for as long as they have a seat.
const PICKS = {
  'player:buggy': (room, id, { buggy }) => {
    const p = room.players.get(id);
    if (!isBuggy(buggy) || p.buggy === buggy) return SILENT;
    p.buggy = buggy;
    return {};
  },
};
const IGNORE = Object.fromEntries([...Object.keys(ACTIONS), 'player:buggy'].map((type) => [type, ignore]));

// ---------- the loop ----------
const toTv = (room, event, payload) => { if (room.tvSockets.size) room.io.to([...room.tvSockets]).emit(event, payload); };
function loop(room) {
  room.after(TICK, () => {
    if (room.phase !== 'RACE') return;
    tick(room);
    if (room.phase === 'RACE') loop(room);
  });
}
function tick(room) {
  const rd = room.roundData;
  const { race } = rd;
  const now = Date.now();
  const ms = Math.min(150, Math.max(0, now - Math.max(rd.last, rd.goAt))); // a busy PC makes no jumps
  rd.last = now;
  const were = race.racers.filter((r) => r.time !== null).length;
  if (ms) {
    botsDrive(room, race, rd.minds);
    step(race, ms);
  }
  const home = race.racers.filter((r) => r.time !== null).length;
  if (allHome(race)) { room.setPhase('RESULTS'); return; }
  if (home > were) {
    if (!were) room.startTimer(MS.window, { raw: true });
    room.broadcast();
  }
  toTv(room, 'crater:live', liveOf(race));
  if (now - rd.toldAt < ME_EVERY) return;
  rd.toldAt = now;
  for (const r of race.racers) {
    const me = meOf(race, r);
    const key = JSON.stringify(me);
    if (rd.told.get(r.id) === key) continue;
    rd.told.set(r.id, key);
    room.privateTo(r.id, 'crater:me', me);
  }
}

// ---------- between the tracks ----------
// Whoever has been in it stays in it, also with a phone that's away: they can be back any
// moment. Somebody new starts with the next track.
function toGrid(room) {
  room.round += 1;
  for (const p of room.seats()) if (p.connected) p.pending = false;
  const track = TRACKS[room.round - 1];
  const race = newRace({ track, ids: room.activePlayers().map((p) => p.id), rng: room.rng, tell: (what, more = {}) => toTv(room, 'crater:did', { what, ...more }) });
  room.roundData = {
    race,
    last: 0,
    goAt: 0, // it stands still until then
    minds: new Map(), // the bots'
    told: new Map(), // the last crater:me of everybody
    toldAt: 0,
    results: null, // [{ id, place, time, points }], best first. No time: not at the flag
  };
}
function finishTrack(room) {
  const g = room.gameData;
  const { race } = room.roundData;
  const results = order(race).map((r) => {
    const place = placeOf(race, r);
    return { id: r.id, place, time: r.time === null ? null : Math.round(r.time), points: POINTS[place - 1] ?? 0 };
  });
  room.roundData.results = results;
  g.races.push(results);
  for (const { id, points } of results) room.players.get(id).score += points;
  for (const { id, log } of race.racers) {
    const s = (g.stats[id] ??= { stalls: 0, cows: 0, landed: 0, streak: 0 });
    s.stalls += log.stalls;
    s.cows += log.cows;
    s.landed += log.landed;
    s.streak = Math.max(s.streak, log.streak);
  }
  logTrack(room);
}
// For tuning. Bots have a robot: leave them out.
function logTrack(room) {
  const { race, results } = room.roundData;
  const lines = results.map(({ id, place, time }) => {
    const { log } = racerOf(race, id);
    const used = Object.entries(log.used).map(([item, n]) => `${n} ${item}`).join(' ') || 'no items';
    return `${place}. ${room.players.get(id).name}${room.isBot(id) ? ' 🤖' : ''} ${time === null ? 'not home' : `${(time / 1000).toFixed(1)}s`}, heat ${Math.round(log.heat / (time ?? race.t))}, ${log.stalls} stalls, hit ${log.craters} craters ${log.cows} cows ${log.meteors} meteors (${log.saved} in a bubble), ${log.bumps} bumps, ${log.jumps} jumps, used ${used}: ${log.landed} meteors and ${log.trapped} cows hit somebody`;
  });
  console.log(`⏱ Crater Crashers ${room.roomCode} ${race.track.name}: ${lines.join('; ')}`);
}

// ---------- who wins ----------
// Most points, then the better place on the last track. [[ids], [ids], ...], best first.
function ranking(room) {
  const last = new Map(room.gameData.races.at(-1)?.map((r) => [r.id, r.place]));
  const compare = (a, b) => b.score - a.score || (last.get(a.id) ?? 99) - (last.get(b.id) ?? 99);
  const groups = [];
  for (const p of room.activePlayers().sort(compare)) {
    if (groups.length && !compare(groups.at(-1)[0], p)) groups.at(-1).push(p);
    else groups.push([p]);
  }
  return groups.map((group) => group.map((p) => p.id));
}
const AWARDS = ['stalls', 'cows', 'landed', 'streak'];
function awardsOf({ stats }) {
  return AWARDS.flatMap((award) => {
    const n = Math.max(0, ...Object.values(stats).map((s) => s[award]));
    return n ? [{ award, n, ids: Object.keys(stats).filter((id) => stats[id][award] === n) }] : [];
  });
}

export const craterCrashersMode = {
  id: 'crater-crashers',
  name: 'Crater Crashers',
  music: 'sunburn', // Sunny Burns rented this moon
  minPlayers: 3,
  maxPlayers: 10,
  settings: [],
  hostWaits: ['INTRO', 'RESULTS'], // the Nueve gets to finish, but the race waits for nobody

  newGame() {
    return {
      races: [], // the results of every track
      stats: {}, // id -> { stalls, cows, landed, streak }
      bots: {},
      winners: null,
    };
  },

  firstPhase: 'GRID',

  // For Total Panic. Null if it was over before one track was.
  places: (room) => (room.gameData.races.length ? ranking(room) : null),

  // Left for good. A phone that dropped keeps its buggy: it rolls to a stop and waits.
  onPlayerKicked(room, id) {
    const g = room.gameData;
    if (room.phase === 'INTRO') { // nobody on the grid yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    const { race, results } = room.roundData;
    race.racers = race.racers.filter((r) => r.id !== id);
    race.meteors = race.meteors.filter((m) => m.on !== id);
    for (const thing of [...race.meteors, ...race.cows]) if (thing.by === id) thing.by = null;
    if (results) room.roundData.results = results.filter((r) => r.id !== id);
    g.races = g.races.map((list) => list.filter((r) => r.id !== id));
    delete g.stats[id];
    if (room.activePlayers().length < 2) room.setPhase('GAME_END');
  },

  phases: {
    LOBBY: { actions: PICKS },
    COUNTDOWN: { actions: PICKS },
    INTRO: { ...INTRO, actions: IGNORE },

    GRID: {
      onEnter(room) {
        toGrid(room);
        room.startTimer(MS.grid, { raw: true });
      },
      onTimeout: () => ({ to: 'RACE' }),
      actions: IGNORE,
    },

    RACE: {
      onEnter(room) {
        room.roundData.goAt = room.roundData.last = Date.now();
        room.startTimer(MS.limit, { raw: true, hidden: true });
        loop(room);
      },
      // The time is up, or the host's Skip: the rest is placed by how far they are.
      onTimeout: () => ({ to: 'RESULTS' }),
      // 3, 2, 1 again, and that's not off anybody's time.
      onResume(room) {
        const rd = room.roundData;
        for (const r of rd.race.racers) r.gas = false;
        rd.last = Date.now();
        rd.goAt = rd.last + MS.grid;
        room.startTimer(room.timer.endsAt - rd.last + MS.grid, { raw: true, hidden: room.timer.hidden });
        loop(room);
      },
      actions: { ...IGNORE, ...ACTIONS },
    },

    RESULTS: {
      onEnter(room) {
        finishTrack(room);
        room.startTimer(MS.results);
      },
      onTimeout: (room) => ({ to: room.round < TRACKS.length ? 'GRID' : 'GAME_END' }),
      actions: IGNORE,
    },

    GAME_END: {
      onEnter(room) {
        const g = room.gameData;
        g.winners = g.races.length ? ranking(room)[0] ?? [] : [];
        room.roundData = null;
      },
      actions: IGNORE,
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { track: null, tracks: TRACKS.length, goAt: null, home: [], results: null, races: g.races ?? [], live: null, end: null };
    out.buggies = Object.fromEntries(room.seats().map((p) => [p.id, p.buggy ?? firstBuggy(p.color, room.roomCode)]));
    if (room.phase === 'GAME_END') out.end = { winners: g.winners ?? [], order: g.races.length ? ranking(room) : [], stats: g.stats, awards: awardsOf(g) };
    if (!rd?.race) return out; // the intro and the end
    return Object.assign(out, {
      track: rd.race.track.id,
      goAt: room.phase === 'RACE' ? rd.goAt : room.phase === 'GRID' ? room.timer.endsAt : null, // 3, 2, 1
      home: order(rd.race).filter((r) => r.time !== null).map((r) => ({ id: r.id, place: placeOf(rd.race, r), time: Math.round(r.time) })),
      results: rd.results,
      live: liveOf(rd.race), // for a TV that was just opened, and the grid
    });
  },

  privateView(room, id) {
    const rd = room.roundData;
    const r = rd && ['GRID', 'RACE'].includes(room.phase) ? racerOf(rd.race, id) : null;
    return { me: r ? meOf(rd.race, r) : null };
  },
};

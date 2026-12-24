// Last Rocket Out simulator: how long is a run, and who falls in? Drives the
// real Room + mode on a virtual clock, with made-up people on made-up wifi.
//
//   node scripts/sim-last-rocket-out.mjs [games=200] [gentle]
//
// How quick people are is a GUESS from the first game night (262 to 462 ms, taps
// up to 0.32 s late), to be replaced after a playtest: the server logs the real
// numbers after every run (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { lastRocketOutMode } from '../server/modes/last-rocket-out.js';

const GAMES = Number(process.argv[2]) || 200;
const gentle = process.argv.includes('gentle');
const STEP = 10;
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
const rand = (a, b) => a + (b - a) * Math.random();

function play(kind, count, seed, seen) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit }) };
  const room = new Room({ io, modes: { 'last-rocket-out': lastRocketOutMode }, roomCode: 'SIM', seed });
  room.pickMode('last-rocket-out');
  room.applySettings({ gentle });
  const people = new Map();
  for (let i = 0; i < count; i++) {
    // `people` play here in the script, `bots` are the game's own.
    const bot = kind === 'bots' || (kind === 'one person' && i > 0);
    const { id } = room.newSeat(`P${i}`, { bot });
    if (!bot) people.set(id, { mid: rand(262, 462), wire: rand(20, 200) });
  }
  const later = (at, fn) => setTimeout(fn, Math.max(0, at - Date.now()));
  // Choose a rock 120 ms before touching it, like the bots.
  function tapAt(id, t) {
    const { calm, late } = room.roundData.jump;
    const p = people.get(id);
    later(calm.at + t - 120, () => {
      const j = room.roundData?.jump;
      if (j?.calm !== calm) return;
      const free = [...j.rocks].filter(([, k]) => !k.claims.length).map(([l]) => l);
      if (!free.length) return;
      const rock = free[Math.floor(Math.random() * free.length)];
      const r = t - (late.get(id) ?? 0);
      later(calm.at + t + p.wire + rand(0, 120), () => room.act(id, 'player:jump', { n: calm.n, rock, r }));
    });
  }
  const react = (id) => Math.max(220, people.get(id).mid + rand(-60, 60));
  function emit(event, e) {
    const alive = room.roundData?.alive ?? [];
    if (event === 'lava:burp') {
      seen.burps += 1;
      for (const id of alive) if (people.has(id) && Math.random() < 0.15) later(e.at + react(id), () => room.act(id, 'player:early', { at: Date.now() }));
    }
    if (event === 'lava:calm') {
      seen.calms += 1;
      // Goes calm after this returns, when everyone's slip is known.
      setTimeout(() => { for (const id of alive) if (people.has(id)) tapAt(id, (room.roundData.jump.late.get(id) ?? 0) + react(id)); }, 0);
    }
    if (event === 'lava:land') for (const id of e.bounced) if (people.has(id)) tapAt(id, Date.now() - room.roundData.jump.calm.at + react(id));
  }

  room.startGame();
  const began = Date.now();
  let phase = room.phase;
  let since = began;
  let late = new Set();
  let calmAt = null;
  let left = 0;
  while (room.phase !== 'GAME_END') {
    if (room.phase === 'JUMP') { const j = room.roundData.jump; late = new Set(j.late.keys()); calmAt = j.calm?.at ?? null; left = room.roundData.alive.length; }
    mock.timers.tick(STEP);
    if (room.phase === phase) continue;
    const { result, order } = room.roundData ?? {};
    if (phase === 'JUMP' && result) {
      seen.jumps.push(Date.now() - calmAt);
      for (const id of [...result.landed, ...result.fallen]) {
        const key = late.has(id) ? 'slip' : 'clean';
        const row = ((seen.fell[left] ??= {})[key] ??= [0, 0]);
        row[0] += result.fallen.includes(id) ? 1 : 0;
        row[1] += 1;
      }
    }
    if (room.phase === 'LAUNCH') { seen.runs.push(Date.now() - since); seen.first += order[0].id === 'p1' ? 1 : 0; seen.launches += 1; }
    if (room.phase === 'READY') since = Date.now();
    phase = room.phase;
  }
  seen.games.push(Date.now() - began);
  room.destroy();
}

const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const pct = (row) => (row ? `${Math.round((100 * row[0]) / row[1])}%` : '-');
const row = (cells) => log(cells.map((s) => String(s).padEnd(15)).join(''));
row(['who', 'players', 'run (s)', 'game (min)', 'jump (s)', 'burps', 'first player', 'falls in, first jump: clean / after a slip']);
for (const kind of ['people', 'bots', 'one person']) for (const n of [3, 6, 10]) {
  const seen = { runs: [], games: [], jumps: [], burps: 0, calms: 0, fell: {}, first: 0, launches: 0 };
  for (let i = 0; i < GAMES; i++) play(kind, n, i + 1, seen);
  row([kind, n, (avg(seen.runs) / 1000).toFixed(0), (avg(seen.games) / 60_000).toFixed(1), (avg(seen.jumps) / 1000).toFixed(2),
    pct([seen.burps, seen.burps + seen.calms]), pct([seen.first, seen.launches]), `${pct(seen.fell[n].clean)} / ${pct(seen.fell[n].slip)}`]);
}
process.exit(0);

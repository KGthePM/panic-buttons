// High Moon simulator: how long is a bounty, who wins, and what happens to the
// shots? Drives the real Room + mode on a virtual clock, with made-up people on
// made-up wifi.
//
//   node scripts/sim-high-moon.mjs [games=200] [gentle]
//
// How quick people are is a GUESS from the first game night (262 to 462 ms, taps
// up to 0.32 s late), to be replaced after a playtest: the server logs the real
// numbers after every bounty (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { highMoonMode } from '../server/modes/high-moon.js';

const GAMES = Number(process.argv[2]) || 200;
const gentle = process.argv.includes('gentle');
const STEP = 10;
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
const rand = (a, b) => a + (b - a) * Math.random();

function play(kind, count, seed, seen) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit }) };
  const room = new Room({ io, modes: { 'high-moon': highMoonMode }, roomCode: 'SIM', seed });
  room.pickMode('high-moon');
  room.applySettings({ gentle });
  const people = new Map();
  for (let i = 0; i < count; i++) {
    // `people` play here in the script, `bots` are the game's own.
    const bot = kind === 'bots' || (kind === 'one person' && i > 0);
    const { id } = room.newSeat(`P${i}`, { bot });
    if (!bot) people.set(id, { mid: rand(262, 462), wire: rand(20, 200) });
  }
  const later = (at, fn) => setTimeout(fn, Math.max(0, at - Date.now()));
  const react = (id) => Math.max(220, people.get(id).mid + rand(-60, 60));
  function aim(id) {
    const { alive, shields } = { ...room.publicSnapshot(), ...room.privateSnapshot(id) };
    // The first player of `hider` always shields as soon as they can.
    if (shields && (kind === 'hider' && id === 'p1' ? true : Math.random() < 0.2)) return 'shield';
    const others = alive.filter((q) => q !== id);
    return others[Math.floor(Math.random() * others.length)];
  }
  function emit(event, e) {
    if (event !== 'moon:fake' && event !== 'moon:bell') return;
    // After this returns, when the draw knows about it too.
    setTimeout(() => {
      for (const id of room.publicSnapshot().alive.filter((q) => people.has(q))) {
        if (event === 'moon:fake') {
          if (Math.random() < 0.1) later(e.at + react(id), () => room.act(id, 'player:early', { at: Date.now() }));
          continue;
        }
        const r = react(id);
        const target = aim(id);
        later(e.at + r + people.get(id).wire + rand(0, 120), () => room.act(id, 'player:draw', { n: e.n, target, r }));
      }
    }, 0);
  }

  room.startGame();
  const began = Date.now();
  let phase = room.phase;
  let since = began;
  while (room.phase !== 'GAME_END') {
    mock.timers.tick(STEP);
    if (room.phase === phase) continue;
    phase = room.phase;
    const rd = room.roundData;
    if (phase === 'READY') since = Date.now();
    if (phase === 'REPLAY') {
      seen.draws += 1;
      for (const s of rd.result.steps) seen.whats[s.what] = (seen.whats[s.what] ?? 0) + 1;
      seen.sheriff += rd.result.sheriff.length;
      seen.replays.push(rd.result.ms);
      seen.sundowns += rd.result.sundown ? 1 : 0;
      seen.duels += rd.result.duel ? 1 : 0;
    }
    if (phase === 'RIDE') {
      seen.bounties.push(Date.now() - since);
      const winners = rd.order.filter((o) => o.place === 1);
      if (winners.some((o) => o.id === 'p1')) seen.first += 1 / winners.length;
      seen.shared += winners.length > 1 ? 1 : 0;
    }
  }
  if (room.gameData.winners.includes('p1')) seen.firstGame += 1 / room.gameData.winners.length;
  seen.games.push(Date.now() - began);
  room.destroy();
}

const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const pct = (n, of) => `${Math.round((100 * n) / of)}%`;
const row = (cells) => log(cells.map((s) => String(s).padEnd(14)).join(''));
row(['who', 'players', 'bounty (s)', 'game (min)', 'draws', 'replay (s)', 'sundown', 'shared', 'p1: bounty', 'p1: game', 'what became of the taps']);
for (const kind of ['people', 'hider', 'bots', 'one person']) for (const n of [3, 6, 10]) {
  const seen = { bounties: [], games: [], replays: [], draws: 0, duels: 0, whats: {}, sheriff: 0, sundowns: 0, shared: 0, first: 0, firstGame: 0 };
  for (let i = 0; i < GAMES; i++) play(kind, n, i + 1, seen);
  const b = seen.bounties.length;
  const taps = Object.values(seen.whats).reduce((x, y) => x + y, 0) + seen.sheriff;
  row([kind, n, (avg(seen.bounties) / 1000).toFixed(0), (avg(seen.games) / 60_000).toFixed(1), (seen.draws / b).toFixed(1), (avg(seen.replays) / 1000).toFixed(1),
    pct(seen.sundowns, b), pct(seen.shared, b), pct(seen.first, b), pct(seen.firstGame, GAMES),
    [...Object.entries({ ...seen.whats, sheriff: seen.sheriff })].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${pct(v, taps)}`).join(', ')]);
}
process.exit(0);

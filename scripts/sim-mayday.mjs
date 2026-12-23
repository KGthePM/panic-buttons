// Mayday balance simulator: how often is a crew rescued? Drives the real Room +
// mode on a virtual clock, with the mode's own bots as the crew.
//
//   node scripts/sim-mayday.mjs [games=100] [difficulty: calm | rough | hurricane]
//
// How good people are is a GUESS, to be replaced after a playtest: the server
// logs the real numbers after every storm (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { maydayMode, botSkill, TICK } from '../server/modes/mayday.js';

const GAMES = Number(process.argv[2] ?? 100);
const only = process.argv[3];
const CREWS = {
  sharp: { t: 0.8, miss: 0.06, typo: 0.05, pump: 0.85 },
  average: { t: 1, miss: 0.15, typo: 0.12, pump: 0.65 },
  rowdy: { t: 1.3, miss: 0.3, typo: 0.22, pump: 0.45 },
};
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });

function play(count, difficulty, seed) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: { mayday: maydayMode }, roomCode: 'SIM', seed });
  room.pickMode('mayday');
  room.applySettings({ difficulty });
  for (let i = 0; i < count; i++) room.newSeat(`P${i}`, { bot: true, ready: true });
  room.startGame();
  const began = Date.now();
  const after = [];
  let peak = 0;
  for (let phase = room.phase; room.phase !== 'GAME_END'; phase = room.phase) {
    const before = room.gameData.water;
    mock.timers.tick(TICK);
    peak = Math.max(peak, room.gameData.water);
    if (phase === 'STORM' && room.phase !== 'STORM') after.push(room.phase === 'CALM' ? before : room.gameData.water);
  }
  const { outcome, stars } = room.gameData;
  room.destroy();
  return { outcome, stars, after, peak, s: (Date.now() - began) / 1000 };
}

const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const pct = (list, fn) => `${Math.round(100 * avg(list.map((g) => (fn(g) ? 1 : 0))))}%`;
const row = (cells) => log(cells.map((s) => String(s).padEnd(11)).join(''));
row(['difficulty', 'crew', 'players', 'rescued', '3 stars', '2 stars', 'peak', 'water after storms 1 / 2 / 3']);
for (const difficulty of only ? [only] : ['rough', 'calm', 'hurricane']) for (const [crew, skill] of Object.entries(CREWS)) for (const n of [3, 4, 5, 6, 7, 8]) {
  Object.assign(botSkill, skill);
  const games = Array.from({ length: GAMES }, (_, i) => play(n, difficulty, i + 1));
  row([difficulty, crew, n, pct(games, (g) => g.outcome === 'rescued'), pct(games, (g) => g.stars === 3), pct(games, (g) => g.stars === 2),
    avg(games.map((g) => g.peak)).toFixed(0), [0, 1, 2].map((i) => avg(games.map((g) => g.after[i]).filter((w) => w !== undefined)).toFixed(0)).join(' / ')]);
}
process.exit(0);

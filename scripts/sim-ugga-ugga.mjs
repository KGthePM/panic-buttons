// Ugga Ugga balance simulator: how often does a tribe get home, and how long does
// anybody wait for something to do? Drives the real Room + mode on a virtual clock,
// with the mode's own bots as the tribe.
//
//   node scripts/sim-ugga-ugga.mjs [games=100] [difficulty: stroll | chase | stampede]
//
// How good people are is a GUESS, to be replaced after a playtest: the server
// logs the real numbers after every leg (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { uggaUggaMode, botSkill, TICK } from '../server/modes/ugga-ugga.js';

const GAMES = Number(process.argv[2] ?? 100);
const only = process.argv[3];
const TRIBES = {
  sharp: { t: 0.8, deaf: 0.08, slip: 0.04, count: 0.12, aim: 0.7 },
  average: { t: 1, deaf: 0.15, slip: 0.08, count: 0.25, aim: 0.5 },
  rowdy: { t: 1.3, deaf: 0.25, slip: 0.14, count: 0.4, aim: 0.3 },
};
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });

function play(count, difficulty, seed) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: { 'ugga-ugga': uggaUggaMode }, roomCode: 'SIM', seed });
  room.dev = true;
  room.pickMode('ugga-ugga');
  room.applySettings({ difficulty });
  for (let i = 0; i < count; i++) room.newSeat(`P${i}`, { bot: true, ready: true });
  room.startGame();
  const began = Date.now();
  const waits = [];
  const stuck = [];
  const kinds = { plain: [0, 0], creature: [0, 0], growl: [0, 0] };
  const thrown = [0, 0, 0]; // rocks in, rocks off its nose, meat
  let leg = null;
  while (room.phase !== 'GAME_END') {
    if (room.phase === 'LEG') leg = room.roundData;
    mock.timers.tick(TICK);
    if (leg && room.phase !== 'LEG') {
      waits.push(leg.log.wait / 1000); stuck.push(leg.log.stuck / 1000);
      for (const k of Object.keys(kinds)) leg.log.kinds[k].forEach((v, i) => { kinds[k][i] += v; });
      [...leg.log.rocks, leg.log.meat].forEach((v, i) => { thrown[i] += v; });
      leg = null;
    }
  }
  const { outcome, stars, grabbed, missing } = room.gameData;
  const legs = waits.length;
  room.destroy();
  return { outcome, stars, grabs: grabbed.length, missing: missing.length, kinds, thrown, waits, stuck: stuck.reduce((a, b) => a + b, 0), legs, s: (Date.now() - began) / 1000 };
}

const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const pct = (list, fn) => `${Math.round(100 * avg(list.map((g) => (fn(g) ? 1 : 0))))}%`;
const all = (games, kind, i) => games.reduce((sum, g) => sum + g.kinds[kind][i], 0);
const KINDS = ['plain', 'creature', 'growl'];
const share = (games, kind) => `${Math.round((100 * all(games, kind, 0)) / KINDS.reduce((sum, k) => sum + all(games, k, 0), 0))}%`;
const missedOf = (games) => KINDS.map((k) => Math.round((100 * all(games, k, 1)) / Math.max(1, all(games, k, 0)))).join('/');
const row = (cells) => log(cells.map((s) => String(s).padEnd(12)).join(''));
log('"longest wait": the longest anybody had nothing to do in a leg, on average. "worst": in all games. "missed": % of plain dangers, creatures and growls. "in/off/meat": rocks that freed somebody, rocks off its nose, and meat, per game.');
row(['difficulty', 'tribe', 'players', 'home', 'everybody', 'extinct in', 'grabbed', 'boulders s', 'minutes', 'creature', 'growl', 'missed', 'in/off/meat', 'worst', 'longest wait day / dusk / night']);
for (const difficulty of only ? [only] : ['chase', 'stroll', 'stampede']) for (const [tribe, skill] of Object.entries(TRIBES)) for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  Object.assign(botSkill, skill);
  const games = Array.from({ length: GAMES }, (_, i) => play(n, difficulty, i + 1));
  const lost = games.filter((g) => g.outcome === 'extinct');
  row([difficulty, tribe, n, pct(games, (g) => g.outcome === 'home'), pct(games, (g) => g.stars === 3),
    [1, 2, 3].map((leg) => lost.filter((g) => g.legs === leg).length).join('/'),
    avg(games.map((g) => g.grabs)).toFixed(1), avg(games.map((g) => g.stuck)).toFixed(0), (avg(games.map((g) => g.s)) / 60).toFixed(1),
    share(games, 'creature'), share(games, 'growl'), missedOf(games), [0, 1, 2].map((i) => avg(games.map((g) => g.thrown[i])).toFixed(1)).join('/'),
    Math.max(...games.flatMap((g) => g.waits)).toFixed(0),
    [0, 1, 2].map((i) => avg(games.map((g) => g.waits[i]).filter((w) => w !== undefined)).toFixed(1)).join(' / ')]);
}
process.exit(0);

// This UFO Will Blow balance simulator: how often does a crew get home, with how many
// stars, and in which round do the others blow up? Drives the real Room + mode on a
// virtual clock, with the mode's own bots as the crew.
//
//   node scripts/sim-ufo.mjs [games=100] [difficulty: cadet | captain | commander]
//
// How good people are is a GUESS, to be replaced after a playtest: the server logs the
// real numbers after every round (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { botSkill, ufoMode } from '../server/modes/ufo.js';
import { handSkill } from '../server/modes/ufo-hands.js';
import { startSkill } from '../server/modes/ufo-start.js';
import { flySkill } from '../server/modes/ufo-fly.js';

const GAMES = Number(process.argv[2] ?? 100);
const only = process.argv[3];
// t: slower above 1. The rest is explained next to each round's bots.
const CREWS = {
  sharp: { line: { t: 0.9, slip: 0.03, burn: 0.03 }, hands: { t: 0.9, slip: 0.01 }, start: { t: 0.9, wrong: 0.07 }, fly: { t: 0.9, aim: 35, shoot: 0.7, press: 120, early: 0.01 } },
  average: { line: { t: 1.4, slip: 0.1, burn: 0.12 }, hands: { t: 1.7, slip: 0.04 }, start: { t: 1.3, wrong: 0.16 }, fly: { t: 1.3, aim: 75, shoot: 0.5, press: 190, early: 0.03 } },
  rowdy: { line: { t: 1.8, slip: 0.18, burn: 0.2 }, hands: { t: 2.3, slip: 0.08 }, start: { t: 1.6, wrong: 0.25 }, fly: { t: 1.7, aim: 110, shoot: 0.35, press: 240, early: 0.06 } },
};
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });

function play(count, difficulty, seed) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: { ufo: ufoMode }, roomCode: 'SIM', seed });
  room.dev = true;
  room.pickMode('ufo');
  room.applySettings({ difficulty });
  for (let i = 0; i < count; i++) room.newSeat(`P${i}`, { bot: true, ready: true });
  room.startGame();
  const began = Date.now();
  const left = [];
  let fly = null;
  let phase = null;
  while (room.phase !== 'GAME_END') {
    if (room.phase === 'FLY') fly = room.roundData;
    if (room.phase === 'OVER' && phase !== 'OVER') left.push(room.gameData.clock / 1000);
    phase = room.phase;
    mock.timers.tick(50);
  }
  const { outcome, stars, landed } = room.gameData;
  const res = { outcome, stars, landed, round: room.round, left, fly: fly?.log ?? null, s: (Date.now() - began) / 1000 };
  room.destroy();
  return res;
}

const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const pct = (list, fn) => `${Math.round(100 * avg(list.map((g) => (fn(g) ? 1 : 0))))}%`;
const row = (cells) => log(cells.map((s) => String(s).padEnd(12)).join(''));
log('"left": seconds on the clock after each round. "boom in": how many blew up in round 1, 2, 3 and 4. The rest is per flight.');
row(['difficulty', 'crew', 'players', 'home', '3/2/1 stars', 'boom in', 'minutes', 'crashes', 'glow hits', 'holes shut', 'leaks', 'sideways', 'left after rounds 1 to 4']);
for (const difficulty of only ? [only] : ['captain', 'cadet', 'commander']) for (const [crew, skill] of Object.entries(CREWS)) for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  Object.assign(botSkill, skill.line);
  Object.assign(handSkill, skill.hands);
  Object.assign(startSkill, skill.start);
  Object.assign(flySkill, skill.fly);
  const games = Array.from({ length: GAMES }, (_, i) => play(n, difficulty, i + 1));
  const flown = games.filter((g) => g.fly);
  const lost = games.filter((g) => g.outcome === 'boom');
  const per = (key) => avg(flown.map((g) => g.fly[key])).toFixed(1);
  row([difficulty, crew, n, pct(games, (g) => g.outcome === 'home'), [3, 2, 1].map((s) => games.filter((g) => g.stars === s).length).join('/'),
    [1, 2, 3, 4].map((r) => lost.filter((g) => g.round === r).length).join('/'), (avg(games.map((g) => g.s)) / 60).toFixed(1),
    per('crash'), per('glow'), per('shut'), per('leaks'), pct(flown, (g) => g.landed === 'sideways'),
    [0, 1, 2, 3].map((r) => avg(games.map((g) => g.left[r]).filter((x) => x !== undefined)).toFixed(0)).join(' / ')]);
}
process.exit(0);

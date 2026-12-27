// Space Customs simulator: does smuggling pay, does searching pay, and how long is
// a game? Drives the real Room + mode on a virtual clock, with made-up people.
//
//   node scripts/sim-space-customs.mjs [games=300]
//
// The smugglers are the game's own bots. The inspectors play here, because people
// also read faces, which a bot in the game must never seem to do: READS says how
// much a face gives away. Everything about people is a GUESS until somebody has
// played: the server logs the real numbers after every round (lines with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { chanceOf, spaceCustomsMode } from '../server/modes/space-customs.js';
import { itemOf } from '../client/src/customs/items.js';

const GAMES = Number(process.argv[2]) || 300;
const RISKS = ['careful', 'normal', 'bold'];
// How sure they have to be. Searches left over make everybody but `never` less picky.
const STYLES = { lot: 0.2, normal: 0.36, little: 0.55, never: null };
const READS = { 'clues only': 0, 'reads faces a bit': 0.06, 'reads them well': 0.12 };
const PACKS = [10_000, 28_000]; // people take their time
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
const rand = (a, b) => a + (b - a) * Math.random();
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// risks and styles: who plays, picked at random for every seat.
function play({ n, seed, risks = RISKS, styles = ['normal'], read = 0.06, seen }) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: { 'space-customs': spaceCustomsMode }, roomCode: 'SIM', seed });
  room.pickMode('space-customs');
  const people = new Map();
  for (let i = 0; i < n; i++) people.set(room.newSeat(`P${i}`, { bot: true }).id, { risk: pick(risks), style: pick(styles) });
  room.startGame();
  for (const [id, { risk }] of people) room.gameData.bots[id] = { risk, eager: null, packs: PACKS };

  let decided = null;
  function inspect() {
    const rd = room.roundData;
    const crate = rd.gate;
    if (!crate || crate === decided) return;
    decided = crate;
    if (rd.searches < 1) seen.idle += 1; // nothing left to decide
    for (const id of rd.inspectors) {
      const need = STYLES[people.get(id).style];
      if (need === null || rd.searches < 1 || crate.search) continue;
      if (crate.kg > 70 || (rd.line.length < 3 && Math.random() < 0.5)) room.act(id, 'player:xray', { n: crate.n });
      const truth = itemOf(crate.item).legal ? -1 : 1;
      const sure = chanceOf(crate.kg, rd.xray?.n === crate.n ? rd.xray.shape : null) + truth * read + rand(-0.2, 0.2);
      const spare = rd.searches / (rd.line.length + 1) - 1 / 3;
      if (sure > need - 0.35 * spare) room.act(id, 'player:search', { n: crate.n });
    }
  }
  const began = Date.now();
  let phase = room.phase;
  while (room.phase !== 'GAME_END') {
    mock.timers.tick(100);
    if (room.phase === 'BELT') inspect();
    if (room.phase === phase) continue;
    phase = room.phase;
    if (phase !== 'REVEAL') continue;
    const rd = room.roundData;
    seen.crates += rd.past.length;
    for (const id of rd.inspectors) {
      const s = (seen.style[people.get(id).style] ??= { n: 0, coins: 0, right: 0, wrong: 0 });
      s.n += 1;
      s.coins += rd.coins[id] ?? 0;
      (rd.inspectors.length > 1 ? seen.pair : seen.alone).push(rd.coins[id] ?? 0);
      for (const c of rd.past.filter((q) => q.search?.by === id)) s[c.fate === 'caught' ? 'right' : 'wrong'] += 1;
    }
    for (const l of rd.lines) {
      const s = (seen.risk[people.get(l.id).risk] ??= { n: 0, coins: 0, seats: 0, wins: 0 });
      s.n += 1;
      s.coins += l.coins;
    }
  }
  const { winners } = room.gameData;
  for (const [id, { risk }] of people) {
    seen.risk[risk].seats += 1;
    if (winners.includes(id)) seen.risk[risk].wins += n / winners.length; // 1 a seat is fair
  }
  seen.mins.push((Date.now() - began) / 60_000);
  seen.top.push(Math.max(...room.seats().map((p) => p.score)));
  room.destroy();
}
const run = (options) => {
  const seen = { mins: [], top: [], crates: 0, idle: 0, pair: [], alone: [], style: {}, risk: {} };
  for (let i = 0; i < GAMES; i++) play({ ...options, seed: i + 1, seen });
  return seen;
};
const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const row = (cells) => log(cells.map((s) => String(s).padEnd(19)).join(''));

log('\nHow long, and the winner\'s coins');
row(['players', 'minutes', 'shortest-longest', 'winner has', 'crates with no searches left']);
for (let n = 3; n <= 10; n++) {
  const s = run({ n });
  row([n, avg(s.mins).toFixed(1), `${Math.min(...s.mins).toFixed(1)}-${Math.max(...s.mins).toFixed(1)}`, avg(s.top).toFixed(0), `${Math.round((100 * s.idle) / s.crates)}%`]);
}

log('\nInspectors: coins in their round');
row(['players', 'who', ...Object.keys(STYLES)]);
for (const n of [3, 6, 10]) for (const [who, read] of Object.entries(READS)) {
  const s = run({ n, read, styles: Object.keys(STYLES) });
  row([n, who, ...Object.keys(STYLES).map((k) => { const x = s.style[k]; return `${(x.coins / x.n).toFixed(1)} (${(x.right / x.n).toFixed(1)}+ ${(x.wrong / x.n).toFixed(1)}-)`; })]);
}

log('\nAn odd number: each of a pair, and whoever is alone in the last round');
for (const n of [7, 9]) { const s = run({ n }); row([n, avg(s.pair).toFixed(1), avg(s.alone).toFixed(1)]); }

log('\nSmugglers: coins a round, and how often they win (1.0 is their fair share)');
row(['players', 'the inspectors', ...RISKS]);
for (const n of [3, 4, 6, 8, 10]) for (const style of ['lot', 'normal', 'little', 'never']) {
  const s = run({ n, styles: [style] });
  row([n, `search: ${style}`, ...RISKS.map((k) => { const x = s.risk[k]; return `${(x.coins / x.n).toFixed(1)}, wins ${(x.wins / x.seats).toFixed(2)}`; })]);
}
process.exit(0);

// Sewer Slap simulator: how busy is a phone, do hot lids decide the game, and
// does the King fall? Drives the real Room + mode on a virtual clock, with
// made-up people of different skill.
//
//   node scripts/sim-sewer-slap.mjs [games=40]
//
// How quick people are is a GUESS: the server logs the real numbers after every
// round (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { sewerSlapMode, GATOR_SLAPS, STREAK_BONUS } from '../server/modes/sewer-slap.js';

const GAMES = Number(process.argv[2]) || 40;
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
const rand = (a, b) => a + (b - a) * Math.random();

function play(difficulty, count, seed, sum) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit }) };
  const room = new Room({ io, modes: { 'sewer-slap': sewerSlapMode }, roomCode: 'SIM', seed });
  room.pickMode('sewer-slap');
  room.applySettings({ difficulty });
  // From the best player to the worst.
  const people = new Map(Array.from({ length: count }, (_, i) => [room.newSeat(`P${i}`).id, { mid: 350 + (130 * i) / (count - 1), fooled: 0.08 + (0.14 * i) / (count - 1) }]));
  const ids = [...people.keys()];
  function emit(event, e) {
    if (event === 'sewer:pop') {
      sum.pops += 1;
      const me = people.get(e.id);
      const r = Math.max(230, me.mid + rand(-110, 130));
      const send = (at) => setTimeout(() => room.act(e.id, 'player:slap', { n: e.n, r: at }), Math.max(0, e.at + at + 30 - Date.now()));
      if (['cop', 'fake'].includes(e.kind)) { if (Math.random() < me.fooled) send(r); }
      else if (e.rumble && Math.random() < 0.02) send(-100);
      else if (Math.random() < 0.95) for (let i = 0; i < (e.kind === 'gator' ? GATOR_SLAPS : 1); i++) send(r + i * rand(170, 260));
    }
    if (event === 'sewer:hit') {
      sum.hits += 1;
      if (e.bonus) sum.bonus[ids.indexOf(e.by)] += STREAK_BONUS;
      if (e.king && !e.king.health && !sum.down) sum.down = room.timer.endsAt - Date.now();
    }
    if (event === 'sewer:gone' && e.why === 'escaped') sum.escaped += 1;
  }
  sum.down = null;
  room.startGame();
  for (const id of ids) room.act(id, 'player:ringTap');
  while (room.phase !== 'GAME_END') mock.timers.tick(20);
  const scores = ids.map((id) => room.players.get(id).score);
  scores.forEach((s, i) => { sum.score[i] += s; });
  const { winners } = room.publicSnapshot().end;
  for (const id of winners) sum.wins[ids.indexOf(id)] += 1 / winners.length;
  if (sum.down) { sum.kos += 1; sum.left += sum.down; }
  room.destroy();
}

for (const difficulty of ['normal', 'hard', 'extra']) for (const n of [3, 5, 8]) {
  const zero = () => Array(n).fill(0);
  const sum = { pops: 0, hits: 0, escaped: 0, bonus: zero(), score: zero(), wins: zero(), kos: 0, left: 0 };
  for (let g = 0; g < GAMES; g++) play(difficulty, n, g + 1, sum);
  const each = (list) => list.map((x) => Math.round(x / GAMES)).join(' ');
  log(`${difficulty}, ${n} players: one pop per phone every ${((140 * n * GAMES) / sum.pops).toFixed(1)} s, ${Math.round((100 * sum.hits) / sum.pops)}% hit`);
  log(`  best to worst: points ${each(sum.score)}, of which streaks ${each(sum.bonus)}, wins ${sum.wins.map((w) => `${Math.round((100 * w) / GAMES)}%`).join(' ')}`);
  log(`  King out in ${Math.round((100 * sum.kos) / GAMES)}%, with ${(sum.left / Math.max(1, sum.kos) / 1000).toFixed(1)} s left`);
}
process.exit(0);

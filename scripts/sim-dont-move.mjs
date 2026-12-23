// Don't Move timing simulator: how long are rounds, and how often is anyone
// caught? Drives the real Room + mode on a virtual clock.
//
//   node scripts/sim-dont-move.mjs [games=100] [nowhistle] [noitems]
//
// nowhistle: nobody whistles in the races, to see what it changes.
//
// How fast people let go is a GUESS, to be replaced after a playtest: the
// server logs the real numbers after every round (lines starting with ⏱).
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { dontMoveMode, BEAT } from '../server/modes/dont-move.js';

const WHISTLES = !process.argv.includes('nowhistle');
const ITEMS = !process.argv.includes('noitems');
const used = { tire: 0, mirror: 0, rocket: 0 };
const GAMES = Number(process.argv[2] ?? 100);
// ms from the red flash to letting go: middle, spread. dozy: how often they
// weren't watching and need 500 ms more. fooled: lets go on a fake.
const PEOPLE = {
  quick: { mid: 380, spread: 60, dozy: 0.02, fooled: 0.2 },
  average: { mid: 480, spread: 90, dozy: 0.06, fooled: 0.35 },
  // Two playtesters, measured on Dec 23 after a few games on Hard.
  sharp: { mid: 400, spread: 80, dozy: 0.04, fooled: 0.3 },
  tipsy: { mid: 620, spread: 140, dozy: 0.12, fooled: 0.5 },
};
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function play(who, count, difficulty, seed) {
  const sockets = new Map();
  const io = { sockets: { sockets }, to: () => ({ emit(e, p) { if (e === 'move:item' && p.item) used[p.item] += 1; } }) };
  const room = new Room({ io, modes: { 'dont-move': dontMoveMode }, roomCode: 'SIM', seed });
  const people = [...Array(count).keys()].map((i) => {
    const socket = { id: `s${i}`, data: {}, join() {}, leave() {}, emit() {} };
    sockets.set(socket.id, socket);
    return { id: room.joinPlayer({ socket, name: `P${i}` }).player.id };
  });
  room.pickMode('dont-move');
  room.applySettings({ difficulty, items: ITEMS });
  room.startGame();
  const began = Date.now();
  const rounds = [];
  let phase = null;
  let start = 0;
  while (room.phase !== 'GAME_END') {
    mock.timers.tick(BEAT / 10);
    const now = Date.now();
    if (room.phase !== phase) {
      if (phase === 'LIVE') {
        const rd = room.roundData;
        rounds.push({ s: (now - start) / 1000, why: rd.result.why, comeback: rd.result.order.some((o) => o.place === 1 && rd.runners.get(o.id)?.caught > 0) ? 1 : 0, caught: [...rd.runners.values()].reduce((n, r) => n + r.caught, 0) / count });
      }
      phase = room.phase;
      start = now;
      for (const p of people) Object.assign(p, { n: null, letGoAt: Infinity, goAt: now + 300, beat: 0 });
    }
    if (phase !== 'LIVE') continue;
    const m = room.roundData.guard;
    for (const p of people) {
      if (room.phase !== 'LIVE') break;
      const r = room.roundData.runners.get(p.id);
      if (r.out) { if (Math.random() < 0.002) room.act(p.id, 'player:whistle'); continue; }
      if (WHISTLES && r.caught && room.round <= 4 && Math.random() < 0.01) room.act(p.id, 'player:whistle');
      if (r.item && r.item !== 'mirror' && Math.random() < 0.02) room.act(p.id, 'player:item');
      if (m && p.n !== m.n && now >= m.at) {
        p.n = m.n;
        const react = Math.max(220, who.mid + who.spread * normal()) + (Math.random() < who.dozy ? 500 : 0);
        p.letGoAt = m.kind === 'turn' || Math.random() < who.fooled ? m.at + react : Infinity;
        p.goAt = Infinity;
      }
      if (p.goAt === Infinity && !r.hold && m) {
        const free = m.kind === 'fake' ? m.face : m.back;
        if (free) p.goAt = free + 250 + 200 * Math.random();
      }
      if (r.hold && now >= p.letGoAt) room.act(p.id, 'player:letGo', { at: now });
      else if (r.hold && now - p.beat >= BEAT) { p.beat = now; room.act(p.id, 'player:still', { at: now }); }
      else if (!r.hold && now >= p.goAt) { p.goAt = Infinity; p.letGoAt = Infinity; p.beat = now; room.act(p.id, 'player:hold', { at: now }); }
    }
  }
  room.destroy();
  return { rounds, s: (Date.now() - began) / 1000 };
}

const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const pad = (s) => String(s).padEnd(16);
log(['people', 'game (min)', 'race (s)', 'final (s)', 'time ran out', 'comebacks', 'caught per player: race 1-4', ' final', 'items per player and round: tire, mirror, rocket'].map(pad).join(''));
for (const [name, who] of Object.entries(PEOPLE)) for (const count of [3, 6, 10]) for (const difficulty of ['gentle', 'normal', 'hard', 'extra']) {
  if (difficulty !== 'normal' && count !== 6) continue;
  Object.assign(used, { tire: 0, mirror: 0, rocket: 0 });
  const games = [...Array(GAMES).keys()].map((i) => play(who, count, difficulty, i + 1));
  const races = games.flatMap((g) => g.rounds.slice(0, 4));
  const finals = games.map((g) => g.rounds[4]);
  log([
    `${name} ${count}${difficulty === 'normal' ? '' : ` ${difficulty}`}`, (avg(games.map((g) => g.s)) / 60).toFixed(1), avg(races.map((r) => r.s)).toFixed(0), avg(finals.map((r) => r.s)).toFixed(0),
    `${Math.round(100 * avg(races.concat(finals).map((r) => (r.why === 'time' ? 1 : 0))))}%`,
    `${Math.round(100 * avg(races.map((r) => r.comeback)))}%`,
    [0, 1, 2, 3].map((i) => avg(games.map((g) => g.rounds[i].caught)).toFixed(2)).join(' ').padEnd(27), avg(finals.map((r) => r.caught)).toFixed(2), ['tire', 'mirror', 'rocket'].map((k) => (used[k] / GAMES / 5 / count).toFixed(2)).join(' '),
  ].map(pad).join(''));
}
process.exit(0);

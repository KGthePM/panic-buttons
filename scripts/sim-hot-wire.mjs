// Hot Wire timing simulator: is there time to pass at each difficulty?
// Drives the real Room + mode on a virtual clock with 5 made-up players: one wire
// (two start at 6), every round a first round, so no shrinking fuse.
//
//   node scripts/sim-hot-wire.mjs [rounds=2000]
//
// The show time (spark + rest) is the game's own. How people play is a GUESS,
// to be replaced after a playtest: time to start drawing, time per dot, time to
// pick a player, and how often a line of each length goes wrong.
import { Room } from '../server/engine/Room.js';
import { hotWireMode, passTargets } from '../server/modes/hot-wire.js';

const ROUNDS = Number(process.argv[2] ?? 2000);
const PLAYERS = {
  quick: { start: 300, dot: 200, pick: 700, wrong: { 4: 0.03, 5: 0.05, 6: 0.08, 7: 0.12, 8: 0.18 } },
  average: { start: 500, dot: 300, pick: 1000, wrong: { 4: 0.05, 5: 0.1, 6: 0.15, 7: 0.25, 8: 0.35 } },
  tipsy: { start: 800, dot: 400, pick: 1400, wrong: { 4: 0.1, 5: 0.2, 6: 0.3, 7: 0.4, 8: 0.5 } },
};
const io = { to: () => ({ emit: () => {} }), sockets: { sockets: new Map() }, in: () => ({ disconnectSockets: () => {} }) };
let clock = 1_800_000_000_000;
Date.now = () => clock;
const log = console.log;

function advance(room, ms) {
  const target = clock + ms;
  while (room.timerHandle && room.timer.endsAt <= target) {
    clock = room.timer.endsAt;
    clearTimeout(room.timerHandle);
    room.onTimerFired();
    if (room.phase !== 'LIVE') return;
  }
  clock = target;
}
const send = (room, type, payload) => {
  const h = room.roundData.wires[0];
  room.mode.phases.LIVE.actions[type](room, h.holderId, { n: h.n, i: h.tries, ...payload });
};

function run(settings, who) {
  const room = new Room({ io, modes: { 'hot-wire': hotWireMode }, roomCode: 'SIM', seed: 7 });
  room.pickMode('hot-wire');
  room.applySettings(settings); // before the bots: they are always ready, and that locks settings
  room.dev = true;
  room.addBots(5);
  const out = { passes: 0, holdMs: 0, late: 0, lateOut: 0 };
  for (let r = 0; r < ROUNDS; r++) {
    room.gameData.lives.clear(); // five living players every round
    room.gameData.maxLives = null;
    room.round = 0; // every round is a first round; later ones play like the next level up
    room.setPhase('ARM');
    clearTimeout(room.timerHandle);
    room.setPhase('LIVE');
    const lit = clock;
    const { total } = room.roundData.wires[0];
    while (room.phase === 'LIVE') {
      const landed = clock;
      const late = (landed - lit) / total >= 0.8; // the longest patterns
      if (late) out.late += 1;
      const { n: first } = room.roundData.wires[0];
      while (room.phase === 'LIVE' && room.roundData.wires[0].step !== 'pick') {
        const h = room.roundData.wires[0];
        if (h.step === 'press') { advance(room, who.start); if (room.phase === 'LIVE') send(room, 'player:wireTap'); continue; }
        advance(room, h.openAt - clock);
        if (room.phase !== 'LIVE') break;
        const wrong = room.rng.next() < who.wrong[h.pattern.length];
        // A wrong line goes wrong halfway, on average.
        advance(room, who.start + who.dot * (wrong ? h.pattern.length / 2 : h.pattern.length));
        if (room.phase !== 'LIVE') break;
        const good = h.pattern.slice(0, Math.floor(h.pattern.length / 2));
        const miss = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((d) => d !== h.pattern[good.length] && !good.includes(d));
        send(room, 'player:wireDraw', { path: wrong ? [...good, miss] : h.pattern });
      }
      advance(room, who.pick);
      if (room.phase !== 'LIVE') break;
      send(room, 'player:wirePass', { targetId: room.rng.pick(passTargets(room)) });
      if (room.roundData.wires[0].n === first) throw new Error('the pass did not count');
      out.passes += 1;
      out.holdMs += clock - landed;
      if (late) out.lateOut += 1;
    }
    clearTimeout(room.timerHandle);
  }
  return out;
}

const pad = (s, n) => String(s).padEnd(n);
for (const [name, who] of Object.entries(PLAYERS)) {
  log(`\n${name} players (${who.start} ms to start, ${who.dot} ms a dot, ${who.pick} ms to pick)`);
  log(pad('', 20), pad('passes a round', 16), pad('seconds a hold', 16), 'got it after 80% and still passed it on');
  for (const slowPatterns of [false, true]) for (const difficulty of ['easy', 'normal', 'hard', 'extra']) {
    if (slowPatterns && difficulty === 'easy') continue;
    const o = run({ difficulty, slowPatterns }, who);
    log(pad(`${difficulty}${slowPatterns ? ' + slow' : ''}`, 20), pad((o.passes / ROUNDS).toFixed(1), 16), pad((o.holdMs / o.passes / 1000).toFixed(1), 16), `${Math.round((100 * o.lateOut) / o.late)}%`);
  }
}
process.exit(0);

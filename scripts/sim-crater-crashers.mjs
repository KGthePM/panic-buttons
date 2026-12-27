// Crater Crashers simulator: how long is a race, does it pay to be brave, is the pack still
// together? Drives the real Room + mode on a virtual clock, everybody is a bot.
//
//   node scripts/sim-crater-crashers.mjs [grand prix a line=20]
//
// How good the bots are is a GUESS until people have played: the server logs the real
// numbers after every track (lines with ⏱).
//   winner, all     seconds to the flag
//   seat 1 wins     of the driver the line is about. Fair is 1 in the number of racers
//   half            how often whoever leads at half the track wins it
//   off TV          racers more than SEEN behind the leader, while nobody is home yet
import { mock } from 'node:test';
import { Room } from '../server/engine/Room.js';
import { craterCrashersMode } from '../server/modes/crater-crashers.js';
import { order } from '../server/modes/crater-race.js';
import { DRIVE, HELP, WARM } from '../client/src/crater/drive.js';
import { TRACKS } from '../client/src/crater/tracks.js';

const GAMES = Number(process.argv[2]) || 20;
const SEEN = 950; // what the mockup's camera shows behind the leader
const log = console.log;
console.log = () => {};
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });

const drivers = { // limit: how hot they let it get
  timid: { limit: 30, miss: 0.1 }, careful: { limit: 60, miss: 0.1 }, brave: { limit: 93, miss: 0.1 },
  'never lets go': { limit: 200, miss: 0.1 }, 'always jumps': { limit: 80, miss: 1, hops: true },
};
// People: they let go when the phone turns red, and that takes them a moment. Now and then
// they're looking at the TV. Seat 1's limit is drawn again every time they press. Guesses.
const people = {
  'waits for red': { react: 350, spread: 90, away: 0.05, late: 700, back: 40, miss: 0.12 },
  'waits for red, slow': { react: 480, spread: 120, away: 0.08, late: 700, back: 40, miss: 0.15 },
};
const PHONE = 100; // ms until the phone knows
function person(room, me, r, mind) {
  const { react, spread, away, late, back } = mind.who;
  const pressed = r.gas && (!mind.gas || (mind.stall && !r.stall));
  if (pressed) {
    const bell = Math.sqrt(-2 * Math.log(1 - room.rng.next())) * Math.cos(2 * Math.PI * room.rng.next());
    const ms = Math.max(120, react + spread * bell) + PHONE + (room.rng.next() < away ? late : 0);
    room.gameData.bots[me].limit = WARM.red + (DRIVE.heatUp * ms) / 1000;
  } else if (!r.gas && mind.gas) room.gameData.bots[me].limit = back + 18; // the bots' COOLER
  Object.assign(mind, { gas: r.gas, stall: r.stall });
}
let seed = 1;
// One Grand Prix. who: how seat 1 drives, the others are the game's own bots.
function play(n, who, seen) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: { 'crater-crashers': craterCrashersMode }, roomCode: 'SIM', seed: seed++ });
  room.pickMode('crater-crashers');
  const [me] = Array.from({ length: n }, (_, i) => room.newSeat(`P${i}`, { bot: true }).id);
  room.startGame();
  if (who) room.gameData.bots[me] = { limit: 99, ...who };
  const mind = who?.react ? { who } : null;
  let half = null;
  let ticks = 0;
  while (room.phase !== 'GAME_END') {
    const { phase } = room;
    if (phase === 'RACE') {
      const { race } = room.roundData;
      if (who?.hops) room.act(me, 'player:jump');
      if (mind) person(room, me, race.racers.find((r) => r.id === me), mind);
      const [first] = order(race);
      if (first.time === null && ++ticks % 5 === 0) {
        seen.looks += n;
        seen.off += race.racers.filter((r) => first.x - r.x > SEEN).length;
        if (!half && first.x > race.track.length / 2) half = first.id;
      }
    }
    const rd = room.roundData;
    mock.timers.tick(50);
    if (phase !== 'RACE' || room.phase === 'RACE') continue;
    const { results, race } = rd;
    const mine = race.racers.find((r) => r.id === me);
    const t = (seen.tracks[race.track.id] ??= { n: 0, winner: 0, all: 0, home: 0, out: 0 });
    t.n += 1;
    t.winner += results[0].time / 1000;
    for (const r of results) if (r.time === null) t.out += 1; else { t.home += 1; t.all += r.time / 1000; }
    seen.races += 1;
    seen.wins += results[0].id === me;
    seen.place += results.find((r) => r.id === me).place;
    seen.stalls += mine.log.stalls;
    seen.hits += mine.log.craters + mine.log.cows + mine.log.meteors;
    seen.half += results[0].id === half;
    half = null;
  }
  seen.cups += room.gameData.winners.includes(me);
  room.destroy();
}
function line(what, n, who) {
  const s = { tracks: {}, races: 0, wins: 0, cups: 0, place: 0, stalls: 0, hits: 0, half: 0, off: 0, looks: 0 };
  for (let i = 0; i < GAMES; i++) play(n, who, s);
  const per = (x, of = s.races) => (x / of).toFixed(1);
  const pct = (x, of = s.races) => `${Math.round((100 * x) / of)}%`.padStart(4);
  const sum = (key) => Object.values(s.tracks).reduce((a, t) => a + t[key], 0);
  log(`${what.padEnd(26)}${String(n).padStart(3)}  ${per(sum('winner')).padStart(6)}s ${per(sum('all'), sum('home')).padStart(5)}s  ${pct(sum('out'), sum('out') + sum('home'))}  ${pct(s.wins)}  ${pct(s.cups, GAMES)}  ${per(s.place).padStart(5)}  ${per(s.stalls).padStart(6)}  ${per(s.hits).padStart(4)}  ${pct(s.half)}  ${pct(s.off, s.looks)}`);
  return s;
}
const head = (title) => log(`\n${title}\n${'seat 1'.padEnd(26)}  n  winner    all  late  wins  cups  place  stalls  hits  half  off TV`);

head('The game\'s own bots');
const all = [3, 6, 10].map((n) => line('any bot', n, null));
log('\nSeconds a track, winner and everybody');
for (const { id, name } of TRACKS) log(`${name.padEnd(16)}${all.map(({ tracks: { [id]: t } }) => `${(t.winner / t.n).toFixed(1)} ${(t.all / t.home).toFixed(1)}`).join('   ')}`);
head('How they drive, against 5 bots (17% is fair)');
for (const [name, who] of Object.entries(drivers)) line(name, 6, who);
head('People, against 5 bots: do they stall? (WARM.red in drive.js)');
for (const [name, who] of Object.entries(people)) line(name, 6, who);
head('Without a rule');
const { hot, rest } = DRIVE;
DRIVE.hot = 0;
for (const name of ['timid', 'brave']) line(`${name}, hot isn't faster`, 6, drivers[name]);
DRIVE.hot = hot;
DRIVE.rest = 0;
line('always jumps, no wait', 6, drivers['always jumps']);
DRIVE.rest = rest;
HELP.on = false;
for (const n of [6, 10]) line('no help when behind', n, null);

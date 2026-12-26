// Team Panic: splitting up, who can start, the team score, whom bots go for, and
// whole games and tournaments with the real modes.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { modes } from '../server/modes/index.js';

const toy = (id, extra = {}) => ({
  id, name: id.toUpperCase(), minPlayers: 3, maxPlayers: 10, firstPhase: 'PLAY', settings: [],
  newGame: () => ({ winners: null }),
  phases: { PLAY: { onEnter: (room) => room.startTimer(10_000), onTimeout: () => ({ to: 'GAME_END' }), actions: {} }, GAME_END: {} },
  publicView: () => ({}), privateView: () => ({}), ...extra,
});
const toys = () => ({ a: toy('a'), b: toy('b'), c: toy('c'), ship: toy('ship', { bots: false, crew: (room) => room.gameData.crew ?? null }) });

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());

function make(names, { using = toys(), seed = 1, bots = 0, dev = false } = {}) {
  const sockets = new Map();
  const io = { sockets: { sockets }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes: using, roomCode: 'TEST', seed });
  room.dev = dev;
  let n = 0;
  const join = (name, token) => {
    const socket = { id: `s${++n}`, data: {}, join() {}, leave() {}, emit() {} };
    sockets.set(socket.id, socket);
    return room.joinPlayer({ socket, name, token }).player;
  };
  const people = names.map((name) => join(name));
  if (bots) room.setBots(bots);
  return { room, join, people, ids: people.map((p) => p.id) };
}
const view = (room) => room.publicSnapshot().teams;
const sizes = (room) => [0, 1].map((t) => Object.values(view(room).of).filter((x) => x === t).length);
// These people on team 0, the others on team 1.
function put(room, team0) {
  for (const p of room.seats()) if ((room.teams.of.get(p.id) === 0) !== team0.includes(p.id)) room.moveTeam(p.id);
}
const start = (room, how) => { room.openTeams(); room.setTeams({ how }); };
const done = (room, to = {}) => assert.ok(!room.closeTeams(to).error);

test('random: even teams, bots spread over both, and tapping it again draws again', () => {
  const { room } = make(['A', 'B', 'C', 'D', 'E'], { bots: 4 });
  start(room, 'random');
  assert.deepEqual(sizes(room).sort(), [4, 5]);
  const bots = room.seats().filter((p) => p.bot).map((p) => room.teams.of.get(p.id));
  assert.equal(bots.filter((t) => t === 0).length, 2);
  const draws = new Set();
  for (let i = 0; i < 12; i += 1) { room.setTeams({ how: 'random' }); draws.add(JSON.stringify(view(room).of)); }
  assert.ok(draws.size > 5);
});

test('Humans vs Bots: needs a bot, and whoever comes later goes to their own kind', () => {
  const { room, join, ids } = make(['A', 'B', 'C']);
  start(room, 'bots');
  assert.match(room.closeTeams({}).error.message, /Add a bot/);
  room.setBots(2);
  assert.deepEqual(sizes(room), [3, 2]);
  const late = join('Late');
  assert.equal(room.teamOf(late.id), 0);
  done(room);
  assert.equal(room.phase, 'PICK');
  assert.deepEqual(view(room).out, ['ship']);
  assert.match(room.pickMode('ship').error.message, /people only/);
  assert.equal(room.seats().filter((p) => p.bot).length, 2, 'and the bots are still here');
  room.moveTeam(ids[0]);
  assert.equal(room.teamOf(ids[0]), 1, 'the host can move anyone');
});

test('captains take turns on their phones, and the last one is not a choice', () => {
  const { room, ids } = make(['A', 'B', 'C', 'D', 'E', 'F']);
  start(room, 'captains');
  const { captains } = view(room);
  assert.equal(new Set(captains).size, 2);
  assert.match(room.closeTeams({}).error.message, /still picking/);
  const waiting = () => ids.filter((id) => !(id in view(room).of));
  for (let left = 4; left > 1; left -= 1) {
    const { turn } = view(room);
    assert.equal(waiting().length, left);
    room.pickForTeam(captains[1 - turn], waiting()[0]); // not their turn
    room.pickForTeam(captains[turn], captains[1 - turn]); // not up for grabs
    assert.equal(waiting().length, left);
    const [id] = waiting();
    if (left === 3) room.moveTeam(id); else room.pickForTeam(captains[turn], id); // the host may tap for them
    assert.equal(view(room).of[id], turn);
  }
  assert.equal(view(room).turn, null);
  assert.deepEqual(sizes(room), [3, 3]);
  done(room);
});

test('a captain leaves in the middle: somebody else picks on. One person alone: no captains', () => {
  const { room } = make(['A', 'B', 'C', 'D', 'E']);
  start(room, 'captains');
  const { captains, turn } = view(room);
  room.removePlayer(captains[turn]);
  const now = view(room).captains;
  assert.ok(now[turn] && now[turn] !== captains[turn] && now[turn] !== now[1 - turn]);
  assert.equal(view(room).of[now[turn]], turn);
  const alone = make(['A'], { bots: 3 }).room;
  start(alone, 'captains');
  assert.match(alone.closeTeams({}).error.message, /2 people/);
  alone.setTeams({ how: 'bots' });
  done(alone);
});

test('latecomers fill the smaller team, and whoever lost their seat gets their team back', () => {
  const { room, join, people, ids } = make(['A', 'B', 'C', 'D']);
  start(room, 'random');
  put(room, [ids[0]]);
  done(room);
  assert.equal(room.teamOf(join('E').id), 0);
  room.removePlayer(ids[0]);
  assert.equal(room.teamOf(join('F').id), 0);
  room.moveTeam(ids[1]); // now team 1 is the smaller one
  assert.equal(room.teamOf(join('A again', people[0].token).id), 0);
});

test('no start with an empty team, and none in the middle of a game', () => {
  const { room, ids } = make(['A', 'B', 'C']);
  start(room, 'random');
  done(room);
  room.pickMode('a');
  put(room, ids);
  assert.match(room.startGame().error.message, /Both teams/);
  room.moveTeam(ids[0]);
  assert.ok(!room.startGame().error);
  assert.ok(room.moveTeam(ids[1]).error);
});

test('the team score: average by default, or the sum', () => {
  const { room, ids: [a, b, c] } = make(['A', 'B', 'C']);
  start(room, 'random');
  put(room, [a]);
  done(room);
  room.pickMode('a');
  assert.equal(view(room).scores, null);
  room.startGame();
  for (const [id, n] of [[a, 5], [b, 4], [c, 3]]) room.players.get(id).score = n;
  assert.deepEqual(view(room).scores, [5, 3.5]);
  assert.equal(view(room).won, null, 'not before the end');
  room.endGame();
  assert.equal(view(room).won, 0);
  room.teams.score = 'sum';
  assert.deepEqual(view(room).scores, [5, 7]);
  assert.equal(view(room).won, 1);
});

test('a crew game is a truce, and Total Panic leaves it out', () => {
  const { room, ids } = make(['A', 'B', 'C', 'D']);
  start(room, 'random');
  done(room);
  assert.ok(!room.pickMode('ship').error);
  assert.equal(view(room).off, true);
  assert.equal(room.teamOf(ids[0]), null);
  room.toPicker();
  assert.notEqual(room.teamOf(ids[0]), null, 'and afterwards they are back');
  room.openTotal();
  assert.match(room.publicSnapshot().tour.setup.out.ship, /no teams/);
});

test('Total Panic: points by place, a bonus for the winning team, and one team is Panic Proof', () => {
  const { room, join, ids: [a, b, c, d] } = make(['A', 'B', 'C', 'D']);
  start(room, 'random');
  put(room, [a, b]);
  done(room, { total: true });
  assert.equal(room.phase, 'TOTAL');
  assert.ok(!room.startTotal().error);
  const play = (by) => {
    room.startGame();
    for (const [id, n] of Object.entries(by)) room.players.get(id).score = n;
    room.endGame();
    room.nextTotal('GAME_END');
  };
  // By place that's 10 and 4 against 7 and 5, and A and B won, so 5 more for both.
  play({ [a]: 9, [b]: 1, [c]: 5, [d]: 3 });
  let { teams, table, done: last } = room.publicSnapshot().tour;
  assert.equal(last.team, 0);
  assert.deepEqual(table.map((r) => [r.id, r.points]), [[a, 15], [b, 9], [c, 7], [d, 5]]);
  assert.deepEqual(teams.map((t) => [t.points, t.rank]), [[12, 1], [6, 2]]);
  const late = join('E'); // on a level pair of teams: either, but it changes nothing
  assert.deepEqual(room.publicSnapshot().tour.teams.map((t) => t.points), [12, 6]);
  room.removePlayer(late.id);
  room.nextTotal('STANDINGS');
  play({ [a]: 1, [b]: 1, [c]: 1, [d]: 1 });
  assert.equal(room.publicSnapshot().tour.done.team, null, 'level: no bonus');
  room.nextTotal('STANDINGS');
  play({ [a]: 0, [b]: 6, [c]: 9, [d]: 8 });
  assert.equal(room.phase, 'CHAMPION');
  ({ teams, table } = room.publicSnapshot().tour);
  assert.equal(teams[1].rank, 1);
  assert.deepEqual(table.map((r) => r.proof), [true, true, false, false], 'the winners first, for the big moment');
  assert.deepEqual(new Set(table.slice(0, 2).map((r) => r.id)), new Set([c, d]));
});

test('Hot Wire: over when one team is out, and that team never wins', () => {
  const { room, ids: [a, b, c, d] } = make(['A', 'B', 'C', 'D'], { using: modes });
  start(room, 'random');
  put(room, [a, b]);
  done(room);
  room.pickMode('hot-wire');
  room.startGame();
  mock.timers.tick(3_000);
  assert.equal(room.phase, 'LIVE');
  room.gameData.lives = new Map([[a, 1], [b, 2], [c, 1], [d, 0]]);
  room.players.get(c).score = 50;
  room.roundData.wires[0].holderId = c;
  room.hostSkip(); // boom
  mock.timers.tick(3_000);
  assert.equal(room.phase, 'GAME_END');
  assert.deepEqual(room.gameData.finalDeltas, { [a]: 5, [b]: 5 });
  assert.deepEqual(view(room).scores, [1.5, 0]);
  assert.equal(view(room).won, 0);
});

test('bots go for the other team', () => {
  const { room, ids: [a] } = make(['A'], { using: modes, bots: 5, seed: 7 });
  start(room, 'bots');
  done(room);
  const bot = room.seats().find((p) => p.bot).id;
  const all = room.seats().map((p) => p.id).filter((id) => id !== bot);
  assert.deepEqual(room.foes(bot, all), [a]);
  assert.deepEqual(room.foes(bot, all.filter((id) => id !== a)).length, 4, 'nobody else left: then anybody');
  room.pickMode('hot-wire');
  room.startGame();
  mock.timers.tick(3_000);
  Object.assign(room.roundData.wires[0], { holderId: bot, step: 'pick' });
  for (let i = 0; i < 20; i += 1) assert.equal(modes['hot-wire'].botAct(room, bot).payload.targetId, a);
});

// The real thing: every game, with teams, until it's over.
for (const how of ['bots', 'random']) {
  test(`whole games and tournaments with bots, ${how}`, () => {
    for (const [count, seed] of [[3, 1], [6, 2], [10, 3]]) {
      const { room } = make(['Kai'], { using: modes, bots: count - 1, seed });
      const kai = room.players.get(room.hostId);
      start(room, how);
      done(room, { total: true });
      kai.bot = true; kai.socketId = null; // plays along by itself
      room.setTotal({ length: 'full' });
      assert.ok(!room.startTotal().error);
      assert.ok(!room.total.lineup.includes('mayday'));
      for (let i = 0; room.phase !== 'CHAMPION'; i += 1) {
        assert.ok(i < 60_000, `stuck in ${room.mode?.id} ${room.phase}`);
        if (room.phase === 'LOBBY') assert.ok(!room.startGame().error);
        if (room.phase === 'DRAW' || room.phase === 'JUMP') assert.ok(!room.oneTeam(room.roundData.alive), `${room.mode.id} goes on with one team`);
        if (room.phase === 'GAME_END') {
          const { won, scores } = view(room);
          assert.equal(won, scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1);
          for (const p of room.seats()) room.privateSnapshot(p.id);
          room.nextTotal('GAME_END');
        }
        mock.timers.tick(100);
      }
      const { table, teams } = room.publicSnapshot().tour;
      assert.equal(table.length, count);
      const best = teams.findIndex((t) => t.rank === 1);
      assert.ok(table.every((r) => r.proof === (teams[r.team].rank === 1)));
      assert.equal(table[0].team, best);
      room.destroy();
    }
  });
}

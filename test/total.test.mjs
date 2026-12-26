// Total Panic, the tournament: lineup, points, who comes and goes, and whole
// tournaments with the real games.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { modes } from '../server/modes/index.js';
import { pointsFor } from '../server/engine/total.js';

const toy = (id, extra = {}) => ({
  id, name: id.toUpperCase(), minPlayers: 3, maxPlayers: 10, firstPhase: 'PLAY', settings: [],
  newGame: () => ({ winners: null }),
  phases: { PLAY: { onEnter: (room) => room.startTimer(10_000), onTimeout: () => ({ to: 'GAME_END' }), actions: {} }, GAME_END: {} },
  publicView: () => ({}), privateView: () => ({}), ...extra,
});
const crewToy = (id) => toy(id, { bots: false, maxPlayers: 8, crew: (room) => room.gameData.crew ?? null });
const toys = () => ({ a: toy('a'), b: toy('b'), c: toy('c'), d: toy('d'), small: toy('small', { maxPlayers: 8 }), ship: crewToy('ship') });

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
    const res = room.joinPlayer({ socket, name, token });
    room.checkReady();
    return res.player;
  };
  const people = names.map((name) => join(name));
  if (bots) room.setBots(bots);
  return { room, join, people, ids: people.map((p) => p.id) };
}
const go = (room, patch = {}) => { assert.ok(!room.openTotal().error); room.setTotal(patch); const res = room.startTotal(); assert.ok(!res.error, res.error?.message); };
const scores = (room, by) => { for (const [id, n] of Object.entries(by)) room.players.get(id).score = n; };
// Play the game that's up: these scores, then on to what's next.
function play(room, by) {
  assert.equal(room.phase, 'LOBBY');
  assert.ok(!room.startGame().error);
  if (typeof by === 'function') by(); else scores(room, by);
  room.endGame();
  room.nextTotal('GAME_END');
}
const pts = (room) => Object.fromEntries(room.publicSnapshot().tour.table.map((r) => [r.id, r.points]));

test('a quick tournament: three different games, points by place, the last one double, one winner', () => {
  const { room, ids: [kai, ana, jo] } = make(['Kai', 'Ana', 'Jo']);
  go(room);
  const { lineup } = room.total;
  assert.equal(new Set(lineup).size, 3);
  const scored = (a, b, c) => (room.mode.crew ? () => { room.gameData.crew = 0; } : { [kai]: a, [ana]: b, [jo]: c });
  let solo = 0;
  for (let i = 0; i < 2; i += 1) { if (!room.mode.crew) solo += 1; play(room, scored(900, 5, 1)); assert.equal(room.phase, 'STANDINGS'); mock.timers.tick(14_000); }
  assert.deepEqual(pts(room), { [kai]: 10 * solo, [ana]: 7 * solo, [jo]: 5 * solo });
  assert.ok(room.publicSnapshot().tour.last);
  play(room, { [kai]: 0, [ana]: 1, [jo]: 2 });
  assert.equal(room.phase, 'CHAMPION');
  const { table } = room.publicSnapshot().tour;
  assert.deepEqual(pts(room), { [kai]: 10 * solo + 10, [ana]: 7 * solo + 14, [jo]: 5 * solo + 20 });
  assert.equal(table[0].rank, 1);
});

test('host\'s pick: the order they tapped, only as many as fit, and a crew game never last', () => {
  const { room, ids } = make(['A', 'B', 'C', 'D']);
  room.openTotal();
  room.setTotal({ how: 'pick' });
  assert.match(room.startTotal().error.message, /Pick 3 more games/);
  for (const id of ['c', 'a', 'ship', 'b', 'nonsense', '__proto__']) room.setTotal({ toggle: id });
  assert.deepEqual(room.publicSnapshot().tour.setup.picked, ['c', 'ship', 'a']);
  room.startTotal();
  play(room, { [ids[0]]: 5, [ids[1]]: 5, [ids[2]]: 3, [ids[3]]: 0 });
  assert.deepEqual(pts(room), { [ids[0]]: 10, [ids[1]]: 10, [ids[2]]: 5, [ids[3]]: 4 }, 'a tie: both get the place, and the next one is skipped');
  room.nextTotal('STANDINGS');
  play(room, () => { room.gameData.crew = 6; });
  assert.deepEqual(pts(room), { [ids[0]]: 16, [ids[1]]: 16, [ids[2]]: 11, [ids[3]]: 10 });
  assert.equal(pointsFor(9), 1);
});

test('games that do not fit are left out: bots, and more than eight', () => {
  for (let seed = 1; seed < 30; seed += 1) {
    const bots = make(['Kai'], { bots: 3, seed });
    go(bots.room, { length: 'full' });
    assert.equal(bots.room.total.lineup.length, 5);
    assert.ok(!bots.room.total.lineup.includes('ship'));
    const nine = make([...'ABCDEFGHI'], { seed });
    go(nine.room, { length: 'full' });
    assert.deepEqual([...nine.room.total.lineup].sort(), ['a', 'b', 'c', 'd']);
    const full = make([...'ABC'], { seed });
    go(full.room, { length: 'full' });
    assert.equal(full.room.total.lineup.length, 6);
    assert.notEqual(full.room.total.lineup.at(-1), 'ship');
  }
});

test('a ninth player arrives: a game for eight makes way when its turn comes', () => {
  const { room, join } = make([...'ABCDEFGH']);
  room.openTotal();
  room.setTotal({ how: 'pick' });
  for (const id of ['a', 'small', 'b']) room.setTotal({ toggle: id });
  room.startTotal();
  join('Late');
  play(room, { p1: 1 });
  assert.ok(['c', 'd'].includes(room.mode.id));
  assert.equal(room.total.lineup.length, 3);
});

test('two crew games: a Quick draw has at most one, also after a swap, but the host may pick both', () => {
  const using = () => ({ ...toys(), cave: crewToy('cave') });
  const crews = (room) => room.total.lineup.filter((id) => room.modes[id].crew).length;
  let some = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const { room } = make(['A', 'B', 'C'], { using: using(), seed });
    go(room);
    assert.equal(room.total.lineup.length, 3);
    assert.ok(crews(room) <= 1, room.total.lineup.join());
    some += crews(room);
    for (let i = 0; i < 3; i += 1) { room.swapTotal(); assert.ok(crews(room) <= 1, room.total.lineup.join()); }
    const full = make(['A', 'B', 'C'], { using: using(), seed });
    go(full.room, { length: 'full' });
    assert.equal(crews(full.room), 2);
    assert.ok(!full.room.modes[full.room.total.lineup.at(-1)].crew);
  }
  assert.ok(some > 10, 'but it does come up');
  const { room } = make(['A', 'B', 'C'], { using: using() });
  room.openTotal();
  room.setTotal({ how: 'pick' });
  for (const id of ['ship', 'cave', 'a']) room.setTotal({ toggle: id });
  assert.ok(!room.startTotal().error);
  assert.deepEqual(room.total.lineup, ['ship', 'cave', 'a']);
});

test('swapping: another game, and never without a last one', () => {
  const { room } = make([...'ABCDEFGHI']);
  go(room, { length: 'full' });
  assert.ok(room.setTotal({ length: 'quick' }).error);
  for (let i = 0; i < 12; i += 1) { assert.ok(!room.swapTotal().error); assert.equal(room.phase, 'LOBBY'); assert.ok(room.mode.maxPlayers > 8 && !room.mode.crew); }
  assert.equal(room.total.lineup.length, 1);
  assert.ok(room.publicSnapshot().tour.last);
  room.startGame();
  assert.ok(room.swapTotal().error);
});

test('a shuffled lineup stays a surprise', () => {
  const { room } = make(['A', 'B', 'C']);
  go(room);
  const hidden = room.total.lineup.slice(1);
  assert.deepEqual(room.publicSnapshot().tour.games, [room.total.lineup[0], null, null]);
  assert.ok(!JSON.stringify(room.publicSnapshot().tour).includes(`"${hidden[0]}"`));
});

test('points survive a lost seat, and someone new starts level with last place', () => {
  const { room, join, people: [kai, ana, jo], ids } = make(['Kai', 'Ana', 'Jo', 'Lee']);
  room.openTotal();
  room.setTotal({ how: 'pick' });
  for (const id of ['a', 'b', 'c']) room.setTotal({ toggle: id });
  room.startTotal();
  play(room, { [kai.id]: 4, [ana.id]: 3, [jo.id]: 2, [ids[3]]: 1 });
  room.removePlayer(kai.id);
  room.removePlayer(ana.id);
  assert.equal(room.publicSnapshot().tour.table.length, 2, 'whoever left is not in the standings');
  const back = join('Someone', kai.token); // by their phone, under another name
  const named = join('ana'); // by name
  const fresh = join('Max');
  assert.equal(pts(room)[back.id], 10);
  assert.equal(pts(room)[named.id], 7);
  assert.equal(pts(room)[fresh.id], 4);
  // In the middle of a game: no place, no points.
  room.nextTotal('STANDINGS');
  room.startGame();
  const late = join('Zoe');
  scores(room, { [back.id]: 1 });
  room.endGame();
  room.nextTotal('GAME_END');
  assert.equal(pts(room)[late.id], 4);
});

test('ended before anybody scored: no points, or play it again', () => {
  const { room } = make(['A', 'B', 'C'], { using: { a: toy('a'), b: toy('b'), c: toy('c') } });
  go(room);
  room.startGame();
  room.endGame();
  assert.ok(room.publicSnapshot().tour.early);
  room.toLobby();
  assert.equal(room.total.at, 0);
  play(room, {});
  assert.deepEqual(Object.values(pts(room)), [0, 0, 0]);
  assert.ok(room.publicSnapshot().tour.done.early);
});

test('level at the end: more wins first, then the last game, then they share it', () => {
  const using = { a: toy('a'), b: toy('b'), c: toy('c') };
  const { room, ids: [a, b, c] } = make(['A', 'B', 'C'], { using });
  go(room);
  play(room, { [a]: 2, [b]: 2, [c]: 1 }); room.nextTotal('STANDINGS');
  play(room, { [a]: 2, [b]: 2, [c]: 1 }); room.nextTotal('STANDINGS');
  play(room, { [a]: 2, [b]: 2, [c]: 1 });
  assert.deepEqual(room.publicSnapshot().tour.table.map((r) => r.rank), [1, 1, 3]);
  room.removePlayer(a);
  assert.equal(room.publicSnapshot().tour.table.length, 3, 'the result stays, whoever leaves');
});

test('a double tap does not skip the standings, and going back to the list ends it', () => {
  const { room } = make(['A', 'B', 'C']);
  go(room);
  room.startGame();
  assert.ok(room.pickMode('a').error);
  room.endGame();
  room.nextTotal('GAME_END');
  room.nextTotal('GAME_END');
  assert.equal(room.phase, 'STANDINGS');
  assert.ok(room.pickMode('a').error);
  room.toPicker();
  assert.equal(room.publicSnapshot().tour, null);
  assert.ok(!room.pickMode('a').error);
});

test('another go keeps the settings and starts at zero', () => {
  const { room, ids } = make(['A', 'B', 'C']);
  go(room, { length: 'full' });
  while (room.phase !== 'CHAMPION') { if (room.phase === 'STANDINGS') room.nextTotal('STANDINGS'); play(room, { [ids[0]]: 1 }); }
  room.openTotal();
  assert.equal(room.phase, 'TOTAL');
  assert.equal(room.total.length, 'full');
  assert.ok(room.publicSnapshot().tour.table.every((r) => r.points === 0));
});

test('Hot Wire: places by who lasted longest', () => {
  const { room, ids: [a, b, c, d] } = make(['A', 'B', 'C', 'D'], { using: modes });
  room.pickMode('hot-wire');
  room.startGame();
  const { places } = modes['hot-wire'];
  assert.equal(places(room), null);
  Object.assign(room.gameData, { lives: new Map([[a, 0], [b, 2], [c, 0], [d, 2]]), booms: [{ id: a }, { id: c }] });
  assert.deepEqual(places(room), [[b, d], [c], [a]]);
});

// The real thing, with bots in a dev room, so Mayday and Ugga Ugga are in too.
for (const [count, seed] of [[3, 1], [6, 2], [8, 3], [10, 4]]) {
  test(`a full tournament with the real games and ${count} players`, () => {
    const { room } = make(['Kai'], { using: modes, bots: count - 1, dev: true, seed });
    const kai = room.players.get(room.hostId);
    kai.bot = true; kai.socketId = null; // plays along by itself
    go(room, { length: 'full' });
    assert.equal(room.total.lineup.length, Object.values(modes).filter((m) => m.maxPlayers >= count).length);
    assert.ok(room.total.lineup.includes('ugga-ugga'));
    const played = [];
    for (let i = 0; room.phase !== 'CHAMPION'; i += 1) {
      assert.ok(i < 60_000, `stuck in ${room.mode?.id} ${room.phase}`);
      if (room.phase === 'LOBBY') { played.push(room.mode.id); room.startGame(); }
      if (room.phase === 'GAME_END') {
        assert.ok(!room.publicSnapshot().tour.early, room.mode.id);
        room.nextTotal('GAME_END');
        for (const p of room.seats()) room.privateSnapshot(p.id);
      }
      mock.timers.tick(100);
    }
    assert.deepEqual(played, room.total.lineup);
    const { table } = room.publicSnapshot().tour;
    assert.equal(table.length, count);
    assert.equal(table[0].rank, 1);
    assert.ok(table.every((r) => r.points >= played.length - 1), 'everybody got something');
    room.destroy();
  });
}

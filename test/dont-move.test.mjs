// Don't Move mode tests (docs/SPEC-dont-move.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { dontMoveMode, runDistance, runTime, TRACK, LEAD, BEAT, GRACE, SETTLE, STUCK, BOOST, LOCKOUT, STUN, ROCKET } from '../server/modes/dont-move.js';

let logs;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  logs = [];
  mock.method(console, 'log', (...a) => logs.push(a.join(' ')));
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });
const tick = (ms) => { if (ms > 0) mock.timers.tick(ms); };
const now = () => Date.now();
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

function make(n = 4, { difficulty = 'normal', handicap = false, items = false, seed = 7 } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => sent.push({ to, event, payload: structuredClone(payload), at: now() });
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { 'dont-move': dontMoveMode }, roomCode: 'MOVE', seed });
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('dont-move');
  room.applySettings({ difficulty, handicap, items });
  const all = (event, to) => sent.filter((m) => m.event === event && (!to || m.to === to));
  return { room, ids, join, sent, all, of: (e, to) => all(e, to).map((m) => m.payload), drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const until = (room, phase) => { for (let i = 0; i < 60_000 && room.phase !== phase; i++) tick(20); assert.equal(room.phase, phase); };
const act = (t, id, what, at = now()) => t.room.act(id, `player:${what}`, { at });
const runner = (t, id) => t.room.roundData.runners.get(id);
const score = (t, id) => t.room.players.get(id).score;

// LIVE, with the guard's own plans called off: tests move it by hand.
function live(t, round = 1) {
  const { room } = t;
  if (room.phase === 'LOBBY') room.startGame();
  if (round > 1) { room.round = round - 1; room.setPhase('READY'); }
  until(room, 'LIVE');
  room.clearEvents();
  return t;
}
// A real turn: warning in 500 ms. Doesn't look for silent phones at SETTLE: tests
// about those use the real guard.
function turn(t, { warn = 1_000, look = 3_000 } = {}) {
  const { room } = t;
  const at = now() + LEAD;
  const g = { n: ++room.gameData.moveSeq, kind: 'turn', at, face: at + warn, back: null, by: null, settled: false };
  Object.assign(room.roundData, { guard: g, look: g });
  room.after(g.face + SETTLE - now(), () => { g.settled = true; });
  room.after(g.face + look - LEAD - now(), () => { g.back = g.face + look; });
  return g;
}
// The real guard's next real turn (skips fakes), announced and not started yet.
function nextTurn(t, kind = 'turn') {
  const seen = t.of('move:guard').length;
  for (let i = 0; i < 5_000; i++) {
    const m = t.of('move:guard').slice(seen).find((x) => x.kind === kind);
    if (m) return m;
    tick(20);
  }
  throw new Error(`no ${kind}`);
}
// Holds from now to `to`, telling the server along the way, without letting go.
function runTo(t, id, to) {
  if (!runner(t, id).hold) act(t, id, 'hold');
  while (now() < to) { tick(Math.min(BEAT, to - now())); if (t.room.phase === 'LIVE') act(t, id, 'still'); }
}

test('running: walk to sprint, and the way back', () => {
  assert.equal(runDistance(0), 0);
  assert.equal(runDistance(1_500), 3);
  assert.equal(runDistance(2_500), 6);
  for (const d of [0.1, 1, 3, 10, TRACK]) assert.ok(Math.abs(runDistance(runTime(d)) - d) < 1e-9, `${d}`);
  assert.ok(runDistance(3_000) > 3 * runDistance(1_000), 'one long run beats three short ones');
});

test('distance comes from the times, not from when messages arrive', () => {
  const t = live(make(3));
  const [a, b] = t.ids;
  const from = now();
  act(t, a, 'hold');
  tick(300);
  act(t, b, 'hold', from); // same press, slow wifi
  tick(1_700);
  act(t, a, 'letGo');
  tick(200);
  act(t, b, 'letGo', from + 2_000);
  assert.equal(runner(t, a).d, runDistance(2_000));
  assert.equal(runner(t, b).d, runner(t, a).d);
  act(t, a, 'hold'); // starts at a walk again
  tick(1_000);
  act(t, a, 'letGo');
  assert.equal(runner(t, a).d, runDistance(2_000) + runDistance(1_000));
});

test('letting go in time, right on the edge of the grace, and just past it', () => {
  const t = live(make(4));
  const [a, b, c, d] = t.ids;
  const g = turn(t);
  for (const id of t.ids) act(t, id, 'hold');
  const from = now();
  tick(g.face - now() - 300);
  for (const id of t.ids) act(t, id, 'still');
  tick(700); // all four arrive late; only `at` counts
  act(t, a, 'letGo', g.face - 200);
  act(t, b, 'letGo', g.face + GRACE);
  act(t, c, 'letGo', g.face + GRACE + 1);
  act(t, d, 'still', g.face + 350);
  assert.deepEqual(t.of('move:caught').map((m) => m.id), [c, d]);
  assert.equal(runner(t, a).d, runDistance(g.face - 200 - from));
  assert.equal(runner(t, b).d, runDistance(g.face - from), 'nobody moves during the grace');
  assert.deepEqual([runner(t, c).d, runner(t, d).d], [0, 0], 'back to the start');
  assert.equal(t.room.roundData.closest.id, b);
  assert.equal(t.room.roundData.closest.margin, -GRACE);
});

test('touching during the look gets you caught once; grey until it looks away', () => {
  const t = live(make(3));
  const [a, b] = t.ids;
  act(t, a, 'hold');
  tick(1_000);
  act(t, a, 'letGo');
  const g = turn(t);
  tick(g.face + 1_500 - now());
  act(t, a, 'hold');
  act(t, a, 'hold');
  assert.equal(t.of('move:caught').length, 1);
  assert.equal(t.of('move:caught')[0].d, runDistance(1_000));
  assert.equal(runner(t, a).d, 0);
  assert.equal(runner(t, a).hold, null);
  tick(1_500);
  assert.ok(g.back);
  // A touch a hair early is the clocks, not cheating: it counts from the turn.
  act(t, b, 'hold', Math.min(now(), g.back - 50));
  tick(g.back + 500 - now());
  act(t, a, 'hold');
  assert.ok(runner(t, a).hold);
  assert.equal(t.of('move:caught').length, 1);
});

test('a press a hair before the guard looks away counts from that moment', () => {
  const t = live(make(3));
  const g = turn(t);
  tick(g.face + 3_000 - 50 - now());
  act(t, t.ids[0], 'hold');
  assert.equal(runner(t, t.ids[0]).hold.from, g.back);
  assert.equal(t.of('move:caught').length, 0);
});

test('a phone that goes silent while holding is safe, stops, and is told', () => {
  const t = make(3);
  t.room.startGame();
  until(t.room, 'LIVE');
  const [a] = t.ids;
  const g = nextTurn(t);
  act(t, a, 'hold');
  const from = now();
  tick(200);
  act(t, a, 'still');
  tick(g.face + SETTLE + 50 - now());
  assert.equal(t.of('move:caught').length, 0);
  assert.equal(runner(t, a).d, runDistance(200));
  assert.equal(t.of('move:stop', a).length, 1);
  act(t, a, 'still', from + 400); // a message stuck on the way changes nothing
  assert.equal(t.of('move:caught').length, 0);
  assert.equal(runner(t, a).hold, null);
});

test('dropping while holding stops you where you were; you come back there', () => {
  const t = live(make(3));
  const [a] = t.ids;
  runTo(t, a, now() + 1_000);
  tick(400);
  t.drop(a);
  assert.equal(runner(t, a).d, runDistance(1_000));
  const again = t.join('Kai');
  assert.equal(again, a);
  assert.equal(t.room.publicSnapshot().runners[a].d, runDistance(1_000));
  act(t, a, 'hold');
  assert.ok(runner(t, a).hold);
});

test('a stuck finger lets go after 15 seconds', () => {
  const t = live(make(3));
  const [a] = t.ids;
  runTo(t, a, now() + STUCK + 400);
  assert.equal(runner(t, a).hold, null);
  assert.equal(runner(t, a).d, runDistance(STUCK));
  assert.ok(t.of('move:stop', a).length);
});

test('nonsense times are pulled into the possible', () => {
  const t = live(make(3));
  const [a, b, c] = t.ids;
  const start = now();
  act(t, a, 'hold', start + 60_000);
  assert.equal(runner(t, a).hold.from, start);
  t.room.act(b, 'player:hold', { at: 'soon' });
  assert.equal(runner(t, b).hold.from, start);
  act(t, c, 'hold', 0);
  assert.equal(runner(t, c).hold.from, start, 'never before the round began');
  tick(1_000);
  act(t, a, 'letGo', start - 500);
  assert.equal(runner(t, a).d, 0);
  assert.ok(!t.room.act(a, 'player:letGo').error);
});

test('the finish: the earliest arrival wins, even when its message is slower', () => {
  const t = live(make(4));
  const [a, b, c, d] = t.ids;
  for (const id of [a, b, c]) runner(t, id).d = TRACK - 3;
  runner(t, d).d = 40;
  const from = now();
  act(t, b, 'hold', from);
  tick(50);
  act(t, a, 'hold', from + 50);
  tick(1_550);
  act(t, a, 'still'); // Kai's phone gets through first...
  assert.equal(t.room.phase, 'LIVE');
  tick(100);
  act(t, b, 'still'); // ...but Ana was there 50 ms sooner
  until(t.room, 'FINISH');
  const { why, order } = t.room.publicSnapshot().result;
  assert.equal(why, 'finish');
  assert.deepEqual(order.map((o) => [o.id, o.place, o.points]), [[b, 1, 5], [a, 2, 4], [c, 3, 3], [d, 4, 2]]);
});

test('reaching the guard just before it faces you beats being caught', () => {
  const t = live(make(3));
  const [a] = t.ids;
  const g = turn(t);
  tick(g.face - 1_600 - now());
  runner(t, a).d = TRACK - 3;
  act(t, a, 'hold');
  tick(2_000);
  act(t, a, 'still');
  assert.equal(t.of('move:caught').length, 0);
  until(t.room, 'FINISH');
  assert.equal(t.room.roundData.result.order[0].id, a);
});

test('race points: level players share, standing still earns nothing, Cold Feet needs half way', () => {
  const t = live(make(8));
  const [a, b, c, d, e, f, g, idle] = t.ids;
  for (const [id, dist] of [[a, 90], [b, 70], [c, 70], [d, 50], [e, 40], [f, 30], [g, 20]]) runner(t, id).d = dist;
  runner(t, b).caught = 1;
  t.room.hostSkip();
  const { why, order } = t.room.roundData.result;
  assert.equal(why, 'time');
  const row = (id) => order.find((o) => o.id === id);
  assert.deepEqual([a, b, c, d, e, f, g, idle].map((id) => row(id).points), [5, 4, 4, 2, 1, 1, 1, 0]);
  assert.deepEqual([a, b, c, d, e, idle].map((id) => row(id).coldFeet), [true, false, true, true, false, false]);
  assert.equal(score(t, a), 6);
  assert.equal(score(t, b), 4);
  assert.equal(score(t, idle), 0);
});

test('Sudden Death: caught is out, last one standing wins, later outs rank higher', () => {
  const t = make(4);
  live(t, 5);
  const { room, ids: [a, b, c, d] } = t;
  assert.equal(room.publicSnapshot().roundType, 'sudden');
  let g = turn(t);
  tick(g.face + 500 - now());
  act(t, a, 'hold');
  assert.equal(t.of('move:caught').at(-1).out, true);
  assert.equal(room.privateSnapshot(a).spotter, true);
  assert.equal(t.of('player:private', a).at(-1).spotter, true, 'their phone hears it at once');
  assert.equal(room.privateSnapshot(b).spotter, false);
  tick(4_000);
  act(t, a, 'hold');
  assert.equal(runner(t, a).hold, null, 'out is out');
  g = turn(t);
  tick(g.face + SETTLE + 100 - now());
  runner(t, c).d = 20;
  act(t, b, 'hold');
  act(t, c, 'hold');
  assert.equal(room.phase, 'FINISH');
  const { why, order } = room.roundData.result;
  assert.equal(why, 'last');
  assert.deepEqual(order.map((o) => [o.id, o.points]), [[d, 10], [c, 8], [b, 6], [a, 4]]);
  until(room, 'GAME_END');
  assert.deepEqual(room.publicSnapshot().end.winners, [d]);
});

test('Sudden Death: everyone caught in the same look, the farthest wins', () => {
  const t = make(3);
  t.room.startGame();
  live(t, 5);
  t.room.setPhase('LIVE'); // the real guard again
  const [a, b, c] = t.ids;
  const g = nextTurn(t);
  [a, b, c].forEach((id, i) => { runner(t, id).d = [10, 30, 20][i]; act(t, id, 'hold'); });
  while (now() < g.face + 400) { tick(BEAT); for (const id of t.ids) act(t, id, 'still'); }
  assert.equal(t.of('move:caught').length, 3);
  assert.equal(t.room.phase, 'LIVE', 'waits until everyone in this look has been judged');
  tick(SETTLE);
  assert.equal(t.room.phase, 'FINISH');
  assert.deepEqual(t.room.roundData.result.order.map((o) => o.id), [b, c, a]);
});

test('Sudden Death leaves out phones that are away; they whistle when they return', () => {
  const t = make(4);
  t.room.startGame();
  t.drop(t.ids[3]);
  live(t, 5);
  assert.equal(t.room.roundData.runners.size, 3);
  t.join('Lee');
  assert.deepEqual(t.room.privateSnapshot(t.ids[3]).whistle, true);
});

test('the Whistle in the final: it really turns, once each, and nobody hears who or that it is coming', () => {
  const t = make(4);
  t.room.startGame();
  live(t, 5);
  t.room.setPhase('LIVE');
  const { room, ids: [a, b, c, d] } = t;
  room.act(b, 'player:whistle');
  assert.equal(room.roundData.whistling, null, 'runners in the final have no whistle');
  runner(t, a).out = { n: 0, d: 0 };
  runner(t, d).out = { n: 0, d: 0 };
  const at = now();
  room.act(a, 'player:whistle');
  room.act(d, 'player:whistle'); // the guard is busy: not used up
  assert.equal(room.privateSnapshot(a).whistle, false);
  assert.equal(room.privateSnapshot(d).whistle, true);
  act(t, b, 'hold');
  const g = nextTurn(t);
  assert.ok(g.at - at <= 2_020, 'no sooner than it could by itself, and soon');
  assert.equal(t.of('move:whistle').length, 0, 'nothing public before it looks');
  const publicSoFar = JSON.stringify(t.sent.filter((m) => m.to !== a));
  assert.ok(!/"by"|goodWhistles|whistling|nextAt/.test(publicSoFar));
  runTo(t, b, g.face + 200);
  assert.deepEqual(t.of('move:whistle'), [{}]);
  assert.deepEqual(t.of('move:caught').map((m) => m.id), [b]);
  tick(SETTLE);
  assert.equal(room.phase, 'FINISH');
  assert.equal(room.roundData.result.order.find((o) => o.id === a).whistle, true);
  assert.equal(room.roundData.result.order.find((o) => o.id === d).whistle, false);
});

test('the guard: enough notice, nothing sent early, 1 fake in 4 and never two in a row', () => {
  const t = make(3, { seed: 3 });
  const { room } = t;
  room.startGame();
  for (let game = 0; game < 12; game++) {
    // Nobody runs, so every round goes the full time.
    until(room, 'GAME_END');
    room.startGame();
  }
  const guards = t.all('move:guard');
  const backs = t.all('move:back');
  for (const m of guards) {
    assert.ok(m.payload.at - m.at >= LEAD - 20 && m.payload.at - m.at <= LEAD, 'one lead, never more');
    assert.equal(m.payload.back, null, 'how long it looks is a secret');
    const back = backs.find((x) => x.at > m.at && x.at < m.at + 7_000 && x.payload.n === m.payload.n);
    if (!back) continue;
    assert.ok(back.payload.at - back.at <= LEAD);
    const look = back.payload.at - m.payload.face;
    assert.ok(look >= 2_000 && look <= 4_000, `${look}`);
  }
  const kinds = guards.map((m) => m.payload.kind);
  const fakes = kinds.filter((k) => k === 'fake').length;
  assert.ok(fakes / kinds.length > 0.18 && fakes / kinds.length < 0.32, `${fakes} of ${kinds.length}`);
  let last = null;
  for (const m of t.sent) {
    if (m.event === 'room:state' && m.payload.phase === 'READY') last = null; // a new round
    if (m.event !== 'move:guard') continue;
    assert.ok(!(last === 'fake' && m.payload.kind === 'fake'), 'two fakes in a row');
    last = m.payload.kind;
  }
  const lengths = new Set(guards.map((m) => m.payload.face - m.payload.at));
  assert.deepEqual([...lengths].sort((x, y) => y - x), [1_000, 900, 800, 700, 600]);
  // The room state may not leak a plan either.
  for (const m of t.all('room:state')) {
    const g = m.payload.guard;
    if (g) assert.ok(g.at <= m.at + LEAD && (g.back === null || g.back <= m.at + LEAD));
  }
});

test('Gentle mode: longer warnings and no fakes', () => {
  const t = make(3, { difficulty: 'gentle' });
  t.room.startGame();
  until(t.room, 'GAME_END');
  const guards = t.of('move:guard');
  assert.ok(guards.length > 20);
  assert.ok(guards.every((m) => m.kind === 'turn'));
  assert.equal(guards[0].face - guards[0].at, 1_500);
});

test('Hard and Extra hard: it looks far more often, and still gives fair warning', () => {
  const looks = (difficulty) => {
    const t = make(3, { difficulty, seed: 3 });
    for (let game = 0; game < 4; game++) { t.room.startGame(); until(t.room, 'GAME_END'); }
    const guards = t.of('move:guard');
    const starts = t.of('room:state').filter((m) => m.phase === 'LIVE');
    assert.ok(starts.every((m) => m.guard || guards.every((g) => g.at < m.timer.serverNow || g.at >= m.timer.serverNow + 1_980)), 'time to run at the start');
    const warnings = { hard: [600, 560, 520, 480, 450], extra: [500, 475, 450, 425, 400] }[difficulty];
    if (warnings) assert.deepEqual([...new Set(guards.map((m) => m.face - m.at))].sort((x, y) => y - x), warnings);
    return guards.length;
  };
  const hard = looks('hard');
  const ratio = hard / looks('normal');
  assert.ok(ratio > 1.6 && ratio < 2.3, `${ratio}`);
  assert.ok(looks('extra') > hard * 1.1, 'and more again');
  assert.equal(dontMoveMode.settings[0].validate('toString'), false);
});

test('caught in a race: a whistle that makes the guard turn round', () => {
  const t = make(3);
  t.room.startGame();
  until(t.room, 'LIVE');
  const { room, ids: [a, b, c] } = t;
  const has = (id) => room.privateSnapshot(id).whistle;
  room.act(a, 'player:whistle');
  assert.equal(room.roundData.whistling, null, 'nothing before a catch');
  let g = nextTurn(t);
  tick(g.face + 300 - now());
  act(t, a, 'hold');
  assert.deepEqual([a, b, c].map(has), [true, false, false]);
  assert.equal(t.of('player:private', a).at(-1).whistle, true, 'their phone hears it at once');
  assert.equal(t.of('player:private', a).at(-1).spotter, false);
  room.act(a, 'player:whistle');
  assert.equal(has(a), true, 'not used up while it looks');

  const { look } = room.roundData;
  while (!look.back || now() < look.back) tick(20);
  const planned = room.roundData.nextAt;
  room.act(a, 'player:whistle');
  assert.equal(has(a), false);
  for (const id of t.ids) act(t, id, 'hold');
  g = nextTurn(t);
  assert.equal(g.n, look.n + 1, 'the very next move, and a real one');
  assert.ok(g.at >= look.back + 2_000 && g.at <= Math.min(planned, look.back + 2_020), 'there is still time to run');
  runTo(t, b, g.face - 100);
  assert.equal(t.of('move:whistle').length, 0);
  act(t, a, 'letGo');
  act(t, c, 'letGo');
  runTo(t, b, g.face + 200);
  assert.equal(t.of('move:whistle').length, 1);
  assert.deepEqual([...room.roundData.goodWhistles], [a], 'the whistle got Ana');
  assert.deepEqual([a, b, c].map(has), [false, true, false]);
  room.hostSkip();
  assert.equal(room.roundData.result.order.find((o) => o.id === a).whistle, true);
  until(room, 'LIVE');
  assert.deepEqual(t.ids.map(has), [false, false, false], 'a new race starts without');
});

test('getting caught by your own whistle earns nothing', () => {
  const t = make(3);
  t.room.startGame();
  until(t.room, 'LIVE');
  const [a] = t.ids;
  runner(t, a).caught = 1;
  t.room.act(a, 'player:whistle');
  act(t, a, 'hold');
  runTo(t, a, nextTurn(t).face + 200);
  assert.equal(t.of('move:caught').length, 1);
  assert.equal(t.room.roundData.goodWhistles.size, 0);
});

test('a pause before the guard has turned gives the whistle back', () => {
  const t = live(make(3));
  const [a] = t.ids;
  runner(t, a).caught = 1;
  t.room.roundData.nextAt = Infinity;
  t.room.act(a, 'player:whistle');
  assert.equal(t.room.privateSnapshot(a).whistle, false);
  t.room.pauseTimer();
  assert.equal(t.room.privateSnapshot(a).whistle, true);
});

test('the closest call starts the next round faster, until the guard looks', () => {
  const t = live(make(3));
  const { room, ids: [a, b] } = t;
  assert.equal(room.publicSnapshot().boost, null);
  room.roundData.closest = { id: a, margin: 20, n: 1, d: 5 };
  room.hostSkip();
  until(room, 'READY');
  assert.equal(room.publicSnapshot().boost, a);
  until(room, 'LIVE');
  room.clearEvents();
  act(t, a, 'hold');
  act(t, b, 'hold');
  tick(1_000);
  act(t, a, 'letGo');
  act(t, b, 'letGo');
  assert.equal(runner(t, a).d, BOOST * runner(t, b).d);
  room.pauseTimer();
  room.resumeTimer();
  room.clearEvents();
  assert.equal(room.publicSnapshot().boost, a, 'a pause keeps it');
  runner(t, a).d = TRACK - 30;
  const from = now();
  runTo(t, a, from + runTime(30 / BOOST) + 200);
  assert.ok(Math.abs(runner(t, a).finishedAt - from - runTime(30 / BOOST)) < 1, 'arrives at the right moment');
  runner(t, a).finishedAt = null;
  room.clearEvents();
  const g = turn(t);
  tick(g.face + 3_100 - now());
  act(t, a, 'hold');
  assert.equal(t.of('move:run').at(-1).k, 1, 'it looked: back to normal');
  assert.equal(room.publicSnapshot().boost, null);
  room.pauseTimer();
  room.resumeTimer();
  assert.equal(room.publicSnapshot().boost, null, 'and a pause does not bring it back');
});

test('pause: everyone stops unharmed, and the guard starts over with full notice', () => {
  const t = make(3);
  const { room, ids: [a] } = t;
  room.startGame();
  until(room, 'LIVE');
  const g = nextTurn(t);
  act(t, a, 'hold');
  runTo(t, a, g.face - 50);
  room.pauseTimer();
  assert.equal(runner(t, a).hold, null);
  const { d } = runner(t, a);
  assert.ok(d > 0);
  assert.equal(room.publicSnapshot().guard, null);
  tick(5_000);
  act(t, a, 'hold');
  assert.equal(runner(t, a).hold, null, 'nothing counts while paused');
  assert.equal(t.of('move:caught').length, 0);
  room.resumeTimer();
  const at = now();
  assert.ok(nextTurn(t).at >= at + 2_000 || t.of('move:guard').at(-1).kind === 'fake');
  assert.equal(runner(t, a).d, d);
});

test('a pause right after the finish still ends the round', () => {
  const t = live(make(3));
  const [a] = t.ids;
  runner(t, a).d = TRACK - 1;
  runTo(t, a, now() + 1_000);
  assert.equal(t.room.phase, 'LIVE');
  t.room.pauseTimer();
  t.room.resumeTimer();
  assert.equal(t.room.phase, 'FINISH');
});

test('handicap: last place locks somebody out of the next start', () => {
  const t = live(make(4, { handicap: true }));
  const { room, ids: [a, b, c, d] } = t;
  const pick = (by, id) => room.act(by, 'player:lockOut', { id });
  [a, b, c].forEach((id, i) => { runner(t, id).d = 80 - 10 * i; });
  runner(t, d).d = 10;
  room.hostSkip();
  until(room, 'BREAK');
  assert.deepEqual(room.publicSnapshot().handicap, { by: d, target: null });
  pick(a, b); pick(d, d); pick(d, 'nobody'); room.act(d, 'player:lockOut', null);
  assert.equal(room.publicSnapshot().handicap.target, null, 'only last place, and only somebody else');
  pick(d, a);
  pick(d, b);
  assert.equal(room.publicSnapshot().handicap.target, a, 'once');
  assert.ok(room.timer.endsAt - now() <= 3_000);
  until(room, 'LIVE');
  room.clearEvents();
  const start = now();
  assert.equal(room.publicSnapshot().lock.until - start, LOCKOUT);
  for (const id of [a, b]) act(t, id, 'hold');
  assert.deepEqual([a, b].map((id) => !!runner(t, id).hold), [false, true]);
  tick(1_000);
  room.pauseTimer();
  tick(9_000);
  room.resumeTimer();
  room.clearEvents();
  assert.equal(room.publicSnapshot().lock.until - now(), LOCKOUT - 1_000, 'a pause doesn’t shorten it');
  // The guard turns just before it ends: locked until it looks away, and safe.
  const g = turn(t);
  tick(g.face + 1_500 - now());
  act(t, a, 'hold');
  assert.equal(t.of('move:caught').length, 0);
  assert.equal(runner(t, a).hold, null);
  tick(1_600);
  act(t, a, 'hold');
  assert.ok(runner(t, a).hold);
  room.hostSkip();
  until(room, 'READY');
  assert.equal(room.publicSnapshot().lock, null, 'only that one start');
});

test('handicap: nobody picks when it is off or all are level; no pick, no lock; kicks', () => {
  const next = (o, score) => {
    const t = live(make(4, o));
    if (score) runner(t, t.ids[0]).d = 50;
    t.room.hostSkip();
    until(t.room, 'BREAK');
    return t;
  };
  assert.equal(next({}, true).room.publicSnapshot().handicap, null);
  assert.equal(next({ handicap: true }, false).room.publicSnapshot().handicap, null);
  const t = next({ handicap: true }, true);
  const { by } = t.room.publicSnapshot().handicap;
  const target = t.ids.find((id) => id !== by);
  t.room.act(by, 'player:lockOut', { id: target });
  t.room.removePlayer(target);
  assert.equal(t.room.publicSnapshot().handicap.target, null);
  t.room.removePlayer(by);
  assert.equal(t.room.publicSnapshot().handicap, null);
  until(t.room, 'LIVE');
  assert.equal(t.room.publicSnapshot().lock, null);
});

test('items: a long run wins one, once per run and one at a time', () => {
  const t = live(make(3, { items: true }));
  const [a, b] = t.ids;
  runTo(t, a, now() + 2_900);
  assert.equal(t.of('move:item').length, 0);
  runTo(t, a, now() + 400);
  assert.equal(t.of('move:item').length, 1);
  assert.equal(t.room.publicSnapshot().runners[a].item, t.of('move:item')[0].item);
  runner(t, a).item = null;
  runTo(t, a, now() + 4_000);
  assert.equal(t.of('move:item').length, 1, 'this run already had its item');
  for (let i = 0; i < 5; i++) { runTo(t, b, now() + 1_000); act(t, b, 'letGo'); }
  assert.equal(runner(t, b).item, null, 'short runs win nothing');
  const off = live(make(3));
  runTo(off, off.ids[0], now() + 5_000);
  assert.equal(off.of('move:item').length, 0);
});

test('the tire: whoever is just ahead is down, and is never caught by it', () => {
  const t = live(make(4, { items: true }));
  const { room, ids: [a, b, c, d] } = t;
  [[a, 10], [b, 30], [c, 20], [d, 5]].forEach(([id, dist]) => { runner(t, id).d = dist; });
  runner(t, a).item = 'tire';
  act(t, c, 'hold');
  tick(500);
  room.act(a, 'player:item');
  assert.equal(runner(t, a).item, null);
  assert.equal(t.of('move:tire')[0].id, c, 'the closest one ahead');
  assert.equal(runner(t, c).hold, null);
  assert.equal(runner(t, c).d, 20 + runDistance(500));
  act(t, c, 'still');
  assert.equal(t.of('move:stop', c).length, 0, 'the finger may stay down');
  act(t, c, 'hold');
  assert.equal(runner(t, c).hold, null);
  tick(STUN);
  act(t, c, 'hold');
  assert.ok(runner(t, c).hold);
  // The leader's goes backwards. The guard looks before they're up: safe until it's over.
  const g = turn(t, { warn: 500 });
  tick(g.at - now());
  runner(t, b).item = 'tire';
  room.act(b, 'player:item');
  assert.equal(t.of('move:tire')[1].id, c);
  tick(STUN + 200);
  act(t, c, 'hold');
  assert.equal(t.of('move:caught').length, 0);
  runner(t, a).item = 'tire';
  room.act(a, 'player:item');
  assert.equal(runner(t, a).item, 'tire', 'nothing while it looks');
  tick(3_000);
  act(t, c, 'hold');
  assert.ok(runner(t, c).hold);
});

test('the mirror saves you once, where you stand', () => {
  const t = make(3, { items: true });
  live(t, 5); // out would be out
  const [a] = t.ids;
  runner(t, a).item = 'mirror';
  const from = now();
  act(t, a, 'hold');
  let g = turn(t);
  runTo(t, a, g.face + 300);
  assert.equal(t.of('move:caught').length, 0);
  assert.deepEqual(t.of('move:saved')[0], { id: a, n: g.n, d: runDistance(g.face - from) });
  act(t, a, 'hold');
  assert.equal(t.of('move:caught').length, 0, 'the same look can’t catch them any more');
  assert.equal(runner(t, a).d, runDistance(g.face - from));
  tick(3_000);
  g = turn(t);
  act(t, a, 'hold');
  runTo(t, a, g.face + 300);
  assert.equal(t.of('move:caught').length, 1);
});

test('the rocket: faster for a moment, without slowing down after, and still caught', () => {
  const t = live(make(3, { items: true }));
  const [a, b] = t.ids;
  runner(t, a).item = runner(t, b).item = 'rocket';
  const from = now();
  act(t, a, 'hold');
  tick(1_000);
  act(t, a, 'still');
  t.room.act(a, 'player:item');
  runTo(t, a, from + 4_000);
  act(t, a, 'letGo');
  const want = runDistance(1_000) + ROCKET.k * (runDistance(3_000) - runDistance(1_000)) + (runDistance(4_000) - runDistance(3_000));
  assert.ok(Math.abs(runner(t, a).d - want) < 1e-9, `${runner(t, a).d} ${want}`);
  const g = turn(t);
  act(t, b, 'hold');
  runTo(t, b, g.face - 500);
  t.room.act(b, 'player:item');
  runTo(t, b, g.face + 300);
  assert.equal(t.of('move:caught').length, 1);
  runner(t, a).item = 'rocket';
  tick(3_000);
  runner(t, a).d = TRACK - 9;
  act(t, a, 'hold');
  const go = now();
  t.room.act(a, 'player:item');
  runTo(t, a, go + 1_600);
  assert.ok(Math.abs(runner(t, a).finishedAt - go - runTime(3)) < 1, 'arrives at the right moment');
});

test('kicks: the round goes on, and the final notices who is left', () => {
  const t = make(4);
  live(t, 5);
  const [a, b, c, d] = t.ids;
  runner(t, a).out = { n: 0, d: 5 };
  runner(t, b).out = { n: 0, d: 5 };
  t.room.removePlayer(c);
  assert.equal(t.room.phase, 'FINISH');
  assert.equal(t.room.roundData.result.order[0].id, d);
  t.room.removePlayer(a);
  assert.ok(!t.room.publicSnapshot().result.order.some((o) => o.id === a));
  t.room.removePlayer(b);
  assert.equal(t.room.phase, 'GAME_END');
});

test('a latecomer runs from the next round', () => {
  const t = live(make(3));
  const late = t.join('Zed');
  act(t, late, 'hold');
  assert.equal(runner(t, late), undefined);
  t.room.hostSkip();
  until(t.room, 'LIVE');
  assert.ok(runner(t, late));
});

test('a tie goes to whoever was caught least; still level, they share it', () => {
  const t = live(make(3));
  const [a, b, c] = t.ids;
  for (const id of [a, b]) t.room.players.get(id).score = 9;
  t.room.gameData.stats = { [a]: { caught: 2, fakes: 0 }, [b]: { caught: 1, fakes: 0 } };
  t.room.players.get(c).score = 3;
  t.room.endGame();
  assert.deepEqual(t.room.publicSnapshot().end.winners, [b]);
  t.room.startGame();
  t.room.endGame();
  assert.deepEqual(t.room.publicSnapshot().end.winners, [], 'nobody scored, nobody won');
});

test('a full game with fake players', () => {
  const t = make(5, { seed: 11 });
  const { room, ids } = t;
  // ms from the warning to letting go, per player. The last is always too late.
  const react = { [ids[0]]: 300, [ids[1]]: 450, [ids[2]]: 550, [ids[3]]: 750, [ids[4]]: 1_400 };
  room.startGame();
  const types = [];
  let phase = null;
  for (let i = 0; i < 40_000 && room.phase !== 'GAME_END'; i++) {
    tick(50);
    if (room.phase !== phase) { phase = room.phase; if (phase === 'LIVE') types.push(room.roundData.type); }
    if (room.phase !== 'LIVE') continue;
    const m = room.publicSnapshot().guard; // only what a phone knows
    for (const id of ids) {
      if (room.phase !== 'LIVE') break;
      const r = room.publicSnapshot().runners[id];
      const priv = room.privateSnapshot(id);
      if (priv.spotter) { if (priv.whistle) room.act(id, 'player:whistle'); continue; }
      const over = !m || (m.kind === 'fake' ? now() > m.face : m.back && now() > m.back + 200);
      if (r.from !== null) act(t, id, m && !over && now() >= m.at + react[id] ? 'letGo' : 'still');
      else if (over || now() < m.at) act(t, id, 'hold');
    }
  }
  assert.equal(room.phase, 'GAME_END');
  assert.deepEqual(types, ['race', 'race', 'race', 'race', 'sudden']);
  const { end } = room.publicSnapshot();
  assert.equal(end.winners.length, 1);
  assert.ok(end.stats[ids[4]].caught >= 4, 'the slow one kept getting caught');
  assert.ok(Object.values(end.stats).some((s) => s.fakes > 0));
  assert.ok(t.of('move:whistle').length >= 1);
  assert.ok(t.of('move:caught').some((m) => m.out) && t.of('move:caught').some((m) => !m.out));
  assert.equal(end.result.order[0].points, 10);
  assert.ok(end.closest);
  assert.ok(logs.some((l) => l.includes("⏱ Don't Move") && l.includes('grace used')));
});

test('bots play a whole game by themselves', () => {
  const t = make(1);
  t.room.dev = true;
  t.room.setBots(5);
  t.room.applySettings({ handicap: true, items: true });
  t.room.startGame();
  t.room.players.get(t.ids[0]).score = 90; // the one person here isn't last
  until(t.room, 'GAME_END');
  assert.ok(t.of('room:state').some((m) => m.lock?.until), 'a bot in last place picks too');
  assert.ok(t.of('move:tire').length && t.of('move:saved').length && t.of('move:run').some((m) => m.k === ROCKET.k), 'bots use every item');
  assert.ok(t.of('move:run').length > 100);
  assert.ok(t.room.gameData.winners.length >= 1);
  t.room.destroy();
});

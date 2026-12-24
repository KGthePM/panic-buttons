// Sewer Slap mode tests (docs/SPEC-sewer-slap.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { leftOf, rightOf, neighborsOf } from '../server/engine/ring.js';
import { sewerSlapMode, LEAD, RUMBLE, GRACE, STREAK, STREAK_BONUS, kingHealth } from '../server/modes/sewer-slap.js';

let logs;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  logs = [];
  mock.method(console, 'log', (...a) => logs.push(a.join(' ')));
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { sewerSlapMode.yanks = false; mock.timers.reset(); mock.restoreAll(); });
const tick = (ms) => mock.timers.tick(ms);
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

function make(n = 4, { difficulty = 'normal', seed = 7 } = {}) {
  const sent = [];
  const listeners = [];
  const sockets = new Map();
  const send = (to, event, payload) => {
    const m = { to, event, payload: structuredClone(payload), at: Date.now() };
    sent.push(m);
    for (const fn of listeners) fn(m);
  };
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { 'sewer-slap': sewerSlapMode }, roomCode: 'SEWR', seed });
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('sewer-slap');
  room.applySettings({ difficulty });
  const of = (event, to) => sent.filter((m) => m.event === event && (!to || m.to === to)).map((m) => m.payload);
  return { room, ids, join, sent, listeners, of, drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const toRing = ({ room, ids }, order = ids) => { room.startGame(); for (const id of order) room.act(id, 'player:ringTap'); };
const until = (room, phase) => { for (let i = 0; i < 20_000 && room.phase !== phase; i++) tick(20); assert.equal(room.phase, phase); };
const score = (room, id) => room.players.get(id).score;

// A LIVE round whose only pop is one we choose, opening in RUMBLE ms.
function onePop(t, { id = t.ids[0], kind = 'dweller', window = 900, type, king = null } = {}) {
  const { room } = t;
  if (!room.ring.length) toRing(t);
  if (room.phase !== 'LIVE') until(room, 'LIVE');
  if (type) Object.assign(room.roundData, { type, king });
  room.clearEvents();
  const pop = { n: ++room.gameData.popSeq, id, kind, at: Date.now() + RUMBLE, window, rumble: RUMBLE, slaps: [], claims: [], done: null };
  room.roundData.pops.set(pop.n, pop);
  return pop;
}
const slap = (t, pop, r, id = pop.id) => t.room.act(id, 'player:slap', { n: pop.n, r });
const yank = (t, pop, r, id) => t.room.act(id, 'player:yank', { n: pop.n, r });

test('ring: the next tap sits on your left, and it wraps', () => {
  const ring = ['a', 'b', 'c', 'd'];
  assert.equal(leftOf(ring, 'a'), 'b');
  assert.equal(rightOf(ring, 'a'), 'd');
  assert.equal(leftOf(ring, 'd'), 'a');
  assert.deepEqual(neighborsOf(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(neighborsOf(ring, 'nobody'), []);
});

test('ring setup follows the taps; the host can redo it, nobody else', () => {
  const t = make(4);
  const { room, ids: [a, b, c, d] } = t;
  toRing(t, [a, c, b]);
  room.act(c, 'player:ringTap'); // twice is once
  assert.equal(room.publicSnapshot().ringDone, false);
  assert.ok(room.act(b, 'player:redoRing').error);
  room.act(a, 'player:redoRing');
  assert.deepEqual(room.ring, []);
  for (const id of [a, d, c, b]) room.act(id, 'player:ringTap');
  assert.equal(room.publicSnapshot().ringDone, true);
  assert.deepEqual([room.privateSnapshot(a).left, room.privateSnapshot(a).right], [d, b]);
  until(room, 'LIVE');
  assert.equal(room.round, 1);
});

test('ring setup does not wait for a phone that dropped, and the host can skip it', () => {
  const t = make(4);
  toRing(t, t.ids.slice(0, 3));
  t.drop(t.ids[3]);
  assert.equal(t.room.publicSnapshot().ringDone, true);
  const u = make(4);
  toRing(u, [u.ids[2]]);
  u.room.hostSkip();
  assert.deepEqual(u.room.ring, [u.ids[2], u.ids[0], u.ids[1], u.ids[3]]);
});

test('the same table keeps its ring for the next game', () => {
  const t = make(3);
  toRing(t, [t.ids[0], t.ids[2], t.ids[1]]);
  until(t.room, 'LIVE');
  t.room.endGame();
  t.room.startGame();
  assert.deepEqual(t.room.ring, [t.ids[0], t.ids[2], t.ids[1]]);
  assert.equal(t.room.publicSnapshot().ringDone, true);
});

test('a latecomer sits down between the last player and the first, up to 8', () => {
  const t = make(7);
  toRing(t);
  until(t.room, 'LIVE');
  const late = t.join('Bo');
  const later = t.join('Sam');
  assert.equal(t.room.players.get(late).pending, true);
  until(t.room, 'BREAK');
  until(t.room, 'LIVE');
  assert.equal(t.room.ring.at(-1), late);
  assert.equal(t.room.ring.length, 8);
  assert.equal(t.room.players.get(later).pending, true, 'a ninth waits for the next game');
});

test('slap: points by kind, only the owner, only inside the window', () => {
  const t = make(4);
  const [a, , c] = t.ids;
  for (const [kind, points] of [['dweller', 1], ['golden', 3], ['cop', -2]]) {
    const pop = onePop(t, { kind });
    const before = score(t.room, a);
    tick(RUMBLE + 300);
    slap(t, pop, 300, c); // not Kai's phone, not a neighbor
    slap(t, pop, 300);
    slap(t, pop, 300);
    tick(GRACE);
    assert.equal(score(t.room, a) - before, points);
    assert.equal(t.of('sewer:hit').at(-1).points, points);
  }
  assert.equal(score(t.room, c), 0);
  assert.equal(t.room.gameData.stats[a].cops, 1);
  const late = onePop(t);
  tick(RUMBLE + 950);
  slap(t, late, 950);
  tick(GRACE);
  assert.equal(late.done, null, 'nothing claimed (its own escape timer is not in this test)');
});

test('the quicker tap wins even when it arrives second; an exact tie goes to the owner', () => {
  sewerSlapMode.yanks = true;
  const t = make(4);
  const [a, b] = t.ids;
  let pop = onePop(t);
  tick(RUMBLE + 420);
  yank(t, pop, 410, b); // arrives first...
  tick(80);
  slap(t, pop, 380); // ...but Kai was quicker, on slower wifi
  tick(GRACE);
  assert.deepEqual([score(t.room, a), score(t.room, b)], [1, 0]);
  assert.equal(t.of('sewer:freeze', b).length, 1, 'beaten to it');
  assert.equal(t.of('sewer:freeze', a).length, 0);
  tick(1_000);
  pop = onePop(t);
  tick(RUMBLE + 400);
  yank(t, pop, 400, b);
  slap(t, pop, 400);
  tick(GRACE);
  assert.deepEqual([score(t.room, a), score(t.room, b)], [2, 0]);
  tick(1_000);
  pop = onePop(t);
  tick(RUMBLE + 400);
  slap(t, pop, 390);
  yank(t, pop, 300, b);
  tick(GRACE);
  assert.deepEqual([score(t.room, a), score(t.room, b)], [2, 1]);
  assert.equal(t.of('sewer:hit').at(-1).stolen, true);
  assert.equal(t.room.gameData.stats[b].steals, 1);
});

test('a late Yank freezes for 1 second, and a frozen phone does nothing', () => {
  sewerSlapMode.yanks = true;
  const t = make(4);
  const [, b] = t.ids;
  const pop = onePop(t);
  tick(RUMBLE + 300);
  slap(t, pop, 300);
  tick(GRACE);
  yank(t, pop, 540, b);
  const [f] = t.of('sewer:freeze', b);
  assert.equal(f.until - f.from, 1_000);
  assert.equal(t.room.privateSnapshot(b).frozenUntil, f.until);
  const own = onePop(t, { id: b });
  own.at = Date.now() + 200;
  tick(500);
  slap(t, own, 300);
  assert.equal(own.claims.length, 0);
  tick(500);
  slap(t, own, 800); // thawed
  assert.equal(own.claims.length, 1);
});

test('a good Yank that slow wifi delivered too late is not punished', () => {
  sewerSlapMode.yanks = true;
  const t = make(4);
  const pop = onePop(t);
  tick(RUMBLE + 400);
  slap(t, pop, 400);
  tick(GRACE + 50);
  yank(t, pop, 350, t.ids[1]);
  assert.equal(t.of('sewer:freeze').length, 0);
  assert.equal(score(t.room, t.ids[1]), 0);
});

test('Yanks are off for now: a neighbor can neither take a pop nor freeze', () => {
  const t = make(4);
  const [a, b] = t.ids;
  const pop = onePop(t);
  assert.equal(t.room.publicSnapshot().yanks, false);
  tick(RUMBLE + 300);
  yank(t, pop, 200, b);
  slap(t, pop, 300);
  assert.equal(score(t.room, a), 1, 'nobody to wait for: the points come at once');
  yank(t, pop, 300, b);
  tick(GRACE);
  assert.equal(score(t.room, b), 0);
  assert.equal(t.of('sewer:freeze').length, 0);
});

test('mashing through the rumble freezes the owner', () => {
  const t = make(4);
  const [a] = t.ids;
  const pop = onePop(t);
  tick(RUMBLE - 300);
  slap(t, pop, -300);
  assert.equal(t.of('sewer:freeze', a).length, 1);
  tick(500);
  slap(t, pop, 200);
  assert.equal(pop.claims.length, 0);
});

test('junk from a phone changes nothing', () => {
  sewerSlapMode.yanks = true;
  const t = make(4);
  const [a, b, c] = t.ids;
  const pop = onePop(t);
  slap(t, pop, 300); // from the future
  tick(RUMBLE + 300);
  for (const p of [{}, { n: pop.n }, { n: pop.n, r: '300' }, { n: pop.n, r: NaN }, { n: 'x', r: 300 }]) {
    assert.ok(!t.room.act(a, 'player:slap', p).error);
    t.room.act(b, 'player:yank', p);
  }
  yank(t, pop, 300, c); // across the table
  yank(t, pop, 300, a); // your own
  assert.equal(pop.claims.length, 0);
  assert.equal(t.of('sewer:freeze').length, 0);
});

test('Manhole Mayhem: double points, and whoever knocks the King out gets the bonus, once', () => {
  const t = make(4);
  const [a, b, c] = t.ids;
  const king = { health: 1, max: 5, knockedOutBy: null };
  const hit = (kind) => { const pop = onePop(t, { type: 'mayhem', king, kind }); tick(RUMBLE + 300); slap(t, pop, 300); tick(GRACE); };
  hit('cop');
  assert.equal(score(t.room, a), -4);
  assert.equal(king.health, 1, 'a cop is no help');
  hit('dweller');
  assert.equal(king.health, 0);
  assert.equal(t.of('sewer:hit').at(-1).king.knockedOutBy, a);
  assert.deepEqual([a, b, c].map((id) => score(t.room, id)), [1, 0, 0]);
  hit('golden');
  assert.deepEqual([a, b, c].map((id) => score(t.room, id)), [7, 0, 0]);
});

// Jump to the end of Manhole Mayhem with these scores and golden counts.
function afterMayhem(t, scores, goldens = {}) {
  toRing(t);
  t.room.round = 4;
  until(t.room, 'LIVE');
  assert.equal(t.room.roundData.type, 'mayhem');
  t.ids.forEach((id, i) => { t.room.players.get(id).score = scores[i]; t.room.gameData.stats[id] = { steals: 0, cops: 0, golden: goldens[i] ?? 0, fastest: null }; });
  t.room.hostSkip();
}

test('ties: golden slaps first, then a sudden death with only golden pops for the tied', () => {
  const t = make(4);
  const [a, b, c] = t.ids;
  afterMayhem(t, [9, 9, 9, 2], { 0: 1, 1: 2 });
  assert.equal(t.room.phase, 'GAME_END');
  assert.deepEqual(t.room.publicSnapshot().end.winners, [b]);

  const u = make(4);
  afterMayhem(u, [9, 9, 2, 2]);
  assert.equal(u.room.roundData.type, 'sudden');
  until(u.room, 'LIVE');
  const from = u.sent.length;
  u.listeners.push(({ event, payload: p }) => { if (event === 'sewer:pop' && p.id === a) u.room.after(p.at + 300 - Date.now(), () => slap(u, p, 300)); });
  until(u.room, 'GAME_END');
  const pops = u.sent.slice(from).filter((m) => m.event === 'sewer:pop').map((m) => m.payload);
  assert.ok(pops.length >= 4);
  assert.ok(pops.every((p) => p.kind === 'golden' && [a, b].includes(p.id)));
  assert.deepEqual(u.room.publicSnapshot().end.winners, [a]);
  assert.ok(c);

  const v = make(3);
  afterMayhem(v, [5, 5, 1]);
  until(v.room, 'GAME_END');
  assert.deepEqual(v.room.publicSnapshot().end.winners, v.ids.slice(0, 2), 'still level: they share it');
});

test('the pop plan: enough notice, never too many, no lid too soon, shared out evenly', () => {
  for (const n of [3, 5, 8]) for (const gentle of [false, true]) {
    const t = make(n, { difficulty: gentle ? 'gentle' : 'normal', seed: n });
    toRing(t);
    const kinds = {};
    for (let round = 1; round <= 5; round++) {
      until(t.room, 'LIVE');
      const from = t.sent.length;
      const { endsAt } = t.room.timer;
      const mayhem = round === 5;
      while (t.room.phase === 'LIVE') tick(20);
      const msgs = t.sent.slice(from).filter((m) => m.event === 'sewer:pop');
      const pops = msgs.map((m) => m.payload);
      assert.ok(msgs.every((m) => Math.abs(m.payload.at - m.at - LEAD) <= 20));
      assert.ok(pops.length >= (mayhem ? 15 : 14), `only ${pops.length} pops`);
      for (const p of pops) {
        kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
        assert.ok(p.at + p.window + GRACE <= endsAt);
        const live = pops.filter((q) => q.at <= p.at && q.at + q.window > p.at).length;
        assert.ok(live <= Math.min(n, mayhem || endsAt - p.at <= 10_000 ? 3 : 2));
        const next = pops.find((q) => q.id === p.id && q.at > p.at);
        assert.ok(!next || next.at - RUMBLE >= p.at + p.window);
        if (p.kind === 'golden') assert.equal(p.window, gentle ? 585 : 450);
      }
      const each = t.ids.map((id) => pops.filter((p) => p.id === id).length);
      assert.ok(Math.max(...each) - Math.min(...each) <= 3, `uneven: ${each}`);
      const plain = pops.filter((p) => p.kind === 'dweller').map((p) => p.window);
      if (!mayhem) assert.ok(plain[0] > plain.at(-1));
      assert.equal(t.of('sewer:gone').filter((g) => g.why === 'escaped').length > 0, true);
    }
    assert.ok(kinds.golden > 0);
    assert.equal(!!kinds.cop, !gentle);
  }
});

test('a dropped phone gets no pops until it is back; a kick closes the ring', () => {
  const t = make(4);
  const [a, b, c, d] = t.ids;
  toRing(t);
  until(t.room, 'LIVE');
  while (!t.of('sewer:pop').some((p) => p.id === b)) tick(20);
  t.drop(b);
  assert.equal(t.of('sewer:gone').at(-1).why, 'stuck');
  const from = t.sent.length;
  tick(8_000);
  assert.ok(!t.sent.slice(from).some((m) => m.event === 'sewer:pop' && m.payload.id === b));
  assert.equal(t.join('Ana'), b);
  tick(8_000);
  assert.ok(t.sent.slice(from).some((m) => m.event === 'sewer:pop' && m.payload.id === b));
  t.room.removePlayer(b);
  assert.deepEqual([t.room.privateSnapshot(a).left, t.room.privateSnapshot(a).right], [c, d]);
  until(t.room, 'BREAK');
  t.room.removePlayer(c);
  t.room.removePlayer(d);
  assert.equal(t.room.phase, 'GAME_END');
});

test('pause calls off what was coming; resume starts again with full notice', () => {
  const t = make(4);
  toRing(t);
  until(t.room, 'LIVE');
  tick(6_000);
  const open = t.room.publicSnapshot().pops;
  assert.ok(open.length > 0);
  t.room.pauseTimer();
  assert.equal(t.room.publicSnapshot().pops.length, 0);
  const from = t.sent.length;
  tick(30_000);
  slap(t, open[0], 300);
  assert.ok(!t.sent.slice(from).some((m) => m.event.startsWith('sewer:')));
  t.room.resumeTimer();
  tick(20);
  const next = t.sent.slice(from).find((m) => m.event === 'sewer:pop').payload;
  assert.ok(next.at >= Date.now() + LEAD - 20);
  until(t.room, 'BREAK');
});

test('bots play a whole game by themselves', () => {
  const t = make(1);
  t.room.dev = true;
  t.room.setBots(4);
  t.room.startGame();
  t.room.act(t.ids[0], 'player:ringTap');
  until(t.room, 'GAME_END');
  assert.ok(t.of('sewer:hit').length > 40);
  assert.ok(t.room.publicSnapshot().end.winners.length >= 1);
  t.room.destroy();
});

// ---------- Hard and Extra hard ----------
const hitOne = (t, over) => { const pop = onePop(t, over); tick(RUMBLE + 300); slap(t, pop, 300); tick(GRACE); };
test('a Gator: three slaps for 3 points, two fingers are one, two slaps are nothing', () => {
  const t = make(4, { difficulty: 'hard' });
  const [a] = t.ids;
  let pop = onePop(t, { kind: 'gator', window: 1_500 });
  tick(RUMBLE + 800);
  slap(t, pop, 300);
  slap(t, pop, 340); // a second finger
  slap(t, pop, 520);
  assert.deepEqual(t.of('sewer:chomp').map((c) => c.slaps), [1, 2]);
  assert.equal(score(t.room, a), 0);
  slap(t, pop, 760);
  assert.equal(score(t.room, a), 3);
  assert.equal(t.room.roundData.best, null, 'never the quickest slap');
  pop = onePop(t, { kind: 'gator', window: 1_500 });
  tick(RUMBLE + 800);
  slap(t, pop, 300);
  slap(t, pop, 520);
  tick(2_000);
  assert.equal(score(t.room, a), 3);
});

test('a streak: a bonus every 5 hits that Mayhem does not double, and a cop ends it', () => {
  const t = make(4, { difficulty: 'hard' });
  const [a, b] = t.ids;
  for (let i = 0; i < STREAK; i++) hitOne(t);
  assert.equal(score(t.room, a), STREAK + STREAK_BONUS);
  assert.deepEqual(t.room.publicSnapshot().streaks, { [a]: STREAK });
  assert.equal(t.of('sewer:hit').at(-1).bonus, STREAK_BONUS);
  const before = score(t.room, a);
  for (let i = 0; i < STREAK; i++) hitOne(t, { type: 'mayhem' });
  assert.equal(score(t.room, a) - before, 2 * STREAK + STREAK_BONUS);
  hitOne(t, { kind: 'cop' });
  assert.equal(t.of('sewer:cool').at(-1).id, a);
  assert.equal(t.room.roundData.streaks[a], 0);
  assert.equal(t.room.gameData.stats[a].streak, 2 * STREAK);
  assert.equal(t.room.roundData.streaks[b], undefined, 'nobody else noticed');
});

test('a fake out: slap it and you freeze, let it go and the streak is safe', () => {
  const t = make(4, { difficulty: 'extra' });
  const [a] = t.ids;
  hitOne(t);
  hitOne(t, { kind: 'fake', window: 500 });
  assert.equal(score(t.room, a), 1);
  assert.equal(t.of('sewer:freeze', a).length, 1);
  assert.equal(t.of('sewer:gone').at(-1).why, 'fooled');
  assert.equal(t.room.roundData.streaks[a], 0);
});

test('Normal has none of it', () => {
  const t = make(4);
  for (let i = 0; i < STREAK + 1; i++) hitOne(t);
  assert.equal(score(t.room, t.ids[0]), STREAK + 1);
  assert.deepEqual(t.room.publicSnapshot().streaks, {});
});

test('Hard and Extra hard: more pops, everybody the same share, never two at once on a lid', () => {
  for (const n of [3, 5, 8]) for (const difficulty of ['hard', 'extra']) {
    const t = make(n, { difficulty, seed: n });
    toRing(t);
    let ends = 0;
    for (let round = 1; round <= 5; round++) {
      until(t.room, 'LIVE');
      const from = t.sent.length;
      const { endsAt } = t.room.timer;
      while (t.room.phase === 'LIVE') tick(20);
      const pops = t.sent.slice(from).filter((m) => m.event === 'sewer:pop').map((m) => m.payload).sort((x, y) => x.at - y.at);
      for (const p of pops) {
        assert.ok(p.at + p.window + GRACE <= endsAt);
        const next = pops.find((q) => q.id === p.id && q.at > p.at);
        assert.ok(!next || next.at - next.rumble >= p.at + p.window);
        if (p.follows) assert.equal(p.rumble, 0);
      }
      ends += pops.length;
    }
    assert.ok(ends > 40 * n, `only ${ends} pops for ${n}`);
    const all = t.of('sewer:pop');
    const kinds = new Set(all.map((p) => p.kind));
    assert.equal(kinds.has('gator') && kinds.has('golden') && kinds.has('cop'), true);
    assert.equal(kinds.has('fake'), difficulty === 'extra');
    assert.equal(all.some((p) => p.follows), difficulty === 'extra');
    const gators = t.ids.map((id) => all.filter((p) => p.id === id && p.kind === 'gator').length);
    assert.ok(Math.max(...gators) - Math.min(...gators) <= 3, `uneven: ${gators}`);
  }
});

test('missing three in a row brings an easy one', () => {
  const t = make(3, { difficulty: 'extra' });
  toRing(t);
  until(t.room, 'LIVE');
  tick(26_000);
  // Nobody slaps here, so windows longer than any other dweller's turn up.
  assert.ok(t.of('sewer:pop').some((p) => p.kind === 'dweller' && p.window > 780));
});

test('bots finish a game of Extra hard', () => {
  const t = make(1, { difficulty: 'extra' });
  t.room.dev = true;
  t.room.setBots(4);
  t.room.startGame();
  t.room.act(t.ids[0], 'player:ringTap');
  until(t.room, 'GAME_END');
  assert.ok(t.of('sewer:hit').some((h) => h.kind === 'gator'));
  assert.ok(t.of('sewer:hit').some((h) => h.bonus));
  t.room.destroy();
});

// Phones like real ones: each with its own reactions, wrong clock and slow wifi,
// knowing only what was sent to them.
test('a full game with fake phones: every kind, slaps, Yanks, freezes, misses, the King, a winner', () => {
  sewerSlapMode.yanks = true;
  const t = make(5, { seed: 21 });
  const { room, ids } = t;
  let x = 99;
  const rnd = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const scores = {};
  const lags = [15, 40, 90, 150, 220];
  t.listeners.push(({ to, event, payload: p }) => {
    if (to !== 'room') return;
    if (event === 'sewer:hit') Object.assign(scores, p.scores);
    if (event !== 'sewer:pop') return;
    ids.forEach((id, i) => {
      const { left, right } = room.privateSnapshot(id);
      const type = id === p.id ? 'player:slap' : [left, right].includes(p.id) ? 'player:yank' : null;
      if (!type) return;
      if (rnd() > (type === 'player:slap' ? 0.8 : 0.35) * (p.kind === 'cop' ? 0.3 : 1)) return;
      const r = 220 + rnd() * 450;
      setTimeout(() => room.act(id, type, { n: p.n, r }), p.at + r + lags[i] - Date.now());
    });
  });
  toRing(t);
  const seen = [];
  while (room.phase !== 'GAME_END') {
    tick(20);
    const tag = `${room.phase} ${room.roundData?.type ?? ''}`;
    if (seen.at(-1) !== tag) seen.push(tag);
    if (room.phase === 'BREAK') assert.ok(room.publicSnapshot().result.best.r >= 220);
  }
  const round = ['READY normal', 'LIVE normal', 'BREAK normal'];
  assert.deepEqual(seen.slice(0, 15), ['RING ', ...round, ...round, ...round, ...round, 'READY mayhem', 'LIVE mayhem']);
  const hits = t.of('sewer:hit');
  assert.deepEqual([...new Set(hits.map((h) => h.kind))].sort(), ['cop', 'dweller', 'golden']);
  assert.ok(hits.some((h) => h.stolen) && hits.some((h) => !h.stolen));
  assert.ok(t.of('sewer:freeze').length > 0);
  assert.ok(t.of('sewer:gone').some((g) => g.why === 'escaped'));
  assert.ok(hits.some((h) => h.king && h.king.health < kingHealth(5)));
  // Every pop ends exactly once, and the scoreboard is the sum of the hits.
  const ends = [...hits, ...t.of('sewer:gone')].map((e) => e.n);
  assert.equal(new Set(ends).size, ends.length);
  assert.equal(ends.length, t.of('sewer:pop').length);
  const ko = hits.find((h) => h.king?.knockedOutBy)?.king.knockedOutBy;
  for (const id of ids) {
    assert.equal(score(room, id), hits.filter((h) => h.by === id).reduce((s, h) => s + h.points, id === ko ? 3 : 0));
    assert.equal(score(room, id), scores[id]);
  }
  const { end } = room.publicSnapshot();
  assert.ok(end.winners.length >= 1);
  assert.ok(end.winners.every((id) => score(room, id) === Math.max(...ids.map((q) => score(room, q)))));
  assert.ok(logs.some((l) => /⏱ Sewer Slap .*Max reacts \d+ms, delay \d+ms/.test(l)));
  for (const m of t.sent) for (const p of room.players.values()) assert.ok(!JSON.stringify(m.payload).includes(p.token));
});

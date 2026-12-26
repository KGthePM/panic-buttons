// Hot Wire mode tests (docs/SPEC-hot-wire.md). Time is virtual: Date.now is
// stubbed and `advance` fires the room's timer when its deadline is reached.
// Run: node --test test/hot-wire.test.mjs
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { Room } from '../server/engine/Room.js';
import { hotWireMode, neighbours, passTargets, autoLives } from '../server/modes/hot-wire.js';

const realNow = Date.now;
const realLog = console.log;
let clock;
let lagLogs;
beforeEach(() => {
  clock = 1_800_000_000_000;
  Date.now = () => clock;
  lagLogs = [];
  console.log = (...a) => (String(a[0]).startsWith('⏱') ? lagLogs.push(a[0]) : realLog(...a));
});
afterEach(() => { Date.now = realNow; console.log = realLog; });

const NAMES = ['Sam', 'Alex', 'Jo', 'Riley', 'Kim', 'Dana', 'Lee', 'Max', 'Ana', 'Ty'];

// Everything any client receives lands in room.sent: { to, event, payload }.
function makeRoom(n = 5, { settings, seed = 4242 } = {}) {
  const sent = [];
  const sockets = new Map();
  const io = {
    to: (code) => ({ emit: (event, payload) => sent.push({ to: code, event, payload: structuredClone(payload) }) }),
    sockets: { sockets },
    in: () => ({ disconnectSockets: () => {} }),
  };
  const room = new Room({ io, modes: { 'hot-wire': hotWireMode }, roomCode: 'WIRE', seed });
  room.pickMode('hot-wire');
  room.sent = sent;
  room.seat = (name) => {
    const sock = { id: `s-${name}-${sockets.size}`, data: {}, join: () => {} };
    sock.emit = (event, payload) => sent.push({ to: sock.data.playerId, event, payload: structuredClone(payload) });
    sockets.set(sock.id, sock);
    const res = room.joinPlayer({ socket: sock, name });
    assert.ok(!res.error, res.error?.message);
    return res.player;
  };
  for (const name of NAMES.slice(0, n)) room.seat(name);
  if (settings) assert.ok(!room.applySettings(settings).error);
  return room;
}

function advance(room, ms) {
  const target = clock + ms;
  while (room.timerHandle && room.timer.endsAt <= target) {
    clock = room.timer.endsAt;
    clearTimeout(room.timerHandle);
    room.onTimerFired();
  }
  clock = target;
}
function until(room, phase) {
  for (let i = 0; i < 20 && room.phase !== phase; i++) advance(room, room.timer.endsAt - clock);
  assert.equal(room.phase, phase);
}
function start(room) {
  room.setPhase('ARM');
  until(room, 'LIVE');
}
// The same path a socket message takes in server/index.js.
function act(room, id, type, payload = {}) {
  const handler = room.mode.phases[room.phase].actions?.[type];
  if (!handler) return { error: { code: 'WRONG_PHASE' } };
  const res = handler(room, id, payload);
  if (res?.error) return res;
  if (res?.to) room.setPhase(res.to);
  else if (!res?.silent) room.broadcast();
  return res;
}
const hold = (room) => room.roundData.wires[0]; // the only wire, under 6 players
const roundTime = (room) => room.roundData.until - (room.timer.endsAt - clock);
const left = (room, wire = hold(room)) => wire.end - roundTime(room);
const lives = (room, id) => room.gameData.lives.get(id);
const setLives = (room, map) => { for (const [id, n] of Object.entries(map)) room.gameData.lives.set(id, n); };

function openPattern(room) {
  if (clock < hold(room).openAt) advance(room, hold(room).openAt - clock);
}
function draw(room, path, extra = {}) {
  const h = hold(room);
  return act(room, h.holderId, 'player:wireDraw', { n: h.n, i: h.tries, path, ...extra });
}
const press = (room) => act(room, hold(room).holderId, 'player:wireTap', { n: hold(room).n });
const wrongStart = (room) => [(hold(room).pattern[0] + 1) % 9];
function solve(room) {
  if (hold(room).step === 'press') { while (hold(room).step === 'press') press(room); return; }
  openPattern(room);
  while (hold(room)?.step === 'pattern') draw(room, hold(room).pattern);
}
function pass(room, targetId) {
  const h = hold(room);
  return act(room, h.holderId, 'player:wirePass', { n: h.n, targetId });
}
// Walk the wire to a given player.
function giveTo(room, id) {
  for (let i = 0; i < 10 && hold(room).holderId !== id; i++) {
    solve(room);
    const t = passTargets(room);
    pass(room, t.includes(id) ? id : t[0]);
  }
  assert.equal(hold(room).holderId, id);
}

test('full game: passes, wrong lines, jams, booms, lives, Sparks and a winner', () => {
  const room = makeRoom(5);
  room.setPhase('ARM');
  const seen = { wrong: 0, passes: 0, jams: 0, sparks: 0 };
  let steps = 0;
  while (room.phase !== 'GAME_END' && steps++ < 5000) {
    if (room.phase !== 'LIVE') { assert.ok(!JSON.stringify(room.publicSnapshot()).includes('jammedBy'), 'who jammed whom stays secret'); advance(room, 500); continue; }
    for (const p of room.activePlayers()) {
      if (lives(room, p.id) > 0) continue;
      seen.sparks += 1;
      if (!room.roundData.jamBy.has(p.id)) {
        act(room, p.id, 'player:jam', { targetId: room.rng.pick(room.activePlayers().filter((q) => lives(room, q.id) > 0)).id });
        seen.jams += 1;
      }
    }
    if (steps % 7 === 0 && hold(room).step === 'pattern') {
      openPattern(room);
      if (room.phase !== 'LIVE') continue;
      const n = hold(room).n;
      draw(room, wrongStart(room));
      assert.ok(hold(room).n > n, 'a wrong line deals a new pattern');
      seen.wrong += 1;
    }
    openPattern(room);
    if (room.phase !== 'LIVE') continue;
    solve(room);
    advance(room, 400);
    if (room.phase !== 'LIVE') continue;
    pass(room, room.rng.pick(passTargets(room)));
    seen.passes += 1;
    advance(room, 200);
  }
  assert.equal(room.phase, 'GAME_END');
  for (const [k, v] of Object.entries(seen)) assert.ok(v > 0, `${k} happened`);
  const end = room.publicSnapshot().end;
  assert.ok(lives(room, end.winner) > 0, 'the winner still has a life');
  assert.equal([...room.gameData.lives.values()].filter((n) => n > 0).length, 1);
  assert.equal(end.booms.length, room.round);
  const jamHits = {};
  for (const b of end.booms) for (const id of b.jammedBy) jamHits[id] = (jamHits[id] ?? 0) + 1;
  assert.deepEqual(jamHits, end.jamPoints, 'the replay names every jam that scored');
  assert.equal(end.finalDeltas[end.winner], 5);
  assert.equal(end.booms.filter((b) => b.livesLeft === 0).length, 4, 'four players went out');
  // Scores add up to the round history plus the final points.
  const total = {};
  for (const d of [...room.gameData.roundHistory.map((h) => h.deltas), end.finalDeltas]) {
    for (const [id, n] of Object.entries(d)) total[id] = (total[id] ?? 0) + n;
  }
  for (const p of room.activePlayers()) assert.equal(p.score, total[p.id] ?? 0);
});

test('Easy: a full game with no patterns', () => {
  const room = makeRoom(3, { settings: { difficulty: 'easy', lives: 1 } });
  room.setPhase('ARM');
  let presses = 0;
  for (let i = 0; i < 2000 && room.phase !== 'GAME_END'; i++) {
    if (room.phase === 'LIVE') {
      assert.equal(hold(room).step, 'press');
      assert.equal(room.privateSnapshot(hold(room).holderId).hold.pattern, null);
      solve(room);
      pass(room, passTargets(room)[0]);
      presses += 1;
    }
    advance(room, 700);
  }
  assert.equal(room.phase, 'GAME_END');
  assert.ok(presses > 10);
  assert.ok(room.gameData.winner);
});

test('no client ever receives the fuse length, end time or time left', () => {
  for (const seed of [1, 2, 3]) {
    const room = makeRoom(4, { seed });
    start(room);
    const fuse = hold(room);
    assert.ok(fuse.total >= 15_000 && fuse.total <= 35_000);
    const endAt = clock + fuse.total;
    const from = room.sent.length;
    const secrets = new Set([fuse.total, endAt]);
    const note = () => { if (room.phase === 'LIVE') { secrets.add(room.timer.endsAt); secrets.add(left(room)); } };
    note();
    for (let i = 0; room.phase === 'LIVE' && i < 200; i++) {
      if (i === 3) {
        room.pauseTimer();
        secrets.add(room.timer.remainingMs);
        advance(room, 5_000); // real time passes, the fuse doesn't
        room.resumeTimer();
      }
      note();
      room.broadcast(); // e.g. someone rejoining
      openPattern(room);
      if (room.phase !== 'LIVE') break;
      solve(room);
      pass(room, passTargets(room)[0]);
      note();
      advance(room, 300);
    }
    assert.notEqual(room.phase, 'LIVE');
    const live = room.sent.slice(from).filter((m) => m.event !== 'room:state' || m.payload.phase === 'LIVE');
    const snaps = live.filter((m) => m.event === 'room:state');
    assert.ok(snaps.length > 5 && snaps.some((m) => m.payload.timer.paused));
    for (const m of snaps) {
      assert.equal(m.payload.timer.hidden, true);
      assert.equal(m.payload.timer.endsAt, null);
      assert.equal(m.payload.timer.remainingMs, null);
    }
    const numbers = (v) => (typeof v === 'number' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(numbers) : []);
    for (const m of live) {
      for (const n of numbers({ ...m.payload, timer: { ...m.payload?.timer, serverNow: 0 } })) {
        assert.ok(n < 1000 || !secrets.has(n), `${m.event} leaked ${n}`);
      }
      assert.ok(!/fuse|total|stretch|openAt/i.test(JSON.stringify(m.payload)), `${m.event} has a fuse field`);
    }
  }
});

test('the fuse grows with the pattern: per level, plus 25% with Slow patterns (not on Easy)', () => {
  const range = (settings) => {
    const totals = [];
    for (let seed = 1; seed <= 300; seed++) {
      const room = makeRoom(3, { seed, settings });
      start(room);
      totals.push(hold(room).total);
      clearTimeout(room.timerHandle);
    }
    return [Math.min(...totals), Math.max(...totals)];
  };
  for (const [settings, min, max] of [
    [{}, 15_000, 35_000],
    [{ difficulty: 'easy', slowPatterns: true }, 15_000, 35_000],
    [{ difficulty: 'hard' }, 18_000, 42_000],
    [{ difficulty: 'extra' }, 20_000, 47_000],
    [{ slowPatterns: true }, 18_750, 43_750],
    [{ difficulty: 'extra', slowPatterns: true }, 25_000, 58_750],
  ]) {
    const [lo, hi] = range(settings);
    const slack = (max - min) * 0.05;
    assert.ok(lo >= min && lo < min + slack && hi <= max && hi > max - slack, `${JSON.stringify(settings)}: ${lo}-${hi}`);
  }
});

test('dev fast toggle mid-fuse keeps the timer hidden', () => {
  const room = makeRoom(4);
  room.dev = true;
  start(room);
  room.setDevFast(true);
  assert.equal(room.publicSnapshot().timer.endsAt, null);
  assert.equal(room.publicSnapshot().timer.hidden, true);
  until(room, 'BOOM');
  assert.ok(room.publicSnapshot().timer.endsAt, 'the break countdown is public again');
});

test('a pass sends small events, not the room state, and only the holder sees the pattern', () => {
  const room = makeRoom(5);
  start(room);
  openPattern(room);
  const holder = hold(room).holderId;
  const from = room.sent.length;
  solve(room);
  const target = passTargets(room)[0];
  pass(room, target);
  const msgs = room.sent.slice(from);
  assert.ok(!msgs.some((m) => ['room:state', 'player:private'].includes(m.event)));
  assert.deepEqual(msgs.filter((m) => m.to === 'WIRE').map((m) => m.payload), [{ w: hold(room).id, from: holder, to: target, n: hold(room).n }]);
  assert.ok(msgs.filter((m) => m.event === 'wire:hold').every((m) => [holder, target].includes(m.to)));
  assert.ok(msgs.every((m) => JSON.stringify(m.payload).length < 400));
  assert.ok(!JSON.stringify(room.publicSnapshot()).includes('"pattern"'));
  assert.equal(room.privateSnapshot(holder).hold, null);
  assert.deepEqual(room.privateSnapshot(target).hold.pattern, hold(room).pattern);
});

// Default (Normal) is 4/5/6; Hard adds a dot, Extra hard two.
for (const [difficulty, want] of [[undefined, [4, 5, 6]], ['normal', [4, 5, 6]], ['hard', [5, 6, 7]], ['extra', [6, 7, 8]]]) test(`${difficulty ?? 'default'}: patterns grow ${want.join(' → ')} dots with the fuse, fixed once dealt, neighbours only, no dot twice`, () => {
  const room = makeRoom(4, { settings: difficulty && { difficulty } });
  start(room);
  const total = hold(room).total;
  const lengthAt = (burned) => {
    advance(room, left(room) - total * (1 - burned));
    const before = hold(room).pattern;
    openPattern(room);
    assert.equal(hold(room).pattern, before, 'no change mid-pattern');
    draw(room, wrongStart(room));
    const { pattern } = hold(room);
    assert.equal(new Set(pattern).size, pattern.length);
    assert.ok(pattern.every((d, i) => d >= 0 && d < 9 && (i === 0 || neighbours(d, pattern[i - 1]))));
    return pattern.length;
  };
  assert.deepEqual([0.2, 0.51, 0.81].map(lengthAt), want);
});

test('later rounds start on longer patterns, with the fuse to match', () => {
  const startsAt = (difficulty, round) => {
    const room = makeRoom(4, { settings: { difficulty } });
    room.round = round - 1; // ARM counts it up
    start(room);
    assert.equal(room.round, round);
    clearTimeout(room.timerHandle);
    return hold(room).pattern.length;
  };
  const rounds = [1, 2, 3, 4, 5, 6, 12];
  assert.deepEqual(rounds.map((r) => startsAt('normal', r)), [4, 4, 5, 5, 6, 6, 6]);
  assert.deepEqual(rounds.map((r) => startsAt('hard', r)), [5, 5, 6, 6, 6, 6, 6]);
  assert.deepEqual(rounds.map((r) => startsAt('extra', r)), [6, 6, 6, 6, 6, 6, 6]);
  assert.deepEqual(rounds.map((r) => startsAt('easy', r)), [0, 0, 0, 0, 0, 0, 0]);
  const longest = (round) => Math.max(...Array.from({ length: 300 }, (_, seed) => {
    const room = makeRoom(3, { seed });
    room.round = round - 1;
    start(room);
    clearTimeout(room.timerHandle);
    return hold(room).total;
  }));
  // The level makes it longer, every round a little shorter, down to 60%.
  assert.ok(longest(2) > 32_000 && longest(2) <= 33_250);
  assert.ok(longest(3) > 36_000 && longest(3) <= 37_800);
  assert.ok(longest(5) > 36_000 && longest(5) <= 37_600);
  assert.ok(longest(9) > 27_000 && longest(9) <= 28_200);
  assert.ok(longest(20) > 27_000 && longest(20) <= 28_200);
});

test('who starts is random every round, the last loser included', () => {
  for (const alive of [2, 3, 5]) {
    const counts = {};
    const N = 600;
    let repeats = 0;
    const room = makeRoom(5);
    room.setPhase('ARM');
    const ids = room.activePlayers().map((p) => p.id);
    let last = null;
    for (let i = 0; i < N; i++) {
      setLives(room, Object.fromEntries(ids.map((id, k) => [id, k < alive ? 3 : 0])));
      until(room, 'LIVE');
      const id = hold(room).holderId;
      counts[id] = (counts[id] ?? 0) + 1;
      if (id === last) repeats += 1;
      until(room, 'BOOM'); // nobody passes, so the starter is the loser
      last = id;
      until(room, 'ARM');
    }
    clearTimeout(room.timerHandle);
    assert.equal(Object.keys(counts).length, alive);
    for (const n of [...Object.values(counts), repeats]) assert.ok(Math.abs(n / N - 1 / alive) < 0.08, `${alive} alive: ${n} of ${N}`);
  }
});

test('speed-up signals: stage 1 near 60%, stage 2 near 85%', () => {
  for (const seed of [1, 2, 3, 4]) {
    const room = makeRoom(4, { seed });
    start(room);
    const total = hold(room).total;
    const stageAt = (burned) => {
      advance(room, left(room) - total * (1 - burned));
      return room.publicSnapshot().wire.list[0].stage;
    };
    assert.equal(stageAt(0.54), 0);
    assert.equal(stageAt(0.66), 1);
    assert.equal(stageAt(0.79), 1);
    assert.equal(stageAt(0.91), 2);
  }
});

test('late, duplicate, early and out-of-turn messages are ignored', () => {
  const room = makeRoom(5);
  start(room);
  const h = hold(room);
  const holder = h.holderId;
  const other = room.activePlayers().find((p) => p.id !== holder).id;

  const n0 = h.n;
  const same = (why) => { assert.equal(hold(room).n, n0, why); assert.equal(h.step, 'pattern', why); };
  const good = { n: h.n, i: 0, path: [...h.pattern] };
  act(room, holder, 'player:wireDraw', good);
  same('a line sent before the pattern has finished showing does nothing');
  openPattern(room);
  act(room, other, 'player:wireDraw', good);
  act(room, holder, 'player:wireDraw', { ...good, n: h.n - 1 });
  act(room, holder, 'player:wireDraw', { ...good, i: 1 });
  act(room, holder, 'player:wireTap', { n: h.n });
  act(room, holder, 'player:wirePass', { n: h.n, targetId: other });
  for (const path of [undefined, 'nope', {}, [], Array(5000).fill(0)]) act(room, holder, 'player:wireDraw', { ...good, path });
  act(room, holder, 'player:wireDraw', undefined);
  same('late, foreign or broken messages');
  draw(room, h.pattern.slice(0, 3));
  same('an unfinished line is not a wrong one');
  room.pauseTimer();
  draw(room, h.pattern);
  same('paused');
  room.resumeTimer();

  act(room, holder, 'player:wireDraw', good);
  act(room, holder, 'player:wireDraw', good);
  assert.equal(h.step, 'pick');
  assert.equal(hold(room).n, n0, 'a repeated line counts once');
  const target = passTargets(room)[0];
  const msg = { n: hold(room).n, targetId: target };
  act(room, holder, 'player:wirePass', msg);
  const n = hold(room).n;
  act(room, holder, 'player:wirePass', msg);
  assert.equal(hold(room).n, n, 'a repeated pass does nothing');
  assert.equal(hold(room).passes, 1);
});

test('the boom beats a pass that lands at the same moment, and later ones are ignored', () => {
  const room = makeRoom(5);
  start(room);
  solve(room);
  const holder = hold(room).holderId;
  const msg = { n: hold(room).n, targetId: passTargets(room)[0] };
  advance(room, left(room) - 1);
  assert.equal(room.phase, 'LIVE');
  clock += 1; // the fuse is out, but the timer callback hasn't run yet
  assert.ok(act(room, holder, 'player:wirePass', msg).silent);
  assert.equal(hold(room).holderId, holder);
  advance(room, 0);
  assert.equal(room.phase, 'BOOM');
  assert.equal(room.publicSnapshot().boom.id, holder);
  assert.ok(act(room, holder, 'player:wirePass', msg).silent, 'no error toast for a late pass');
  assert.equal(lives(room, holder), 2);
});

// The test above stops the clock. This one races real timers: each pass is sent
// within a few ms of the boom, on either side of it, and only two endings are legal.
test('400 passes raced against the boom on real timers: it always ends one of two ways', async () => {
  Date.now = realNow;
  const rest = (ms) => new Promise((r) => setTimeout(r, ms));
  let inTime = 0;
  const race = async (seed) => {
    const room = makeRoom(4, { seed });
    room.setPhase('ARM');
    room.setPhase('LIVE');
    const from = hold(room).holderId;
    const wire = hold(room);
    wire.step = 'pick';
    const to = passTargets(room)[0];
    const msg = { n: wire.n, targetId: to };
    Object.assign(wire, { stage: 2, end: 20 });
    room.roundData.until = 20;
    room.startTimer(20, { raw: true, hidden: true });
    room.sent.length = 0;
    await rest(14 + (seed % 12));
    act(room, from, 'player:wirePass', msg);
    act(room, from, 'player:wirePass', msg); // a double tap
    await rest(60);
    const passes = room.sent.filter((m) => m.event === 'wire:pass');
    const loser = room.publicSnapshot().boom.id;
    assert.equal(room.phase, 'BOOM');
    assert.ok(passes.length <= 1, 'one pass at most');
    assert.equal(loser, passes.length ? to : from, 'told it passed = safe; not told = it blew on them');
    for (const p of room.players.values()) assert.equal(lives(room, p.id), p.id === loser ? 2 : 3);
    const order = room.sent.filter((m) => m.event === 'wire:pass' || (m.event === 'room:state' && m.payload.phase === 'BOOM')).map((m) => m.event);
    assert.equal(order.lastIndexOf('wire:pass') <= 0, true, 'no phone hears of a pass after the boom');
    inTime += passes.length;
    room.clearTimer();
  };
  for (let batch = 0; batch < 8; batch++) await Promise.all(Array.from({ length: 50 }, (_, i) => race(batch * 50 + i + 1)));
  assert.ok(inTime > 20 && inTime < 380, `both endings happened (${inTime} of 400 in time)`);
});

test('every other living player can be picked, whoever just passed included', () => {
  const room = makeRoom(5);
  start(room);
  const ids = room.activePlayers().map((p) => p.id);
  for (const alive of [5, 4, 3, 2]) {
    const a = hold(room).holderId;
    const b = ids.find((id) => id !== a && lives(room, id) > 0);
    solve(room);
    pass(room, b);
    solve(room);
    const want = ids.filter((id) => id !== b && lives(room, id) > 0);
    assert.equal(want.length, alive - 1);
    assert.deepEqual(room.privateSnapshot(b).hold.targets.toSorted(), want.toSorted());
    pass(room, a);
    assert.equal(hold(room).holderId, a, 'straight back is fine');
    setLives(room, { [ids.findLast((id) => id !== a && lives(room, id) > 0)]: 0 });
  }
});

test('lives: auto by table size, and out at 0', () => {
  assert.deepEqual([3, 6, 7, 10].map(autoLives), [3, 3, 2, 2]);
  assert.ok(makeRoom(3).applySettings({ lives: 5 }).error);
  const room = makeRoom(7);
  room.setPhase('ARM');
  assert.equal(room.publicSnapshot().maxLives, 2);
  for (let i = 0; i < 8 && room.phase !== 'GAME_END'; i++) {
    until(room, 'LIVE');
    const before = new Map(room.gameData.lives);
    until(room, 'BOOM');
    const snap = room.publicSnapshot();
    assert.ok(snap.booms.length >= 1);
    for (const b of snap.booms) {
      before.set(b.id, before.get(b.id) - 1);
      assert.equal(b.livesLeft, before.get(b.id));
      assert.equal(snap.outIds.includes(b.id), lives(room, b.id) === 0);
    }
    assert.deepEqual(before, room.gameData.lives);
    until(room, 'BREAK');
  }
});

test('survival and clutch points land at the boom; a clutch stays secret until then', () => {
  const room = makeRoom(4);
  start(room);
  solve(room);
  const passer = hold(room).holderId;
  const target = passTargets(room)[0];
  advance(room, left(room) - 1_500);
  pass(room, target);
  assert.equal(room.players.get(passer).score, 0);
  assert.deepEqual(room.publicSnapshot().clutch, []);
  until(room, 'BOOM');
  assert.deepEqual(room.publicSnapshot().clutch, [passer]);
  assert.equal(room.players.get(passer).score, 2, 'survived + clutch');
  assert.equal(room.players.get(target).score, 0, 'blew up');
});

test('Jam: Sparks only, once a round, one snapped line, hidden source, +1 on the end screen', () => {
  const room = makeRoom(5);
  start(room);
  const [s1, s2] = room.activePlayers().map((p) => p.id).filter((id) => id !== hold(room).holderId);
  setLives(room, { [s1]: 0, [s2]: 0 });
  const [target, other] = room.activePlayers().map((p) => p.id).filter((id) => ![s1, s2, hold(room).holderId].includes(id));

  assert.ok(act(room, target, 'player:jam', { targetId: other }).error, 'living players cannot jam');
  act(room, s1, 'player:jam', { targetId: s2 });
  assert.equal(room.roundData.jamBy.size, 0, 'not on a Spark');
  const from = room.sent.length;
  act(room, s1, 'player:jam', { targetId: target });
  act(room, s1, 'player:jam', { targetId: other });
  act(room, s2, 'player:jam', { targetId: target });
  assert.deepEqual([...room.roundData.jams.keys()], [target]);
  assert.deepEqual(room.sent.slice(from).filter((m) => m.to === 'WIRE').map((m) => m.payload), [{ targetId: target }]);
  assert.ok(!JSON.stringify(room.publicSnapshot()).includes('jamBy'));

  giveTo(room, target);
  openPattern(room);
  const view = () => room.privateSnapshot(target).hold;
  const { n, pattern } = hold(room);
  const { snapAt } = view();
  assert.equal(snapAt, Math.ceil(pattern.length / 2));
  draw(room, pattern.slice(0, snapAt - 1));
  assert.equal(hold(room).tries, 0, 'too short to snap');
  const snapped = { n, i: 0, path: pattern.slice(0, snapAt) };
  act(room, target, 'player:wireDraw', snapped);
  act(room, target, 'player:wireDraw', snapped);
  assert.equal(hold(room).tries, 1, 'one snap, even if the message repeats');
  assert.equal(hold(room).pattern, pattern, 'same pattern, no new one to learn');
  assert.equal(view().snapAt, null);
  assert.equal(room.sent.at(-1).payload.why, 'jammed');
  draw(room, pattern);
  assert.equal(hold(room).step, 'pick', 'the second line holds');

  until(room, 'BOOM');
  assert.equal(room.publicSnapshot().boom.id, target);
  assert.equal(room.privateSnapshot(s1).jam.hit, true);
  assert.equal(room.players.get(s1).score, 0, 'the scoreboard must not name the jammer');
  assert.ok(!(s1 in room.publicSnapshot().roundResult.deltas));
  room.setPhase('GAME_END');
  assert.equal(room.players.get(s1).score, 1);
  assert.equal(room.players.get(s2).score, 1);
});

test('a Jam that lands while the holder is drawing snaps the finished line; a wrong line keeps it waiting', () => {
  const room = makeRoom(4);
  start(room);
  openPattern(room);
  const holder = hold(room).holderId;
  const spark = room.activePlayers().find((p) => p.id !== holder).id;
  setLives(room, { [spark]: 0 });
  act(room, spark, 'player:jam', { targetId: holder });
  draw(room, wrongStart(room));
  assert.equal(room.roundData.jams.get(holder).used, false);
  openPattern(room);
  draw(room, hold(room).pattern);
  assert.deepEqual([hold(room).step, hold(room).tries], ['pattern', 1]);
  draw(room, hold(room).pattern);
  assert.equal(hold(room).step, 'pick');
});

test('Jam on Easy: the first Pass tap fizzles', () => {
  const room = makeRoom(4, { settings: { difficulty: 'easy' } });
  start(room);
  const holder = hold(room).holderId;
  const spark = room.activePlayers().find((p) => p.id !== holder).id;
  setLives(room, { [spark]: 0 });
  act(room, spark, 'player:jam', { targetId: holder });
  press(room);
  assert.equal(hold(room).step, 'press');
  press(room);
  assert.equal(hold(room).step, 'pick');
});

test('difficulty: only the four levels are accepted, and the TV gets their names', () => {
  const room = makeRoom(3);
  for (const bad of ['brutal', true, 2, null, 'constructor']) assert.ok(room.applySettings({ difficulty: bad }).error, String(bad));
  const snap = room.publicSnapshot();
  assert.equal(snap.settings.difficulty, 'normal');
  const def = snap.settingDefs.find((d) => d.key === 'difficulty');
  assert.deepEqual(def.options.map((o) => def.optionLabels[o]), ['Easy (no pattern)', 'Normal', 'Hard', 'Extra hard']);
});

test('a Jam snaps the line halfway at every length, 4 to 8 dots', () => {
  const halves = {};
  for (const difficulty of ['normal', 'extra']) {
    for (const burned of [0.1, 0.6, 0.82]) {
      const room = makeRoom(4, { settings: { difficulty } });
      start(room);
      const holder = hold(room).holderId;
      const spark = room.activePlayers().find((p) => p.id !== holder).id;
      setLives(room, { [spark]: 0 });
      openPattern(room);
      advance(room, left(room) - hold(room).total * (1 - burned));
      draw(room, wrongStart(room)); // deals one at this point of the fuse
      act(room, spark, 'player:jam', { targetId: holder });
      const { pattern } = hold(room);
      const { snapAt } = room.privateSnapshot(holder).hold;
      openPattern(room);
      draw(room, pattern.slice(0, snapAt));
      assert.deepEqual([hold(room).tries, hold(room).step], [1, 'pattern']);
      draw(room, pattern);
      assert.equal(hold(room).step, 'pick', 'the second line holds');
      halves[pattern.length] = snapAt;
    }
  }
  assert.deepEqual(halves, { 4: 2, 5: 3, 6: 3, 7: 4, 8: 4 });
});

test('slow patterns: slower spark, longer wait before a line counts', () => {
  const show = (settings) => {
    const room = makeRoom(4, { settings });
    start(room);
    // The timer fired LIVE at `clock`, so this is the pattern's whole show time.
    return { stepMs: room.privateSnapshot(hold(room).holderId).hold.stepMs, wait: hold(room).openAt - clock };
  };
  const fast = show({});
  const slow = show({ slowPatterns: true });
  assert.deepEqual([fast.stepMs, slow.stepMs], [180, 480]);
  assert.equal(slow.wait - fast.wait, 4 * 300 + 500);
  for (const [difficulty, dots] of [['hard', 5], ['extra', 6]]) {
    assert.equal(show({ difficulty, slowPatterns: true }).wait - show({ difficulty }).wait, dots * 300 + 500, difficulty);
  }
});

test('a dropped holder keeps the wire and the fuse; offline players are not offered', () => {
  const room = makeRoom(5);
  start(room);
  const holder = room.players.get(hold(room).holderId);
  const n = hold(room).n;
  const before = left(room);
  room.markDisconnected(holder.socketId);
  advance(room, 1_000);
  assert.equal(hold(room).holderId, holder.id);
  room.seat(holder.name); // rejoin
  assert.equal(room.privateSnapshot(holder.id).hold.n, n, 'same pattern after a rejoin');
  assert.equal(left(room), before - 1_000);

  solve(room);
  const gone = passTargets(room)[0];
  room.markDisconnected(room.players.get(gone).socketId);
  assert.ok(!passTargets(room).includes(gone));
  pass(room, gone);
  assert.equal(hold(room).holderId, holder.id, 'the wire stays put');
  // Everyone else offline: someone must still be offered.
  for (const p of room.activePlayers()) if (p.id !== holder.id && p.connected) room.markDisconnected(p.socketId);
  assert.equal(passTargets(room).length, 4);
});

test('kicks: the wire jumps off a kicked holder; one player left ends the game', () => {
  const room = makeRoom(3);
  start(room);
  const holder = hold(room).holderId;
  room.removePlayer(holder);
  assert.equal(room.phase, 'LIVE');
  assert.notEqual(hold(room).holderId, holder);
  assert.equal(room.gameData.booms.length, 0);
  const winner = room.activePlayers().find((p) => p.id !== hold(room).holderId).id;
  room.removePlayer(hold(room).holderId);
  assert.equal(room.phase, 'GAME_END');
  assert.equal(room.publicSnapshot().end.winner, winner);
});

test('late joiners come in next round on the lowest life count', () => {
  const room = makeRoom(4);
  start(room);
  const late = room.seat('Zed');
  assert.equal(late.pending, true);
  assert.equal(room.privateSnapshot(late.id).pending, true);
  assert.ok(!passTargets(room).includes(late.id));
  until(room, 'BOOM');
  until(room, 'ARM');
  assert.equal(lives(room, late.id), 2);
});

test('host: skip blows the wire now, End game has no winner, Play again resets', () => {
  const room = makeRoom(4);
  start(room);
  const holder = hold(room).holderId;
  room.hostSkip();
  assert.equal(room.phase, 'BOOM');
  assert.equal(room.publicSnapshot().boom.id, holder);
  until(room, 'LIVE');
  room.endGame();
  assert.equal(room.publicSnapshot().end.winner, null);
  assert.ok(!room.startGame().error);
  until(room, 'LIVE');
  assert.equal(lives(room, holder), 3);
  assert.equal(room.players.get(holder).score, 0);
});

test('send delays are logged per player at the boom; bad clocks are dropped', () => {
  const room = makeRoom(3);
  start(room);
  openPattern(room);
  const name = room.players.get(hold(room).holderId).name;
  draw(room, wrongStart(room), { at: clock - 40 });
  openPattern(room);
  draw(room, wrongStart(room), { at: clock + 99_999 });
  until(room, 'BOOM');
  assert.equal(lagLogs.length, 1);
  assert.match(lagLogs[0], new RegExp(`${name} 40ms \\(max 40ms\\)`));
});

test('bots alone finish games of 3, 6 and 10', () => {
  for (const n of [3, 6, 10]) {
    const room = makeRoom(3, { seed: n });
    room.dev = true;
    for (const p of [...room.players.values()]) room.removePlayer(p.id);
    room.addBots(n);
    room.setPhase('ARM');
    for (let i = 0; i < 5000 && room.phase !== 'GAME_END'; i++) { room.botsAct(); advance(room, 1_500); }
    assert.equal(room.phase, 'GAME_END');
    assert.ok(room.gameData.winner);
  }
});

// ---------- two wires ----------
// The wire that blows first, and the other one.
function byEnd(room) {
  until(room, 'LIVE');
  advance(room, 6_000);
  assert.equal(room.roundData.wires.length, 2);
  return room.roundData.wires.toSorted((a, b) => a.end - b.end);
}
// Gets this wire to its pick step and passes it to `targetId`.
function passWire(room, wire, targetId) {
  const id = wire.holderId;
  if (wire.step === 'pattern') {
    if (clock < wire.openAt) advance(room, wire.openAt - clock);
    act(room, id, 'player:wireDraw', { n: wire.n, i: wire.tries, path: wire.pattern });
  }
  assert.equal(wire.step, 'pick');
  act(room, id, 'player:wirePass', { n: wire.n, targetId });
  assert.equal(wire.holderId, targetId);
}
const firstBoom = (room, first) => advance(room, left(room, first));

test('from 6 players a second wire lights 6 s in, on somebody else; both blow and each costs a life', () => {
  const small = makeRoom(5);
  start(small);
  advance(small, 6_000);
  assert.equal(small.roundData.wires.length, 1);
  assert.equal(small.publicSnapshot().two, false);

  for (let seed = 1; seed <= 30; seed++) {
    const room = makeRoom(6, { seed });
    start(room);
    assert.equal(room.publicSnapshot().two, true);
    advance(room, 5_999);
    assert.equal(room.publicSnapshot().wire.list.length, 1);
    advance(room, 1);
    const [a, b] = room.publicSnapshot().wire.list;
    assert.notEqual(a.holderId, b.holderId);
    assert.ok(room.privateSnapshot(b.holderId).hold.pattern);
    const [first, second] = room.roundData.wires.toSorted((x, y) => x.end - y.end);
    const hit = [first.holderId, second.holderId];
    firstBoom(room, first);
    assert.equal(room.phase, 'LIVE', 'the other one is still burning');
    assert.deepEqual(room.publicSnapshot().booms.map((x) => x.id), [hit[0]]);
    assert.equal(room.publicSnapshot().boom, null);
    assert.deepEqual(room.publicSnapshot().roundResult, null);
    until(room, 'BOOM');
    assert.deepEqual(room.publicSnapshot().booms.map((x) => x.id), hit);
    for (const p of room.activePlayers()) {
      assert.equal(lives(room, p.id), hit.includes(p.id) ? 2 : 3);
      assert.equal(p.score, hit.includes(p.id) ? 0 : 1, 'only those who never blew up survived');
    }
    room.clearTimer();
  }
});

test('both wires in one pair of hands: one at a time, the first one first', () => {
  const room = makeRoom(7);
  room.setPhase('ARM');
  const [first, second] = byEnd(room);
  const [x, y] = [first.holderId, second.holderId];
  passWire(room, first, y);
  assert.equal(first.step, null, 'it waits');
  assert.equal(room.privateSnapshot(y).hold.w, second.id);
  assert.ok(passTargets(room, y).includes(x));
  passWire(room, second, x);
  assert.equal(room.privateSnapshot(y).hold.w, first.id, 'the waiting one is dealt now');
  assert.ok(first.pattern.length >= 4);
  assert.deepEqual(room.sent.filter((m) => m.to === y && m.event === 'wire:hold').at(-1).payload.w, first.id);
});

test('holding both when one blows: a life gone, the other stays in hand', () => {
  const room = makeRoom(6);
  room.setPhase('ARM');
  const [first, second] = byEnd(room);
  const y = second.holderId;
  passWire(room, first, y);
  firstBoom(room, first);
  assert.equal(lives(room, y), 2);
  assert.equal(second.holderId, y);
  assert.equal(room.privateSnapshot(y).hold.w, second.id);
});

test('out on the first boom: whatever else they held jumps on, and they are a Spark at once', () => {
  const room = makeRoom(6);
  room.setPhase('ARM');
  const [first, second] = byEnd(room);
  const y = second.holderId;
  passWire(room, first, y);
  setLives(room, { [y]: 1 });
  firstBoom(room, first);
  assert.equal(room.phase, 'LIVE');
  assert.notEqual(second.holderId, y);
  assert.ok(lives(room, second.holderId) > 0);
  assert.equal(room.privateSnapshot(y).spark, true);
  assert.equal(room.privateSnapshot(y).hold, null);
});

test('the first boom can end the game: the other wire is left alone', () => {
  const room = makeRoom(6);
  room.setPhase('ARM');
  const [first] = byEnd(room);
  const ids = room.activePlayers().map((p) => p.id);
  const other = ids.find((id) => id !== first.holderId);
  setLives(room, Object.fromEntries(ids.map((id) => [id, [first.holderId, other].includes(id) ? 1 : 0])));
  firstBoom(room, first);
  assert.equal(room.phase, 'BOOM');
  assert.equal(room.publicSnapshot().booms.length, 1);
  until(room, 'GAME_END');
  assert.equal(room.publicSnapshot().end.winner, other);
});

test('two wires: a clutch stays secret until both are gone, and nothing tells the fuses', () => {
  for (const seed of [1, 2, 3]) {
    const room = makeRoom(8, { seed });
    start(room);
    const from = room.sent.length;
    const [first, second] = byEnd(room);
    const secrets = new Set([first.total, second.total, first.end, second.end]);
    const passer = first.holderId;
    advance(room, left(room, first) - 1_500);
    passWire(room, first, passTargets(room, passer).find((id) => id !== second.holderId));
    room.pauseTimer();
    advance(room, 5_000);
    room.resumeTimer();
    firstBoom(room, first);
    assert.equal(room.phase, 'LIVE');
    assert.deepEqual(room.publicSnapshot().clutch, []);
    until(room, 'BOOM');
    assert.deepEqual(room.publicSnapshot().clutch, [passer]);
    const live = room.sent.slice(from).filter((m) => m.event !== 'room:state' || m.payload.phase === 'LIVE');
    for (const m of live) {
      assert.ok(!/fuse|total|marks|until|openAt/i.test(JSON.stringify(m.payload)), `${m.event} has a fuse field`);
      JSON.stringify(m.payload, (k, v) => { assert.ok(k === 'serverNow' || v < 1000 || !secrets.has(v), `${m.event} leaked ${v}`); return v; });
    }
  }
});

test('two wires: the host\'s Skip blows both', () => {
  const room = makeRoom(6);
  room.setPhase('ARM');
  byEnd(room);
  room.hostSkip();
  assert.equal(room.phase, 'BOOM');
  assert.equal(room.publicSnapshot().booms.length, 2);
});

test('two wires: a kicked holder\'s wire moves on and nobody loses a life', () => {
  const room = makeRoom(7);
  room.setPhase('ARM');
  const [first, second] = byEnd(room);
  const gone = first.holderId;
  room.removePlayer(gone);
  assert.equal(room.phase, 'LIVE');
  assert.notEqual(first.holderId, gone);
  assert.equal(room.roundData.wires.length, 2);
  assert.equal(room.gameData.booms.length, 0);
  assert.ok(second.holderId);
});

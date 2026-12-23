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
const hold = (room) => room.roundData.hold;
const left = (room) => {
  const { fuse, stage } = room.roundData;
  return room.timer.endsAt - clock + fuse.stretches.slice(stage + 1).reduce((a, b) => a + b, 0);
};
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
    const { fuse } = room.roundData;
    assert.ok(fuse.total >= 20_000 && fuse.total <= 50_000);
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
      totals.push(room.roundData.fuse.total);
      clearTimeout(room.timerHandle);
    }
    return [Math.min(...totals), Math.max(...totals)];
  };
  for (const [settings, min, max] of [
    [{}, 20_000, 50_000],
    [{ difficulty: 'easy', slowPatterns: true }, 20_000, 50_000],
    [{ difficulty: 'hard' }, 24_000, 60_000],
    [{ difficulty: 'extra' }, 27_000, 68_000],
    [{ slowPatterns: true }, 25_000, 62_500],
    [{ difficulty: 'extra', slowPatterns: true }, 33_750, 85_000],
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
  assert.deepEqual(msgs.filter((m) => m.to === 'WIRE').map((m) => m.payload), [{ from: holder, to: target, n: hold(room).n }]);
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
  const total = room.roundData.fuse.total;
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
  assert.deepEqual([0.2, 0.5, 0.8].map(lengthAt), want);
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
    return room.roundData.fuse.total;
  }));
  assert.ok(longest(2) <= 50_000);
  assert.ok(longest(3) > 50_000 && longest(3) <= 60_000);
  assert.ok(longest(5) > 60_000 && longest(5) <= 68_000);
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
    const total = room.roundData.fuse.total;
    const stageAt = (burned) => {
      advance(room, left(room) - total * (1 - burned));
      return room.publicSnapshot().wire.stage;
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
  assert.equal(room.roundData.passes, 1);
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
    hold(room).step = 'pick';
    const to = passTargets(room)[0];
    const msg = { n: hold(room).n, targetId: to };
    room.roundData.stage = 2;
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

test('no pass-backs with 4+ players left; allowed at 3 and 2', () => {
  const room = makeRoom(4);
  start(room);
  const a = hold(room).holderId;
  solve(room);
  assert.equal(passTargets(room).length, 3, 'nobody passed yet: everyone else is open');
  const b = passTargets(room)[0];
  pass(room, b);
  solve(room);
  assert.ok(!passTargets(room).includes(a));
  assert.ok(!passTargets(room).includes(b));
  pass(room, a);
  assert.equal(hold(room).holderId, b, 'the server refuses a pass-back');

  const out = room.activePlayers().map((p) => p.id).filter((id) => id !== a && id !== b);
  setLives(room, { [out[0]]: 0 });
  assert.ok(passTargets(room).includes(a), '3 left: pass-back open');
  assert.ok(!passTargets(room).includes(out[0]), 'never to a Spark');
  setLives(room, { [out[1]]: 0 });
  assert.deepEqual(passTargets(room), [a]);
});

test('lives: auto by table size, and out at 0', () => {
  assert.deepEqual([3, 6, 7, 10].map(autoLives), [3, 3, 2, 2]);
  assert.ok(makeRoom(3).applySettings({ lives: 5 }).error);
  const room = makeRoom(7);
  room.setPhase('ARM');
  assert.equal(room.publicSnapshot().maxLives, 2);
  for (let i = 0; i < 8 && room.phase !== 'GAME_END'; i++) {
    until(room, 'LIVE');
    const id = hold(room).holderId;
    const before = lives(room, id);
    until(room, 'BOOM');
    assert.equal(lives(room, id), before - 1);
    const snap = room.publicSnapshot();
    assert.deepEqual(snap.boom, { id, livesLeft: before - 1, out: before === 1 });
    assert.equal(snap.outIds.includes(id), before === 1);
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
      advance(room, left(room) - room.roundData.fuse.total * (1 - burned));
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
  assert.deepEqual([fast.stepMs, slow.stepMs], [260, 480]);
  assert.equal(slow.wait - fast.wait, 4 * 220 + 320);
  for (const [difficulty, dots] of [['hard', 5], ['extra', 6]]) {
    assert.equal(show({ difficulty, slowPatterns: true }).wait - show({ difficulty }).wait, dots * 220 + 320, difficulty);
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

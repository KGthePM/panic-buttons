// This UFO Will Blow, round 2: all hands (docs/SPEC-ufo.md, section 4), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { AWAY, CLOCK, ufoMode } from '../server/modes/ufo.js';
import { GAIN, HANDS_TICK, HOLD, OUCH, carriersFor, goalOf, handAt, handSkill, liftersFor, pullersFor, tangle } from '../server/modes/ufo-hands.js';
import { BIN, BOX, CRATE, MAGNET, SLOT, crosses, gripsX, handlesX, homes, inside, makePad, middles, reach, slotAt, socketAt, tailsX, under } from '../client/src/ufo/hands-state.js';
import { W } from '../client/src/ufo/ufo-state.js';
import { makeRng } from '../server/engine/rng.js';
import { GOAL, goalText } from '../client/src/ufo/ufo-ui.js';

const usual = { ...handSkill };
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Object.assign(handSkill, usual); });
const tick = (ms) => { for (let left = ms; left > 0; left -= 25) mock.timers.tick(Math.min(25, left)); };
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

// In round 2, with nobody moving. jobs: what each machine starts with.
function make(n, { seed = 7, jobs = null, bots = false } = {}) {
  const sent = [];
  const sockets = new Map();
  const io = { sockets: { sockets }, to: (to) => ({ emit: (event, p) => sent.push({ to, event, payload: structuredClone(p) }) }) };
  const room = new Room({ io, modes: { ufo: ufoMode }, roomCode: 'SHIP', seed });
  room.dev = true;
  room.tvSockets.add('tv');
  let s = 0;
  const join = (name) => { const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit() {} }; sockets.set(socket.id, socket); return room.joinPlayer({ socket, name }).player.id; };
  const ids = NAMES.slice(0, n).map(join);
  if (bots) for (const id of ids) Object.assign(room.players.get(id), { bot: true, socketId: null });
  room.pickMode('ufo');
  room.startGame();
  room.round = 1;
  room.setPhase('REST');
  const rd = room.roundData;
  if (jobs) rd.bays.forEach((b, i) => { b.todo = [jobs[i] ?? jobs[0], 'wires']; });
  room.hostSkip();
  assert.equal(room.phase, 'HANDS');
  tick(HANDS_TICK);
  const t = { room, ids, rd, sent, join, act: (id, what, p = {}) => room.act(id, `player:${what}`, p), drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
  t.did = (what) => sent.filter((m) => m.event === 'ufo:did' && m.payload.what === what).map((m) => m.payload);
  t.job = (i = 0) => rd.bays[i].job;
  t.slots = (k, i = 0) => t.job(i).slots.filter((q) => q.k === k);
  // Straight there, in as many messages as it takes.
  t.to = (id, at) => { for (let i = 0; i < 8; i++) { const h = handAt(rd, id); t.act(id, 'move', { dx: (at.x - h.x) / GAIN.x, dy: (at.y - h.y) / GAIN.y }); } };
  t.take = (slot, i = 0) => { t.to(slot.for, slotAt(t.job(i), slot)); t.act(slot.for, 'tap'); assert.equal(slot.by, slot.for, `${slot.k} taken`); };
  t.lift = (i = 0, ms = 600) => { for (let k = 0; k < ms / 50; k++) { for (const q of t.slots('h', i)) if (q.by) t.act(q.by, 'move', { dx: 0, dy: -20 }); tick(50); } };
  t.left = () => room.timer.endsAt - Date.now();
  return t;
}

test('what a job needs, by the number of people', () => {
  assert.deepEqual([1, 2, 3, 4].map(liftersFor), [1, 2, 2, 3]);
  assert.deepEqual([1, 2, 3, 4, 5].map(carriersFor), [1, 2, 3, 3, 3]);
  assert.deepEqual([1, 2, 3, 5, 6, 10].map(pullersFor), [1, 2, 2, 3, 4, 6]);
});

test('everything can be reached, and nothing overlaps', () => {
  for (const two of [false, true]) for (const [bay, cx] of middles(two).entries()) {
    const [a, z] = reach(two, bay, false);
    for (let n = 1; n <= 5; n++) {
      const xs = [...homes(n, two, bay).map((h) => h.x), ...[BIN.x, CRATE.x, SLOT.x, MAGNET.to.x].map((x) => cx + x), ...gripsX(n).map((x) => cx + MAGNET.from.x + x), ...(handlesX(Math.min(4, n)).map((x) => cx + x))];
      for (const x of xs) assert.ok(x >= a - 10 && x <= z + 10, `${two} ${n}: ${x} in ${a}..${z}`);
    }
  }
  for (let n = 1; n <= 10; n++) for (const two of n < 6 ? [false, true] : [true]) {
    const xs = tailsX(n, two);
    assert.equal(xs.length, n);
    for (let i = 1; i < n; i++) assert.ok(xs[i] - xs[i - 1] >= 85);
    assert.ok(xs.at(-1) < W - 100);
  }
  assert.ok(inside({ x: 960, y: SLOT.y }, 960) && !inside({ x: 960 + BIN.x, y: BIN.y }, 960) && !inside({ x: 960, y: BOX.bottom + 40 }, 960));
});

test('one machine up to 5, two from 6: 3 jobs or 5, and the snake comes last', () => {
  for (let n = 3; n <= 10; n++) {
    const t = make(n);
    const { hands, need } = t.room.publicSnapshot();
    assert.equal(hands.bays.length, n < 6 ? 1 : 2);
    assert.equal(need, n < 6 ? 3 : 5);
    assert.deepEqual([...hands.bays.flatMap((b) => b.crew)].sort(), [...t.ids].sort());
    for (const b of hands.bays) assert.ok(b.crew.length >= 3 && b.crew.length <= 5);
    for (const job of hands.jobs) for (const id of hands.bays[job.bay].crew) assert.equal(job.slots.filter((s) => s.for === id).length, 1, 'something for everybody');
    t.room.destroy();
  }
});

test('the clock carries over: the new seconds come on top of what was left', () => {
  const t = make(3);
  assert.ok(Math.abs(t.left() - CLOCK.added) <= 100);
});

test('hands: moves add up, they stop at the edge, and nonsense does nothing', () => {
  const t = make(6);
  const id = t.rd.bays[0].crew[0];
  const was = { ...handAt(t.rd, id) };
  t.act(id, 'move', { dx: 10, dy: -5 });
  assert.deepEqual(handAt(t.rd, id), { x: was.x + 10 * GAIN.x, y: was.y - 5 * GAIN.y });
  for (const p of [{}, { dx: 'a', dy: 1 }, { dx: NaN, dy: 0 }, { dx: Infinity, dy: 0 }, { dx: null, dy: 3 }]) t.act(id, 'move', p);
  assert.equal(handAt(t.rd, id).x, was.x + 10 * GAIN.x);
  for (let i = 0; i < 20; i++) t.act(id, 'move', { dx: 9e9, dy: 0 });
  assert.equal(handAt(t.rd, id).x, reach(true, 0, false)[1], 'on their own side');
});

test('the live positions go to the TV only, and phones hear nothing when only hands move', () => {
  const t = make(5);
  tick(500);
  t.sent.length = 0;
  for (let i = 0; i < 20; i++) { t.act(t.ids[0], 'move', { dx: 3, dy: 0 }); tick(50); }
  const lives = t.sent.filter((m) => m.event === 'ufo:live');
  assert.ok(lives.length >= 19 && lives.length <= 21);
  for (const m of lives) assert.deepEqual(m.to, ['tv']);
  assert.equal(t.sent.filter((m) => m.event === 'room:state').length, 0);
});

test('dead battery: one alone lifts nothing, together it opens, and out into the bin', () => {
  const t = make(3, { jobs: ['dead'] });
  const [a, b] = t.slots('h');
  const [bat] = t.slots('bat');
  t.take(a);
  t.lift();
  assert.equal(t.job().lid, 0);
  t.to(bat.for, slotAt(t.job(), bat));
  t.act(bat.for, 'tap');
  assert.equal(bat.by, null, 'the lid is shut');
  assert.equal(goalOf(t.room, bat.for).code, 'waitlid');
  t.to(bat.for, { x: 960, y: 860 });
  t.take(b);
  t.lift();
  assert.ok(t.job().lid > 0.8);
  t.take(bat);
  assert.equal(goalOf(t.room, bat.for).code, 'bin');
  t.to(bat.for, { x: 960 + BIN.x, y: BIN.y });
  t.act(bat.for, 'tap');
  assert.equal(t.rd.done, 1);
  assert.equal(t.did('ouch').length, 0);
});

test('letting go: slam, on fingers. It costs time once, and the battery is back', () => {
  const t = make(3, { jobs: ['dead'] });
  const [a, b] = t.slots('h');
  const [bat] = t.slots('bat');
  t.take(a); t.take(b); t.lift();
  t.take(bat);
  const end = t.room.timer.endsAt;
  t.act(a.by, 'tap');
  tick(400);
  assert.deepEqual(t.did('ouch').map((e) => e.who), [[bat.for]]);
  assert.ok(Math.abs(end - t.room.timer.endsAt - OUCH.cost) <= 20);
  assert.equal(bat.by, null);
  assert.deepEqual(t.job().thing, { x: 960 + SLOT.x, y: SLOT.y });
  const was = { ...handAt(t.rd, bat.for) };
  t.act(bat.for, 'move', { dx: 30, dy: 0 });
  assert.deepEqual(handAt(t.rd, bat.for), was, 'dizzy');
  tick(OUCH.dizzy);
  t.act(bat.for, 'move', { dx: 30, dy: 0 });
  assert.ok(handAt(t.rd, bat.for).x > was.x);
});

test('a lid sinks if nobody lifts, and after 8 seconds it slams whatever they do', () => {
  const t = make(4, { jobs: ['dead'] });
  for (const s of t.slots('h')) t.take(s);
  t.lift();
  const up = t.job().lid;
  tick(3_000);
  assert.ok(t.job().lid < up - 0.2);
  t.lift(0, HOLD.slam - 3_000);
  assert.equal(t.did('creak').length, 1);
  tick(400);
  assert.equal(t.did('slam').length, 1, 'nobody was in there');
  assert.equal(t.did('ouch').length, 0);
  assert.ok(t.slots('h').every((s) => !s.by));
  for (const s of t.slots('h')) t.take(s);
  t.lift();
  assert.ok(t.job().lid > 0.8, 'and up again');
});

test('new battery: in, and it only counts once the hand is out', () => {
  const t = make(3, { jobs: ['fresh'] });
  const [bat] = t.slots('bat');
  t.take(bat);
  t.to(bat.for, { x: 960, y: SLOT.y });
  t.act(bat.for, 'tap');
  assert.ok(!t.job().placed, 'not through a lid');
  t.take(bat);
  assert.equal(goalOf(t.room, bat.for).code, 'waitlid');
  for (const s of t.slots('h')) t.take(s);
  t.lift();
  t.to(bat.for, { x: 960, y: SLOT.y });
  t.act(bat.for, 'tap');
  assert.ok(t.job().placed);
  tick(100);
  assert.equal(t.rd.done, 0);
  assert.equal(goalOf(t.room, bat.for).code, 'out');
  t.to(bat.for, { x: 960, y: 860 });
  tick(100);
  assert.equal(t.rd.done, 1);
});

test('wires always cross, never wait for more than two in a row, and the lowest goes first', () => {
  for (let n = 2; n <= 5; n++) for (let seed = 1; seed <= 60; seed++) {
    const slots = tangle(makeRng(seed), n);
    assert.ok(slots.some((s) => slots.some((q) => crosses(s, q))));
    const left = new Set(slots);
    let rounds = 0;
    while (left.size) { const free = [...left].filter((s) => !under(slots, s).length); assert.ok(free.length, 'somebody can always go'); for (const s of free) { s.done = true; left.delete(s); } rounds += 1; }
    assert.ok(rounds >= 2 && rounds <= 3);
  }
  const t = make(5, { jobs: ['wires'] });
  const slots = t.slots('plug');
  for (const s of slots) t.take(s);
  const stuck = slots.find((s) => under(slots, s).length);
  const { by } = stuck;
  assert.equal(goalOf(t.room, by).code, 'under');
  t.to(by, socketAt(t.job(), stuck));
  t.act(by, 'tap');
  assert.ok(!stuck.done && t.did('under').length === 1);
  t.take(stuck);
  for (let i = 0; i < 5 && t.job(); i++) for (const s of slots) if (!s.done && !under(slots, s).length) { if (!s.by) t.take(s); const id = s.by; t.to(id, socketAt(t.job(), s)); t.act(id, 'tap'); assert.ok(s.done); }
  assert.equal(t.rd.done, 1);
});

const carry = (t, path, ids) => { for (const [x, y] of path) for (let i = 0; i < 12; i++) { for (const s of t.slots('mag')) if (ids.includes(s.by)) t.to(s.by, { x: 960 + x + gripsX(t.slots('mag').length)[s.i], y: y - 58 }); tick(50); if (!t.job()) return; } };
test('magnet: two of three move nothing, it only goes over the top, and too far apart it drops', () => {
  const t = make(3, { jobs: ['magnet'] });
  const slots = t.slots('mag');
  t.take(slots[0]); t.take(slots[1]);
  const { mag } = t.job();
  const was = { ...mag };
  tick(300);
  assert.deepEqual(mag, was);
  t.take(slots[2]);
  const ids = slots.map((s) => s.by);
  carry(t, [[-300, 700], [-250, 650]], ids);
  assert.ok(mag.x > 960 - 300);
  const at = { ...mag };
  for (let i = 0; i < 4; i++) { for (const id of ids) t.act(id, 'move', { dx: 9, dy: 0 }); tick(50); }
  assert.ok(mag.x <= 960 - MAGNET.wall && mag.x >= at.x, 'the machine is in the way');
  carry(t, [[-250, 500], [-250, 330]], ids);
  assert.ok(mag.y < MAGNET.top);
  t.act(ids[0], 'move', { dx: -390, dy: 200 });
  tick(50);
  assert.ok(slots.every((q) => q.by), 'one quick thumb tears nothing out');
  carry(t, [[-100, 330], [100, 330], [250, 330]], ids.slice(1)); // the first one stays behind
  tick(700);
  assert.ok(t.did('slip').length >= 1);
  assert.ok(mag.y === MAGNET.floor || mag.y === MAGNET.top);
  for (const s of slots) if (!s.by) t.take(s);
  carry(t, [[-250, 600], [-250, 330], [0, 330], [250, 330], [335, 560]], slots.map((s) => s.by));
  assert.equal(t.rd.done, 1);
});

test('snake: one person gets nowhere, most of them do, and that is the round', () => {
  for (const n of [3, 5, 6, 10]) {
    const t = make(n);
    for (const b of t.rd.bays) { b.todo = []; b.job = null; b.startAt = 0; }
    t.rd.done = t.rd.need - 1;
    tick(100);
    assert.equal(t.job().kind, 'snake');
    const tails = t.slots('tail');
    assert.equal(tails.length, n);
    for (const s of tails) t.take(s);
    const pull = (list, ms) => { for (let i = 0; i < ms / 50 && t.room.phase === 'HANDS'; i++) { for (const s of list) t.act(s.for, 'move', { dx: 12, dy: 0 }); tick(50); } };
    pull(tails.slice(0, 1), 3_000);
    assert.equal(t.job().pull, 0);
    pull(tails.slice(0, pullersFor(n)), 6_000);
    assert.equal(t.room.phase, 'OVER');
    assert.equal(t.room.publicSnapshot().outcome, 'fixed');
    t.room.destroy();
  }
});

test('taking what glows for somebody else: they swap', () => {
  const t = make(3, { jobs: ['dead'] });
  const [a, b] = t.slots('h');
  const [mine, theirs] = [a.for, b.for];
  t.to(mine, slotAt(t.job(), b));
  t.act(mine, 'tap');
  assert.equal(b.by, mine);
  assert.deepEqual([a.for, b.for], [theirs, mine]);
});

test('a holder drops out: no slam, somebody else gets the work, and they can come back', () => {
  for (const n of [3, 5, 6, 10]) {
    const t = make(n, { jobs: ['dead'] });
    for (const s of t.slots('h')) t.take(s);
    t.lift();
    const [bat] = t.slots('bat');
    t.take(bat);
    const id = t.slots('h')[0].by;
    t.drop(id);
    t.lift(0, AWAY + 200);
    assert.equal(t.did('ouch').length, 0, `${n}: a phone that dropped bites nobody`);
    assert.ok(!t.job().slots.some((s) => s.for === id || s.by === id));
    for (const q of t.rd.bays[0].crew) if (q !== id) assert.equal(t.job().slots.filter((s) => s.for === q).length, 1);
    t.join(t.room.players.get(id).name);
    tick(100);
    assert.equal(t.job().slots.filter((s) => s.for === id).length, 1);
    t.room.destroy();
  }
});

test('one person left on a side: somebody comes over', () => {
  const t = make(7, { jobs: ['dead', 'magnet'] });
  const small = t.rd.bays[1].crew.length === 3 ? 1 : 0;
  for (const id of t.rd.bays[small].crew.slice(0, 2)) t.drop(id);
  tick(AWAY + 200);
  assert.equal(t.did('over').length, 1);
  const here = t.rd.bays.map((b) => b.crew.filter((id) => t.room.players.get(id).connected).length);
  assert.ok(Math.min(...here) >= 2, here);
});

test('a pause: nothing moves, and it goes on where it was', () => {
  const t = make(4, { jobs: ['dead'] });
  for (const s of t.slots('h')) t.take(s);
  t.lift();
  const [lid, strain, left] = [t.job().lid, t.job().strain, t.left()];
  t.room.pauseTimer();
  t.act(t.slots('h')[0].by, 'tap');
  tick(30_000);
  assert.deepEqual([t.job().lid, t.job().strain], [lid, strain]);
  assert.ok(t.slots('h')[0].by);
  t.room.resumeTimer();
  assert.equal(t.left(), left);
  tick(200);
  assert.ok(t.job().strain > strain && t.job().strain < strain + 400);
});

test('somebody new gets a hand in this round, one who walks in later waits', () => {
  const t = make(3);
  const id = t.join('Late');
  tick(200);
  assert.ok(!t.room.publicSnapshot().crew.includes(id));
  t.act(id, 'move', { dx: 5, dy: 5 });
  t.act(id, 'tap');
  assert.equal(t.room.privateSnapshot(id).working, false);
});

test('no time left: boom. The host ends it: no result', () => {
  const t = make(5);
  tick(CLOCK.added + 200);
  assert.deepEqual([t.room.phase, t.room.publicSnapshot().outcome], ['OVER', 'boom']);
  const b = make(5);
  b.room.endGame();
  assert.equal(ufoMode.crew(b.room), null, 'also after a round that went well');
});

// ---------- whole rounds ----------
for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  test(`full rounds with ${n}: every job gets done, also by a slow crew`, () => {
    for (const slow of [1.2, 2.5]) for (let seed = 1; seed <= 6; seed++) {
      handSkill.t = slow;
      const t = make(n, { seed, bots: true });
      t.room.startTimer(200_000, { raw: true });
      const codes = new Set();
      while (t.room.phase === 'HANDS') { tick(HANDS_TICK); for (const g of Object.values(t.rd.goals)) codes.add(g.code); }
      assert.equal(t.room.publicSnapshot().outcome, 'fixed', `seed ${seed}`);
      for (const code of codes) assert.ok(GOAL[code], `words for ${code}`);
      t.room.destroy();
    }
  });
}

test('phones dropping in and out, with pauses: it can always be finished', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const n = 3 + (seed % 8);
    const t = make(n, { seed, bots: true });
    const { rng } = t.room;
    for (let i = 0; t.room.phase === 'HANDS' && i < 8_000; i++) {
      tick(HANDS_TICK);
      if (t.room.phase !== 'HANDS') break;
      const by = t.rd.bays.flatMap((b) => b.job?.slots ?? []).map((s) => s.by).filter(Boolean);
      assert.equal(new Set(by).size, by.length, 'one thing in every hand');
      const p = t.room.players.get(rng.pick(t.ids));
      if (rng.next() < 0.02) Object.assign(p, p.connected ? { connected: false, goneAt: Date.now() } : { connected: true, goneAt: null });
      if (i % 170 === 169) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
      if (t.left() < 40_000) t.room.startTimer(75_000, { raw: true });
    }
    assert.equal(t.room.phase, 'OVER', `seed ${seed}: stuck`);
    assert.equal(t.room.publicSnapshot().outcome, 'fixed');
    t.room.destroy();
  }
});

// ---------- the phone ----------
test('the touchpad: a tap is a tap, a slide goes out in bits and all of it arrives', () => {
  let [at, sent, timers] = [0, [], []];
  const pad = makePad({ send: (what, p) => sent.push([what, p]), now: () => at, later: (fn, ms) => timers.push([at + ms, fn]) });
  const pass = (ms) => { at += ms; for (const x of timers.filter((q) => q[0] <= at)) { timers = timers.filter((q) => q !== x); x[1](); } };
  pad.down(1, 100, 100);
  pad.move(1, 103, 102);
  assert.ok(pad.up(1));
  assert.deepEqual(sent, [['tap', {}]], 'a shaky tap moves nothing');
  sent.length = 0;
  pad.down(1, 100, 100);
  pad.down(2, 300, 300); // a second finger is nobody's
  for (let i = 1; i <= 30; i++) { pass(10); pad.move(1, 100 + i * 4, 100 - i); pad.move(2, 0, 0); }
  pad.up(2);
  assert.ok(!pad.up(1));
  assert.ok(sent.every(([what]) => what === 'move') && sent.length <= 8, `${sent.length} messages in 300 ms`);
  const sum = (k) => Math.round(sent.reduce((a, [, p]) => a + p[k], 0));
  assert.deepEqual([sum('dx'), sum('dy')], [120, -30]);
  sent.length = 0;
  pad.down(3, 0, 0);
  pass(900);
  assert.ok(!pad.up(3), 'a thumb that rests is no tap');
});

test('the words on the phone name who goes first', () => {
  assert.equal(goalText({ code: 'under', who: 'x' }, () => 'Ana'), 'Ana goes first');
  assert.ok(goalText({ code: 'under' }, () => 'Ana'));
});

// The hidden wait, fakes and tap times (server/engine/quick-tap.js).
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import {
  CHURN, FAKE_MS, FORCED_WITHIN, LEAD, SETTLE_IN, WIFI, canForce, earlyTap, firstTap, forceFake, reaction, signalNow, startWait,
} from '../server/engine/quick-tap.js';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());
// In small steps: in one big one, every timer would see the clock at the end of it.
const tick = (ms) => { for (let left = ms; left > 0; left -= 5) mock.timers.tick(Math.min(5, left)); };
const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };

function wait(seed, odds) {
  const room = new Room({ io, modes: {}, roomCode: 'TAPS', seed });
  const seen = [];
  const w = startWait(room, {
    min: 3_000, max: 9_000, odds,
    onFake: (f) => seen.push({ ...f, fake: true, told: Date.now() }),
    onSignal: (at) => seen.push({ at, fake: false, told: Date.now() }),
  });
  return { room, w, seen };
}

test('the signal comes after 3 to 9 seconds, announced just ahead', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { w, seen } = wait(seed, 0);
    tick(30_000);
    assert.equal(seen.length, 1);
    assert.ok(seen[0].at - w.from >= 3_000 && seen[0].at - w.from <= 9_000);
    assert.ok(Math.abs(seen[0].at - seen[0].told - LEAD) <= 5);
  }
});

test('a natural fake is never followed by another, and about 1 in 4 is a fake', () => {
  let fakes = 0;
  let all = 0;
  for (let seed = 1; seed <= 800; seed++) {
    const { seen } = wait(seed, 1 / 3);
    tick(30_000);
    assert.equal(seen.at(-1).fake, false);
    assert.ok(seen.length <= 2);
    fakes += seen.length - 1;
    all += seen.length;
  }
  assert.ok(Math.abs(fakes / all - 0.25) < 0.04, `${fakes / all}`);
});

test('a forced fake: once, within 2 seconds, and nothing else close behind it', () => {
  let forced = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { room, w, seen } = wait(seed, 1 / 3);
    tick((seed * 37) % 8_000);
    const pressed = Date.now();
    const could = canForce(w);
    if (!forceFake(room, w, 'p9')) {
      assert.equal(w.forced, false, 'too late is not used up');
      tick(30_000);
      assert.ok(!seen.some((s) => s.by));
      continue;
    }
    assert.ok(could);
    forced += 1;
    assert.equal(forceFake(room, w, 'p8'), false);
    tick(40_000);
    const mine = seen.filter((s) => s.by);
    assert.equal(mine.length, 1);
    assert.ok(mine[0].at - pressed <= FORCED_WITHIN && mine[0].at - mine[0].told >= LEAD - 5);
    assert.ok(mine[0].at >= w.from + SETTLE_IN);
    const order = [...seen].sort((a, b) => a.at - b.at);
    for (let i = 1; i < order.length; i++) assert.ok(order[i].at >= order[i - 1].at + FAKE_MS + CHURN);
    assert.equal(order.at(-1).fake, false);
  }
  assert.ok(forced > 100);
});

test('the host can cut the wait short, but not into a fake', () => {
  const { room, w, seen } = wait(3, 0);
  tick(1_000);
  forceFake(room, w, 'p9');
  signalNow(room, w);
  tick(LEAD);
  assert.deepEqual(seen.map((s) => s.fake), [false]);
  tick(20_000);
  assert.equal(seen.length, 1, 'the forced fake is off');
});

test('early taps: not in the first second, and they know which fake caught them', () => {
  const { room, w, seen } = wait(3, 0);
  tick(500);
  assert.equal(earlyTap(w, Date.now()), null);
  tick(700);
  assert.equal(earlyTap(w, Date.now()).fake, null);
  assert.equal(earlyTap(w, w.from + 900), null, 'made in the first second, arrived later');
  assert.equal(earlyTap(w, Date.now() + 9_999).at, Date.now(), 'nonsense counts as now');
  forceFake(room, w, 'p9');
  while (!seen.length) tick(10);
  tick(LEAD + 300);
  assert.equal(earlyTap(w, Date.now()).fake.by, 'p9');
  assert.equal(earlyTap(w, seen[0].at - 5).fake, null);
});

test('reaction: measured by the phone, with limits', () => {
  const at = Date.now();
  tick(600);
  assert.equal(reaction(at, 350), 350);
  assert.equal(reaction(at, 5), 600 - WIFI, 'a phone that reloads is not suddenly quick');
  assert.equal(reaction(at, 100, 400), 500);
  assert.equal(reaction(at, 900), null, 'from the future');
  for (const bad of [-1, NaN, undefined, null, '300']) assert.equal(reaction(at, bad), null);
});

test('first tap: a tie goes to the lower rank, otherwise the quicker one', () => {
  const rank = (id) => ({ a: 2, b: 0, c: 0 })[id];
  assert.equal(firstTap([{ id: 'a', t: 300 }, { id: 'b', t: 320 }], 20, rank).id, 'b');
  assert.equal(firstTap([{ id: 'a', t: 300 }, { id: 'b', t: 321 }], 20, rank).id, 'a');
  assert.equal(firstTap([{ id: 'c', t: 310 }, { id: 'b', t: 305 }], 20, rank).id, 'b');
});

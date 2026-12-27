// What the screens of This UFO Will Blow work out themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../server/modes/ufo.js';
import { awardsOf } from '../client/src/ufo/ufo-ui.js';
import { dangerOf, DABS, DAB_R, KINDS, NO_UFO, OVEN, R, WORKS, W, aim, clockOf, clockText, fits, layout, machineFor, nextFor, onDid, onSnapshot, stations, targetsFor, trayX, turn, turnsOf } from '../client/src/ufo/ufo-state.js';

test('the phone and the server agree on the oven and the machines', () => {
  assert.deepEqual(OVEN, server.OVEN);
  assert.deepEqual(WORKS, server.WORKS);
  assert.deepEqual([...KINDS].sort(), [...new Set(server.machinesFor(10).flat())].sort());
});

test('a flick finds its machine, on every phone', () => {
  for (const h of [500, 553, 690, 844]) for (let n = 1; n <= 6; n++) {
    const L = layout(h, n);
    assert.equal(L.spots.length, n);
    const from = { x: L.cx, y: L.cy };
    L.spots.forEach((s, i) => {
      assert.ok(s.x - R >= 0 && s.x + R <= 390);
      for (const q of L.spots.slice(i + 1)) assert.ok(Math.hypot(s.x - q.x, s.y - q.y) > 2 * R, 'they never overlap');
      assert.equal(aim(from, s, L.spots), i);
      // Short, and a few degrees off.
      const a = Math.atan2(s.y - from.y, s.x - from.x);
      for (const off of [-0.07, 0.07]) assert.equal(aim(from, { x: from.x + 70 * Math.cos(a + off), y: from.y + 70 * Math.sin(a + off) }, L.spots), i, `${h} ${n} ${i}`);
    });
    assert.equal(aim(from, { x: from.x, y: from.y + 90 }, L.spots), -1, 'down is not a flick');
    assert.equal(aim(from, { x: from.x + 10, y: from.y - 20 }, L.spots), -1, 'too short');
    // From the waiting parts too.
    for (let i = 0; i < 4; i++) L.spots.forEach((s, j) => assert.equal(aim({ x: trayX(i), y: L.tray }, s, L.spots), j));
    assert.ok(L.k >= 0.65 && L.tray - L.cy > 100, `room for the machine at ${h}`);
  }
});

const st = { units: [{ kinds: ['hammer'], by: 'a' }, { kinds: ['oven'], by: 'b' }, { kinds: ['engine', 'airlock'], by: 'c' }], wants: [['hammer', 'oven']] };
const lump = (...todo) => ({ recipe: ['hammer', 'oven'], todo, bomb: null });
const bomb = { recipe: [], todo: [], bomb: 1 };
test('where a part goes next, and which of my machines it is for', () => {
  assert.deepEqual(targetsFor(st, 'a'), ['oven', 'engine', 'airlock']);
  assert.deepEqual(nextFor(lump('hammer', 'oven'), ['oven', 'engine', 'airlock']), ['oven']);
  assert.deepEqual(nextFor(lump(), ['oven', 'engine', 'airlock']), ['engine']);
  assert.deepEqual(nextFor(bomb, ['oven', 'engine', 'airlock']), ['airlock']);
  assert.equal(machineFor(['engine', 'airlock'], bomb), 'airlock');
  assert.equal(machineFor(['engine', 'airlock'], lump()), 'engine');
  assert.equal(machineFor(['hammer', 'oven'], lump('oven')), 'oven');
  assert.equal(machineFor(['hammer'], lump('oven')), 'hammer');
  assert.ok(fits(st, lump()) && !fits(st, lump('oven')) && !fits(st, bomb));
});

test('the drill: two times around, either way, and wiggling is nothing', () => {
  const go = (list) => list.reduce((t, a) => turn(t, 80 * Math.cos(a), 80 * Math.sin(a)), { a: null, sum: 0 });
  const round = Array.from({ length: 49 }, (_, i) => (i / 24) * 2 * Math.PI);
  assert.ok(Math.abs(turnsOf(go(round)) - 2) < 0.01);
  assert.ok(Math.abs(turnsOf(go(round.map((a) => -a))) - 2) < 0.01);
  assert.ok(turnsOf(go(Array.from({ length: 80 }, (_, i) => (i % 2) * 0.9))) < 0.2);
  // Through the middle nobody can tell.
  assert.equal(turn({ a: 1, sum: 2 }, 3, 3).sum, 2);
});

test('paint: one wipe is not enough, two are', () => {
  const wipe = (y) => DABS.filter((d) => [-70, -35, 0, 35, 70].some((x) => Math.hypot(d.x - x, d.y - y) < DAB_R));
  assert.ok(new Set([...wipe(-24), ...wipe(18)]).size >= DABS.length - 1);
  assert.ok(new Set(wipe(-50)).size < DABS.length - 1);
});

test('the clock, and everybody on the TV', () => {
  assert.equal(clockText(75_000), '1:15');
  assert.equal(clockText(8_200), '0:09');
  assert.equal(clockOf({ phase: 'REPAIR', timer: { endsAt: 5_000 } }, 2_000), 3_000);
  assert.equal(clockOf({ phase: 'REPAIR', timer: { paused: true, remainingMs: 9 } }, 2_000), 9);
  assert.equal(clockOf({ phase: 'OVER', left: 7, timer: { endsAt: 5_000 } }, 2_000), 7);
  for (let n = 1; n <= 10; n++) {
    const spots = Object.values(stations(Array.from({ length: n }, (_, i) => `p${i}`)));
    assert.ok(spots[0].x - 122 * spots[0].size >= 0 && spots.at(-1).x + 122 * spots[0].size <= W);
    for (let i = 1; i < n; i++) assert.ok(spots[i].x - spots[i - 1].x >= 244 * spots[i].size);
  }
});

test('what just happened: a few at a time, and gone with a new game', () => {
  let s = NO_UFO;
  for (let i = 0; i < 30; i++) s = onDid(s, { what: 'fixed' }, i);
  assert.ok(s.fx.length <= 10 && s.fx.at(-1).id === 30);
  assert.equal(onSnapshot(s, { mode: 'ufo', phase: 'REPAIR' }), s);
  assert.deepEqual(onSnapshot(s, { mode: 'ufo', phase: 'LOBBY' }).fx, []);
  assert.equal(onSnapshot(s, { mode: 'mayday', phase: 'STORM' }), NO_UFO);
});

test('the ship gets worse, never better, as the clock runs down', () => {
  let was = 0;
  for (let ms = 120_000; ms >= 0; ms -= 500) { const is = dangerOf(ms); assert.ok(is >= was); was = is; }
  assert.deepEqual([dangerOf(90_000), dangerOf(0)], [0, 3]);
});

test('awards: at most five, spread over people, and the button comes last', () => {
  const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() }));
  const of = (stats, presser = 'd') => awardsOf({ players, stats, presser });
  // One person is the best at everything, and the others still get something.
  const list = of({ a: { works: 20, burnt: 5, ouch: 4, hold: 9_000, pages: 6, shots: 7, holes: 3, early: 2 }, b: { ouch: 4 }, c: { early: 2 } });
  assert.equal(list.length, 5);
  assert.ok(list.some((a) => a.ids.includes('b')) && list.some((a) => a.ids.includes('c')));
  assert.deepEqual(list.at(-1).ids, ['d']);
  assert.deepEqual(of({}, null), [], 'nothing happened, no awards');
  assert.equal(of({ a: { burnt: 1 }, gone: { burnt: 9 } })[0].who, 'A', 'only people who are still here');
  assert.equal(of({ a: { burnt: 1 }, b: { burnt: 1 }, c: { burnt: 1 } })[0].who, '3 of you');
});

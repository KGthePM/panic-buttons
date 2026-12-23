// Don't Move on the client: positions, the guard, and what fingers mean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../client/src/dontmove/move-state.js';
import { makeFinger } from '../client/src/finger.js';
import * as server from '../server/modes/dont-move.js';

const st = (runners = {}, guard = null, round = 1) => ({ mode: 'dont-move', roomCode: 'MOVE', round, runners, guard });
const run = (extra) => ({ d: 0, from: null, caught: 0, caughtIn: null, out: false, finished: false, ...extra });
const turn = { n: 1, kind: 'turn', at: 10_000, face: 11_000, back: null };

test('the screens and the server agree on the numbers', () => {
  for (const ms of [0, 200, 1_499, 1_500, 4_000, 30_000]) assert.equal(m.runDistance(ms), server.runDistance(ms));
  assert.deepEqual([m.TRACK, m.BEAT, m.GRACE], [server.TRACK, server.BEAT, server.GRACE]);
});

test('the guard: warn, look, away, and a fake is over at face', () => {
  const at = (g, t) => m.guardStage(g, t);
  assert.deepEqual([at(null, 1), at(turn, 9_999), at(turn, 10_000), at(turn, 11_000), at(turn, 60_000)], ['away', 'away', 'warn', 'look', 'look']);
  const back = { ...turn, back: 14_000 };
  assert.deepEqual([at(back, 13_999), at(back, 14_000)], ['look', 'away']);
  const fake = { ...turn, kind: 'fake' };
  assert.deepEqual([at(fake, 10_500), at(fake, 11_000)], ['fake', 'away']);
});

test('the whistle in a race: ready, not yet, blown, gone', () => {
  const is = (o) => m.whistleStage({ has: true, blownAt: null, guard: null, now: 20_000, ...o });
  const fake = { ...turn, kind: 'fake' };
  assert.equal(is({ has: false }), null);
  assert.equal(is({}), 'ready');
  assert.equal(is({ guard: turn }), 'wait');
  assert.equal(is({ guard: { ...turn, back: 14_000 } }), 'ready');
  assert.equal(is({ guard: fake, now: 10_500 }), 'wait');
  assert.equal(is({ guard: fake }), 'ready');
  assert.equal(is({ has: false, blownAt: 9_000 }), 'blown');
  assert.equal(is({ has: false, blownAt: 9_000, guard: turn, now: 10_500 }), 'blown');
  assert.equal(is({ has: false, blownAt: 9_000, guard: turn, now: 11_000 }), null);
  const r = run({ from: 9_000, k: 2 });
  assert.equal(m.placeAt(r, null, 11_000), 2 * m.runDistance(2_000), 'and twice as far on the screens too');
});

test('locked out: until the time is up, or the guard has looked away', () => {
  const lock = { id: 'a', by: 'b', until: 10_500 };
  const is = (g, t, id = 'a') => m.isLocked(lock, id, g, t);
  assert.deepEqual([is(null, 10_400), is(null, 10_500), is(null, 10_400, 'b')], [true, false, false]);
  const back = { ...turn, back: 14_000 };
  for (const [g, t] of [[turn, 12_000], [back, 13_999], [back, 14_000], [{ ...turn, at: 10_600 }, 12_000]]) {
    assert.equal(is(g, t), server.isLocked({ lock, look: g }, 'a', t), 'same as the server');
  }
  assert.deepEqual([is(back, 13_999), is(back, 14_000), is({ ...turn, at: 10_600 }, 12_000)], [true, false, false]);
});

test('items: a rocket in the middle of a run, a tire, and a mirror', () => {
  const r = run({ d: 4, from: 9_000, k: 3, ramp: 1_000 });
  assert.equal(m.placeAt(r, null, 10_000), 4 + 3 * (m.runDistance(2_000) - m.runDistance(1_000)));
  assert.equal(m.placeAt(r, null, 8_900), 4);
  let s = m.onSnapshot(m.NO_MOVE, st({ a: run({ item: 'mirror' }), b: run() }, turn));
  s = m.onTire(s, { by: 'a', id: 'b', from: 1, to: 2, until: 9_800 }, 8_600);
  assert.deepEqual([9_700, 9_800].map((t) => m.isDown(s.runners.b, 'b', s.guard, t)), [true, false]);
  s = m.onSaved(s, { id: 'a', n: 1, d: 12 }, 11_300);
  assert.deepEqual([s.runners.a.d, s.runners.a.item, s.runners.a.caught], [12, null, 0]);
  assert.ok(m.isGrey(s.runners.a, s.guard, 11_400), 'stands still till it looks away');
  assert.equal(m.dragAt(s.caughts.a, s.runners.a, 11_400), null, 'nobody drags them back');
});

test('its head is all the way round exactly when it looks, and a fake never is', () => {
  assert.equal(m.headTurn(turn, 10_000), 0);
  assert.ok(m.headTurn(turn, 10_990) < 1);
  assert.equal(m.headTurn(turn, 11_000), 1);
  assert.equal(m.headTurn({ ...turn, back: 14_000 }, 15_000), 0);
  for (let t = 10_000; t < 11_100; t += 10) assert.ok(m.headTurn({ ...turn, kind: 'fake' }, t) < 0.45);
});

test('a runner stands still while it looks, even before the server says caught', () => {
  const r = run({ d: 5, from: 9_000 });
  assert.equal(m.placeAt(r, turn, 11_000), m.placeAt(r, turn, 12_000));
  assert.ok(m.placeAt(r, turn, 10_900) < m.placeAt(r, turn, 11_000));
  assert.equal(m.placeAt(run({ from: 1 }), null, 1e9), m.TRACK);
});

test('caught: grey until the guard turns away, dragged back in a race, not in the final', () => {
  let s = m.onSnapshot(m.NO_MOVE, st({ a: run({ d: 5, from: 9_000 }), b: run({ d: 9 }) }));
  s = m.onGuard(s, turn);
  s = m.onCaught(s, { id: 'a', n: 1, d: 12, out: false }, 11_300);
  assert.deepEqual([s.runners.a.d, s.runners.a.from, s.runners.a.caught], [0, null, 1]);
  assert.ok(m.isGrey(s.runners.a, s.guard, 11_400));
  assert.ok(!m.isGrey(s.runners.b, s.guard, 11_400));
  assert.deepEqual(m.dragAt(s.caughts.a, s.runners.a, 11_300), { d: 12, held: true });
  assert.equal(m.dragAt(s.caughts.a, s.runners.a, 11_300 + m.HELD + m.DRAG), null);
  assert.equal(m.dragAt(s.caughts.a, { ...s.runners.a, from: 1 }, 11_400), null, 'running again ends the show');
  s = m.onBack(s, { n: 1, at: 14_000 });
  assert.ok(!m.isGrey(s.runners.a, s.guard, 14_000));
  s = m.onCaught(s, { id: 'b', n: 1, d: 9, out: true }, 11_300);
  assert.equal(s.runners.b.d, 9);
  assert.equal(m.dragAt(s.caughts.b, s.runners.b, 11_300), null);
});

test('places: level players share, people who are out are not ahead', () => {
  const runners = { a: run({ d: 10 }), b: run({ d: 10 }), c: run({ d: 40, out: true }), d: run({ d: 4 }) };
  assert.deepEqual(['a', 'b', 'd'].map((id) => m.livePlace(runners, id, null, 1)), [1, 1, 3]);
});

test('a new round, or another game, starts clean', () => {
  let s = m.onCaught(m.onSnapshot(m.NO_MOVE, st({ a: run() })), { id: 'a', n: 1, d: 3, out: false }, 5);
  assert.ok(m.onSnapshot(s, st({ a: run() })).caughts.a);
  assert.deepEqual(m.onSnapshot(s, st({ a: run() }, null, 2)).caughts, {});
  assert.equal(m.onSnapshot(s, { mode: 'hot-wire' }), m.NO_MOVE);
});

// ---------- fingers ----------
function hand() {
  const sent = [];
  let t = 0;
  const f = makeFinger({ now: () => t, send: (what, at) => sent.push(`${what}@${at}`) });
  return { f, sent, at: (ms) => { t = ms; } };
}

test('hold and let go, with the time of the touch', () => {
  const { f, sent } = hand();
  f.able(true);
  f.down(1, 100); f.beat(); f.up(1, 300); f.beat();
  assert.deepEqual(sent, ['hold@100', 'still@0', 'letGo@300']);
});

test('two fingers: running until the last one lifts', () => {
  const { f, sent } = hand();
  f.able(true);
  f.down(1, 100); f.down(2, 150); f.up(1, 200);
  assert.deepEqual(sent, ['hold@100']);
  f.up(2, 300);
  assert.deepEqual(sent, ['hold@100', 'letGo@300']);
});

test('a finger already down at Go counts from Go', () => {
  const { f, sent, at } = hand();
  f.down(1, 100);
  assert.deepEqual(sent, []);
  at(3_000); f.able(true);
  assert.deepEqual(sent, ['hold@3000']);
});

test('after a catch it has to come up first', () => {
  const { f, sent, at } = hand();
  f.able(true); f.down(1, 100);
  f.stop(); f.able(false); // caught
  at(5_000); f.able(true); f.beat();
  assert.deepEqual(sent, ['hold@100'], 'still down: no run');
  f.up(1, 5_100); f.down(1, 5_200);
  assert.deepEqual(sent, ['hold@100', 'letGo@5100', 'hold@5200']);
});

test('pressed again while grey: runs when the guard turns away', () => {
  const { f, sent, at } = hand();
  f.able(true); f.down(1, 100); f.stop(); f.able(false);
  f.up(1, 400); f.down(1, 600);
  at(2_000); f.able(true);
  assert.deepEqual(sent, ['hold@100', 'letGo@400', 'hold@2000']);
});

test('losing the page lets go, and an unknown finger lifting does nothing', () => {
  const { f, sent } = hand();
  f.able(true); f.down(1, 100); f.up(9, 150); f.clear(200); f.up(1, 300);
  assert.deepEqual(sent, ['hold@100', 'letGo@200']);
});

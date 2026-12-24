// Sewer Slap on the client: what a phone shows and what a tap means.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GATOR_SLAPS, LEAD, NO_SEWER, RUMBLE, STREAK, TOO_QUICK, isHot, onCool, onFreeze, onGone, onHit, onPop, onSnapshot, onTap, phoneView, readTap } from '../client/src/sewer/sewer-state.js';
import { columns, overPose, underPose, W } from '../client/src/sewer/tv-motion.js';
import * as server from '../server/modes/sewer-slap.js';

const AT = 100_000;
const seat = { id: 'me', left: 'L', right: 'R', plays: true };
const pop = (n, id, over = {}) => ({ n, id, kind: 'dweller', at: AT, window: 900, ...over });
const withPops = (...pops) => pops.reduce((s, p) => onPop(s, p, AT - LEAD), NO_SEWER);
const tap = (s, now, side = 'left', who = seat) => { const t = readTap(s, who, side, now); return t && `${t.what} ${t.pop.n}`; };

test('phone and server agree on the timing', () => {
  assert.equal(LEAD, server.LEAD);
  for (const [k, v] of Object.entries({ RUMBLE, STREAK, GATOR_SLAPS, TOO_QUICK })) assert.equal(v, server[k], k);
});

test('your own lid: rumble, open, closed', () => {
  const s = withPops(pop(1, 'me'));
  assert.equal(tap(s, AT - RUMBLE - 1), null, 'nothing yet');
  assert.equal(tap(s, AT - RUMBLE + 50), null, 'nobody has heard the rumble yet');
  assert.equal(tap(s, AT - 300), 'early 1');
  assert.equal(tap(s, AT), 'slap 1');
  assert.equal(tap(s, AT + 899), 'slap 1');
  assert.equal(tap(s, AT + 900), null);
});

test('an early slap does not use up the pop, a real one does', () => {
  let s = onTap(withPops(pop(1, 'me')), 1, 'early', AT - 1_100);
  assert.equal(tap(s, AT + 100), 'slap 1');
  s = onTap(s, 1, 'slap', AT + 100);
  assert.equal(tap(s, AT + 400), null);
  assert.equal(phoneView(s, seat, AT + 400).slapped, true);
});

test('a Gator takes three slaps, a fake out none', () => {
  let s = withPops(pop(1, 'me', { kind: 'gator', window: 1_500 }));
  for (const at of [300, 500, 700]) {
    assert.equal(tap(s, AT + at), 'slap 1');
    s = onTap(s, 1, 'slap', AT + at);
  }
  assert.equal(tap(s, AT + 900), null);
  assert.equal(tap(withPops(pop(1, 'me', { kind: 'fake', window: 500 })), AT + 300), 'fooled 1');
});

test('Hard: a shorter rumble, and none inside a burst', () => {
  const s = withPops(pop(1, 'me', { rumble: 500, window: 520 }), pop(2, 'me', { at: AT + 640, rumble: 0, follows: true, kind: 'cop' }));
  assert.equal(phoneView(s, seat, AT - 600).rumble, null);
  assert.equal(phoneView(s, seat, AT - 400).rumble.n, 1);
  const after = onTap(s, 1, 'slap', AT + 400);
  assert.equal(phoneView(after, seat, AT + 600).rumble, null);
  assert.equal(tap(after, AT + 640 + 60), null, 'that was meant for the one before');
  assert.equal(tap(after, AT + 640 + 200), 'slap 2');
});

test('a lid gets hot with the hits and cools off again', () => {
  const hit = { n: 1, id: 'me', kind: 'dweller', by: 'me', r: 1, stolen: false, points: 1, bonus: 2, streak: STREAK, king: null, scores: {} };
  const s = onHit(withPops(pop(1, 'me')), hit, AT);
  assert.equal(isHot(s, 'me'), true);
  assert.equal(isHot(onCool(s, { id: 'me' }), 'me'), false);
});

test('your own pop beats an arrow', () => {
  const s = withPops(pop(1, 'me'), pop(2, 'L'));
  assert.deepEqual(phoneView(s, seat, AT + 10).arrows, []);
  assert.equal(tap(s, AT + 10), 'slap 1');
  const after = phoneView(onTap(s, 1, 'slap', AT + 300), seat, AT + 400);
  assert.deepEqual(after.arrows.map((a) => a.side), ['left'], 'your lid is down, the arrow shows');
});

test('one arrow: the whole screen. Two: each its half', () => {
  const one = withPops(pop(1, 'R'));
  assert.equal(tap(one, AT + 10, 'left'), 'yank 1');
  let two = withPops(pop(1, 'R'), pop(2, 'L'));
  assert.equal(tap(two, AT + 10, 'left'), 'yank 2');
  assert.equal(tap(two, AT + 10, 'right'), 'yank 1');
  two = onTap(two, 2, 'yank', AT + 10);
  assert.equal(tap(two, AT + 200, 'left'), null, 'already pulled that one');
});

test('two players left: one arrow, not two', () => {
  assert.equal(phoneView(withPops(pop(1, 'L')), { ...seat, right: 'L' }, AT).arrows.length, 1);
});

test('tapping an arrow that just went out is a late Yank', () => {
  const s = onHit(withPops(pop(1, 'L')), { n: 1, id: 'L', kind: 'dweller', by: 'L', r: 300, stolen: false, points: 1, king: null, scores: { L: 1 } }, AT + 400);
  assert.equal(tap(s, AT + 500), 'yank 1');
  assert.equal(tap(s, AT + 1_000), null, 'long gone: about nothing');
  assert.equal(tap(onGone(withPops(pop(1, 'L')), { n: 1, id: 'L', why: 'stuck' }, AT + 100), AT + 150), null, 'called off: never late');
});

test('an arrow you never saw cannot freeze you', () => {
  // My lid was up from before the neighbor's pop ended until after it.
  const s = withPops(pop(1, 'me', { at: AT + 500 }), pop(2, 'L'));
  assert.equal(tap(s, AT + 500 + 900 + 250), null);
  // A tap meant for my own lid that just closed isn't a Yank either.
  const open = withPops(pop(1, 'me', { window: 500 }), pop(2, 'L'));
  assert.equal(tap(open, AT + 600), null);
  assert.equal(tap(open, AT + 720), 'yank 2');
});

test('frozen phones and watchers do nothing', () => {
  let s = withPops(pop(1, 'me'));
  assert.equal(tap(s, AT + 10, 'left', { ...seat, plays: false }), null);
  s = onFreeze(onTap(s, 1, 'early', AT - 100), { from: AT - 100, until: AT + 900 });
  assert.equal(s.freeze.why, 'early');
  assert.equal(tap(s, AT + 10), null);
});

test('hits move scores and the King; the last hit is remembered once', () => {
  const king = (health, by = null) => ({ health, max: 8, knockedOutBy: by });
  const hit = (n, k) => ({ n, id: 'me', kind: 'dweller', by: 'me', r: 1, stolen: false, points: 2, king: k, scores: { me: n } });
  let s = { ...withPops(pop(1, 'me')), king: king(2) };
  s = onHit(s, hit(1, king(1)), AT);
  assert.equal(s.knockout, null);
  s = onHit(s, hit(2, king(0, 'me')), AT + 1);
  assert.deepEqual(s.knockout, { by: 'me', at: AT + 1 });
  s = onHit(s, hit(3, king(0, 'me')), AT + 2);
  assert.equal(s.knockout.at, AT + 1);
  assert.equal(s.scores.me, 3);
});

test('a snapshot starts each round clean and brings back pops after a reload', () => {
  const st = (over) => ({ mode: 'sewer-slap', roomCode: 'ABCD', round: 1, players: [{ id: 'me', score: 4 }], pops: [], king: null, ...over });
  let s = onSnapshot(NO_SEWER, st({ pops: [pop(7, 'me')] }));
  assert.equal(s.pops[7].done, null);
  assert.equal(s.scores.me, 4);
  assert.deepEqual(onSnapshot(s, st({})).pops, {}, 'it ended while we were away');
  s = onSnapshot(s, st({ round: 2 }));
  assert.deepEqual(s.pops, {});
  assert.equal(onSnapshot(s, { mode: 'hot-wire' }), NO_SEWER);
});

test('on the TV a dweller reaches its manhole on time, and a steal goes the short way round', () => {
  const ring = ['a', 'b', 'c', 'd'];
  const cols = columns(ring);
  assert.ok(cols.x.b < cols.x.a, 'your left neighbor is on your left');
  const p = { ...pop(1, 'a'), done: null };
  assert.equal(underPose(p, AT - LEAD - 1, cols, ring), null);
  assert.ok(Math.abs(underPose(p, AT - RUMBLE, cols, ring).x - cols.x.a) < 8);
  assert.equal(underPose(p, AT, cols, ring), null);
  assert.equal(overPose(p, AT + 200).up, 1);
  assert.equal(overPose(p, AT + 1_100), null);
  // d is a's right neighbor: off the right edge, in on the left.
  const stolen = { ...p, done: { why: 'hit', stolen: true, by: 'd', at: AT + 300 } };
  const xs = Array.from({ length: 42 }, (_, i) => underPose(stolen, AT + 300 + 90 + i * 10, cols, ring).x);
  assert.ok(xs.some((x) => x > W), 'leaves on the right');
  assert.ok(Math.abs(xs.at(-1) - cols.x.d) < 40, 'and arrives');
});

// Last Rocket Out on the client: the lava, what a tap means, and who is where.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from '../client/src/rocket/rocket-state.js';
import * as tap from '../server/engine/quick-tap.js';
import * as server from '../server/modes/last-rocket-out.js';

const T = 100_000; // the eruption began
const st = (extra = {}) => ({ mode: 'last-rocket-out', roomCode: 'LAVA', round: 1, phase: 'JUMP', alive: ['a', 'b', 'c'], out: [], from: T, burp: null, calm: null, slipped: [], result: null, ...extra });
const fresh = (extra) => r.onSnapshot(r.NO_ROCKET, st(extra));
const calm = { n: 1, at: T + 5_000, until: T + 8_000, final: false, rocks: ['A', 'B'] };
const quiet = () => r.onSpots(r.onCalm(fresh(), calm), { n: 1, spots: { A: 4, B: 0 }, late: 0 }, 'a');

test('the screens and the server agree on the numbers', () => {
  assert.deepEqual([r.SETTLE_IN, r.SLIP], [tap.SETTLE_IN, tap.SLIP]);
  for (let n = 1; n < 10; n++) assert.equal(r.spotsFor(n), server.spotsFor(n));
  assert.ok(r.FLY < tap.WIFI, 'they are down before the server says who has the rock');
});

test('wait, burp, wait, calm, over: a calm that is only announced shows nothing yet', () => {
  let s = r.onBurp(fresh(), { at: T + 2_000, until: T + 3_200, sent: false });
  const at = (t) => r.phoneStage(s, 'a', T + t);
  assert.deepEqual([1_999, 2_000, 3_199, 3_200].map(at), ['wait', 'burp', 'burp', 'wait']);
  s = r.onCalm(s, calm);
  assert.deepEqual([4_999, 5_000, 7_999, 8_000].map(at), ['wait', 'rocks', 'rocks', 'over']);
  assert.equal(r.lavaStage(s, T + 4_999), 'churn');
});

test('an early tap: not in the first second, then a slip, and again while waiting', () => {
  let s = fresh();
  assert.equal(r.readTap(s, 'a', null, T + 999), null);
  const early = r.readTap(s, 'a', null, T + 1_000);
  assert.deepEqual(early, { what: 'early' });
  s = r.onEarly(s, 'a', early);
  assert.equal(r.phoneStage(s, 'a', T + 1_001), 'slipped');
  assert.equal(r.readTap(s, 'a', null, T + 2_000), null, 'one slip per calm');
  s = r.onSpots(r.onCalm(s, calm), { n: 1, spots: { A: 1, B: 2 }, late: r.SLIP }, 'a');
  assert.equal(r.phoneStage(s, 'a', calm.at + 699), 'slipped');
  assert.equal(r.phoneStage(s, 'b', calm.at), 'rocks', 'only for whoever slipped');
  const again = r.readTap(s, 'a', null, calm.at + 300);
  assert.deepEqual(again, { what: 'again', r: 300 });
  s = r.onEarly(s, 'a', again);
  assert.deepEqual([999, 1_000].map((t) => r.phoneStage(s, 'a', calm.at + t)), ['slipped', 'rocks']);
});

test('a tap on a rock: in the air at once, then safe or back', () => {
  let s = quiet();
  const now = calm.at + 300;
  assert.equal(r.readTap(s, 'a', null, now), null, 'next to the rocks');
  assert.deepEqual(r.readTap(s, 'a', 'B', now), { what: 'jump', rock: 'B' });
  s = r.onLeap(s, { n: 1, rock: 'B', id: 'a' }, now);
  assert.equal(r.phoneStage(s, 'a', now), 'air');
  assert.equal(r.readTap(s, 'a', 'A', now), null, 'one jump at a time');
  assert.equal(r.onLeap(s, { n: 1, rock: 'B', id: 'a' }, now + 40), s, 'the server says it too: nothing new');
  assert.equal(r.readTap(s, 'b', 'B', now + 50), null, 'greyed out');
  s = r.onLeap(s, { n: 1, rock: 'B', id: 'b' }, now + 20); // b tapped before hearing of it
  s = r.onLand(s, { n: 1, rock: 'B', id: 'b', bounced: ['a'] }, now + 400);
  assert.equal(r.phoneStage(s, 'b', now + 400), 'safe');
  assert.equal(r.phoneStage(s, 'a', now + 400), 'rocks');
  assert.deepEqual(r.readTap(s, 'a', 'A', now + 500), { what: 'jump', rock: 'A' });
  s = r.onLeap(s, { n: 1, rock: 'A', id: 'a' }, now + 500);
  s = r.onBounce(s, { n: 1, rock: 'A' }, 'a', now + 520);
  assert.equal(r.phoneStage(s, 'a', now + 520), 'rocks', 'that rock was gone');
  assert.equal(r.onLand(s, { n: 9, rock: 'A', id: 'a', bounced: [] }, now), s, 'news of another calm');
});

test('a new eruption forgets the jumps, the slips and the rocks', () => {
  let s = r.onLeap(r.onSlip(quiet(), { id: 'b', late: 700 }), { n: 1, rock: 'A', id: 'a' }, calm.at + 300);
  s = r.onSnapshot(s, st({ from: T + 9_000 }));
  assert.deepEqual([s.calm, s.late, s.leaps, s.spots], [null, {}, {}, null]);
  assert.equal(r.phoneStage(s, 'a', T + 10_500), 'wait');
  assert.equal(r.readTap(r.onSnapshot(s, st({ from: null })), 'a', null, T + 20_000), null, 'paused');
});

test('a phone that reloads halfway knows its rocks, its slip and where it landed', () => {
  const { rocks: _, ...times } = calm;
  let s = fresh({ slipped: ['b'], calm: { ...times, rocks: { A: { owner: 'c', jumping: [] }, B: { owner: null, jumping: [] } } } });
  s = r.onPrivate(s, { playerId: 'b', spots: { A: 3, B: 5 }, late: 1_100, canBurp: false });
  assert.deepEqual([r.phoneStage(s, 'b', calm.at + 1_099), r.phoneStage(s, 'b', calm.at + 1_100), r.phoneStage(s, 'c', calm.at + 1)], ['slipped', 'rocks', 'safe']);
  assert.deepEqual(r.hopOf(s, 'c', calm.at + 1), { rock: 'A', p: 1, up: Math.sin(Math.PI) }, 'already there, no jump to show');
});

test('on the TV they fly over, bounce back, and stand in the order they landed', () => {
  let s = r.onLeap(quiet(), { n: 1, rock: 'A', id: 'c' }, 1_000);
  assert.equal(r.hopOf(s, 'c', 1_000).p, 0);
  assert.equal(r.hopOf(s, 'c', 1_000 + r.FLY / 2).p, 0.5);
  assert.equal(r.hopOf(s, 'c', 1_000 + r.FLY).p, 1);
  s = r.onLeap(s, { n: 1, rock: 'A', id: 'b' }, 1_010);
  s = r.onLand(s, { n: 1, rock: 'A', id: 'c', bounced: ['b'] }, 1_400);
  assert.equal(r.hopOf(s, 'b', 1_400).p, 1);
  assert.equal(r.hopOf(s, 'b', 1_400 + r.FALL_BACK).rock, null);
  const { rocks: _, ...times } = calm;
  s = r.onSnapshot(s, st({ phase: 'SPLASH', alive: ['a', 'c'], calm: { ...times, rocks: { A: { owner: 'c', jumping: [] }, B: { owner: 'a', jumping: [] } } } }));
  assert.deepEqual(s.row, ['a', 'b', 'c'], 'the row stays until the next jump');
  s = r.onSnapshot(s, st({ alive: ['a', 'c'] }));
  assert.deepEqual(s.row, ['c', 'a']);
});

test('a burp is used up for every Spectator until the next eruption', () => {
  let s = r.onPrivate(fresh(), { playerId: 'x', canBurp: true });
  s = r.onBurpUsed(s, { mine: false });
  assert.deepEqual(s.burpUsed, { mine: false });
  assert.deepEqual(r.onPrivate(s, { playerId: 'x', canBurp: false }).burpUsed, { mine: false });
  assert.equal(r.onPrivate(s, { playerId: 'x', canBurp: true }).burpUsed, null);
});

test('another game: nothing left', () => {
  assert.equal(r.onSnapshot(quiet(), { mode: 'hot-wire' }), r.NO_ROCKET);
});

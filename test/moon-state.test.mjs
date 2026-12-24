// High Moon on the client: the street, what a tap means, and how the replay is told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../client/src/highmoon/moon-state.js';
import * as tap from '../server/engine/quick-tap.js';
import * as server from '../server/modes/high-moon.js';

const T = 100_000; // the stare down began
const timer = { endsAt: null, paused: false, remainingMs: null };
const st = (extra = {}) => ({
  mode: 'high-moon', roomCode: 'MOON', round: 1, draws: 1, phase: 'DRAW', circle: ['a', 'b', 'c'], alive: ['a', 'b', 'c'], out: [], from: T,
  fake: null, bell: null, over: false, drawn: [], jammed: [], duel: false, result: null, timer, ...extra,
});
const mine = (extra) => ({ playerId: 'a', shields: 1, canRattle: false, aimed: null, late: 0, ...extra });
const fresh = (extra, priv) => m.onPrivate(m.onSnapshot(m.NO_MOON, st(extra)), mine(priv));
const bell = { n: 1, at: T + 5_000, until: T + 8_000, duel: false };

test('the screens and the server agree on the numbers', () => {
  assert.equal(m.SETTLE_IN, tap.SETTLE_IN);
  const { jars, nothing, sundown } = server.REPLAY;
  assert.deepEqual(m.TAIL, { jars, nothing, sundown });
});

test('wait, fake, wait, draw, over: a bell that is only announced shows nothing yet', () => {
  let s = m.onFake(fresh(), { at: T + 2_000, until: T + 3_200, kind: 'honk', rattle: false });
  const at = (t) => m.phoneStage(s, 'a', T + t);
  assert.deepEqual([1_999, 2_000, 3_199, 3_200].map(at), ['wait', 'fake', 'fake', 'wait']);
  s = m.onBell(s, bell);
  assert.deepEqual([4_999, 5_000, 7_999, 8_000].map(at), ['wait', 'draw', 'draw', 'over']);
  assert.equal(m.sunGap(s, T + 4_999), m.sunGap(fresh(), T + 4_999), 'the suns give nothing away');
  assert.ok(m.sunGap(s, T + 60_000) > 0.05);
});

test('early is only pressing a button that works, and not in the first second', () => {
  const s = fresh({ circle: ['a', 'b', 'c', 'd'], out: [{ id: 'd', place: 4, by: 'b' }] });
  assert.equal(m.readTap(s, 'a', 'b', T + 999), null);
  assert.deepEqual(m.readTap(s, 'a', 'b', T + 1_000), { what: 'early' });
  assert.deepEqual(m.readTap(s, 'a', 'shield', T + 1_000), { what: 'early' });
  for (const target of [undefined, 'd', 'a', 'zap']) assert.equal(m.readTap(s, 'a', target, T + 2_000), null);
  assert.equal(m.readTap(fresh({}, { shields: 0 }), 'a', 'shield', T + 2_000), null, 'no shield left');
});

test('one action, and another try when it did not count', () => {
  let s = m.onBell(fresh(), bell);
  assert.deepEqual(m.readTap(s, 'a', 'b', bell.at + 300), { what: 'draw' });
  s = m.onAim(s, 'b');
  assert.equal(m.phoneStage(s, 'a', bell.at + 310), 'aimed');
  assert.equal(m.readTap(s, 'a', 'c', bell.at + 310), null);
  assert.equal(m.onPrivate(s, mine()).aimed, 'b', 'the server may not have heard of it yet');
  assert.equal(m.onRefused(s, { n: 9 }, 1), s);
  s = m.onRefused(s, { n: 1 }, bell.at + 350);
  assert.equal(m.phoneStage(s, 'a', bell.at + 350), 'draw');
});

test('the sheriff: out at once, off the list, and into a jar that rattles', () => {
  let s = m.onEarly(fresh(), { id: 'a', out: true, late: 0 }, T + 2_000, 'a');
  assert.deepEqual([s.alive, s.canRattle], [['b', 'c'], true]);
  s = m.onSnapshot(s, st({ alive: ['b', 'c'], over: true }));
  assert.deepEqual(s.early.a, { out: true, late: 0, at: T + 2_000 }, 'still known when the draw is cut short');
  assert.equal(m.phoneStage(s, 'b', T + 2_100), 'over');
  assert.equal(m.readTap(s, 'b', 'c', T + 2_100), null);
  assert.equal(m.onSnapshot(m.NO_MOON, st({ alive: ['b', 'c'] })).early.a.out, true, 'after a reload');
  assert.deepEqual(m.onSnapshot(s, st({ from: T + 9_000 })).early, {}, 'a new stare down forgets it');
  s = m.onRattleUsed(s, { mine: true });
  assert.deepEqual([s.canRattle, s.rattled], [false, { mine: true }]);
});

test('Gentle mode: no turn, or a ZAP that comes late', () => {
  let s = m.onEarly(fresh(), { id: 'a', out: false, late: 0 }, T + 2_000, 'a');
  assert.equal(m.phoneStage(s, 'a', T + 2_001), 'jammed');
  assert.equal(m.phoneStage(m.onBell(s, bell), 'a', bell.at + 1), 'jammed');
  assert.equal(m.phoneStage(m.onSnapshot(m.NO_MOON, st({ jammed: ['a'] })), 'a', T + 3_000), 'jammed', 'after a reload');
  s = m.onBell(m.onEarly(fresh({ alive: ['a', 'b'], duel: true }), { id: 'a', out: false, late: 700 }, T + 2_000, 'a'), { ...bell, duel: true });
  assert.deepEqual([-1, 0, 699, 700].map((t) => m.phoneStage(s, 'a', bell.at + t)), ['late', 'late', 'late', 'draw']);
  assert.equal(m.phoneStage(s, 'b', bell.at), 'draw');
  assert.equal(m.readTap(s, 'a', 'zap', bell.at - 10), null);
  assert.deepEqual(m.readTap(s, 'a', 'zap', bell.at + 300), { what: 'again', r: 300 });
  assert.deepEqual(m.readTap(s, 'a', 'zap', bell.at + 700), { what: 'draw' });
});

test('a pause starts the draw over', () => {
  let s = m.onAim(m.onBell(fresh(), bell), 'b');
  s = m.onSnapshot(s, st({ from: null }));
  assert.deepEqual([s.bell, s.aimed], [null, null]);
  assert.equal(m.readTap(s, 'a', 'b', T + 20_000), null);
});

test('the phone shows the same circle as the TV', () => {
  for (let n = 2; n <= 10; n++) {
    const circle = Array.from({ length: n }, (_, i) => `p${i}`);
    const tiles = m.tilesOf(circle);
    assert.equal(new Set(tiles.map((t) => `${t.col}/${t.row}`)).size, n);
    tiles.forEach((t, i) => {
      const { x, y } = m.placeOnCircle(i, n);
      if (t.wide) assert.ok(Math.abs(x) < 1e-9 && y > 0.99, 'at the bottom');
      else assert.equal(t.col, x > 0 ? 2 : 1);
      for (const [j, u] of tiles.entries()) if (u.row < t.row && u.col === t.col) assert.ok(m.placeOnCircle(j, n).y < y, 'top to bottom');
    });
  }
});

const steps = [
  { id: 'b', target: 'shield', t: 280, what: 'shield', from: 700 },
  { id: 'a', target: 'c', t: 310, what: 'zap', from: 1_100 },
  { id: 'c', target: 'b', t: 400, what: 'slow', from: 2_100 },
];
const result = { duel: false, before: ['a', 'b', 'c'], sheriff: [], back: [], steps, ms: 4_400, gone: ['c'], fastest: { id: 'a', ms: 310 }, deltas: { a: 3 }, sundown: false };

test('the replay: no screen knows more than what has been shown', () => {
  const v = st({ phase: 'REPLAY', alive: ['a', 'b'], out: [{ id: 'c', place: 3, by: 'a' }], result, timer: { ...timer, endsAt: T + 4_400 } });
  assert.equal(m.replayAt(v, T + 1_000), 1_000);
  assert.equal(m.replayAt({ ...v, timer: { endsAt: 1, paused: true, remainingMs: 4_000 } }, T), 400, 'paused');
  assert.ok(m.replayMoments(v).includes(T + 1_400));
  assert.deepEqual([...m.shownAt(result, 1_399).zapped], []);
  assert.deepEqual([...m.shownAt(result, 1_400).zapped], ['c']);
  assert.deepEqual([699, 700, 2_100].map((at) => m.shownAt(result, at).step), [-1, 0, 2]);
  assert.deepEqual([2_599, 2_600].map((at) => m.shownAt(result, at).tail), [false, true]);
  assert.equal(m.storyOf(result, 'c', 1_399).by, null);
  assert.equal(m.storyOf(result, 'c', 1_400).by, 'a');
  assert.equal(m.storyOf(result, 'a', 1_400).mine.what, 'zap');
});

test('grudges last from bounty to bounty, and payback settles them', () => {
  const replay = (round, list) => st({ round, phase: 'REPLAY', result: { ...result, steps: list } });
  let s = m.onSnapshot(fresh(), replay(1, steps));
  assert.deepEqual([s.got, s.payback], [{ c: 'a' }, []]);
  assert.equal(m.onSnapshot(s, replay(1, steps)).payback.length, 0, 'the same replay counts once');
  s = m.onSnapshot(s, st({ round: 2, phase: 'READY', from: null }));
  s = m.onSnapshot(s, replay(2, [{ id: 'c', target: 'a', t: 300, what: 'zap', from: 700 }]));
  assert.deepEqual([s.got, s.payback], [{ a: 'c' }, [0]]);
  assert.deepEqual(m.onSnapshot(s, st({ phase: 'READY', from: null })).got, {}, 'a new game');
});

test('another game: nothing left', () => {
  assert.equal(m.onSnapshot(fresh(), { mode: 'hot-wire' }), m.NO_MOON);
});

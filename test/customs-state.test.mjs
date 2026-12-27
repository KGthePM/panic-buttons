// What the screens of Space Customs work out themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRATE_MS, REVEAL, beltAt, coinsShown, couldBe, lineText, lineTimes, linesShown, onBelt, placeOf, shortName, tippable, cutName } from '../client/src/customs/customs-ui.js';
import { ITEMS, WEIGHTS } from '../client/src/customs/items.js';
import { MS } from '../server/modes/space-customs.js';

test('the screens know what the server knows', () => {
  assert.equal(CRATE_MS, MS.crate);
  assert.deepEqual(REVEAL, { all: MS.reveal, line: MS.line });
});
test('the belt: it moves without a jump, and stands still for a search and a pause', () => {
  const st = (more) => ({ timer: { endsAt: 10_000 }, gate: null, stopped: false, past: [], coming: [], ...more });
  assert.equal(beltAt(st(), 5_000), 0);
  assert.equal(beltAt(st(), 7_500), 0.5);
  assert.equal(beltAt(st(), 12_000), 1);
  const gate = { n: 2, at: 5_000, search: { at: 7_000 } };
  assert.equal(beltAt(st({ stopped: true, gate }), 9_000), 0.4);
  // The search is over: 3 of the 5 seconds were left, and it goes on from there.
  assert.equal(beltAt(st({ timer: { endsAt: 13_000 } }), 10_000), 0.4);
  assert.equal(beltAt(st({ timer: { endsAt: 1, paused: true, remainingMs: 1_000 } }), 99_000), 0.8);
  const list = onBelt(st({ past: [{ n: 1 }], gate, coming: [{ n: 3 }, { n: 4 }] }));
  assert.deepEqual(list.map(({ c, i }) => [c.n, i]), [[1, -1], [2, 0], [3, 1], [4, 2]]);
});
test('the reveal: line by line, and the score never says it first', () => {
  const lines = [{ id: 'a', coins: 13, crates: [{ item: 'cow', fate: 'passed' }, { item: 'socks', fate: 'wasted' }] }, { id: 'b', coins: -5, crates: [{ item: 'cow', fate: 'caught' }] }];
  const st = { phase: 'REVEAL', lines, revealAt: 10_000, timer: { endsAt: 99_000 } }; // a host is still talking
  assert.deepEqual(lineTimes(st), [11_200, 12_400]);
  assert.deepEqual([0, 1_199, 1_200, 2_400, 5_000].map((t) => linesShown(st, 10_000 + t)), [0, 0, 1, 2, 2]);
  assert.equal(coinsShown(st, { id: 'a', score: 25 }, 0), 15, 'the cow is still a secret');
  assert.equal(coinsShown(st, { id: 'a', score: 25 }, 1), 25);
  assert.equal(coinsShown(st, { id: 'c', score: 9 }, 0), 9, 'an inspector');
  assert.deepEqual(lines.map((l) => lineText(l).pose), ['away', 'busted']);
});
test('a tip is only about somebody with a crate still to come', () => {
  const st = { each: 2, players: ['a', 'b', 'c', 'd'].map((id) => ({ id })), smugglers: ['a', 'b', 'c', 'd', 'left'], past: [{ owner: 'b' }, { owner: 'c' }], gate: { owner: 'b' } };
  assert.deepEqual(tippable(st, 'a'), ['c', 'd']);
  assert.deepEqual(tippable({ ...st, gate: null }, 'a'), ['b', 'c', 'd']);
});
test('small things: weights, places and long names', () => {
  for (const kg of Object.values(WEIGHTS)) assert.ok(couldBe(kg).some((i) => i.legal) && couldBe(kg).some((i) => !i.legal));
  assert.equal(Object.values(WEIGHTS).flatMap(couldBe).length, ITEMS.length);
  assert.deepEqual(['a', 'b', 'c', 'd', 'x'].map((id) => placeOf({ end: { order: [['a', 'b'], ['c'], ['d']] } }, id)), [1, 1, 3, 4, null]);
  assert.equal(shortName({ players: [{ id: 'a', name: 'Anastasia-Maria' }] }, 'a'), 'Anastasia…');
  assert.deepEqual(['Christina', 'Maximiliano', 'Wwwwwwwwwwww'].map((n) => cutName(n)), ['Christina', 'Maximili…', 'Wwwwww…']);
});

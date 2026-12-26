// Hot Wire's client-side wire tracking: merging snapshots, wire:* events and
// private snapshots, and dropping anything older than what's on screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_WIRE, onSnapshot, onPass, onHold, onPrivate, onJam } from '../client/src/hotwire/wire-state.js';

const one = (over = {}) => ({ id: 1, holderId: 'p1', fromId: null, n: 1, stage: 0, ...over });
const snap = ({ jammed = [], list, ...wire } = {}, over = {}) => ({ mode: 'hot-wire', roomCode: 'ABCD', round: 1, phase: 'LIVE', wire: { list: list ?? [one(wire)], jammed }, ...over });
const hold = (n, over = {}) => ({ w: 1, n, why: 'landed', step: 'pattern', pattern: [0, 1, 4, 5], tries: 0, ...over });

test('a hold that lands just before the LIVE snapshot is kept', () => {
  let w = onSnapshot(NO_WIRE, snap({}, { phase: 'ARM' }));
  w = onHold(w, hold(1));
  w = onSnapshot(w, snap({}));
  assert.equal(w.wires[0].holderId, 'p1');
  assert.equal(w.hold.n, 1);
});

test('passes move the wire; older or repeated ones are dropped', () => {
  let w = onHold(onSnapshot(NO_WIRE, snap({ n: 4 })), hold(4));
  w = onPass(w, { w: 1, from: 'p1', to: 'p2', n: 6 });
  assert.equal(w.wires[0].holderId, 'p2');
  assert.equal(w.hold, null, 'the passer lets go');
  assert.equal(onPass(w, { w: 1, from: 'p3', to: 'p1', n: 5 }), w);
  assert.equal(onPass(w, { w: 1, from: 'p1', to: 'p2', n: 6 }), w);
});

test('a snapshot older than the last pass keeps the holder but still speeds up', () => {
  let w = onSnapshot(NO_WIRE, snap({ n: 4 }));
  w = onPass(w, { w: 1, from: 'p1', to: 'p2', n: 6 });
  w = onSnapshot(w, snap({ n: 5, holderId: 'p3', stage: 1, jammed: ['p2'] }));
  assert.equal(w.wires[0].holderId, 'p2');
  assert.equal(w.wires[0].stage, 1);
  assert.deepEqual(w.jammed, ['p2']);
});

test('the same hold in a private snapshot does not look like a new one', () => {
  let w = onHold(onSnapshot(NO_WIRE, snap({ n: 4 })), hold(4));
  w = onPrivate(w, { hold: hold(4, { why: undefined, tries: 1 }) });
  assert.equal(w.hold.why, 'landed');
  assert.equal(w.hold.tries, 1);
  assert.equal(onPrivate(w, { hold: null }).hold, null);
});

test('a reload gets its hold from the private snapshot, before or after the room state', () => {
  const priv = { hold: hold(9, { why: undefined }) };
  const s = snap({ n: 9 });
  for (const w of [onSnapshot(onPrivate(NO_WIRE, priv), s), onPrivate(onSnapshot(NO_WIRE, s), priv)]) {
    assert.equal(w.hold.n, 9);
    assert.equal(w.hold.why, 'resume');
  }
});

test('n starting over in a new game or round is not mistaken for stale news', () => {
  let w = onPass(onSnapshot(NO_WIRE, snap({ n: 40 }, { round: 5 })), { w: 1, from: 'p1', to: 'p2', n: 41 });
  w = onSnapshot(w, snap({}, { phase: 'GAME_END', wire: null }));
  assert.deepEqual(w.wires, []);
  w = onSnapshot(w, snap({ n: 1 }));
  assert.equal(w.wires[0].holderId, 'p1');
  assert.equal(onPass(w, { w: 1, from: 'p1', to: 'p3', n: 2 }).wires[0].holderId, 'p3');
});

test('jams add up without repeats', () => {
  const w = onJam(onJam(NO_WIRE, { targetId: 'p1' }), { targetId: 'p1' });
  assert.deepEqual(w.jammed, ['p1']);
});

test('two wires: the other one passing by leaves my hold alone, and a blown one goes', () => {
  const both = [one({ n: 4 }), one({ id: 2, holderId: 'p2', n: 5 })];
  let w = onHold(onSnapshot(NO_WIRE, snap({ list: both })), hold(4));
  w = onPass(w, { w: 2, from: 'p2', to: 'p1', n: 6 });
  assert.equal(w.hold.n, 4, 'I still deal with the first');
  assert.deepEqual(w.wires.map((x) => x.holderId), ['p1', 'p1']);
  w = onPass(w, { w: 1, from: 'p1', to: 'p3', n: 7 });
  assert.equal(w.hold, null);
  w = onHold(w, hold(8, { w: 2 }));
  assert.equal(w.hold.w, 2);
  w = onSnapshot(w, snap({ list: [one({ n: 7, holderId: 'p3' })] }));
  assert.equal(w.wires.length, 1);
  assert.equal(w.hold, null, 'it blew');
});

test('the second wire can reach my phone before the room state knows about it', () => {
  let w = onSnapshot(NO_WIRE, snap({ n: 4, holderId: 'p2' }));
  w = onHold(w, hold(9, { w: 2 }));
  w = onSnapshot(w, snap({ list: [one({ n: 4, holderId: 'p2' }), one({ id: 2, n: 9 })] }));
  assert.equal(w.hold.n, 9);
});

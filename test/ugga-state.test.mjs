// What the screens of Ugga Ugga work out themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as state from '../client/src/ugga/ugga-state.js';
import { PICS as NAMES, CREATURES, LEG_NAMES, awardsOf, signFor } from '../client/src/ugga/ugga-ui.js';
import * as server from '../server/modes/ugga-ugga.js';

const legs = server.LEGS;
test('the screens know what the server knows', () => {
  assert.equal(state.LEG_MS, server.LEG_MS);
  assert.deepEqual(Object.keys(NAMES).sort(), [...server.PICS].sort());
  assert.deepEqual(Object.keys(CREATURES).sort(), [...server.CREATURES].sort());
  assert.deepEqual(Object.keys(LEG_NAMES), legs);
});
test('the way home: a leg is a third, and nobody gets further at a boulder or in a pause', () => {
  const at = (more) => state.journey({ legs, round: 2, phase: 'LEG', timer: { endsAt: 30_000 }, boulder: null, ...more }, 0);
  assert.equal(at({}), 0.5);
  assert.equal(at({ timer: { endsAt: null }, boulder: { left: 30_000 } }), 0.5);
  assert.equal(at({ timer: { endsAt: 5, paused: true, remainingMs: 30_000 } }), 0.5);
  assert.equal(at({ phase: 'REST' }), 1 / 3);
  assert.equal(at({ phase: 'HOME', outcome: 'home' }), 1);
});
test('what just happened: kept short, and gone in a new game', () => {
  let s = state.NO_UGGA;
  for (let i = 0; i < 20; i++) s = state.onFx('hit')(s, { n: i, near: 30 }, i);
  assert.deepEqual([s.fx.length, s.near, s.fx.at(-1).n], [8, 30, 19]);
  assert.deepEqual(state.onSnapshot(s, { mode: 'ugga-ugga', near: 20, phase: 'LOBBY' }).fx, []);
  assert.equal(state.onSnapshot(s, { mode: 'mayday' }), state.NO_UGGA);
});
test('the TV finds room for everybody, also at a boulder, and whoever pushes stands against it', () => {
  for (let n = 1; n <= 10; n++) {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    for (const hands of [null, [], ids.slice(0, 2), ids]) {
      const at = Object.values(state.placesFor(ids, hands));
      assert.equal(new Set(at.map((p) => `${p.x} ${p.y}`)).size, n);
      for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(a.y !== b.y || Math.abs(a.x - b.x) >= 122, 'names never overlap');
      assert.ok(at.every((p) => p.x > 560 && p.x < 1_400), `${n}: ${at.map((p) => p.x)}`);
    }
    const places = state.placesFor(ids, ids.slice(-2));
    if (n > 2) assert.ok(Math.min(...ids.slice(-2).map((id) => places[id].x)) > Math.max(...ids.slice(0, -2).map((id) => places[id].x)));
  }
  assert.ok(state.rexAt(100) > state.rexAt(20));
});
test('in the air: everybody jumps as it comes by, and a pause stops the picture', () => {
  for (const x of [700, 1_000, 1_250]) {
    const age = Array.from({ length: 200 }, (_, i) => i * 10).find((ms) => state.passX(ms) <= x);
    assert.ok(state.arc(state.jumpOf(x, age)) > 0.95, 'highest right above it');
  }
  const holder = { current: null };
  const paused = { timer: { paused: true } };
  assert.deepEqual([state.frozen(paused, 5, holder), state.frozen(paused, 9, holder), state.frozen({ timer: {} }, 11, holder), state.frozen(paused, 12, holder)], [5, 5, 11, 12]);
  assert.deepEqual(state.freedBy({ what: 'rock', freed: 'a' }), ['a']);
  assert.deepEqual(state.freedBy({ what: 'boulder', freed: ['a', 'b'] }), ['a', 'b']);
  assert.deepEqual(state.freedBy({ what: 'rock', freed: null }), []);
});
test('awards: only what happened, only people who are still here, five at most', () => {
  const none = { hits: 0, calls: 0, wrong: 0, grabbed: 0, freed: 0, bonks: 0, inside: 0, tooMany: 0, fastest: null, rescue: null };
  const st = { roomCode: 'CAVE', round: 3, players: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bo' }], end: { boulders: 2, stats: { a: none, b: none } } };
  assert.deepEqual(awardsOf(st), []);
  st.end.stats = { a: { ...none, calls: 4, fastest: 900, inside: 9_000 }, b: { ...none, calls: 4, fastest: 1_200, tooMany: 2, bonks: 1, rescue: { near: 80, who: 'a' } }, gone: { ...none, calls: 50 } };
  const got = awardsOf(st);
  assert.equal(got.length, 5);
  assert.deepEqual([got[0].who, got[0].value], ['Ana and Bo', '4 heard']);
  assert.deepEqual([got[1].who, got[1].value], ['Ana', '0.9 s']);
  assert.equal(got[2].value, 'saved Ana');
  assert.ok(signFor(st).title);
});

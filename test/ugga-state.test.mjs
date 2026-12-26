// What the screens of Ugga Ugga work out themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as state from '../client/src/ugga/ugga-state.js';
import { PICS as NAMES, CREATURES, LEG_NAMES } from '../client/src/ugga/ugga-ui.js';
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

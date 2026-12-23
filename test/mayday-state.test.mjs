// Mayday on the client: what the TV and the phones work out for themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../client/src/mayday/mayday-state.js';
import * as server from '../server/modes/mayday.js';
import { makeFinger } from '../client/src/finger.js';

const timer = (extra) => ({ endsAt: 100_000, paused: false, remainingMs: null, ...extra });
const st = (extra) => ({ mode: 'mayday', phase: 'STORM', round: 1, storms: 3, water: 10, pumping: [], maxPlayers: 8, stations: [], players: [], timer: timer(), ...extra });
const crew = (...ids) => ids.map((id) => ({ id, connected: true }));

test('water comes with every room state and every water event', () => {
  let s = m.onSnapshot(m.NO_MAYDAY, st({ water: 40, pumping: ['p1'] }));
  assert.deepEqual([s.water, s.pumping], [40, ['p1']]);
  s = m.onWater(s, { water: 41, pumping: [] });
  assert.deepEqual([s.water, s.pumping], [41, []]);
  s = m.onFx('landed')(s, { n: 1, ok: false, water: 53 }, 5);
  assert.equal(s.water, 53);
  assert.equal(m.onSnapshot(s, { mode: 'hot-wire' }), m.NO_MAYDAY);
});

test('what happened: numbered, not too many, and gone in the next lobby', () => {
  let s = m.NO_MAYDAY;
  for (let i = 1; i <= 20; i++) s = m.onFx('patched')(s, { n: i }, i);
  assert.equal(s.fx.length, m.MOST_FX);
  assert.deepEqual([s.fx.at(-1).id, s.fx.at(-1).what, s.fx.at(-1).at], [20, 'patched', 20]);
  assert.equal(m.onSnapshot(s, st()).fx.length, m.MOST_FX);
  assert.equal(m.onSnapshot(s, st({ phase: 'LOBBY' })).fx.length, 0);
});

test('a pause freezes the clock, and resuming does not make it jump', () => {
  const paused = st({ timer: timer({ paused: true, remainingMs: 30_000 }) });
  assert.equal(m.gameNow(paused, 80_000), 70_000);
  assert.equal(m.gameNow(paused, 500_000), 70_000);
  const p = { at: 68_000, end: 73_000 };
  const left = m.leftOf(p, m.gameNow(paused, 500_000));
  const by = 430_000; // resumed at 500.000: everything shifted by the pause
  assert.equal(m.leftOf({ at: p.at + by, end: p.end + by }, 500_000), left);
});

test('counting down 3-2-1, never 0', () => {
  assert.deepEqual([3_000, 2_001, 2_000, 1, 0, -100].map((left) => m.countTo(10_000, 10_000 - left)), [3, 3, 2, 1, 1, 1]);
  assert.ok(m.beatsTo(10_000).includes(8_000));
});

test('the rescue boat only ever comes closer', () => {
  const at = (phase, round, left, outcome) => m.voyage(st({ phase, round, outcome, timer: timer({ endsAt: left }) }), 0);
  const trip = [at('CALM', 1, 10_000), at('STORM', 1, 75_000), at('STORM', 1, 1_000), at('CALM', 2, 9_000), at('STORM', 2, 30_000), at('STORM', 3, 1), at('FINALE', 3, 1, 'rescued')];
  assert.deepEqual(trip, [...trip].sort((a, b) => a - b));
  assert.deepEqual([trip[0], trip.at(-1)], [0, 1]);
  assert.ok(at('FINALE', 3, 1, 'sunk') < 1);
});

test('stations: names, sides and who stands where', () => {
  const eight = server.crewTable(8).flat().map((key) => ({ key }));
  assert.deepEqual(['lookout', 'lookout2', 'patcher', 'patcher2', 'helm'].map((k) => m.sideOf(k, eight)), ['Left side', 'Right side', 'Bow and middle', 'Middle and stern', null]);
  assert.equal(m.sideOf('lookout', [{ key: 'lookout' }]), null);
  assert.equal(m.jobOf('patcher2'), server.jobOf('patcher2'));

  const stations = [{ key: 'lookout', owner: 'p1', by: 'p1' }, { key: 'helm', owner: 'p2', by: 'p1' }, { key: 'radio', owner: 'p3', by: null }];
  const players = [...crew('p1', 'p4'), { id: 'p2', connected: false }, { id: 'p3', connected: false }];
  const places = m.placesOf(st({ stations, players }));
  assert.deepEqual([places.p1.key, places.p2.key, places.p2.gone, places.p4.spare], ['lookout', 'helm', true, 0]);
  assert.deepEqual(m.unmanned(st({ stations })).map((s) => s.key), ['radio']);
  assert.equal(m.unmanned(st({ stations, phase: 'FINALE' })).length, 0);
});

test('the code: sent once with the last color, and a new code starts over', () => {
  const leak = { n: 4, v: 1, length: 3 };
  let r = { taps: m.NO_TAPS };
  for (const c of [2, 0]) { r = m.tapColor(r.taps, leak, c); assert.equal(r.send, null); }
  assert.deepEqual(m.tapsFor(m.undoTap(r.taps, leak), leak), [2]);
  r = m.tapColor(r.taps, leak, 3);
  assert.deepEqual(r.send, { n: 4, v: 1, code: [2, 0, 3] });
  assert.equal(m.tapColor(r.taps, leak, 1).send, null, 'a fourth tap does nothing');
  const next = { ...leak, v: 2 };
  assert.deepEqual(m.tapsFor(r.taps, next), []);
  assert.deepEqual(m.tapsFor(m.tapColor(r.taps, next, 1).taps, next), [1]);
});

test('alerts: a wave and a monster sound the same, and every new code is news', () => {
  const kinds = (priv) => m.alertsIn(priv).map(([k]) => k);
  assert.deepEqual(kinds({ seas: [{ n: 1, kind: 'wave' }] }), kinds({ seas: [{ n: 1, kind: 'monster' }] }));
  assert.notDeepEqual(m.alertsIn({ codes: [{ n: 1, v: 1 }] }), m.alertsIn({ codes: [{ n: 1, v: 2 }] }));
  assert.deepEqual(kinds({ fire: null, seas: [] }), []);
});

test('flames stay in their box and off each other', () => {
  for (let n = 1; n < 7; n++) {
    for (let t = 0; t < 20_000; t += 190) {
      const all = [0, 1, 2, 3, 4].map((i) => m.flameAt(n, i, t));
      for (const f of all) assert.ok(f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1);
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) > 0.11 || Math.abs(a.y - b.y) > 0.07)));
    }
  }
});

test('a finger that stays on the pump through a knockdown carries on', () => {
  const sent = [];
  const f = makeFinger({ now: () => 0, send: (what) => sent.push(what) });
  f.down(1); // still calm
  assert.deepEqual(sent, []);
  f.able(true);
  f.able(false); // knocked down
  f.beat();
  f.able(true);
  f.beat();
  f.up(1);
  assert.deepEqual(sent, ['hold', 'hold', 'still', 'letGo']);
});

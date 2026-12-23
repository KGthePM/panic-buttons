// Mayday mode tests (docs/SPEC-mayday.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import {
  maydayMode, crewTable, jobOf, mustTalk, rudderFor, botSkill, SPOTS, PACE, DIFFICULTY, HIT, TICK, GRACE, DOWN_MS, RELOAD, LOST, PUMP_RATE,
} from '../server/modes/mayday.js';

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });
// In small steps: the fake clock jumps straight to the end of each one.
const tick = (ms) => { for (let left = ms; left > 0; left -= 20) mock.timers.tick(Math.min(20, left)); };
const now = () => Date.now();
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];
const near = (a, b, by, msg) => assert.ok(Math.abs(a - b) <= by, `${msg ?? ''} ${a} is not about ${b}`);

function make(n = 4, { difficulty = 'rough', seed = 7, onSend = null } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => { const m = { to, event, payload: structuredClone(payload), at: now() }; sent.push(m); onSend?.(m); };
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { mayday: maydayMode }, roomCode: 'SHIP', seed });
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('mayday');
  room.applySettings({ difficulty });
  return { room, ids, join, sent, of: (e, to) => sent.filter((m) => m.event === e && (!to || m.to === to)).map((m) => m.payload), drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const until = (room, phase) => { for (let i = 0; i < 5_000 && room.phase !== phase; i++) tick(TICK); assert.equal(room.phase, phase); };
const act = (t, id, what, payload) => t.room.act(id, `player:${what}`, payload);
const at = (t, key) => maydayMode.publicView(t.room).stations.find((s) => s.key === key)?.by;
const priv = (t, id) => t.room.privateSnapshot(id);
const pub = (t) => t.room.publicSnapshot();
const water = (t) => t.room.gameData.water;

// In a storm with nothing coming: tests send their own problems.
function storm(t, round = 1) {
  const { room } = t;
  if (room.phase === 'LOBBY') room.startGame();
  if (round > 1) { room.round = round - 1; room.setPhase('CALM'); }
  until(room, 'STORM');
  room.roundData.slots.forEach((s) => { s.next = null; });
  return t;
}
function send(t, kind, more = {}) {
  const { room } = t;
  const slot = { next: null, more: 0 };
  const d = DIFFICULTY[room.settings.difficulty];
  const p = { n: ++room.gameData.seq, slot, kind, side: null, at: now(), end: d[kind] && now() + d[kind], ...more };
  if (kind === 'leak') Object.assign(p, { spot: 'bow', code: [0, 1, 2], v: 1, ...more });
  if (kind === 'fire') Object.assign(p, { smoke: false, found: false, searchAt: 0, flames: [0, 1, 2], ...more });
  room.roundData.problems.push(p);
  return p;
}
const land = (p) => tick(p.end + GRACE + TICK - now());

test('stations by crew size: every job once, talking pairs never together', () => {
  assert.deepEqual(crewTable(3), [['lookout'], ['helm', 'patcher'], ['radio']]);
  for (let n = 3; n <= 8; n++) {
    const t = make(n);
    t.room.startGame();
    const { stations } = t.room.roundData;
    assert.equal(new Set(stations.map((s) => s.owner)).size, n);
    assert.equal(stations.some((s) => s.key === 'firefighter'), n >= 5);
    assert.equal(stations.some((s) => s.key === 'navigator'), n >= 6);
    for (const id of t.ids) {
      const mine = stations.filter((s) => s.owner === id).map((s) => s.key);
      for (const a of mine) for (const b of mine) assert.ok(!mustTalk(a, b), `${a} and ${b}`);
    }
    t.room.destroy();
  }
});

test('the swap: nobody keeps their job, or gets an old one back', () => {
  for (let n = 3; n <= 8; n++) for (let seed = 1; seed <= 10; seed++) {
    const t = make(n, { seed });
    t.room.startGame();
    t.room.setPhase('CALM');
    t.room.setPhase('CALM');
    for (const id of t.ids) {
      const jobs = t.room.gameData.jobs[id].flat();
      assert.equal(new Set(jobs).size, jobs.length, `${n} players, seed ${seed}: ${jobs}`);
    }
    t.room.destroy();
  }
});

test('waves: the rudder when it lands decides, with a little grace for slow wifi', () => {
  const t = storm(make(4));
  const helm = at(t, 'helm');
  let w = send(t, 'wave', { side: 'left' });
  act(t, helm, 'rudder', { to: 'right' });
  tick(w.end + GRACE - 60 - now());
  act(t, helm, 'rudder', { to: 'left' }); // just in time
  land(w);
  assert.equal(t.of('mayday:landed').at(-1).ok, true);
  assert.equal(water(t), 0);
  assert.equal(t.room.gameData.stats[helm].seas, 1);
  assert.equal(t.room.gameData.stats[at(t, 'lookout')].seas, 1);
  w = send(t, 'wave', { side: 'right' });
  land(w);
  const hit = t.of('mayday:landed').at(-1);
  assert.equal(hit.ok, false);
  assert.equal(water(t), HIT.wave);
  assert.ok(t.ids.includes(hit.down));
  assert.ok(pub(t).down[hit.down]);
  assert.deepEqual(Object.keys(priv(t, hit.down)).filter((k) => ['seas', 'codes', 'leaks'].includes(k)), [], 'their screen is empty');
  tick(DOWN_MS + TICK);
  assert.deepEqual(pub(t).down, {});
});

test('rocks: steer away; Center gets hit too', () => {
  const t = storm(make(6));
  const helm = at(t, 'helm');
  assert.equal(rudderFor({ kind: 'rock', side: 'left' }), 'right');
  land(send(t, 'rock', { side: 'left' }));
  assert.equal(water(t), HIT.rock);
  assert.equal(t.of('mayday:landed').at(-1).down, null, 'only the sea knocks people down');
  act(t, helm, 'rudder', { to: 'right' });
  land(send(t, 'rock', { side: 'left' }));
  assert.equal(water(t), HIT.rock);
});

test('monsters: aim with Center, then Fire; a miss needs a reload', () => {
  const t = storm(make(4));
  const [helm, lookout] = [at(t, 'helm'), at(t, 'lookout')];
  act(t, helm, 'rudder', { to: 'left' });
  let m = send(t, 'monster');
  act(t, helm, 'cannon');
  assert.equal(t.of('mayday:cannon').length, 0, 'only the Lookout has the button');
  act(t, lookout, 'cannon');
  assert.equal(t.of('mayday:cannon').at(-1).hit, false);
  act(t, helm, 'rudder', { to: 'center' });
  tick(RELOAD - TICK);
  act(t, lookout, 'cannon');
  assert.equal(t.of('mayday:cannon').length, 1, 'still reloading');
  tick(TICK);
  act(t, lookout, 'cannon');
  assert.equal(t.of('mayday:cannon').at(-1).hit, true);
  assert.equal(t.room.gameData.monsters, 1);
  assert.equal(t.room.roundData.problems.length, 0);
  m = send(t, 'monster');
  land(m);
  assert.equal(water(t), HIT.monster, 'Center alone is not enough');
});

test('a monster shows on the TV no sooner than a wave would, and looks the same', () => {
  const t = storm(make(4));
  const m = send(t, 'monster');
  tick(TICK);
  assert.equal(priv(t, at(t, 'lookout')).seas[0].kind, 'monster');
  assert.deepEqual(pub(t).problems, []);
  tick(m.end - DIFFICULTY.rough.wave - now());
  const [shown] = pub(t).problems;
  const w = { n: 0, ...send(t, 'wave', { side: 'left' }) };
  const wave = pub(t).problems.find((p) => p.n === w.n);
  assert.deepEqual(Object.keys(shown), Object.keys(wave));
  assert.equal(shown.end - shown.at, wave.end - wave.at);
  assert.equal(shown.type, wave.type);
});

test('two Lookouts watch one side each, and both see a monster', () => {
  const t = storm(make(8));
  const [l, r] = [at(t, 'lookout'), at(t, 'lookout2')];
  send(t, 'wave', { side: 'right' });
  assert.equal(priv(t, l).seas.length, 0);
  assert.equal(priv(t, r).seas.length, 1);
  t.room.roundData.problems = [];
  send(t, 'monster');
  for (const id of [l, r]) assert.equal(priv(t, id).seas[0].kind, 'monster');
});

test('leaks: water comes in until the right code; a wrong one makes a new code', () => {
  const t = storm(make(4));
  const [radio, patcher] = [at(t, 'radio'), at(t, 'patcher')];
  const leak = send(t, 'leak');
  tick(3_000);
  near(water(t), 3, 0.01);
  assert.deepEqual(priv(t, radio).codes[0].code, [0, 1, 2]);
  assert.deepEqual(priv(t, patcher).leaks, [{ n: leak.n, spot: 'bow', v: 1, length: 3 }]);
  act(t, radio, 'patch', { n: leak.n, v: 1, code: [0, 1, 2] });
  assert.equal(t.room.roundData.problems.length, 1, 'the Radio cannot patch');
  act(t, patcher, 'patch', { n: leak.n, v: 1, code: [3, 3, 3] });
  assert.equal(leak.v, 2);
  assert.notDeepEqual(leak.code, [0, 1, 2]);
  const second = [...leak.code];
  act(t, patcher, 'patch', { n: leak.n, v: 1, code: [0, 1, 2] }); // answers the old code
  assert.deepEqual(leak.code, second, 'dropped, not punished');
  for (const code of [null, 'abc', [], [1], { length: 3 }]) act(t, patcher, 'patch', { n: leak.n, v: 2, code });
  assert.equal(leak.v, 2);
  act(t, patcher, 'patch', { n: leak.n, v: 2, code: second });
  assert.equal(t.room.roundData.problems.length, 0);
  assert.deepEqual(t.room.gameData.fastest, { ms: 3_000, patcher, radio });
  const w = water(t);
  tick(2_000);
  assert.equal(water(t), w);
});

test('two Patchers: a side each, Middle for both', () => {
  const t = storm(make(7));
  assert.deepEqual(priv(t, at(t, 'patcher')).spots, ['bow', 'middle']);
  assert.deepEqual(priv(t, at(t, 'patcher2')).spots, ['middle', 'stern']);
  const leak = send(t, 'leak', { spot: 'stern' });
  act(t, at(t, 'patcher'), 'patch', { n: leak.n, v: 1, code: leak.code });
  assert.equal(t.room.roundData.problems.length, 1);
  act(t, at(t, 'patcher2'), 'patch', { n: leak.n, v: 1, code: leak.code });
  assert.equal(t.room.roundData.problems.length, 0);
});

test('fire: the burning player knows where, the Firefighter only that', () => {
  const t = storm(make(5));
  const [helm, fighter] = [at(t, 'helm'), at(t, 'firefighter')];
  const fire = send(t, 'fire', { station: 'helm' });
  assert.equal(priv(t, helm).burning.station, 'helm');
  assert.deepEqual(priv(t, fighter).fire, { n: fire.n, found: false, searchAt: 0, flames: null });
  act(t, fighter, 'douse', { n: fire.n, flame: 0 });
  assert.equal(fire.flames.length, 3, 'find it first');
  act(t, fighter, 'search', { station: 'radio' });
  assert.equal(t.of('mayday:nothing', fighter).length, 1);
  act(t, fighter, 'search', { station: 'helm' });
  assert.equal(fire.found, false, 'a wrong guess costs time');
  tick(LOST);
  act(t, fighter, 'search', { station: 'helm' });
  assert.deepEqual(priv(t, fighter).fire.flames, [0, 1, 2]);
  tick(fire.end - now() + TICK);
  assert.equal(priv(t, helm).smoke, true);
  assert.equal(priv(t, helm).burning, undefined);
  act(t, helm, 'rudder', { to: 'left' });
  assert.equal(pub(t).rudder, 'center', 'smoke: the buttons are dark');
  assert.equal(pub(t).problems[0].smoke, true);
  assert.ok(!JSON.stringify(pub(t).problems).includes('helm'));
  for (const flame of [0, 0, 1, 9, 2]) act(t, fighter, 'douse', { n: fire.n, flame });
  assert.equal(t.room.roundData.problems.length, 0);
  assert.equal(priv(t, helm).smoke, false);
  act(t, helm, 'rudder', { to: 'left' });
  assert.equal(pub(t).rudder, 'left');
});

test('pumping: shared evenly, stops when you let go, work, fall down or go silent', () => {
  const t = storm(make(4));
  const pump = (ids, ms) => { for (let i = 0; i < ms; i += 200) { for (const id of ids) act(t, id, 'still'); tick(200); } };
  t.room.gameData.water = 50;
  pump(t.ids, 5_000);
  near(water(t), 50 - 5 * PUMP_RATE, 0.3, 'all four');
  for (const id of t.ids) act(t, id, 'letGo');
  t.room.gameData.water = 50;
  pump([t.ids[0]], 4_000);
  near(water(t), 50 - PUMP_RATE, 0.1, 'one of four');
  tick(3_000);
  near(water(t), 50 - PUMP_RATE - PUMP_RATE / 4, 0.15, 'silent phone');
  const helm = at(t, 'helm');
  act(t, helm, 'hold');
  assert.deepEqual(pub(t).pumping, [helm]);
  act(t, helm, 'rudder', { to: 'left' });
  assert.deepEqual(pub(t).pumping, []);
  act(t, helm, 'hold');
  t.room.roundData.down.set(helm, now() + DOWN_MS);
  assert.deepEqual(pub(t).pumping, []);
  pump([helm], DOWN_MS + 200);
  assert.deepEqual(pub(t).pumping, [helm], 'finger still down: carries on');
  t.room.gameData.water = 0;
  pump(t.ids, 1_000);
  assert.equal(water(t), 0);
});

test('water 100%: sunk, wherever you are', () => {
  const t = storm(make(3));
  t.room.gameData.water = 95;
  land(send(t, 'wave', { side: 'left' }));
  assert.equal(t.room.phase, 'FINALE');
  assert.deepEqual([pub(t).outcome, pub(t).stars, pub(t).water], ['sunk', 0, 100]);
  until(t.room, 'GAME_END');
  assert.equal(pub(t).end.outcome, 'sunk');
});

test('three storms: 20 points drain in between, then rescue and stars', () => {
  for (const [level, stars] of [[29, 3], [30, 2], [59, 2], [60, 1], [99, 1]]) {
    const t = make(4);
    t.room.startGame();
    assert.equal(t.room.round, 1);
    for (let i = 1; i <= 3; i++) {
      storm(t);
      assert.equal(t.room.round, i);
      t.room.gameData.water = i === 1 ? 50 : i === 2 ? 5 : level;
      tick(75_000);
      if (i === 1) assert.deepEqual([water(t), pub(t).drained], [30, { from: 50 }]);
      if (i === 2) assert.equal(water(t), 0);
    }
    assert.deepEqual([t.room.phase, pub(t).outcome, pub(t).stars], ['FINALE', 'rescued', stars]);
    t.room.destroy();
  }
});

test('the end of a storm clears everything', () => {
  const t = storm(make(6));
  tick(73_500);
  send(t, 'wave', { side: 'left' });
  send(t, 'leak');
  t.room.roundData.pumping.set(t.ids[0], now());
  tick(1_500);
  assert.equal(t.room.phase, 'CALM');
  tick(3_000);
  assert.deepEqual([pub(t).problems, pub(t).pumping, water(t)], [[], [], 0]);
});

test('the host ends it early: no outcome, no stars', () => {
  const t = storm(make(4));
  t.room.endGame();
  assert.deepEqual([pub(t).end.outcome, pub(t).end.stars], [null, 0]);
});

test('pause: nothing moves, nothing can be read, and all times carry over', () => {
  const t = storm(make(5));
  const [radio, helm, lookout] = [at(t, 'radio'), at(t, 'helm'), at(t, 'lookout')];
  const leak = send(t, 'leak');
  const wave = send(t, 'wave', { side: 'left' });
  tick(1_000);
  const [w, left] = [water(t), wave.end - now()];
  t.room.pauseTimer();
  assert.equal(priv(t, radio).codes, undefined);
  assert.equal(priv(t, lookout).seas, undefined);
  act(t, helm, 'rudder', { to: 'left' });
  act(t, helm, 'hold');
  tick(60_000);
  assert.equal(water(t), w);
  t.room.resumeTimer();
  assert.equal(wave.end - now(), left);
  assert.equal(pub(t).rudder, 'center');
  assert.equal(priv(t, radio).codes[0].n, leak.n);
  tick(1_000);
  near(water(t), w + 1, 0.11);
});

test('a dropped player: unstaffed, Reassign keeps pairs apart, and they get it back', () => {
  const t = storm(make(3));
  const [lookout, helm, radio] = ['lookout', 'helm', 'radio'].map((k) => at(t, k));
  t.room.hostId = lookout;
  t.drop(helm);
  assert.equal(at(t, 'helm'), null);
  assert.ok(act(t, radio, 'reassign').error, 'host only');
  act(t, lookout, 'reassign');
  assert.equal(at(t, 'helm'), radio);
  assert.equal(at(t, 'patcher'), lookout);
  act(t, radio, 'rudder', { to: 'left' });
  assert.equal(pub(t).rudder, 'left');
  assert.equal(t.join(NAMES[t.ids.indexOf(helm)]), helm);
  tick(TICK);
  assert.deepEqual(priv(t, helm).stations, ['helm', 'patcher']);
  assert.deepEqual(priv(t, radio).stations, ['radio']);
});

test('Reassign never puts the burning station with the Firefighter', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const t = storm(make(5, { seed }));
    const fighter = at(t, 'firefighter');
    const lookout = at(t, 'lookout');
    t.room.hostId = fighter;
    send(t, 'fire', { station: 'lookout' });
    t.drop(lookout);
    act(t, fighter, 'reassign');
    assert.ok(at(t, 'lookout'));
    assert.notEqual(at(t, 'lookout'), fighter);
    t.room.destroy();
  }
});

test('the swap only counts who is here; two can sail on, one cannot', () => {
  const t = storm(make(3));
  t.drop(t.ids[0]);
  t.room.setPhase('CALM');
  const { stations } = t.room.roundData;
  assert.deepEqual(stations.map((s) => s.key).sort(), ['helm', 'lookout', 'patcher', 'radio']);
  assert.ok(stations.every((s) => s.owner !== t.ids[0]));
  storm(t);
  t.drop(t.ids[1]);
  t.room.setPhase('CALM');
  until(t.room, 'GAME_END');
});

test('latecomers pump until the swap; a ninth waits', () => {
  const t = storm(make(7));
  const late = t.join('Sam');
  const ninth = t.join('Ivy');
  act(t, late, 'still');
  act(t, ninth, 'still');
  assert.deepEqual(pub(t).pumping, [late]);
  assert.deepEqual([priv(t, late).aboard, priv(t, ninth).aboard], [true, false]);
  t.room.setPhase('CALM');
  assert.equal(priv(t, late).stations.length, 1);
  assert.deepEqual(priv(t, ninth).stations, []);
  assert.equal(t.room.players.get(ninth).pending, true);
});

test('kicks: their station moves on at once, and with one left it is over', () => {
  const t = storm(make(3));
  const radio = at(t, 'radio');
  t.room.removePlayer(radio);
  assert.ok(at(t, 'radio') && at(t, 'radio') !== radio);
  t.room.removePlayer(t.ids.find((id) => id !== radio));
  assert.equal(t.room.phase, 'GAME_END');
});

test('nonsense from phones does nothing', () => {
  const t = storm(make(8));
  send(t, 'leak');
  send(t, 'fire', { station: 'radio' });
  send(t, 'monster');
  for (const id of t.ids) for (const what of ['rudder', 'cannon', 'patch', 'search', 'douse', 'still', 'letGo']) {
    for (const payload of [{}, { to: 'up' }, { n: 'x', v: {}, code: [null, {}, []] }, { station: '__proto__' }, { station: 'bridge' }, { flame: -1 }]) act(t, id, what, payload);
  }
  assert.equal(pub(t).rudder, 'center');
  assert.equal(t.room.roundData.problems.filter((p) => p.kind !== 'monster').length, 2);
});

test('the plan: full notice, never too many, no impossible clash before storm 3', () => {
  const seen = {};
  for (let seed = 1; seed <= 25; seed++) for (const n of [4, 8]) {
    const t = make(n, { seed });
    t.room.startGame();
    const known = new Set();
    while (t.room.phase !== 'FINALE') {
      tick(TICK);
      const { room } = t;
      if (room.phase !== 'STORM') continue;
      room.gameData.water = 0;
      const live = room.roundData.problems;
      assert.ok(live.length <= PACE[n].slots[room.round - 1]);
      assert.equal(new Set(live.map((p) => p.spot ?? (p.kind === 'monster' ? 'wave' : p.kind))).size, live.length);
      const [rock, sea] = [live.find((p) => p.kind === 'rock'), live.find((p) => ['wave', 'monster'].includes(p.kind))];
      if (rock && sea && room.round < 3) assert.ok(Math.abs(rock.end - sea.end) >= 1_500);
      for (const p of live) {
        if (known.has(p.n)) continue;
        known.add(p.n);
        seen[p.kind] = (seen[p.kind] ?? 0) + 1;
        if (p.end) assert.ok(p.end - now() >= DIFFICULTY.rough[p.kind] - TICK);
        if (p.end && p.kind !== 'fire') assert.ok(p.end + GRACE < room.timer.endsAt);
        if (p.kind === 'leak') assert.equal(p.code.length, room.round === 3 ? 4 : 3);
        if (p.kind === 'fire') assert.notEqual(p.station, 'firefighter');
      }
      // Clear leaks and fires, or everything would stand still.
      for (const p of live.filter((q) => ['leak', 'fire'].includes(q.kind) && now() - q.at > 5_000)) {
        if (p.kind === 'leak') act(t, at(t, p.spot === 'stern' && n > 6 ? 'patcher2' : 'patcher'), 'patch', { n: p.n, v: p.v, code: p.code });
        else for (const flame of [...p.flames]) { p.found = true; act(t, at(t, 'firefighter'), 'douse', { n: p.n, flame }); }
      }
    }
    t.room.destroy();
  }
  near(seen.monster / (seen.monster + seen.wave), 1 / 3, 0.05, 'monsters');
  assert.ok(seen.rock && seen.fire && seen.leak > seen.fire);
});

// Plays by what the phones are sent, never by looking at the server.
function sail(n, { skilled = true, seed = 3 } = {}) {
  const view = {};
  let state = null;
  const leaked = [];
  const secret = { sides: new Set(), codes: new Set() };
  const t = make(n, {
    seed,
    onSend(m) {
      if (m.event === 'room:state') state = m.payload;
      if (m.event === 'player:private') view[m.to] = m.payload;
      check(m);
    },
  });
  // The whole point of the game: who may know what.
  function check(m) {
    if (m.event === 'mayday:landed' || m.event === 'mayday:doused') return; // it's over, anyone may know
    const text = JSON.stringify(m.payload);
    if (m.to === 'room') {
      if (/"(side|code|codes|kind|station|v|flames)":/.test(text) || /monster"?:?\s*"/.test(text)) leaked.push(`${m.event} ${text}`);
      return;
    }
    if (m.event !== 'player:private') return;
    const jobs = (m.payload.stations ?? []).map(jobOf);
    const only = { seas: 'lookout', reloadAt: 'lookout', rocks: 'navigator', codes: 'radio', leaks: 'patcher', spots: 'patcher', fire: 'firefighter' };
    for (const [key, job] of Object.entries(only)) if (key in m.payload && !jobs.includes(job)) leaked.push(`${key} for ${jobs}`);
    if (/"code":/.test(text) && !jobs.includes('radio')) leaked.push(`code for ${jobs}`);
    if (/"side":/.test(text) && !jobs.includes('lookout') && !jobs.includes('navigator')) leaked.push(`side for ${jobs}`);
    if (m.payload.burning && !m.payload.stations.includes(m.payload.burning.station)) leaked.push(`fire for ${jobs}`);
  }
  const { room } = t;
  room.startGame();
  const did = new Map();
  const once = (key, ms, fn) => { if (!did.has(key)) did.set(key, now()); if (now() - did.get(key) >= ms) { did.set(key, now()); fn(); } };
  const counts = { smoke: 0, swaps: new Set() };
  for (let i = 0; i < 6_000 && room.phase !== 'GAME_END'; i++) {
    tick(TICK);
    if (room.phase === 'CALM') counts.swaps.add(`${room.round}:${JSON.stringify(state.stations)}`);
    if (room.phase !== 'STORM') continue;
    if (t.ids.some((id) => view[id].smoke)) counts.smoke += 1;
    if (!skilled) continue;
    const who = (job) => t.ids.filter((id) => view[id].stations?.some((k) => jobOf(k) === job));
    const heard = (key) => t.ids.flatMap((id) => view[id][key] ?? []);
    const next = [...heard('seas'), ...heard('rocks').map((r) => ({ ...r, kind: 'rock' }))].sort((a, b) => a.end - b.end)[0];
    if (next) once(`s${next.n}`, 1_200, () => act(t, who('helm')[0], 'rudder', { to: rudderFor(next) }));
    if (next?.kind === 'monster' && state.rudder === 'center') once(`c${next.n}`, 500, () => act(t, who('lookout')[0], 'cannon'));
    const codes = heard('codes');
    for (const id of who('patcher')) {
      const leak = view[id].leaks?.[0];
      const code = codes.find((c) => c.n === leak?.n);
      if (code) once(`p${leak.n}`, 5_000, () => act(t, id, 'patch', { n: leak.n, v: leak.v, code: code.code }));
    }
    const fire = heard('fire')[0];
    const [fighter] = who('firefighter');
    const burning = t.ids.map((id) => view[id].burning).find(Boolean);
    // This Firefighter is slow, so there's smoke to see.
    if (fire && !fire.found && burning) did.set('burning', burning.station);
    if (fire && !fire.found) once(`f${fire.n}`, 9_000, () => act(t, fighter, 'search', { station: did.get('burning') }));
    if (fire?.found) once(`d${fire.n}`, 300, () => act(t, fighter, 'douse', { n: fire.n, flame: fire.flames[0] }));
    for (const id of t.ids) act(t, id, 'still');
  }
  assert.equal(room.phase, 'GAME_END');
  assert.deepEqual(leaked.slice(0, 3), []);
  return { t, state, counts };
}

for (const n of [3, 5, 8]) {
  test(`a full game with ${n} players that hear each other: rescued, and no secret gets out`, () => {
    const { state, counts, t } = sail(n);
    assert.equal(state.end.outcome, 'rescued');
    assert.ok(state.end.stars >= 1);
    assert.ok(state.end.fastest && state.end.pumped && state.end.seas);
    assert.equal(new Set([...counts.swaps].map((s) => s[0])).size, 3);
    if (n >= 5) assert.ok(counts.smoke > 0, 'some smoke');
    const kinds = new Set(t.of('mayday:landed').map((p) => p.kind));
    assert.deepEqual([...kinds].sort(), n >= 6 ? ['monster', 'rock', 'wave'] : ['monster', 'wave']);
  });
  test(`a full game with ${n} players that do nothing: sunk`, () => {
    const { state } = sail(n, { skilled: false });
    assert.equal(state.end.outcome, 'sunk');
    assert.ok(state.end.down);
  });
}

test('bots play whole games by themselves, on every difficulty', () => {
  const was = { ...botSkill };
  for (const difficulty of Object.keys(DIFFICULTY)) {
    const t = make(1, { difficulty });
    t.room.dev = true;
    t.room.setBots(5);
    t.room.startGame();
    Object.assign(t.room.players.get(t.ids[0]), { bot: true, socketId: null });
    for (let i = 0; i < 4_000 && t.room.phase !== 'GAME_END'; i++) tick(TICK);
    assert.equal(t.room.phase, 'GAME_END');
    assert.ok(t.room.gameData.outcome);
    t.room.destroy();
  }
  assert.deepEqual(botSkill, was);
});

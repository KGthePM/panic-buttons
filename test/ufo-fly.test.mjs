// This UFO Will Blow, round 4: fly it home (docs/SPEC-ufo.md, sections 6 and 7), on a
// virtual clock.
import { awardsOf } from '../client/src/ufo/ufo-ui.js';
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { AWAY, CLOCK, STARS, starsFor, ufoMode } from '../server/modes/ufo.js';
import { AUTO, COUNT, CRASH, FLY_TICK, GAPS, LEAK, LEGS, MISS, flySkill, glowsFor, rocketsFor } from '../server/modes/ufo-fly.js';
import { BEAT_MS, GLOW, HOLD_HOLE, SHIP, WINDOW, colX, countAt, glide, gunAt, shipAt, swing } from '../client/src/ufo/fly-state.js';
import { LEVELS } from '../client/src/ufo/ufo-state.js';

const usual = { ...flySkill };
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Object.assign(flySkill, usual); });
const tick = (ms) => { for (let left = ms; left > 0; left -= 25) mock.timers.tick(Math.min(25, left)); };
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

// In round 4. clear: no rocks at all, so a test can put its own there.
function make(n, { seed = 7, bots = false, clear = false, difficulty = 'captain' } = {}) {
  const sent = [];
  const sockets = new Map();
  const io = { sockets: { sockets }, to: (to) => ({ emit: (event, p) => sent.push({ to, event, payload: structuredClone(p) }) }) };
  const room = new Room({ io, modes: { ufo: ufoMode }, roomCode: 'SHIP', seed });
  room.dev = true;
  room.tvSockets.add('tv');
  let s = 0;
  const join = (name) => { const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit() {} }; sockets.set(socket.id, socket); return room.joinPlayer({ socket, name }).player.id; };
  const ids = NAMES.slice(0, n).map(join);
  if (bots) for (const id of ids) Object.assign(room.players.get(id), { bot: true, socketId: null });
  room.pickMode('ufo');
  room.applySettings({ difficulty });
  room.startGame();
  room.round = 3;
  room.setPhase('REST');
  const rd = room.roundData;
  const rest = structuredClone(room.publicSnapshot());
  room.hostSkip();
  assert.equal(room.phase, 'FLY');
  if (clear) Object.assign(rd, { cols: [], glows: [], auto: 0 });
  tick(FLY_TICK);
  const t = { room, ids, rd, sent, join, rest, act: (id, what, p = {}) => room.act(id, `player:${what}`, p), drop: (id) => room.markDisconnected(room.players.get(id).socketId), back: (id) => join(room.players.get(id).name) };
  t.did = (what) => sent.filter((m) => m.event === 'ufo:did' && m.payload.what === what).map((m) => m.payload);
  t.left = () => room.timer.endsAt - Date.now();
  t.pilots = (side) => rd.seats.filter((q) => q.side === side).map((q) => q.by);
  // Thumbs stay down for this long, with the beat phones send.
  t.hold = (who, ms) => { for (let k = 0; k < ms; k += 100) { for (const id of who) t.act(id, k ? 'still' : 'hold', { at: Date.now() }); tick(100); } };
  t.land = () => { rd.leg = LEGS.length - 1; rd.done = GAPS; rd.cols = []; rd.glows = []; rd.swapAt = rd.next = null; tick(FLY_TICK); assert.ok(rd.land); };
  t.one = () => room.publicSnapshot().fly.land.one;
  return t;
}
const until = (t, ok, most = 90_000) => { for (let k = 0; k < most && !ok(); k += FLY_TICK) tick(FLY_TICK); assert.ok(ok(), 'it never happened'); };

test('seats by the number of players, and a cannon for everybody else', () => {
  for (let n = 3; n <= 10; n++) {
    const { rest, room, ids } = make(n);
    const { seats, guns } = rest.fly;
    assert.equal(seats.length, n < 6 ? 2 : 4);
    assert.equal(rocketsFor(n), seats.length);
    assert.equal(seats.filter((s) => s.side === 'l').length, seats.length / 2);
    assert.deepEqual([...seats.map((s) => s.by), ...guns].sort(), [...ids].sort());
    room.destroy();
  }
});

test('the clock: what was left, and enough for the flight on top', () => {
  assert.ok(Math.abs(make(3).left() - CLOCK.flight) <= FLY_TICK + 25);
  for (const { clock } of Object.values(LEVELS)) assert.ok(clock.flight >= 50_000, 'a flight without a scratch takes 45 seconds');
});

test('a perfect flight fits in what the flight adds, also with nothing saved', () => {
  Object.assign(flySkill, { aim: 0, shoot: 1, press: 0, early: 0 });
  for (const difficulty of Object.keys(LEVELS)) {
    const t = make(6, { bots: true, difficulty });
    until(t, () => t.room.phase !== 'FLY');
    assert.equal(t.room.publicSnapshot().outcome, 'home', difficulty);
  }
});

test('hold: your side goes up. Let go: it sinks', () => {
  const t = make(3, { clear: true });
  const [l] = t.pilots('l');
  t.hold([l], 500);
  assert.ok(t.rd.y.l < SHIP.mid - 20, 'up');
  assert.ok(t.rd.y.l < t.rd.y.r, 'only that side');
  t.act(l, 'letGo');
  tick(700);
  assert.ok(t.rd.v.l > 0 && t.rd.v.r > 0, 'both sink');
});

test('two on a side: one alone only slows the fall', () => {
  const alone = make(6, { clear: true });
  alone.hold([alone.pilots('l')[0], alone.pilots('r')[0]], 600);
  const slow = alone.rd.v.l; // time goes on for every room
  const nobody = make(6, { clear: true });
  tick(600);
  const fast = nobody.rd.v.l;
  const both = make(6, { clear: true });
  both.hold(both.rd.seats.map((s) => s.by), 600);
  assert.ok(slow > 0 && slow < fast / 2, 'slowly down');
  assert.ok(both.rd.v.l < 0, 'up');
});

test('the crew has no rocket, and a phone that goes silent lets go', () => {
  const t = make(4, { clear: true });
  t.act(t.rd.guns[0], 'hold');
  assert.equal(t.rd.holds.size, 0);
  const [l] = t.pilots('l');
  t.act(l, 'hold');
  tick(700);
  assert.ok(t.rd.holds.has(l));
  tick(600);
  assert.ok(!t.rd.holds.has(l));
});

test('a rock: 3 seconds and one hole, once, and then nothing hits for a moment', () => {
  const t = make(5, { clear: true });
  const before = t.left();
  t.rd.cols = [{ n: 900, at: t.rd.far + 230, y: 260, half: 60, hit: false, done: false }];
  tick(400);
  assert.equal(t.did('crash').length, 1);
  assert.ok(Math.abs(before - t.left() - 400 - CRASH.cost) <= 60);
  assert.equal(t.rd.holes.length, 1);
  assert.ok(t.rd.guns.includes(t.rd.holes[0].by));
  assert.equal(t.did('crash')[0].by, undefined, 'never says who');
});

test('nothing hits while it flies itself', () => {
  const t = make(3, { clear: true });
  t.rd.auto = t.rd.t + 3_000;
  t.rd.cols = [{ n: 900, at: t.rd.far + 200, y: 230, half: 20, hit: false, done: false }];
  tick(700);
  assert.equal(t.did('crash').length, 0);
});

test('a hole: a second every three, until somebody held a thumb on it for three', () => {
  const t = make(4, { clear: true });
  t.rd.cols = [{ n: 900, at: t.rd.far + 230, y: 260, half: 60, hit: false, done: false }];
  until(t, () => t.rd.holes.length === 1);
  const { by } = t.rd.holes[0];
  const before = t.left();
  tick(LEAK.every + 100);
  assert.equal(t.did('leak').length, 1);
  assert.ok(before - t.left() >= LEAK.every + LEAK.cost);
  t.act(by, 'fire', { at: Date.now() });
  assert.equal(t.did('shot').length, 0, 'their hands are full');
  t.hold([by], HOLD_HOLE - 600);
  t.act(by, 'letGo');
  tick(100);
  assert.equal(t.rd.holes.length, 1, 'not long enough, and it starts over');
  t.hold([by], HOLD_HOLE + 200);
  assert.equal(t.rd.holes.length, 0);
  assert.deepEqual(t.did('shut').map((e) => e.by), [by]);
});

test('a cannon hits where it points, by when the thumb came down', () => {
  const t = make(3, { clear: true });
  t.rd.auto = Infinity; // steady
  const [id] = t.rd.guns;
  const put = () => { const from = gunAt(t.rd.y, 0); const a = (swing(t.rd.t - 60, 0) * Math.PI) / 180; const at = 500; t.rd.glows = [{ n: 901, at: t.rd.far + from.x - SHIP.x + Math.cos(a) * at + 60, y: from.y + Math.sin(a) * at }]; };
  put();
  t.act(id, 'fire', { at: Date.now() });
  tick(500);
  assert.equal(t.did('smash').length, 1);
  assert.equal(t.did('bump').length, 0);
  // It takes a moment to load.
  t.act(id, 'fire', { at: Date.now() });
  assert.equal(t.did('shot').length, 1);
  tick(200);
  t.act(id, 'fire', { at: Date.now() });
  t.act(id, 'fire', { at: Date.now() });
  assert.equal(t.did('shot').length, 2);
  // On slow wifi it still goes where it pointed then.
  tick(700);
  put();
  const at = Date.now();
  tick(200);
  t.act(id, 'fire', { at });
  tick(500);
  assert.equal(t.did('smash').length, 2);
  for (const p of [{}, { at: 'x' }, { at: NaN }, { at: -9e15 }]) { tick(700); t.act(id, 'fire', p); }
});

test('a glowing rock nobody shot costs time, and it is gone', () => {
  const t = make(3, { clear: true });
  t.rd.glows = [{ n: 901, at: t.rd.far + 350, y: t.rd.y.l + 60 }];
  until(t, () => !t.rd.glows.length, 2_000);
  assert.equal(t.did('bump').length, 1);
});

test('the more cannons, the more rocks, and one alone gets a rest', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((g) => glowsFor(g, 0)), [0, 0, 1, 2, 3, 3, 4]);
  assert.equal(glowsFor(1, 1), 1);
  for (let n = 3; n <= 10; n++) {
    const t = make(n, { bots: true });
    const seen = new Map();
    while (t.room.phase === 'FLY') { for (const g of t.rd.glows) seen.set(g.n, g); for (const c of t.rd.cols) seen.set(c.n, c); tick(FLY_TICK); }
    for (const g of seen.values()) assert.ok(g.y > SHIP.top && g.y < SHIP.low, 'where a ship and a shot can get');
    t.room.destroy();
  }
});

test('three stretches: a count, new seats, and everybody flies at least once', () => {
  for (let n = 3; n <= 10; n++) for (let seed = 1; seed <= 5; seed++) {
    const t = make(n, { seed, bots: true });
    const flew = new Set(t.rd.seats.map((s) => s.by));
    let swaps = 0;
    let was = t.rd.seats;
    let next = null;
    while (t.room.phase === 'FLY') {
      if (t.rd.swapAt !== null) { next = t.rd.next; assert.ok(t.rd.cols.every((c) => c.done || colX(c.at, t.rd.far) > 1_000), 'an empty piece of space'); }
      if (t.rd.seats !== was) { swaps += 1; assert.equal(t.rd.seats, next, 'as announced'); was = t.rd.seats; assert.ok(t.rd.auto >= t.rd.t + AUTO - 100); }
      for (const s of t.rd.seats) flew.add(s.by);
      tick(FLY_TICK);
    }
    assert.equal(swaps, LEGS.length - 1);
    assert.equal(flew.size, n, `seed ${seed}: everybody of ${n}`);
    t.room.destroy();
  }
  assert.equal(COUNT, 3_000);
});

test('the red button: everybody on the 1, and the parachute opens', () => {
  const t = make(5);
  t.land();
  const one = t.one();
  assert.equal(t.room.publicSnapshot().fly.guns.length, 0);
  tick(one - Date.now() - WINDOW + 50);
  t.act(t.ids[0], 'press', { at: Date.now() });
  tick(one - Date.now());
  for (const id of t.ids.slice(1, 4)) t.act(id, 'press', { at: Date.now() });
  tick(WINDOW + 100);
  t.act(t.ids[4], 'press', { at: one + WINDOW - 20 }); // slow wifi
  tick(400);
  const st = t.room.publicSnapshot();
  assert.deepEqual([t.room.phase, st.outcome, st.landed], ['OVER', 'home', 'straight']);
  tick(6_100);
  assert.equal(t.room.phase, 'GAME_END');
  assert.equal(t.room.publicSnapshot().stars, starsFor(t.room.gameData.clock));
});

test('too early, too late or not at all: 4 seconds and again, and the third time it opens sideways', () => {
  const t = make(3);
  t.land();
  const [a, b, c] = t.ids;
  t.act(a, 'press', { at: Date.now() });
  assert.equal(t.rd.land.presses.size, 0, 'before the count it does nothing');
  for (let k = 1; k <= MISS.tries; k++) {
    const one = t.one();
    const left = t.left() + Date.now();
    if (k === 1) { tick(one - Date.now() - BEAT_MS); t.act(a, 'press', { at: Date.now() }); }
    tick(one - Date.now());
    for (const id of [a, b, ...(k === 1 ? [c] : [])]) t.act(id, 'press', { at: Date.now() });
    tick(WINDOW + 350);
    assert.equal(t.did('missed').length, k);
    assert.equal(t.did('missed')[k - 1].early, k === 1);
    assert.equal(t.did('missed')[k - 1].by, undefined, 'never says who');
    if (k < MISS.tries) { assert.equal(left - (t.left() + Date.now()), MISS.cost); assert.ok(t.one() > Date.now() + 2 * BEAT_MS); }
  }
  assert.deepEqual([t.room.phase, t.room.publicSnapshot().landed], ['OVER', 'sideways']);
});

test('the button does not wait for a phone that dropped', () => {
  const t = make(4);
  t.land();
  t.drop(t.ids[3]);
  tick(t.one() - Date.now());
  for (const id of t.ids.slice(0, 3)) t.act(id, 'press', { at: Date.now() });
  tick(WINDOW + 350);
  assert.equal(t.room.publicSnapshot().landed, 'straight');
});

test('dropped out: their rocket goes along with the others, and a hole goes to somebody else', () => {
  const t = make(3, { clear: true });
  const [l] = t.pilots('l');
  const [r] = t.pilots('r');
  t.drop(l);
  t.hold([r], 700);
  assert.ok(Math.abs(t.rd.y.l - t.rd.y.r) < 90, 'level');
  assert.ok(t.rd.y.r < SHIP.mid);
  const six = make(6, { clear: true });
  const [a, b] = six.pilots('l');
  six.drop(a);
  six.hold([b, ...six.pilots('r')], 500);
  assert.ok(six.rd.v.l < 0, 'the other one is enough now');
  const [g1, g2] = six.rd.guns;
  six.rd.holes = [{ n: 902, x: 60, by: g1, at: six.rd.t, leak: Infinity }];
  six.drop(g1);
  tick(AWAY + 100);
  assert.equal(six.rd.holes[0].by, g2);
  six.drop(g2);
  tick(AWAY + 100);
  assert.deepEqual([six.rd.holes, six.rd.glows], [[], []], 'nobody to do it: no such work');
});

test('a pause: nothing moves, then it flies itself for two seconds, and the button counts again', () => {
  const t = make(4);
  tick(3_000);
  const was = [t.rd.far, t.rd.y.l, t.left()];
  t.room.pauseTimer();
  t.act(t.rd.seats[0].by, 'hold');
  t.act(t.rd.guns[0], 'fire', { at: Date.now() });
  tick(30_000);
  assert.deepEqual([t.rd.far, t.rd.y.l], was.slice(0, 2));
  assert.equal(t.did('shot').length, 0);
  t.room.resumeTimer();
  assert.ok(Math.abs(t.left() - was[2]) <= 1);
  tick(FLY_TICK);
  assert.ok(t.rd.auto > t.rd.t + AUTO - 200);
  t.land();
  tick(t.one() - Date.now() - 200);
  t.act(t.ids[0], 'press', { at: Date.now() });
  t.room.pauseTimer();
  tick(5_000);
  t.room.resumeTimer();
  assert.ok(t.one() > Date.now() + 2 * BEAT_MS);
  assert.equal(t.rd.land.presses.size, 0);
  assert.equal(t.did('missed').length, 0);
});

test('stars and points: by what is left on the clock, none for a boom, no result if the host ends it', () => {
  assert.deepEqual([99_000, STARS[0], 39_999, STARS[1], 19_999, 0].map(starsFor), [3, 3, 2, 2, 1, 1]);
  const t = make(3);
  assert.equal(ufoMode.crew(t.room), null);
  t.room.startTimer(25_000, { raw: true });
  t.room.hostSkip();
  assert.deepEqual([t.room.publicSnapshot().outcome, t.room.publicSnapshot().stars, ufoMode.crew(t.room)], ['home', 2, 4]);
  const b = make(3);
  b.room.startTimer(100, { raw: true });
  tick(200);
  assert.deepEqual([b.room.phase, b.room.publicSnapshot().outcome, ufoMode.crew(b.room)], ['OVER', 'boom', 0]);
  const e = make(3);
  e.room.endGame();
  assert.deepEqual([e.room.phase, ufoMode.crew(e.room)], ['GAME_END', null]);
});

test('difficulty: the clock, the oven, the lid, the lights and the gaps', () => {
  const half = (difficulty) => make(3, { difficulty }).rd.cols[2].half;
  assert.ok(half('cadet') > half('captain') && half('captain') > half('commander'));
  for (const [difficulty, level] of Object.entries(LEVELS)) {
    const t = make(4, { difficulty });
    for (const [round, check] of [[1, (rd) => assert.equal(rd.hold.slam, level.lid)], [2, (rd) => assert.equal(rd.changes, level.lights)]]) {
      t.room.round = round;
      t.room.gameData.clock = 0;
      t.room.setPhase('REST');
      check(t.room.roundData);
      t.room.hostSkip();
      assert.ok(Math.abs(t.left() - level.clock.added) < 100);
    }
  }
});

test('the positions go to the TV only, and phones hear nothing when only the ship moves', () => {
  const t = make(5, { clear: true });
  tick(300);
  t.sent.length = 0;
  t.hold([t.pilots('l')[0]], 1_000);
  const lives = t.sent.filter((m) => m.event === 'ufo:live');
  assert.ok(lives.length >= 19 && lives.length <= 21);
  for (const m of lives) assert.deepEqual(m.to, ['tv']);
  assert.equal(t.sent.filter((m) => m.event === 'room:state').length, 0);
});

test('somebody new waits, removed by the host is fine, and nonsense does nothing', () => {
  const t = make(5);
  const late = t.join('Late');
  assert.equal(t.room.privateSnapshot(late).working, false);
  for (const what of ['hold', 'fire', 'press', 'still', 'letGo', 'move', 'tap', 'try', 'flick']) for (const p of [{}, { at: 'x' }, { at: Infinity }]) for (const id of [late, ...t.ids]) t.act(id, what, p);
  t.room.removePlayer(t.rd.seats[0].by);
  tick(5_000);
  assert.equal(t.room.phase, 'FLY');
  t.land();
  t.act(late, 'press', { at: t.one() });
  assert.equal(t.rd.land.presses.size, 0);
});

test('the count and the glide on the TV', () => {
  assert.deepEqual([-2_000, -1_600, -1_000, -800, -1, 0, 399, 400].map((d) => countAt(10_000, 10_000 + d)), [null, 3, 3, 2, 2, 1, 1, 0]);
  let far = null;
  for (let k = 0; k < 200; k++) { const to = 15 * Math.floor(k / 3); const next = glide(far, to, 1 / 60); if (far !== null) assert.ok(next >= far - 0.5 && Math.abs(next - to) < 45); far = next; }
  assert.equal(shipAt({ l: 100, r: 300 }, SHIP.half), 300);
  assert.ok(GLOW > 0);
});

// ---------- whole flights and whole games ----------
test('nobody does anything: boom or home sideways, and nothing breaks', () => {
  for (const n of [3, 6, 10]) {
    const t = make(n);
    until(t, () => t.room.phase === 'GAME_END', 120_000);
    assert.ok(['boom', 'home'].includes(t.room.publicSnapshot().outcome));
  }
});

test('phones dropping in and out, with pauses: they always get there', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const t = make(3 + (seed % 8), { seed, bots: true });
    const { rng } = t.room;
    for (let i = 0; t.room.phase === 'FLY' && i < 4_000; i++) {
      tick(FLY_TICK);
      if (t.room.phase !== 'FLY') break;
      const here = t.ids.filter((id) => { const p = t.room.players.get(id); return p.connected || Date.now() - p.goneAt < AWAY; });
      for (const h of t.rd.holes) assert.ok(here.includes(h.by), 'a hole is always with somebody');
      for (const v of [t.rd.y.l, t.rd.y.r]) assert.ok(v >= SHIP.top && v <= SHIP.low);
      const p = t.room.players.get(rng.pick(t.ids));
      if (rng.next() < 0.03) { if (p.connected) t.drop(p.id); else t.back(p.id); }
      if (i % 170 === 169) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
      if (t.left() < 20_000) t.room.startTimer(60_000, { raw: true });
    }
    assert.equal(t.room.phase, 'OVER', `seed ${seed}: stuck`);
    t.room.destroy();
  }
});

for (const n of [3, 6, 10]) test(`a whole game with ${n}: four rounds, one clock, and home`, () => {
  const t = make(n, { bots: true });
  t.room.endGame();
  t.room.toLobby();
  t.room.startGame();
  const phases = [];
  until(t, () => { if (phases.at(-1) !== t.room.phase) phases.push(t.room.phase); return t.room.phase === 'GAME_END'; }, 600_000);
  assert.deepEqual(phases, ['INTRO', 'PRESS', 'REST', 'REPAIR', 'OVER', 'REST', 'HANDS', 'OVER', 'REST', 'START', 'OVER', 'REST', 'FLY', 'OVER', 'GAME_END']);
  const st = t.room.publicSnapshot();
  assert.equal(st.outcome, 'home');
  assert.ok(st.stars >= 1 && ufoMode.crew(t.room) === 2 * st.stars);
  // The awards, from what really happened in all four rounds.
  const sum = (key) => Object.values(st.stats).reduce((a, s) => a + (s[key] ?? 0), 0);
  assert.equal(sum('pages'), st.tally.started);
  assert.equal(sum('shots'), st.tally.smashed);
  assert.equal(sum('holes'), st.tally.holes);
  assert.equal(sum('burnt'), st.tally.burnt);
  assert.equal(sum('ouch'), st.tally.ouch);
  assert.ok(sum('works') > 0);
  const list = awardsOf(st);
  assert.ok(list.length >= 3 && list.length <= 5);
  assert.equal(list.at(-1).ids[0], st.presser);
});

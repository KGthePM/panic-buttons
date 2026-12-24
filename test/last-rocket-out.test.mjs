// Last Rocket Out mode tests (docs/SPEC-last-rocket-out.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { LEAD, SLIP, WIFI } from '../server/engine/quick-tap.js';
import { lastRocketOutMode, spotsFor } from '../server/modes/last-rocket-out.js';

let logs;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  logs = [];
  mock.method(console, 'log', (...a) => logs.push(a.join(' ')));
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });
const tick = (ms) => mock.timers.tick(ms);
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

function make(n = 4, { seed = 7, bots = 0, ...settings } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => sent.push({ to, event, payload: structuredClone(payload), at: Date.now() });
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { 'last-rocket-out': lastRocketOutMode }, roomCode: 'LAVA', seed });
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('last-rocket-out');
  assert.ok(!room.applySettings(settings).error);
  for (let i = 0; i < bots; i++) ids.push(room.newSeat(`Bot${i}`, { bot: true, ready: true }).id);
  const of = (event, to) => sent.filter((m) => m.event === event && (!to || m.to === to)).map((m) => m.payload);
  return { room, ids, join, sent, of, drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const until = (room, ok) => {
  const yes = typeof ok === 'string' ? () => room.phase === ok : ok;
  for (let i = 0; i < 100_000 && !yes(); i++) tick(10);
  assert.ok(yes(), `stuck in ${room.phase}`);
};
const start = (t) => { t.room.startGame(); until(t.room, 'JUMP'); };
const score = (t, id) => t.room.players.get(id).score;
const view = (t) => t.room.publicSnapshot();
const J = (t) => t.room.roundData.jump;
// Runs the clock to `ms` after the calm.
const calmPlus = (t, ms) => { until(t.room, () => J(t).calm); tick(J(t).calm.at + ms - Date.now()); };
const leap = (t, id, rock, r) => t.room.act(id, 'player:jump', { n: J(t).calm.n, rock, r });
const early = (t, id, extra = {}) => t.room.act(id, 'player:early', { at: Date.now(), ...extra });
// Everyone listed gets their own rock, 300 ms after the calm, 10 ms apart.
const land = (t, ids) => { calmPlus(t, 300 + 10 * ids.length); ids.forEach((id, i) => leap(t, id, 'ABCDEFGHI'[i], 300 + 10 * i)); };

test('a run by hand: one rock too few each time, places, points, then the rocket', () => {
  const t = make(4, { runs: 1 });
  const [a, b, c, d] = t.ids;
  start(t);
  assert.deepEqual(view(t).alive, t.ids);
  land(t, [a, b, c]);
  assert.deepEqual(t.of('lava:calm').at(-1).rocks, ['A', 'B', 'C']);
  assert.deepEqual(view(t).calm.rocks.A, { owner: null, jumping: [a] });
  until(t.room, 'SPLASH');
  assert.deepEqual(view(t).result.fallen, [d]);
  assert.equal(t.room.privateSnapshot(d).spectator, true);
  until(t.room, 'JUMP');
  land(t, [b, a]);
  until(t.room, 'SPLASH');
  until(t.room, 'JUMP');
  assert.equal(view(t).final, true);
  land(t, [b]);
  assert.equal(t.of('lava:calm').at(-1).final, true);
  until(t.room, 'LAUNCH');
  assert.deepEqual(view(t).order.map((o) => [o.id, o.place, o.points]), [[b, 1, 10], [a, 2, 6], [c, 3, 4], [d, 4, 3]]);
  // a was quickest once, b twice
  assert.deepEqual([a, b, c, d].map((id) => score(t, id)), [7, 12, 4, 3]);
  until(t.room, 'GAME_END');
  assert.deepEqual(view(t).end.winners, [b]);
  assert.match(logs.join(), /⏱ Last Rocket Out LAVA run 1: .*Kai reacts/);
});

test('one rock, two players: the quicker tap wins even when it arrives second', () => {
  const t = make(4);
  const [a, b] = t.ids;
  start(t);
  calmPlus(t, 400);
  leap(t, a, 'A', 390);
  leap(t, a, 'B', 395); // in the air: one jump at a time
  tick(150);
  leap(t, b, 'A', 330); // slower wifi
  tick(330 + WIFI - 551);
  assert.equal(view(t).calm.rocks.A.owner, null);
  tick(1);
  assert.equal(view(t).calm.rocks.A.owner, b);
  assert.deepEqual(t.of('lava:land').at(-1), { n: J(t).calm.n, rock: 'A', id: b, bounced: [a] });
  leap(t, a, 'A', 730); // it's gone
  assert.equal(t.of('lava:bounce', a).length, 1);
  leap(t, a, 'B', 730);
  tick(WIFI);
  assert.equal(view(t).calm.rocks.B.owner, a);
  leap(t, a, 'C', 900);
  assert.deepEqual(view(t).calm.rocks.C.jumping, [], 'one rock each');
  assert.deepEqual(view(t).calm.rocks.A.jumping, []);
  assert.equal(t.room.gameData.closest.ms, 60);
});

test('a tie within 20 ms goes to whoever was quickest less often', () => {
  const t = make(4);
  const [a, b] = t.ids;
  start(t);
  t.room.gameData.stats[a] = { fastestTaps: 1, best: null, slips: 0, burped: 0 };
  calmPlus(t, 330);
  leap(t, a, 'A', 300);
  leap(t, b, 'A', 320);
  tick(WIFI);
  assert.equal(view(t).calm.rocks.A.owner, b);
});

test('the jump ends when the last rock is won, or 3 seconds after the calm', () => {
  const t = make(4);
  start(t);
  land(t, t.ids.slice(0, 3));
  tick(320 + WIFI - 330 - 1);
  assert.equal(t.room.phase, 'JUMP');
  tick(1);
  assert.equal(t.room.phase, 'SPLASH');

  const u = make(4);
  start(u);
  calmPlus(u, 300);
  leap(u, u.ids[0], 'A', 300);
  leap(u, u.ids[1], 'B', 300);
  tick(2_800);
  leap(u, u.ids[2], 'C', 3_050); // too late
  assert.equal(u.of('lava:bounce', u.ids[2]).length, 1);
  tick(WIFI - 101);
  assert.equal(u.room.phase, 'JUMP');
  tick(1);
  assert.equal(u.room.phase, 'SPLASH');
  assert.deepEqual(view(u).result.fallen, u.ids.slice(2));
});

test('an early tap is a slip: your rocks come 0.7 s late, and tapping again starts that over', () => {
  const t = make(4);
  const [a, b] = t.ids;
  start(t);
  tick(500);
  early(t, a);
  assert.equal(J(t).late.size, 0, 'the first second is free');
  tick(700);
  early(t, a);
  early(t, a);
  assert.equal(t.room.gameData.stats[a].slips, 1);
  assert.equal(t.of('lava:slip').length, 1);
  assert.equal(t.room.privateSnapshot(a).late, SLIP);
  calmPlus(t, 500);
  assert.equal(t.of('lava:spots', a).at(-1).late, SLIP);
  assert.equal(t.of('lava:spots', b).at(-1).late, 0);
  leap(t, a, 'A', 0); // pretending
  assert.deepEqual(view(t).calm.rocks.A.jumping, []);
  early(t, a, { n: J(t).calm.n, r: 500 });
  assert.equal(J(t).late.get(a), 500 + SLIP);
  early(t, b, { n: J(t).calm.n, r: 400 }); // never slipped, so nothing to start over
  assert.equal(J(t).late.has(b), false);
  tick(1_100);
  leap(t, a, 'A', 350);
  leap(t, b, 'A', 1_545);
  tick(WIFI);
  assert.equal(view(t).calm.rocks.A.owner, b, 'the slip counts: 1550 against 1545');
});

test('mashing never pays: 50 taps a second falls in', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  let last = -1;
  while (t.room.phase === 'JUMP') {
    const { calm } = J(t);
    const r = calm ? Date.now() - calm.at : -1;
    const late = J(t).late.get(a) ?? 0;
    if (r < 0) early(t, a);
    else if (r < late) early(t, a, { n: calm.n, r });
    else leap(t, a, 'A', r - late);
    if (last < 700 && r >= 700) { leap(t, b, 'A', 700); leap(t, c, 'B', 700); }
    last = r;
    tick(20);
  }
  assert.deepEqual(view(t).result?.fallen, [a]);
});

test('nobody taps: the jump replays, and the second time they share the rocket', () => {
  const t = make(3, { runs: 1 });
  start(t);
  land(t, t.ids.slice(0, 2));
  until(t.room, 'SPLASH');
  until(t.room, 'JUMP');
  calmPlus(t, 0);
  tick(3_000 + WIFI);
  assert.equal(t.room.phase, 'JUMP');
  assert.equal(view(t).replay, true);
  assert.equal(view(t).calm, null);
  calmPlus(t, 3_000 + WIFI);
  assert.equal(t.room.phase, 'LAUNCH');
  assert.deepEqual(view(t).order.map((o) => [o.place, o.points]), [[1, 8], [1, 8], [3, 4]]);
});

test('one jumps, the rest just stand there: that one takes the rocket, no final', () => {
  const t = make(5);
  start(t);
  land(t, [t.ids[4]]);
  until(t.room, 'LAUNCH');
  assert.deepEqual(view(t).order.map((o) => o.place), [1, 2, 2, 2, 2]);
  assert.equal(score(t, t.ids[4]), 11);
  assert.equal(score(t, t.ids[0]), 6);
});

test('a Spectator burp: one per jump, secret, and +1 for a slip', () => {
  const t = make(5, { gentle: true });
  const [a, b, c, d, e] = t.ids;
  start(t);
  land(t, [a, b, c]); // d and e fall in
  until(t.room, 'SPLASH');
  until(t.room, 'JUMP');
  const before = score(t, d);
  t.room.act(a, 'player:burp'); // still in the race
  assert.equal(J(t).wait.forced, false);
  tick(300);
  assert.equal(t.room.privateSnapshot(d).canBurp, true);
  assert.equal(t.room.privateSnapshot(a).canBurp, false);
  t.room.act(d, 'player:burp');
  t.room.act(e, 'player:burp');
  assert.deepEqual([t.of('lava:burpUsed', d), t.of('lava:burpUsed', e), t.of('lava:burpUsed', a)], [[{ mine: true }], [{ mine: false }], []]);
  until(t.room, () => t.of('lava:burp').length);
  const f = t.of('lava:burp')[0];
  assert.deepEqual(Object.keys(f).sort(), ['at', 'sent', 'until']);
  assert.equal(f.sent, true);
  tick(f.at + 350 - Date.now());
  early(t, a);
  early(t, a);
  land(t, [b, c]);
  until(t.room, 'SPLASH');
  assert.equal(score(t, d) - before, 1);
  assert.equal(t.room.gameData.stats[d].burped, 1);
  until(t.room, 'JUMP');
  assert.equal(view(t).final, true);
  t.room.act(d, 'player:burp');
  assert.equal(J(t).wait.forced, false, 'not in the final');
});

test('nothing gives the calm away before it is announced, nor who burps', () => {
  const t = make(5, { seed: 11 });
  const [a, b, c, d] = t.ids;
  start(t);
  land(t, [a, b, c]);
  until(t.room, 'SPLASH');
  until(t.room, 'JUMP');
  t.room.act(d, 'player:burp');
  t.room.broadcast();
  const secrets = [J(t).wait.next.at, J(t).wait.extra.at];
  const seen = JSON.stringify([view(t), ...t.ids.map((id) => t.room.privateSnapshot(id))]);
  for (const s of secrets) assert.ok(!seen.includes(String(s)));
  assert.equal(view(t).timer.endsAt, null);
  assert.equal(view(t).timer.hidden, true);
  until(t.room, () => t.of('lava:burp').some((f) => f.sent));
  assert.ok(!JSON.stringify(t.of('lava:burp')).includes(d));
  until(t.room, () => J(t).calm);
  assert.ok(J(t).calm.at - Date.now() <= LEAD);
});

test('no burps in Gentle mode or the final; Gentle has 5 seconds to jump', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const t = make(3, { gentle: true, seed });
    start(t);
    land(t, t.ids.slice(0, 2));
    assert.equal(J(t).calm.until - J(t).calm.at, 5_000);
    assert.equal(t.of('lava:burp').length, 0);
    const u = make(3, { seed });
    start(u);
    land(u, u.ids.slice(0, 2));
    until(u.room, 'SPLASH');
    until(u.room, 'JUMP');
    const had = u.of('lava:burp').length;
    const { from } = J(u).wait;
    land(u, u.ids.slice(0, 1));
    assert.equal(u.of('lava:burp').length, had);
    assert.ok(J(u).calm.at - from >= 6_000);
  }
});

test('rocks lie somewhere else on every phone, every jump', () => {
  const t = make(10);
  start(t);
  until(t.room, () => J(t).calm);
  const layouts = t.ids.map((id) => t.of('lava:spots', id).at(-1).spots);
  assert.equal(new Set(layouts.map((l) => JSON.stringify(l))).size, 10);
  for (const l of layouts) {
    const places = Object.values(l);
    assert.equal(new Set(places).size, 9);
    assert.ok(places.every((p) => p >= 0 && p < spotsFor(9)));
  }
  assert.deepEqual(t.room.privateSnapshot(t.ids[3]).spots, layouts[3]);
});

test('pause: a new eruption, and slips and jumps are forgotten', () => {
  const t = make(4);
  const [a, b] = t.ids;
  start(t);
  tick(1_500);
  early(t, b);
  calmPlus(t, 300);
  leap(t, a, 'A', 300);
  t.room.pauseTimer();
  assert.equal(view(t).calm, null);
  early(t, a);
  tick(60_000);
  assert.equal(t.room.phase, 'JUMP');
  t.room.resumeTimer();
  assert.equal(J(t).late.size, 0);
  assert.equal(view(t).alive.length, 4);
  land(t, t.ids.slice(1));
  until(t.room, 'SPLASH');
  assert.deepEqual(view(t).result.fallen, [a]);
});

test("the host's skip: first the calm, then the end of the jump", () => {
  const t = make(4);
  start(t);
  tick(100);
  t.room.hostSkip();
  tick(LEAD);
  assert.equal(J(t).calm.at, Date.now());
  tick(300);
  leap(t, t.ids[0], 'A', 300);
  leap(t, t.ids[1], 'B', 300);
  t.room.hostSkip();
  assert.equal(t.room.phase, 'SPLASH');
  assert.deepEqual(view(t).result.fallen, t.ids.slice(2));
});

test('skip while paused: the calm comes, the game never gets stuck', () => {
  const t = make(4);
  start(t);
  t.room.pauseTimer();
  t.room.hostSkip();
  tick(LEAD);
  assert.equal(J(t).calm.at, Date.now());
});

test('someone leaves: the jump starts over with the right number of rocks', () => {
  const t = make(4);
  start(t);
  calmPlus(t, 300);
  leap(t, t.ids[1], 'A', 300);
  t.room.removePlayer(t.ids[0]);
  assert.equal(J(t).calm, null);
  until(t.room, () => J(t).calm);
  assert.equal(J(t).rocks.size, 2);
  t.room.removePlayer(t.ids[1]);
  t.room.removePlayer(t.ids[2]);
  assert.equal(t.room.phase, 'GAME_END');
});

test('away when a run starts, or new: in from the next run', () => {
  const t = make(4, { runs: 3 });
  start(t);
  t.drop(t.ids[3]); // away during the run: falls in
  const late = t.join('Zoe');
  land(t, t.ids.slice(0, 3));
  until(t.room, 'SPLASH');
  assert.deepEqual(view(t).result.fallen, [t.ids[3]]);
  assert.ok(!view(t).alive.includes(late));
  until(t.room, 'JUMP');
  land(t, [t.ids[0]]);
  until(t.room, 'READY');
  until(t.room, 'JUMP');
  assert.deepEqual(view(t).alive, [...t.ids.slice(0, 3), late]);
  assert.equal(t.room.players.get(t.ids[3]).pending, true);
});

test('full games with fake players on slow wifi: 3 to 10 of them, every run has a winner', () => {
  for (const [n, seed] of [[3, 1], [6, 2], [10, 3]]) {
    const t = make(n, { seed });
    let x = seed;
    const rand = () => { x = (x * 48_271) % 2_147_483_647; return x / 2_147_483_647; };
    t.room.startGame();
    const planned = new Set();
    let burps = 0;
    for (let i = 0; i < 200_000 && t.room.phase !== 'GAME_END'; i++) {
      tick(10);
      if (t.room.phase !== 'JUMP') continue;
      const { calm } = J(t);
      const v = view(t);
      assert.equal(v.alive.length + v.out.length, n);
      for (const id of v.alive) if (!calm && rand() < 0.0004) early(t, id);
      for (const o of v.out) if (!calm && rand() < 0.002) { t.room.act(o.id, 'player:burp'); burps += 1; }
      if (!calm || Date.now() < calm.at) continue;
      for (const id of v.alive) {
        const key = `${calm.n}/${id}`;
        const flying = Object.values(v.calm.rocks).some((k) => k.owner === id || k.jumping.includes(id));
        if (planned.has(key) || flying) continue;
        const free = Object.keys(v.calm.rocks).filter((l) => !v.calm.rocks[l].owner && !v.calm.rocks[l].jumping.length);
        if (!free.length) continue;
        planned.add(key);
        const react = 250 + Math.round(250 * rand());
        const late = J(t).late.get(id) ?? 0;
        const r = Math.max(0, Date.now() - calm.at - late) + react;
        const rock = free[Math.floor(rand() * free.length)];
        const wire = Math.round(320 * rand());
        setTimeout(() => { planned.delete(key); t.room.act(id, 'player:jump', { n: calm.n, rock, r }); }, calm.at + late + r + wire - Date.now());
      }
    }
    assert.equal(t.room.phase, 'GAME_END');
    assert.equal(t.room.round, 3);
    assert.ok(view(t).end.winners.length >= 1);
    assert.equal(Object.values(view(t).runsWon).reduce((p, q) => p + q, 0), 3);
    assert.ok(n === 3 || burps > 0);
    assert.equal(logs.filter((l) => l.startsWith('⏱')).length, 3);
    logs.length = 0;
  }
});

test('bots alone finish a game, at human speed', () => {
  const t = make(1, { bots: 9, runs: 3 });
  t.room.startGame();
  until(t.room, 'GAME_END');
  const { stats } = view(t).end;
  const best = Object.values(stats).map((s) => s.best).filter(Boolean);
  assert.ok(Math.min(...best) >= 300);
  assert.ok(Object.values(view(t).runsWon).reduce((p, q) => p + q, 0) === 3);
});

test('the host ends it early: whoever leads wins, and nobody if nothing happened', () => {
  const t = make(3);
  start(t);
  t.room.endGame();
  assert.deepEqual(view(t).end.winners, []);
  t.room.startGame();
  until(t.room, 'JUMP');
  land(t, t.ids.slice(0, 2));
  until(t.room, 'SPLASH');
  t.room.endGame();
  assert.deepEqual(view(t).end.winners, [t.ids[0]]);
});

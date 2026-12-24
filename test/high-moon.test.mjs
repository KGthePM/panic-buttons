// High Moon mode tests (docs/SPEC-high-moon.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { LEAD, SLIP, WIFI } from '../server/engine/quick-tap.js';
import { highMoonMode } from '../server/modes/high-moon.js';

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
  const send = (to, event, payload) => sent.push({ to, event, payload: structuredClone(payload) });
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { 'high-moon': highMoonMode }, roomCode: 'MOON', seed });
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('high-moon');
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
const start = (t) => { t.room.startGame(); until(t.room, 'DRAW'); };
const next = (t) => { until(t.room, 'REPLAY'); until(t.room, () => t.room.phase !== 'REPLAY'); };
const score = (t, id) => t.room.players.get(id).score;
const view = (t) => t.room.publicSnapshot();
const mine = (t, id) => t.room.privateSnapshot(id);
const D = (t) => t.room.roundData.draw;
const bellPlus = (t, ms) => { until(t.room, () => D(t).bell); tick(D(t).bell.at + ms - Date.now()); };
const act = (t, id, target, r) => t.room.act(id, 'player:draw', { n: D(t).bell?.n, target, r });
const early = (t, id, extra = {}) => t.room.act(id, 'player:early', { at: Date.now(), ...extra });
// list: [who, target, ms]. Sent all at once, 0.6 s after the bell.
const shots = (t, list) => { bellPlus(t, 600); for (const [id, target, r] of list) act(t, id, target, r); };
const whats = (t) => view(t).result.steps.map((s) => [s.id, s.what]);

test('a bounty by hand: ordered zaps, a shield, the duel, places and points', () => {
  const t = make(5, { bounties: 1 });
  const [a, b, c, d, e] = t.ids;
  start(t);
  assert.deepEqual(view(t).circle, t.ids);
  // Sent out of order. b zaps a before a fires; d is shielded; e is too slow.
  shots(t, [[a, b, 400], [e, b, 520], [b, a, 300], [d, 'shield', 350], [c, d, 450]]);
  assert.equal(t.room.phase, 'REPLAY', 'over as soon as everyone has acted');
  assert.deepEqual(whats(t), [[b, 'zap'], [d, 'shield'], [a, 'slow'], [c, 'blocked'], [e, 'zap']]);
  assert.deepEqual(view(t).out, [{ id: a, place: 5, by: b }, { id: b, place: 4, by: e }]);
  assert.equal(score(t, b), 0, 'points wait for the replay');
  next(t);
  assert.equal(score(t, b), 3, '2 for the zap, 1 for the fastest');
  assert.equal(score(t, e), 2);
  assert.equal(mine(t, d).shields, 0);
  assert.equal(mine(t, c).shields, 1);
  assert.equal(mine(t, a).jarred, true);
  shots(t, [[c, e, 300], [d, e, 310], [e, 'shield', 500]]);
  assert.equal(view(t).next, 'duel');
  next(t);
  assert.equal(view(t).duel, true);
  bellPlus(t, 400);
  act(t, c, undefined, 390);
  tick(100);
  act(t, d, undefined, 300); // quicker, but on slower wifi
  assert.deepEqual(whats(t), [[d, 'zap'], [c, 'slow']]);
  assert.equal(view(t).next, 'ride');
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.deepEqual(view(t).order.map((o) => [o.id, o.points]), [[d, 10], [c, 6], [e, 4], [b, 3], [a, 2]]);
  assert.deepEqual(t.ids.map((id) => score(t, id)), [2, 6, 9, 13, 6]);
  until(t.room, 'GAME_END');
  assert.deepEqual(view(t).end.winners, [d]);
  assert.equal(view(t).end.stats[d].best, 300);
  assert.match(logs.join(), /⏱ High Moon MOON bounty 1: .*Kai reacts.*3 draws/);
});

test('one shield stops every shot of that draw, and there is one per bounty', () => {
  const t = make(4);
  const [a, b, c, d] = t.ids;
  start(t);
  shots(t, [[a, 'shield', 300], [b, a, 350], [c, a, 360], [d, a, 370]]);
  assert.deepEqual(whats(t).map((s) => s[1]), ['shield', 'blocked', 'blocked', 'blocked']);
  next(t);
  bellPlus(t, 400);
  act(t, a, 'shield', 390);
  assert.equal(t.of('moon:refused', a).length, 1);
  assert.equal(D(t).acts.size, 0);
  act(t, a, b, 395); // refused doesn't use up the action
  act(t, a, c, 396); // but this did
  assert.equal(mine(t, a).aimed, b);
});

test('a shield that comes after the shot is too slow, and is not used up', () => {
  const t = make(4);
  const [a, b, c, d] = t.ids;
  start(t);
  shots(t, [[a, 'shield', 320], [b, a, 300], [c, d, 500], [d, 'shield', 510]]);
  assert.deepEqual(whats(t), [[b, 'zap'], [a, 'slow'], [d, 'shield'], [c, 'blocked']], 'c and d within 10 ms: the shield is up');
  assert.equal(t.room.roundData.shieldsUsed[a], undefined);
});

test('zaps at the same moment: both go into jars, but two always stay for the duel', () => {
  const t = make(5);
  const [a, b, c, d, e] = t.ids;
  start(t);
  shots(t, [[a, b, 300], [b, a, 310], [c, d, 500], [d, c, 505], [e, c, 600]]);
  assert.deepEqual(whats(t), [[a, 'zap'], [b, 'zap'], [c, 'zap'], [d, 'stopped'], [e, 'stopped']]);
  assert.deepEqual(view(t).alive, [c, e]);
  assert.equal(view(t).next, 'duel');
});

test('firing early: the sheriff zaps you at once, below everyone zapped in that draw', () => {
  const t = make(5);
  const [a, b, c, d, e] = t.ids;
  start(t);
  tick(500);
  early(t, a);
  assert.equal(view(t).alive.length, 5, 'the first second is free');
  tick(700);
  early(t, a);
  assert.deepEqual(t.of('moon:early'), [{ id: a, out: true, late: 0 }]);
  assert.deepEqual(view(t).alive, [b, c, d, e]);
  assert.equal(mine(t, a).jarred, true);
  bellPlus(t, 400);
  act(t, b, a, 380); // already in a jar
  assert.equal(t.of('moon:refused', b).length, 1);
  shots(t, [[b, c, 390], [c, b, 500], [d, 'shield', 500], [e, d, 550]]);
  assert.deepEqual(view(t).out, [{ id: a, place: 5, by: null }, { id: c, place: 4, by: b }]);
  assert.equal(t.room.gameData.stats[a].early, 1);
});

test('the sheriff leaves two: the draw is cut short, then the duel', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  tick(1_500);
  early(t, a);
  assert.equal(view(t).over, true);
  tick(WIFI);
  assert.equal(t.room.phase, 'REPLAY');
  assert.deepEqual(view(t).result.steps, []);
  assert.equal(view(t).next, 'duel');
  next(t);
  assert.deepEqual([view(t).duel, view(t).alive], [true, [b, c]]);
  tick(1_500);
  early(t, b);
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.equal(view(t).order[0].id, c, 'your rival fired early, so you win');
});

test('two fire early at the same moment on different wifi, and nobody left replays the draw', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  tick(1_500);
  const at = Date.now();
  early(t, a);
  tick(300);
  early(t, b, { at: at + 20 });
  assert.deepEqual(view(t).alive, [c]);
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.deepEqual(view(t).order.map((o) => o.id), [c, b, a]);

  const u = make(3);
  start(u);
  tick(1_500);
  for (const id of u.ids) early(u, id);
  tick(WIFI);
  assert.deepEqual(view(u).result.back, u.ids);
  next(u);
  assert.equal(u.room.phase, 'DRAW');
  assert.equal(view(u).alive.length, 3);
});

test("a tap on a phone that hadn't heard the bell yet is not early", () => {
  const t = make(4);
  start(t);
  bellPlus(t, 200);
  early(t, t.ids[0]);
  assert.equal(view(t).alive.length, 4);
  early(t, t.ids[1], { at: D(t).bell.at - 30 }); // this one was, on slow wifi
  assert.deepEqual(view(t).alive, [t.ids[0], t.ids[2], t.ids[3]]);
});

test('mashing: early taps before the bell never pay', () => {
  const t = make(4);
  const [a] = t.ids;
  start(t);
  while (t.room.phase === 'DRAW' && !D(t).sheriff.length) { early(t, a); tick(20); }
  assert.deepEqual(D(t).sheriff.map((s) => s.id), [a]);
});

test('the draw waits 3 seconds and slow wifi for whoever does not tap, but not for a phone that is away', () => {
  const t = make(4);
  const [a, b, c, d] = t.ids;
  start(t);
  bellPlus(t, 400);
  act(t, a, b, 300);
  tick(2_700);
  act(t, c, a, 3_050); // too late
  assert.equal(t.of('moon:refused', c).length, 1);
  tick(WIFI - 101);
  assert.equal(t.room.phase, 'DRAW');
  tick(1);
  assert.equal(t.room.phase, 'REPLAY');

  const u = make(4);
  start(u);
  bellPlus(u, 400);
  u.ids.slice(0, 3).forEach((id) => act(u, id, 'shield', 300));
  assert.equal(u.room.phase, 'DRAW');
  u.drop(u.ids[3]);
  assert.equal(u.room.phase, 'REPLAY');
  assert.ok(view(u).alive.includes(u.ids[3]), 'still in, just standing there');
  assert.ok(d);
});

test('two quiet draws call Sundown, three more share the bounty', () => {
  const t = make(4, { bounties: 1 });
  start(t);
  shots(t, t.ids.map((id) => [id, 'shield', 300]));
  next(t);
  assert.equal(view(t).sundown, false);
  bellPlus(t, 0);
  until(t.room, 'REPLAY');
  assert.equal(view(t).result.sundown, true);
  next(t);
  assert.equal(view(t).sundown, true);
  assert.equal(mine(t, t.ids[0]).shields, 0);
  next(t);
  next(t);
  assert.equal(t.room.phase, 'DRAW');
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.deepEqual(view(t).order.map((o) => [o.place, o.points]), Array(4).fill([1, 6])); // (10+6+4+3)/4
});

test('the duel: a tie draws again, and nobody tapping twice shares it', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  shots(t, [[a, c, 300], [b, c, 400], [c, a, 500]]);
  next(t);
  for (let i = 0; i < 3; i++) { // as often as it takes
    shots(t, [[a, null, 300], [b, null, 310]]);
    assert.deepEqual(whats(t), [[a, 'miss'], [b, 'miss']]);
    next(t);
    assert.equal(view(t).duel, true);
  }
  next(t);
  assert.equal(t.room.phase, 'DRAW');
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.deepEqual(view(t).order.map((o) => [o.id, o.place, o.points]), [[a, 1, 8], [b, 1, 8], [c, 3, 4]]);
});

test('a duel with one tap is over 0.4 s later, without waiting for the other', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  shots(t, [[a, c, 300], [b, c, 400], [c, a, 500]]);
  next(t);
  bellPlus(t, 350);
  act(t, b, null, 300);
  tick(300 + WIFI - 351);
  assert.equal(t.room.phase, 'DRAW');
  tick(1);
  assert.deepEqual(whats(t), [[b, 'zap']]);
});

test('Rattle: one per draw, secret, +1 when it catches somebody, not in the duel', () => {
  // A seed where the second draw has no fake out of its own.
  const t = make(6, { seed: 3 });
  const [a, b, c, d, e, f] = t.ids;
  start(t);
  shots(t, [[a, e, 300], [b, f, 310], [c, 'shield', 400], [d, 'shield', 400], [e, a, 500], [f, a, 500]]);
  next(t);
  t.room.act(a, 'player:rattle');
  assert.equal(D(t).wait.forced, false, 'only from a jar');
  tick(300);
  assert.equal(mine(t, e).canRattle, true);
  assert.equal(mine(t, a).canRattle, false);
  t.room.act(e, 'player:rattle');
  t.room.act(f, 'player:rattle');
  assert.deepEqual([t.of('moon:rattleUsed', e), t.of('moon:rattleUsed', f), t.of('moon:rattleUsed', a)], [[{ mine: true }], [{ mine: false }], []]);
  const rattled = () => t.of('moon:fake').find((x) => x.rattle);
  until(t.room, rattled);
  assert.deepEqual(Object.keys(rattled()).sort(), ['at', 'kind', 'rattle', 'until']);
  tick(rattled().at + 350 - Date.now());
  const was = score(t, e);
  early(t, a);
  early(t, b); // two caught, still one point
  next(t);
  assert.equal(score(t, e) - was, 1);
  assert.equal(t.room.gameData.stats[e].rattled, 1);
  assert.equal(t.room.gameData.stats[a].fooled, 1);
  assert.equal(view(t).duel, true);
  tick(300);
  t.room.act(f, 'player:rattle');
  assert.equal(D(t).wait.forced, false);
});

test('nothing gives away the bell, who aimed at whom, or who rattled', () => {
  const t = make(5, { seed: 11 });
  const [a, b, c, d, e] = t.ids;
  start(t);
  shots(t, [[a, e, 300], [b, 'shield', 400], [c, 'shield', 400], [d, 'shield', 400], [e, a, 500]]);
  next(t);
  t.room.act(e, 'player:rattle');
  const secrets = [D(t).wait.next.at, D(t).wait.extra.at];
  const seen = JSON.stringify([view(t), ...t.ids.map((id) => mine(t, id))]);
  for (const s of secrets) assert.ok(!seen.includes(String(s)));
  assert.deepEqual([view(t).timer.endsAt, view(t).timer.hidden], [null, true]);
  until(t.room, () => D(t).bell);
  assert.ok(D(t).bell.at - Date.now() <= LEAD);
  assert.ok(!JSON.stringify(t.of('moon:fake')).includes(`"${e}"`));
  bellPlus(t, 400);
  act(t, a, b, 390);
  assert.deepEqual(t.of('moon:drawn').at(-1), { n: D(t).bell.n, id: a });
  assert.deepEqual(view(t).drawn, [a]);
  assert.equal(mine(t, a).aimed, b);
  assert.equal(mine(t, b).aimed, null);
});

test('1 stare down in 3 has a fake out of its own, never two in a row', () => {
  let fakes = 0;
  let draws = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const t = make(3, { seed });
    start(t);
    let before = false;
    for (let i = 0; i < 12; i++) { // shoot each other at the same moment, forever a duel
      until(t.room, () => D(t).bell);
      const had = D(t).wait.fakes.length > 0;
      assert.ok(!(had && before));
      before = had;
      fakes += had;
      draws += 1;
      t.room.pauseTimer(); // starts the draw over
      t.room.resumeTimer();
    }
  }
  assert.ok(fakes / draws > 0.25 && fakes / draws < 0.42, `${fakes}/${draws}`);
});

test('Gentle: firing early costs this turn, 5 seconds to draw, and 0.7 s in the duel', () => {
  const t = make(3, { gentle: true });
  const [a, b, c] = t.ids;
  start(t);
  tick(1_500);
  early(t, a);
  early(t, a);
  assert.deepEqual(t.of('moon:early'), [{ id: a, out: false, late: 0 }]);
  assert.deepEqual(view(t).jammed, [a]);
  bellPlus(t, 400);
  assert.equal(D(t).bell.until - D(t).bell.at, 5_000);
  act(t, a, b, 300);
  assert.equal(D(t).acts.size, 0);
  act(t, b, a, 300);
  act(t, c, b, 350);
  assert.equal(t.room.phase, 'REPLAY', 'nobody waits for a');
  assert.deepEqual(whats(t), [[b, 'zap'], [c, 'stopped']]);
  next(t);
  tick(1_500);
  early(t, b);
  assert.equal(mine(t, b).late, SLIP);
  bellPlus(t, 500);
  early(t, b, { n: D(t).bell.n, r: 500 }); // the wait starts over
  assert.equal(mine(t, b).late, 500 + SLIP);
  tick(1_100);
  act(t, b, null, 350); // counts as 1550
  act(t, c, null, 1_520);
  assert.deepEqual(whats(t), [[c, 'zap'], [b, 'slow']]);
});

test('Gentle, everybody fired early: the bell rings for nobody and the draw is over', () => {
  const t = make(3, { gentle: true });
  start(t);
  tick(1_500);
  t.ids.forEach((id) => early(t, id));
  bellPlus(t, 0);
  assert.equal(t.room.phase, 'REPLAY');
  assert.equal(view(t).alive.length, 3);
});

test('pause: the draw starts over and everyone is unharmed', () => {
  const t = make(4);
  const [a, b] = t.ids;
  start(t);
  tick(1_500);
  early(t, a);
  bellPlus(t, 400);
  act(t, b, 'shield', 300);
  t.room.pauseTimer();
  assert.equal(view(t).bell, null);
  early(t, b);
  tick(60_000);
  t.room.resumeTimer();
  assert.equal(view(t).alive.length, 4);
  assert.equal(mine(t, b).shields, 1);
  shots(t, [[a, b, 300]]);
  assert.equal(D(t).acts.size, 1);
});

test('the replay: every shot has its moment, and a pause keeps the place', () => {
  const t = make(10);
  start(t);
  const [a] = t.ids;
  shots(t, t.ids.map((id, i) => [id, id === a ? t.ids[1] : a, 300 + 20 * i]));
  const { result } = view(t);
  assert.equal(result.steps.length, 10);
  result.steps.forEach((s, i) => assert.ok(s.from > (result.steps[i - 1]?.from ?? 0)));
  assert.ok(result.ms > result.steps.at(-1).from && result.ms <= 10_000);
  tick(2_000);
  t.room.pauseTimer();
  tick(30_000);
  assert.equal(result.ms - view(t).timer.remainingMs, 2_000);
  t.room.resumeTimer();
  tick(result.ms - 2_000);
  assert.equal(t.room.phase, 'DRAW');
});

test("the host's skip: first the bell, then the end of the draw, also while paused", () => {
  const t = make(4);
  start(t);
  tick(100);
  t.room.hostSkip();
  tick(LEAD);
  assert.equal(D(t).bell.at, Date.now());
  tick(300);
  act(t, t.ids[0], t.ids[1], 300);
  t.room.hostSkip();
  assert.deepEqual(whats(t), [[t.ids[0], 'zap']]);
  t.room.hostSkip();
  assert.equal(t.room.phase, 'DRAW');
  t.room.pauseTimer();
  t.room.hostSkip();
  tick(LEAD);
  assert.equal(D(t).bell.at, Date.now());
});

test('someone leaves: the draw starts over, two left means the duel, one left wins', () => {
  const t = make(4);
  const [a, b, c, d] = t.ids;
  start(t);
  bellPlus(t, 300);
  act(t, b, a, 300);
  t.room.removePlayer(a);
  assert.equal(D(t).bell, null);
  assert.deepEqual(view(t).circle, [b, c, d]);
  t.room.removePlayer(b);
  assert.equal(view(t).duel, true);
  const u = make(3);
  start(u);
  shots(u, [[u.ids[0], u.ids[2], 300], [u.ids[1], u.ids[2], 400], [u.ids[2], u.ids[0], 500]]);
  next(u);
  u.room.removePlayer(u.ids[0]);
  assert.equal(u.room.phase, 'RIDE');
  assert.deepEqual(view(u).order.map((o) => o.id), [u.ids[1], u.ids[2]]);
});

test('the winner leaves during the last replay: the next best rides off', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  shots(t, [[a, c, 300], [b, c, 400], [c, a, 500]]);
  next(t);
  shots(t, [[a, null, 300], [b, null, 400]]);
  t.room.removePlayer(a);
  next(t);
  assert.equal(t.room.phase, 'RIDE');
  assert.deepEqual(view(t).order, [{ id: b, place: 1, points: 10 }, { id: c, place: 3, points: 4 }]);
});

test('away when a bounty starts, or new: in from the next one', () => {
  const t = make(4);
  start(t);
  t.drop(t.ids[3]);
  const late = t.join('Zoe');
  assert.equal(mine(t, late).jarred, false);
  assert.ok(!view(t).circle.includes(late));
  shots(t, [[t.ids[0], t.ids[3], 300], [t.ids[1], t.ids[2], 400], [t.ids[2], t.ids[0], 500]]);
  next(t);
  shots(t, [[t.ids[0], null, 300]]);
  until(t.room, 'READY');
  until(t.room, 'DRAW');
  assert.deepEqual(view(t).circle, [...t.ids.slice(0, 3), late]);
});

test('ended by the host during a replay: the zaps still count', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  start(t);
  shots(t, [[a, c, 300], [b, c, 400], [c, a, 500]]);
  t.room.endGame();
  assert.deepEqual(view(t).end.winners, [a]);
  assert.equal(score(t, a), 3);
  t.room.startGame();
  t.room.endGame();
  assert.deepEqual(view(t).end.winners, []);
});

test('full games with fake players on slow wifi: 3, 6 and 10, normal and gentle', () => {
  for (const [n, seed, gentle] of [[3, 1, false], [6, 2, false], [10, 3, false], [6, 4, true]]) {
    const t = make(n, { seed, gentle });
    let x = seed;
    const rand = () => { x = (x * 48_271) % 2_147_483_647; return x / 2_147_483_647; };
    const seen = { rattles: 0, whats: new Set(), duels: 0 };
    let planned = 0;
    let had = null;
    t.room.startGame();
    for (let i = 0; i < 200_000 && t.room.phase !== 'GAME_END'; i++) {
      tick(10);
      const v = view(t);
      if (v.result && v.result !== had) { v.result.steps.forEach((s) => seen.whats.add(s.what)); had = v.result; }
      if (t.room.phase === 'RIDE') assert.equal(v.order.length, n);
      if (t.room.phase !== 'DRAW') continue;
      for (const id of v.alive) if (!v.bell && rand() < 0.0001) early(t, id);
      for (const o of v.out) if (!v.bell && rand() < 0.002) { t.room.act(o.id, 'player:rattle'); seen.rattles += 1; }
      if (!v.bell || v.bell.n === planned) continue;
      planned = v.bell.n;
      seen.duels += v.bell.duel;
      for (const id of v.alive) {
        const others = v.alive.filter((q) => q !== id);
        const target = mine(t, id).shields && rand() < 0.3 ? 'shield' : others[Math.floor(rand() * others.length)];
        const r = 250 + Math.round(250 * rand());
        const wire = Math.round(320 * rand());
        setTimeout(() => t.room.act(id, 'player:draw', { n: v.bell.n, target, r }), v.bell.at + mine(t, id).late + r + wire - Date.now());
      }
    }
    assert.equal(t.room.phase, 'GAME_END');
    assert.equal(t.room.round, 3);
    assert.ok(view(t).end.winners.length >= 1);
    assert.equal(Object.values(view(t).bountiesWon).reduce((p, q) => p + q, 0), 3);
    assert.ok(seen.duels >= 1 && seen.whats.has('zap'));
    assert.ok(n === 3 || (seen.rattles > 0 && seen.whats.has('slow')));
    assert.equal(logs.filter((l) => l.startsWith('⏱')).length, 3);
    logs.length = 0;
  }
});

test('bots alone finish a game, at human speed', () => {
  for (const gentle of [false, true]) {
    const t = make(1, { bots: 9, gentle });
    t.room.startGame();
    until(t.room, 'GAME_END');
    const best = Object.values(view(t).end.stats).map((s) => s.best).filter(Boolean);
    assert.ok(Math.min(...best) >= 300);
    assert.ok(Object.values(view(t).bountiesWon).reduce((p, q) => p + q, 0) >= 3);
  }
});

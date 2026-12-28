// Crater Crashers mode tests (docs/SPEC-crater-crashers.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { makeRng } from '../server/engine/rng.js';
import { places } from '../server/engine/total.js';
import { modes } from '../server/modes/index.js';
import { MS, POINTS, TICK, craterCrashersMode } from '../server/modes/crater-crashers.js';
import { changeLane, gas, jump, liveOf, meOf, newRace, order, placeOf, racerOf, skyCow, step, useItem } from '../server/modes/crater-race.js';
import { DRIVE, GRID, HELP, LANES, helpFor } from '../client/src/crater/drive.js';
import { BUGGIES, isBuggy } from '../client/src/crater/buggies.js';
import { BOX_BACK, ITEMS, ODDS, SKY_COW, oddsFor } from '../client/src/crater/items.js';
import { TRACKS, onRoad } from '../client/src/crater/tracks.js';

let logs;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  logs = [];
  mock.method(console, 'log', (...a) => logs.push(a.join(' ')));
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); HELP.on = true; });
const tick = (ms) => { for (let left = ms; left > 0; left -= 25) mock.timers.tick(Math.min(25, left)); };
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

// ---------- one race, no room ----------
const EMPTY = { id: 'test', name: 'Test', length: 1e6, boxes: [], road: [], herd: null, shower: null };
function race(n = 2, track = {}, seed = 1) {
  const did = [];
  const q = newRace({ track: { ...EMPTY, ...track }, ids: NAMES.slice(0, n), rng: makeRng(seed), tell: (what, more) => did.push({ what, ...more }) });
  q.racers.sort((a, b) => NAMES.indexOf(a.id) - NAMES.indexOf(b.id));
  q.racers.forEach((r, i) => Object.assign(r, { lane: i % LANES, y: i % LANES, x: 0 }));
  const run = (ms, on = []) => { for (let t = 0; t < ms; t += TICK) { for (const r of on) gas(q, r, true); step(q, TICK); } };
  return { q, did, run, r: q.racers, what: (w) => did.filter((d) => d.what === w) };
}
const put = (r, more) => Object.assign(r, more, more.lane === undefined ? {} : { y: more.lane });

test('gas: faster, hotter, and a hot engine is faster still. Let go and it coasts and cools', () => {
  HELP.on = false;
  const { q, run, r: [a, b] } = race();
  run(2_500, [a]);
  assert.ok(a.v > 440 && a.v < DRIVE.speed * (1 + DRIVE.hot));
  assert.ok(Math.abs(a.heat - 85) < 0.5);
  assert.equal(b.x, 0);
  const [heat, v] = [a.heat, a.v];
  gas(q, a, false);
  run(1_000);
  assert.ok(Math.abs(heat - a.heat - DRIVE.cool) < 0.5);
  assert.ok(a.v < v && a.v > v * 0.6);
  // The same speed for a while, at two heats.
  const far = (at) => { const { q: p, r: [c] } = race(1); for (let t = 0; t < 4_000; t += TICK) { gas(p, c, true); c.heat = at; step(p, TICK); } return c.v; };
  assert.ok(Math.abs(far(0) / DRIVE.speed - 1) < 0.02);
  assert.ok(Math.abs(far(95) / far(0) - (1 + 0.95 * DRIVE.hot)) < 0.02);
});

test('at 100 it stalls for 2 seconds, and goes on at 40', () => {
  const { run, r: [a], what } = race();
  while (!a.stall) run(TICK, [a]);
  assert.equal(what('stall').length, 1);
  const { v } = a;
  run(1_900, [a]);
  assert.ok(a.stall > 0 && a.v < v * 0.05);
  run(100, [a]);
  assert.equal(a.stall, 0);
  assert.ok(Math.abs(a.heat - DRIVE.stallTo) < 3);
  assert.equal(a.log.stalls, 1);
});

test('a phone that says nothing for half a second has let go', () => {
  const { q, run, r: [a] } = race();
  gas(q, a, true);
  run(DRIVE.silent);
  assert.ok(a.gas);
  run(TICK);
  assert.ok(!a.gas);
  gas(q, a, true);
  run(400);
  changeLane(q, a, 1); // any word will do
  run(400);
  assert.ok(a.gas);
});

test('a jump: in the air for 0.85 s, over craters and cows, and 0.6 s on the ground before the next', () => {
  const { q, run, r: [a], what } = race(1, { road: [[250, 'O....'], [400, 'c....']] });
  put(a, { x: 0, v: 600 });
  jump(q, a);
  run(TICK, [a]);
  assert.ok(a.air > 0);
  run(750, [a]);
  assert.ok(a.x > 420 && a.air > 0);
  assert.equal(what('spin').length, 0);
  assert.equal(a.log.streak, 2);
  assert.equal(q.cows.length, 1, 'nobody hit the cow');
  run(100, [a]);
  assert.equal(a.air, 0);
  jump(q, a);
  run(200, [a]);
  assert.equal(a.air, 0, 'too soon');
  run(DRIVE.rest - 200, [a]);
  jump(q, a);
  run(TICK, [a]);
  assert.ok(a.air > 0);
  assert.equal(a.log.jumps, 2);
});

test('a jump that comes a moment too early still goes up', () => {
  const { q, run, r: [a] } = race(1);
  a.rest = 100;
  jump(q, a);
  run(150);
  assert.ok(a.air > 0);
});

test('jumping all the time doesn\'t get you past everything', () => {
  const { q, run, r: [a] } = race(1, { road: Array.from({ length: 20 }, (_, i) => [1000 + i * 310, 'O....']) });
  for (let t = 0; t < 15_000; t += TICK) { jump(q, a); run(TICK, [a]); }
  assert.ok(a.log.craters > 2);
});

test('lanes: 0.15 s each, not in the air, not off the road, and they never fill up', () => {
  const { q, run, r } = race(10);
  const [a] = r;
  changeLane(q, a, -1);
  run(200);
  assert.equal(a.lane, 0);
  run(400);
  changeLane(q, a, 1);
  changeLane(q, a, 1); // both arrive at once
  run(TICK);
  assert.equal(a.lane, 1);
  run(350);
  assert.deepEqual([a.lane, a.y], [2, 2]);
  jump(q, a);
  run(TICK);
  changeLane(q, a, 1);
  run(300);
  assert.equal(a.lane, 2, 'in the air');
  run(700);
  assert.equal(a.lane, 2, 'a swipe is forgotten after half a second');
  for (const x of r) { x.air = x.rest = 0; for (let i = 0; i < 4; i++) { changeLane(q, x, -1); run(200); } }
  assert.ok(r.every((x) => x.lane === 0));
});

test('a crater: a second of spinning, from zero', () => {
  const { run, r: [a], what } = race(1, { road: [[100, 'O....']] });
  put(a, { v: 500 });
  run(250, [a]);
  assert.deepEqual(what('spin'), [{ what: 'spin', id: 'Kai', why: 'crater', by: null }]);
  assert.equal(a.v, 0);
  const { x } = a;
  run(900, [a]);
  assert.ok(a.x - x < 1);
  run(500, [a]);
  assert.ok(a.x > x + 5, 'and only once');
  assert.equal(a.log.craters, 1);
});

test('a bump: whoever runs into the back takes that speed, and nobody spins', () => {
  const { run, r: [a, b], what } = race(2);
  put(a, { x: 0, v: 500 });
  put(b, { x: 200, v: 200, lane: 0 });
  run(700);
  assert.equal(what('bump').length, 1);
  assert.deepEqual([what('bump')[0].id, what('bump')[0].on], ['Kai', 'Ana']);
  assert.ok(Math.abs(a.v - b.v) < 5);
  assert.equal(what('spin').length, 0);
});

// ---------- items ----------
test('a box: one item if you have none, gone for 3 seconds, and not from the air', () => {
  const { q, run, r: [a, b, c], what } = race(3, { boxes: [100] });
  put(a, { v: 500 });
  put(b, { v: 500, item: 'cow' });
  put(c, { v: 500, air: 800 });
  run(300);
  assert.ok(a.item);
  assert.equal(b.item, 'cow');
  assert.equal(c.item, null);
  assert.deepEqual(what('box'), [{ what: 'box', id: 'Kai' }], 'and the TV never hears which one');
  assert.deepEqual(liveOf(q).off, [0]);
  put(c, { x: 0, v: 500, air: 0, lane: 0 });
  run(300);
  assert.equal(c.item, null, 'it was gone');
  run(BOX_BACK);
  assert.deepEqual(liveOf(q).off, []);
});

test('odds: first place only gets cows and bubbles, the back half no cows', () => {
  assert.equal(oddsFor(1, 6), ODDS.first);
  assert.equal(oddsFor(3, 6), ODDS.middle);
  assert.equal(oddsFor(4, 6), ODDS.back);
  assert.equal(oddsFor(2, 3), ODDS.back);
  const seen = { first: new Set(), last: new Set() };
  for (let seed = 1; seed < 60; seed++) {
    const { run, r: [a, b, c] } = race(3, { boxes: [100, 600] }, seed);
    put(a, { x: 550, v: 500 });
    put(b, { x: 300 });
    put(c, { x: 50, v: 500 });
    run(200);
    seen.first.add(a.item);
    seen.last.add(c.item);
  }
  assert.deepEqual([...seen.first].sort(), ['bubble', 'cow']);
  assert.deepEqual([...seen.last].sort(), ['bubble', 'meteor', 'turbo']);
  for (const odds of Object.values(ODDS)) for (const item of Object.keys(odds)) assert.ok(ITEMS[item], item);
});

test('Turbo: 2 seconds, faster than any engine, and no heat', () => {
  HELP.on = false;
  const { q, run, r: [a] } = race(1);
  put(a, { item: 'turbo', heat: 60, v: 500 });
  useItem(q, a);
  assert.equal(a.item, null);
  run(1_900, [a]);
  assert.equal(a.heat, 60);
  assert.ok(a.v > DRIVE.speed * (1 + DRIVE.hot));
  run(200, [a]);
  assert.equal(a.turbo, 0);
});

test('Space cow: behind you, for whoever comes next, and gone once hit', () => {
  const { q, run, r: [a, b, c], what } = race(3);
  put(a, { x: 500, v: 400, item: 'cow' });
  useItem(q, a);
  assert.equal(q.cows[0].x, 500 - ITEMS.cow.behind);
  put(b, { x: 200, v: 500, lane: 0 });
  put(c, { x: 0, v: 500, lane: 0 });
  run(1_000);
  assert.deepEqual(what('spin'), [{ what: 'spin', id: 'Ana', why: 'cow', by: 'Kai' }]);
  assert.equal(q.cows.length, 0);
  assert.equal(a.log.trapped, 1);
});

test('Meteor: on first place, 1.2 s later. First place\'s own goes to second', () => {
  const { q, run, r: [a, b, c], what } = race(3);
  put(a, { x: 900 }); put(b, { x: 500, item: 'meteor' }); put(c, { x: 100 });
  useItem(q, b);
  assert.equal(meOf(q, a).warn, 'meteor');
  assert.equal(meOf(q, b).warn, null);
  run(ITEMS.meteor.warn - TICK);
  assert.equal(what('spin').length, 0);
  run(TICK);
  assert.deepEqual(what('spin'), [{ what: 'spin', id: 'Kai', why: 'meteor', by: 'Ana' }]);
  assert.equal(b.log.landed, 1);
  run(1_000);
  a.item = 'meteor';
  useItem(q, a);
  assert.equal(q.meteors[0].on, 'Ana');
  run(900);
  jump(q, b);
  run(500);
  assert.equal(what('spin').length, 1, 'jumped');
  assert.equal(b.streak, 1);
  // Nobody to throw it at: it stays in the bag.
  b.time = c.time = 1;
  a.item = 'meteor';
  useItem(q, a);
  assert.equal(a.item, 'meteor');
});

test('Bubble: blocks one spin, whatever it was', () => {
  const { q, run, r: [a], what } = race(1, { road: [[100, 'O....'], [400, 'c....']] });
  put(a, { v: 500, item: 'bubble' });
  useItem(q, a);
  run(250);
  assert.equal(what('pop').length, 1);
  assert.equal(what('spin').length, 0);
  assert.ok(a.v > 300 && !a.bubble);
  run(800);
  assert.equal(what('spin').length, 1);
});

test('no items while you stall or spin', () => {
  const { q, r: [a] } = race(1);
  for (const what of ['stall', 'spin']) { put(a, { item: 'turbo', [what]: 500 }); useItem(q, a); assert.equal(a.item, 'turbo'); a[what] = 0; }
});

test('Sky cow: only once you\'re home, one each, ahead of the leader still going', () => {
  const { q, run, r: [a, b, c], what } = race(3, { length: 5_000 });
  put(b, { x: 2_000 }); put(c, { x: 1_000 });
  skyCow(q, a, 1);
  assert.equal(q.cows.length, 0);
  a.time = 1;
  assert.ok(meOf(q, a).skyCow);
  skyCow(q, a, 1);
  skyCow(q, a, 2);
  assert.equal(q.cows.length, 1);
  assert.equal(q.cows[0].x, 2_000 + SKY_COW.ahead);
  put(b, { x: 2_650, v: 500, lane: 1 });
  run(200);
  assert.equal(what('spin').length, 0, 'still falling');
  run(600);
  put(c, { x: 2_650, v: 500, lane: 1 });
  run(200);
  assert.deepEqual(what('spin'), [{ what: 'spin', id: 'Jo', why: 'cow', by: 'Kai', sky: true }]);
});

// ---------- the pack, and the flag ----------
test('help for whoever falls behind, and off is off', () => {
  assert.equal(helpFor(HELP.from), 1);
  assert.ok(Math.abs(helpFor(5_000) - (1 + HELP.most)) < 1e-9);
  const gap = () => { const { run, r: [a, b] } = race(2); put(a, { x: 1_500 }); run(4_000, [a, b]); return a.x - b.x; };
  const helped = gap();
  HELP.on = false;
  assert.equal(helpFor(5_000), 1);
  assert.ok(Math.abs(gap() - 1_500) < 1);
  assert.ok(helped < 1_200);
});

test('at the flag it goes by who crossed it first, also within one update', () => {
  const { q, run, r: [a, b, c], what } = race(3, { length: 1_000 });
  put(a, { x: 990, v: 400 }); put(b, { x: 995, v: 600 }); put(c, { x: 500 });
  run(TICK);
  assert.deepEqual(what('finish').map((d) => [d.id, d.place]), [['Ana', 1], ['Kai', 2]]);
  assert.deepEqual(order(q).map((r) => r.id), ['Ana', 'Kai', 'Jo']);
  run(500);
  assert.equal(placeOf(q, a), 2, 'rolling on changes nothing');
  assert.equal(placeOf(q, c), 3);
});

// ---------- the tracks ----------
test('every track: a way through, room to jump, and boxes out in the open', () => {
  assert.deepEqual(TRACKS.map((t) => t.name), ['Crater Flats', 'Cow Country', 'The Dark Side']);
  for (const t of TRACKS) {
    assert.equal(t.boxes.length, 3);
    let last = 0;
    for (const [x, lanes] of t.road) {
      assert.match(lanes, /^[Oc.]{5}$/, `${t.id} ${x}`);
      assert.ok([...lanes].filter((c) => c === '.').length >= 1);
      assert.ok(x - last >= 400 && x < t.length - 500, `${t.id} ${x}`);
      assert.ok(t.boxes.every((b) => Math.abs(b - x) > 250), `${t.id} ${x}: too close to the boxes`);
      last = x;
    }
  }
  const [flats, cows, dark] = TRACKS;
  assert.ok(onRoad(cows, 'c').length > 10 && !onRoad(flats, 'c').length);
  assert.ok(onRoad(dark, 'O').length > onRoad(flats, 'O').length);
  assert.ok(cows.herd && dark.shower);
});

test('the herd: announced 2 seconds early, over a few lanes, once', () => {
  const herd = TRACKS[1].herd;
  for (let seed = 1; seed < 5; seed++) {
    const { q, run, r: [a], what } = race(2, { herd }, seed);
    put(a, { x: herd.at - herd.near + 1 });
    run(TICK);
    assert.equal(what('herd').length, 1);
    const lanes = new Set();
    const on = () => q.cows.map((c) => c.y).filter((y) => y > -0.5 && y < LANES - 0.5);
    run(herd.warn - TICK);
    assert.equal(on().length, 0);
    for (let t = 0; t < 8_000; t += TICK) { run(TICK); for (const y of on()) lanes.add(Math.round(y)); }
    assert.deepEqual([...lanes].sort(), what('herd')[0].side ? [2, 3, 4] : [0, 1, 2]);
    assert.equal(q.cows.length, 0, 'gone again');
    assert.equal(what('herd').length, 1);
  }
});

test('the meteor shower: three rings at once, in the section only, and a jump gets you out', () => {
  const { shower } = TRACKS[2];
  const { q, run, r: [a, b], what } = race(2, { shower });
  put(a, { x: shower.from - 100 });
  run(TICK);
  assert.equal(q.meteors.length, 0);
  put(a, { x: shower.from + 1_000 });
  run(TICK);
  assert.equal(q.meteors.length, shower.rings);
  assert.equal(new Set(q.meteors.map((m) => m.lane)).size, shower.rings);
  assert.ok(q.meteors.every((m) => m.on === null && Math.abs(m.x - a.x) <= shower.near));
  assert.equal(what('shower').length, 1);
  q.meteors = q.meteors.slice(0, 1);
  put(a, { lane: q.meteors[0].lane, x: q.meteors[0].x });
  put(b, { lane: q.meteors[0].lane, x: q.meteors[0].x - 50 });
  assert.equal(meOf(q, a).warn, 'meteor');
  run(shower.warn - 300);
  jump(q, b);
  run(300);
  assert.deepEqual(what('spin').map((d) => [d.id, d.why, d.by]), [['Kai', 'meteor', null]]);
  assert.equal(what('shower').length, 1);
});

test('the phone\'s warning: a crater, a cow, a box, and nothing in another lane', () => {
  const { q, r: [a] } = race(1, { road: [[500, 'O.c..']], boxes: [3_000] });
  put(a, { v: 500 });
  assert.equal(meOf(q, a).warn, 'crater');
  put(a, { lane: 2 });
  assert.equal(meOf(q, a).warn, 'cow');
  put(a, { lane: 1 });
  assert.equal(meOf(q, a).warn, null);
  put(a, { x: 2_500 });
  assert.equal(meOf(q, a).warn, 'box');
  a.item = 'cow';
  assert.equal(meOf(q, a).warn, null);
});

// ---------- in a room ----------
function make(n = 4, { seed = 7, bots = 0, check = null, using = { 'crater-crashers': craterCrashersMode } } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => { const m = { to, event, payload: structuredClone(payload) }; sent.push(m); check?.(m, room); };
  const io = { sockets: { sockets }, to: (to) => ({ emit: (e, p) => send(Array.isArray(to) ? to.join() : 'room', e, p) }) };
  const room = new Room({ io, modes: using, roomCode: 'MOON', seed });
  room.tvSockets.add('tv');
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    room.broadcast();
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  for (let i = 0; i < bots; i++) ids.push(room.newSeat(`Bot${i}`, { bot: true, ready: true }).id);
  if (using['crater-crashers']) room.pickMode('crater-crashers');
  return { room, ids, join, sent, drop: (id) => room.markDisconnected(room.players.get(id).socketId), back: (id) => join(room.players.get(id).name) };
}
const act = (t, id, type, payload) => t.room.act(id, `player:${type}`, payload);
const pub = (t) => t.room.publicSnapshot();
const me = (t, id) => t.room.privateSnapshot(id).me;
const racer = (t, id) => racerOf(t.room.roundData.race, id);
const score = (t, id) => t.room.players.get(id).score;
const until = (t, ok, most = 200_000) => {
  const yes = typeof ok === 'string' ? () => t.room.phase === ok : ok;
  for (let k = 0; k < most && !yes(); k += TICK) tick(TICK);
  assert.ok(yes(), `stuck in ${t.room.phase}`);
};
const toRace = (t) => { if (t.room.phase === 'LOBBY') assert.ok(!t.room.startGame().error); until(t, 'RACE'); };
// Real phones that hold gas like people do, with the beat every 200 ms.
function thumbs(t, ids, ms, stop = () => false) {
  for (let k = 0; k < ms && !stop(); k += 200) {
    for (const id of ids) { const m = me(t, id); if (m) act(t, id, m.heat > 80 ? 'letGo' : 'still', { at: Date.now() }); }
    tick(200);
  }
}

for (const n of [3, 6, 10]) {
  test(`a full Grand Prix with ${n}: three tracks, points, and a winner`, () => {
    const t = make(0, { bots: n });
    t.room.startGame();
    assert.equal(t.room.phase, 'INTRO');
    t.room.hostSkip();
    const total = Object.fromEntries(t.ids.map((id) => [id, 0]));
    for (const [i, { id: track }] of TRACKS.entries()) {
      assert.equal(t.room.phase, 'GRID');
      const grid = pub(t);
      assert.deepEqual([grid.track, grid.round, grid.tracks], [track, i + 1, 3]);
      assert.equal(new Set(grid.live.b.map(([, x, y]) => `${x} ${y}`)).size, n, 'a place each');
      assert.ok(grid.live.b.every(([, x]) => x === 0 || x === -GRID.row));
      tick(MS.grid - TICK);
      assert.equal(t.room.phase, 'GRID');
      until(t, 'RACE', TICK);
      assert.equal(pub(t).timer.endsAt, null, 'nobody sees the limit');
      until(t, 'RESULTS');
      const { results } = pub(t);
      assert.equal(results.length, n);
      const times = results.map((r) => r.time).filter((x) => x !== null);
      assert.deepEqual(times, [...times].sort((a, b) => a - b));
      assert.ok(times[0] > 45_000 && times[0] < 75_000, `${track}: ${times[0]}`);
      results.forEach((r, k) => {
        assert.equal(r.place, k + 1);
        assert.equal(r.points, POINTS[k] ?? 0);
        assert.equal(score(t, r.id), total[r.id] += r.points);
      });
      until(t, () => t.room.phase !== 'RESULTS');
    }
    assert.equal(t.room.phase, 'GAME_END');
    const { end, races } = pub(t);
    assert.equal(races.length, 3);
    const best = Math.max(...Object.values(total));
    assert.ok(end.winners.length === 1 && total[end.winners[0]] === best);
    const scores = end.order.flat().map((id) => total[id]);
    assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
    assert.equal(scores.length, n);
    assert.ok(end.awards.every((a) => a.n > 0 && a.ids.length));
    assert.equal(logs.filter((l) => l.includes('⏱ Crater Crashers')).length, 3);
    // Everything in the game came up somewhere.
    const did = new Set(t.sent.filter((m) => m.event === 'crater:did').map((m) => m.payload.what));
    for (const what of ['jump', 'box', 'spin', 'finish', 'herd', 'shower', 'land']) assert.ok(did.has(what), what);
    t.room.destroy();
  });
}

test('about 20 updates a second to the TV, and only to the TV. Phones get no more than 10', () => {
  const t = make(4);
  toRace(t);
  t.sent.length = 0;
  thumbs(t, t.ids, 2_000);
  const live = t.sent.filter((m) => m.event === 'crater:live');
  assert.ok(live.length >= 38 && live.length <= 41, `${live.length}`);
  for (const m of t.sent) if (['crater:live', 'crater:did'].includes(m.event)) assert.equal(m.to, 'tv');
  for (const id of t.ids) {
    const mine = t.sent.filter((m) => m.event === 'crater:me' && m.to === id).length;
    assert.ok(mine > 10 && mine <= 21, `${mine}`);
  }
  assert.equal(t.sent.filter((m) => m.event === 'room:state').length, 0);
  t.room.destroy();
});

test('heat: never on the TV, never on somebody else\'s phone', () => {
  const FINE = new Set(['live', 't', 'b', 'c', 'm', 'off', 'what', 'id', 'by', 'on', 'n', 'why', 'place', 'lane', 'x', 'side', 'in']);
  const check = ({ to, event, payload }) => {
    if (event === 'crater:me' || event === 'player:private') { assert.match(to, /^p\d+$/); if (event === 'player:private') assert.equal(payload.playerId, to); return; }
    assert.ok(!/heat/i.test(JSON.stringify(payload)), event);
    if (event.startsWith('crater:')) for (const key of Object.keys(payload)) assert.ok(FINE.has(key), `${event}: ${key}`);
  };
  const t = make(4, { check, bots: 2 });
  toRace(t);
  thumbs(t, t.ids.slice(0, 4), 8_000);
  t.room.pauseTimer();
  t.room.resumeTimer();
  tick(4_000);
  // Only the heat is different: everybody but the driver gets exactly the same.
  const [a, b] = t.ids;
  const seen = () => { const { timer, ...rest } = pub(t); return JSON.stringify([rest, liveOf(t.room.roundData.race), me(t, b)]); };
  racer(t, a).heat = 3;
  const cold = [seen(), me(t, a).heat];
  racer(t, a).heat = 88;
  assert.equal(seen(), cold[0]);
  assert.deepEqual([cold[1], me(t, a).heat], [3, 88]);
  // And each phone got its own.
  t.ids.slice(0, 4).forEach((id, i) => { racer(t, id).heat = 20 + 10 * i; });
  t.sent.length = 0;
  tick(150);
  t.ids.slice(0, 4).forEach((id, i) => { const m = t.sent.find((q) => q.event === 'crater:me' && q.to === id); assert.ok(Math.abs(m.payload.heat - 20 - 10 * i) <= 5); });
  until(t, 'RESULTS');
  t.room.destroy();
});

test('once the first one is home the others get 15 seconds, and then distance counts', () => {
  const t = make(3);
  toRace(t);
  const [a, b, c] = t.ids;
  const { length } = TRACKS[0];
  Object.assign(racer(t, a), { x: length - 100, v: 500 });
  Object.assign(racer(t, b), { x: 3_000 });
  Object.assign(racer(t, c), { x: 9_000 });
  until(t, () => pub(t).home.length === 1, 1_000);
  const { timer } = pub(t);
  assert.ok(Math.abs(timer.endsAt - Date.now() - MS.window) <= 50, 'now everybody sees the clock');
  assert.ok(me(t, a).skyCow);
  for (const lane of [-1, 5, 1.5, '1', undefined]) act(t, a, 'skyCow', { lane });
  assert.ok(me(t, a).skyCow);
  act(t, a, 'skyCow', { lane: 2 });
  assert.ok(!me(t, a).skyCow);
  tick(MS.window - 200);
  assert.equal(t.room.phase, 'RACE');
  tick(300);
  assert.equal(t.room.phase, 'RESULTS');
  assert.deepEqual(pub(t).results.map((r) => [r.id, r.place, r.points, r.time !== null]), [[a, 1, 10, true], [c, 2, 6, false], [b, 3, 4, false]]);
  t.room.destroy();
});

test('everybody home: no waiting. Nobody home: it ends anyway, and the host can skip', () => {
  const t = make(3);
  toRace(t);
  t.ids.forEach((id, i) => Object.assign(racer(t, id), { x: TRACKS[0].length - 100 - i * 20, v: 500 }));
  tick(800);
  assert.equal(t.room.phase, 'RESULTS');
  assert.ok(pub(t).results.every((r) => r.time !== null));
  until(t, 'RACE');
  tick(MS.limit + 100);
  assert.equal(t.room.phase, 'RESULTS');
  until(t, 'RACE');
  t.room.hostSkip();
  assert.equal(t.room.phase, 'RESULTS');
  t.room.hostSkip();
  assert.equal(t.room.phase, 'GAME_END');
  t.room.destroy();
});

test('a phone drops: half a second later the gas is off. It comes back to the same place', () => {
  const t = make(4);
  toRace(t);
  const [a, ...others] = t.ids;
  thumbs(t, t.ids, 2_000);
  t.drop(a);
  const r = racer(t, a);
  r.item = 'cow';
  tick(DRIVE.silent + 100);
  assert.ok(!r.gas);
  const { v } = r;
  const { heat } = r;
  thumbs(t, others, 2_000);
  assert.ok(r.v < v / 2 && r.heat < heat, 'it coasts and cools');
  const { x } = r;
  assert.equal(t.back(a), a);
  assert.equal(racer(t, a), r);
  assert.equal(r.x, x);
  assert.equal(me(t, a).item, 'cow');
  assert.equal(t.room.players.get(a).pending, false);
  thumbs(t, t.ids, 1_500);
  assert.ok(r.v > v / 2 && r.x > x);
  // Away over the next grid: still in it, and back in the middle of that track.
  t.drop(a);
  t.room.hostSkip();
  until(t, 'RACE');
  thumbs(t, others, 1_000);
  assert.equal(racer(t, a).x <= 0, true);
  t.back(a);
  thumbs(t, t.ids, 1_000);
  assert.ok(racer(t, a).x > 0);
  t.room.destroy();
});

test('a pause: nothing moves, then 3, 2, 1, and nobody loses time', () => {
  const t = make(3);
  toRace(t);
  thumbs(t, t.ids, 3_000);
  const { race } = t.room.roundData;
  race.racers[0].item = 'turbo';
  for (const r of race.racers) r.heat = 10; // so these thumbs want gas
  const still = () => JSON.stringify([race.t, race.racers, race.cows, race.meteors, race.boxes]);
  t.room.pauseTimer();
  const before = still();
  tick(20_000);
  for (const id of t.ids) for (const what of ['still', 'jump', 'use', 'lane']) act(t, id, what, { by: 1 });
  assert.equal(still(), before);
  t.room.resumeTimer();
  assert.equal(pub(t).goAt - Date.now(), MS.grid);
  assert.equal(pub(t).timer.endsAt, null, 'the limit is still nobody\'s business');
  const frozen = still();
  thumbs(t, t.ids, MS.grid - 200);
  assert.equal(still(), frozen);
  thumbs(t, t.ids, 1_000);
  assert.ok(race.racers.every((r) => r.gas) && race.t > JSON.parse(frozen)[0]);
  // In the last seconds too: the count comes on top.
  Object.assign(race.racers[0], { x: race.track.length - 10, v: 500 });
  tick(100);
  const left = () => t.room.timer.endsAt - Date.now();
  const had = left();
  t.room.pauseTimer();
  tick(5_000);
  t.room.resumeTimer();
  assert.ok(Math.abs(left() - had - MS.grid) <= 1);
  t.room.destroy();
});

test('people leave: their buggy is gone, and with one left it\'s over', () => {
  const t = make(3);
  toRace(t);
  const [a, b, c] = t.ids;
  const { race } = t.room.roundData;
  Object.assign(racer(t, a), { x: 900 });
  Object.assign(racer(t, b), { item: 'meteor' });
  act(t, b, 'use');
  assert.equal(race.meteors[0].on, a);
  t.room.removePlayer(a);
  tick(2_000);
  assert.deepEqual(pub(t).live.b.map(([id]) => id).sort(), [b, c].sort());
  t.room.hostSkip();
  assert.equal(t.room.phase, 'RESULTS');
  assert.equal(pub(t).results.length, 2);
  t.room.removePlayer(b);
  assert.equal(t.room.phase, 'GAME_END');
  assert.deepEqual(pub(t).end.winners, [c]);
  t.room.destroy();
});

test('somebody new waits for the next track', () => {
  const t = make(3);
  toRace(t);
  const d = t.join('Zed');
  act(t, d, 'hold');
  assert.equal(me(t, d), null);
  assert.equal(pub(t).live.b.length, 3);
  t.room.hostSkip();
  until(t, 'RACE');
  assert.ok(me(t, d));
  assert.equal(pub(t).live.b.length, 4);
  t.room.destroy();
});

test('a tie: the better place on the last track wins', () => {
  const t = make(3);
  t.room.startGame();
  const [a, b, c] = t.ids;
  for (const first of [[a, b, c], [c, a, b], [b, c, a]]) { // 20 points each
    until(t, 'RACE');
    first.forEach((id, i) => { racer(t, id).x = 5_000 - i * 1_000; });
    t.room.hostSkip();
  }
  until(t, 'GAME_END');
  assert.deepEqual(t.ids.map((id) => score(t, id)), [20, 20, 20]);
  assert.deepEqual(pub(t).end.winners, [b]);
  assert.deepEqual(pub(t).end.order, [[b], [c], [a]]);
  t.room.destroy();
});

test('ended early: what counted, counted. Before the first flag there are no places', () => {
  const t = make(3);
  toRace(t);
  thumbs(t, t.ids, 1_000);
  t.room.endGame();
  assert.equal(places(t.room), null);
  assert.deepEqual(pub(t).end, { winners: [], order: [], stats: {}, awards: [] });
  t.room.startGame();
  until(t, 'RACE');
  t.ids.forEach((id, i) => { racer(t, id).x = 5_000 - i * 1_000; });
  t.room.hostSkip();
  until(t, 'RACE');
  t.room.endGame();
  assert.deepEqual(places(t.room), t.ids.map((id) => [id]));
  t.room.destroy();
});

test('Total Panic: places by points, on to the next game, and points for a team', () => {
  for (const score of [null, 'average', 'sum']) {
    // Not in the pack yet, so a pack of its own.
    const t = make(4, { using: { 'crater-crashers': craterCrashersMode, 'space-customs': modes['space-customs'], 'sewer-slap': modes['sewer-slap'] } });
    t.room.toPicker();
    if (score) { t.room.openTeams(); t.room.setTeams({ how: 'random', score }); assert.ok(!t.room.closeTeams({}).error); }
    t.room.openTotal();
    t.room.setTotal({ how: 'pick' });
    for (const id of ['crater-crashers', 'space-customs', 'sewer-slap']) t.room.setTotal({ toggle: id });
    assert.ok(!t.room.startTotal().error);
    assert.equal(t.room.mode.id, 'crater-crashers');
    toRace(t);
    for (let k = 0; k < 3; k++) {
      until(t, 'RACE');
      t.ids.forEach((id, i) => { racer(t, id).x = 5_000 - i * 1_000; });
      t.room.hostSkip();
    }
    until(t, 'GAME_END');
    assert.deepEqual(places(t.room), t.ids.map((id) => [id]));
    assert.deepEqual(t.ids.map((id) => t.room.players.get(id).score), [30, 18, 12, 9]);
    if (score) {
      const { of, scores, won } = pub(t).teams;
      const sums = [0, 1].map((team) => t.ids.reduce((sum, id, i) => sum + (of[id] === team ? [30, 18, 12, 9][i] : 0), 0));
      assert.deepEqual(scores, score === 'sum' ? sums : sums.map((s) => s / 2));
      assert.equal(won, scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1);
    }
    t.room.nextTotal('GAME_END');
    assert.equal(t.room.phase, 'STANDINGS');
    assert.equal(pub(t).tour.table[0].id === t.ids[0] || !!score, true);
    t.room.destroy();
  }
});

test('nonsense from a phone changes nothing, and in every phase a thumb is fine', () => {
  const t = make(3);
  t.room.startGame();
  const all = () => { for (const id of t.ids) for (const what of ['hold', 'still', 'letGo', 'jump', 'lane', 'use', 'skyCow']) assert.ok(!act(t, id, what, {}).error, `${what} in ${t.room.phase}`); };
  all();
  toRace(t);
  const [a] = t.ids;
  const { lane } = racer(t, a);
  for (const by of [0, 2, -3, '1', NaN, null, {}]) act(t, a, 'lane', { by });
  tick(300);
  assert.equal(racer(t, a).lane, lane);
  all();
  t.room.hostSkip();
  all();
  t.room.endGame();
  all();
  t.room.destroy();
});

test('it is in the game list', () => assert.equal(modes['crater-crashers'], craterCrashersMode));

test('a buggy: everybody has one, picks another in the lobby, and keeps it for the next game', () => {
  const t = make(5);
  const buggies = () => pub(t).buggies;
  assert.ok(Object.values(buggies()).every(isBuggy));
  assert.equal(new Set(t.ids.slice(0, 4).map((id) => buggies()[id])).size, 4); // all four are on the road
  const [a, b] = t.ids;
  const other = BUGGIES.find((q) => q.id !== buggies()[a]).id;
  const others = buggies()[b];
  act(t, a, 'buggy', { buggy: other });
  assert.equal(buggies()[a], other);
  assert.equal(buggies()[b], others);
  for (const buggy of ['tank', null, 3, {}, '__proto__', undefined]) act(t, a, 'buggy', { buggy });
  assert.equal(buggies()[a], other);
  t.room.startGame();
  toRace(t);
  assert.ok(!act(t, a, 'buggy', { buggy: others }).error); // a late tap: no complaint, no change
  assert.equal(buggies()[a], other);
  t.room.endGame();
  t.room.toLobby();
  assert.equal(buggies()[a], other);
  t.room.destroy();
});

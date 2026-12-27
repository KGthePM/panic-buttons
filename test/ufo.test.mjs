// This UFO Will Blow mode tests (docs/SPEC-ufo.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { modes } from '../server/modes/index.js';
import { PRESS, pressStage } from '../client/src/ufo/ufo-state.js';
import { AWAY, CLOCK, COST, FLY_MS, FUSE, MOST_WAITING, OVEN, TICK, VENT, VENT_BONUS, WORKS, botSkill, machinesFor, needFor, recipesFor, ufoMode, ventersFor } from '../server/modes/ufo.js';

const usual = { ...botSkill };
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Object.assign(botSkill, usual); });
const tick = (ms) => { for (let left = ms; left > 0; left -= 20) mock.timers.tick(Math.min(20, left)); };
const now = () => Date.now();
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

function make(n = 4, { seed = 7 } = {}) {
  const sent = [];
  const sockets = new Map();
  const io = { sockets: { sockets }, to: () => ({ emit: (event, p) => sent.push({ event, payload: structuredClone(p) }) }) };
  const room = new Room({ io, modes: { ufo: ufoMode }, roomCode: 'SHIP', seed });
  room.dev = true;
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit() {} };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('ufo');
  return { room, ids, join, did: (what) => sent.filter((m) => m.event === 'ufo:did' && m.payload.what === what).map((m) => m.payload), drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const until = (room, phase) => { for (let i = 0; i < 3_000 && room.phase !== phase; i++) tick(TICK); assert.equal(room.phase, phase); };
const act = (t, id, what, payload) => t.room.act(id, `player:${what}`, payload);
const pub = (t) => t.room.publicSnapshot();
const rd = (t) => t.room.roundData;
const left = (t) => t.room.timer.endsAt - now();
const who = (t, kind) => pub(t).units.find((u) => u.kinds.includes(kind)).by;
const on = (t, id) => pub(t).parts.filter((p) => p.at === id);

// In the round with nothing coming: tests send their own parts and bombs.
function round(t) {
  if (t.room.phase === 'LOBBY') t.room.startGame();
  until(t.room, 'REPAIR');
  Object.assign(rd(t), { parts: [], lumpAt: Infinity, bombAt: Infinity });
  return t;
}
function give(t, id, { recipe = ['hammer', 'oven'], done = [], bomb = null } = {}) {
  const p = { n: ++t.room.gameData.seq, recipe: bomb ? [] : recipe, todo: bomb ? [] : recipe.filter((k) => !done.includes(k)), bomb: bomb && now() + bomb, at: id, fly: null, since: now() - 5_000 };
  rd(t).parts.push(p);
  return p.n;
}
const part = (t, n) => rd(t).parts.find((p) => p.n === n);
// Every part and every machine is with somebody, and nobody has the same thing twice.
function check(t) {
  const { units, parts, crew } = pub(t);
  const here = crew.filter((id) => { const p = t.room.players.get(id); return p && !p.kicked && (p.connected || now() - p.goneAt < AWAY); });
  assert.equal(new Set(parts.map((p) => p.n)).size, parts.length);
  for (const p of parts) assert.ok(!!p.at !== !!p.fly, 'on a phone or in the air');
  if (here.length) for (const u of units) assert.ok(here.includes(u.by), 'every machine has somebody');
  assert.ok(parts.filter((p) => p.bomb).length <= 1);
  assert.ok(!(t.room.roundData.vent && parts.some((p) => p.bomb)), 'never a vent with a bomb out');
}

test('it is in the pack: any room can pick it', () => {
  const room = new Room({ io: { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) }, modes, roomCode: 'TEST', seed: 1 });
  assert.ok(!room.pickMode('ufo').error);
});

test('machines, repairs and recipes by the number of players', () => {
  const count = (n, kind) => machinesFor(n).flat().filter((k) => k === kind).length;
  assert.deepEqual(machinesFor(3), [['hammer'], ['oven'], ['engine', 'airlock']]);
  for (let n = 3; n <= 10; n++) {
    assert.equal(machinesFor(n).length, n, 'something for everybody');
    assert.ok(new Set(machinesFor(n).flat()).size <= 6);
    for (const one of ['engine', 'airlock']) assert.equal(count(n, one), 1);
    const { first, then } = recipesFor(n);
    for (const recipe of [first, ...then]) for (const kind of recipe) assert.ok(count(n, kind), `${n}: a ${kind} for ${recipe}`);
    assert.ok(new Set(then.map(String)).size >= 3);
  }
  assert.deepEqual([5, 6, 7, 8, 9, 10].map((n) => WORKS.map((k) => count(n, k)).join('')), ['1110', '1111', '2111', '2211', '2221', '2222']);
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 10].map(needFor), [6, 6, 8, 8, 10, 10, 12, 12]);
  assert.deepEqual([3, 4, 5, 10].map(ventersFor), [2, 2, 3, 3]);
});

test('somebody presses the button, and then it begins', () => {
  const who = new Set();
  for (let seed = 1; seed <= 25; seed++) {
    const t = make(4, { seed });
    t.room.startGame();
    assert.equal(t.room.phase, 'PRESS');
    assert.ok(t.ids.includes(pub(t).presser));
    who.add(t.ids.indexOf(pub(t).presser));
    assert.equal(pub(t).stats, null, 'the awards are for the end');
    assert.equal(pressStage(pub(t), now()), 0);
    tick(PRESS.reach);
    assert.equal(pressStage(pub(t), now()), 1);
    t.room.pauseTimer();
    tick(5_000);
    assert.equal(pressStage(pub(t), now()), 1, 'a pause holds the hand still');
    t.room.resumeTimer();
    tick(PRESS.down - PRESS.reach);
    assert.equal(pressStage(pub(t), now()), 2);
    until(t.room, 'REST');
    assert.equal(pub(t).presser, null);
    t.room.destroy();
  }
  assert.equal(who.size, 4, 'it can be anybody');
});
test('whoever was going to press it leaves: then it is somebody else', () => {
  const t = make(4);
  t.room.startGame();
  const was = pub(t).presser;
  t.room.removePlayer(was);
  assert.equal(t.room.phase, 'PRESS');
  assert.ok(pub(t).presser !== was && t.ids.includes(pub(t).presser));
});

test('the rest shows your machine, then the clock starts', () => {
  const t = make(4);
  t.room.startGame();
  until(t.room, 'REST');
  assert.equal(t.room.phase, 'REST');
  assert.equal(new Set(pub(t).units.map((u) => u.by)).size, 4);
  until(t.room, 'REPAIR');
  assert.ok(Math.abs(left(t) - CLOCK.start) <= TICK);
});

test('one part through the whole line: any order, and then into the engine', () => {
  for (const order of [['hammer', 'oven'], ['oven', 'hammer']]) {
    const t = round(make(4));
    const n = give(t, who(t, order[0]));
    for (const kind of order) {
      const id = who(t, kind);
      if (part(t, n).at !== id) { act(t, part(t, n).at, 'flick', { n, to: kind }); assert.equal(part(t, n).fly.to, id); tick(FLY_MS + TICK); }
      part(t, n).since -= 3_000;
      act(t, id, 'work', { n, kind, held: OVEN.from + 300 });
      assert.ok(!part(t, n).todo.includes(kind));
    }
    act(t, part(t, n).at, 'flick', { n, to: 'engine' });
    tick(FLY_MS + TICK);
    act(t, who(t, 'engine'), 'slam', { n });
    assert.equal(pub(t).done, 1);
    assert.equal(part(t, n), undefined);
    assert.equal(pub(t).wants.length, 2, 'the engine wants the next one');
  }
});

test('the oven: too early does nothing, too long burns, and it is a cold lump again', () => {
  const t = round(make(4));
  const id = who(t, 'oven');
  const n = give(t, id, { done: ['hammer'] });
  act(t, id, 'work', { n, kind: 'oven', held: OVEN.from - 200 });
  assert.deepEqual(part(t, n).todo, ['oven']);
  act(t, id, 'work', { n, kind: 'oven', held: 60_000 });
  assert.deepEqual(part(t, n).todo, ['oven'], 'longer than they had it');
  const was = left(t);
  act(t, id, 'work', { n, kind: 'oven', held: OVEN.from + OVEN.green + 150 });
  assert.deepEqual(part(t, n).todo, ['hammer', 'oven']);
  assert.equal(was - left(t), COST.burnt);
  act(t, id, 'work', { n, kind: 'oven', held: OVEN.from + 10 });
  assert.deepEqual(part(t, n).todo, ['hammer']);
});

test('the wrong machine: it bounces back, and no time is lost', () => {
  const t = round(make(4));
  const [hammer, engine] = [who(t, 'hammer'), who(t, 'engine')];
  const n = give(t, hammer);
  const end = t.room.timer.endsAt;
  act(t, hammer, 'flick', { n, to: 'engine' });
  tick(FLY_MS + TICK);
  assert.deepEqual(t.did('notme').map(({ by, to }) => [by, to]), [[engine, hammer]]);
  tick(FLY_MS + TICK);
  assert.equal(part(t, n).at, hammer);
  assert.equal(t.room.timer.endsAt, end);
});

test('the engine takes what it wants, and nothing else', () => {
  const t = round(make(4));
  const id = who(t, 'engine');
  rd(t).wants = [['hammer'], ['oven']];
  const a = give(t, id, { recipe: ['hammer', 'oven'], done: ['hammer', 'oven'] });
  const b = give(t, id, { recipe: ['oven'], done: ['oven'] });
  act(t, id, 'slam', { n: a });
  assert.equal(pub(t).done, 0);
  assert.deepEqual(on(t, id).map((p) => p.n), [b, a], 'to the back of the line');
  act(t, id, 'slam', { n: b });
  assert.equal(pub(t).done, 1);
  assert.deepEqual(pub(t).wants.map(String), ['hammer', 'hammer,oven'], 'what is waiting comes next');
  act(t, id, 'slam', { n: give(t, id, { recipe: ['hammer'] }) });
  assert.equal(pub(t).done, 1, 'not finished');
});

test('two ovens: it goes to whoever has less waiting', () => {
  const t = round(make(8));
  const ovens = pub(t).units.filter((u) => u.kinds.includes('oven')).map((u) => u.by);
  assert.equal(ovens.length, 2);
  give(t, ovens[0]);
  const id = who(t, 'engine');
  const n = give(t, id);
  act(t, id, 'flick', { n, to: 'oven' });
  assert.equal(part(t, n).fly.to, ovens[1]);
});

test('too many on one phone: the oldest that waits falls, never a finished one', () => {
  const t = round(make(4));
  const [id, from] = [who(t, 'oven'), who(t, 'airlock')];
  const list = [give(t, id), give(t, id, { done: ['hammer', 'oven'] })];
  while (list.length < MOST_WAITING + 1) list.push(give(t, id));
  const was = left(t);
  act(t, from, 'flick', { n: give(t, from), to: 'oven' });
  tick(FLY_MS + TICK);
  assert.equal(part(t, list[2]), undefined);
  assert.equal(on(t, id).length, MOST_WAITING + 1);
  assert.ok(Math.abs(was - left(t) - COST.floor - FLY_MS - TICK) <= 20);
});

test('a bomb: to the front, anybody may pass it on, out of the airlock or boom', () => {
  const t = round(make(4));
  rd(t).bombAt = 0;
  tick(FLY_MS + 2 * TICK);
  const p = pub(t).parts.find((q) => q.bomb);
  assert.notEqual(p.at, who(t, 'airlock'), 'never where it can go out at once');
  rd(t).bombAt = Infinity;
  const other = t.ids.find((id) => id !== p.at && id !== who(t, 'airlock'));
  give(t, other);
  act(t, p.at, 'flick', { n: p.n, to: pub(t).units.find((u) => u.by === other).kinds[0] });
  tick(FLY_MS + TICK);
  assert.equal(on(t, other)[0].n, p.n);
  act(t, other, 'throw', { n: p.n });
  assert.ok(part(t, p.n), 'only the airlock throws things out');
  act(t, other, 'flick', { n: p.n, to: 'airlock' });
  tick(FLY_MS + TICK);
  act(t, who(t, 'airlock'), 'throw', { n: p.n });
  assert.equal(part(t, p.n), undefined);
  rd(t).bombAt = Infinity;

  give(t, other, { bomb: FUSE });
  const end = t.room.timer.endsAt;
  tick(FUSE + 300);
  assert.equal(t.did('boom').length, 1);
  assert.ok(Math.abs(end - t.room.timer.endsAt - COST.bomb) <= 20);
});

test('a good part out of the airlock is gone, and the line makes a new one', () => {
  const t = round(make(4));
  const id = who(t, 'airlock');
  for (const q of [who(t, 'oven'), who(t, 'engine'), who(t, 'hammer')]) give(t, q);
  act(t, id, 'throw', { n: give(t, id) });
  assert.equal(t.did('lost').length, 1);
  rd(t).lumpAt = 0;
  rd(t).quiet.set(id, now() - 2_000);
  tick(FLY_MS + 3 * TICK);
  assert.equal(on(t, id).length, 1);
});

test('halfway everybody gets another machine, and the parts stay', () => {
  for (let n = 3; n <= 10; n++) for (let seed = 1; seed <= 8; seed++) {
    const t = round(make(n, { seed }));
    const kindsOf = () => new Map(pub(t).units.map((u) => [u.by, u.kinds.join('+')]));
    const was = kindsOf();
    const stays = give(t, t.ids[0], { recipe: ['hammer'] });
    const engine = who(t, 'engine');
    for (let i = 0; i < needFor(n) / 2; i++) { assert.ok(!pub(t).swapped); const recipe = rd(t).wants[0]; act(t, engine, 'slam', { n: give(t, engine, { recipe, done: recipe }) }); }
    assert.ok(pub(t).swapped);
    for (const [id, kinds] of kindsOf()) assert.notEqual(kinds, was.get(id));
    assert.equal(part(t, stays).at, t.ids[0]);
    t.room.destroy();
  }
});

const ventNow = (t) => { rd(t).ventAt = now(); tick(TICK); assert.ok(rd(t).vent); return rd(t).vent.who; };
test('the vent: all of them for three seconds, by the shared clock', () => {
  const t = round(make(6));
  const list = ventNow(t);
  assert.equal(list.length, 3);
  const n = give(t, list[0]);
  act(t, list[0], 'flick', { n, to: 'airlock' });
  assert.equal(part(t, n).at, list[0], 'their machines stand still');
  const end = t.room.timer.endsAt;
  const still = (ms, ids = list) => { for (let i = 0; i < ms / 200; i++) { for (const id of ids) act(t, id, 'still', { at: now() }); tick(200); } };
  act(t, list[0], 'hold', { at: now() });
  act(t, list[1], 'hold', { at: now() });
  still(1_000, list.slice(0, 2));
  assert.equal(pub(t).vent.since, null, 'one is missing');
  act(t, list[2], 'hold', { at: now() - 300 }); // slow wifi: it was down 300 ms ago
  tick(TICK);
  assert.ok(now() - pub(t).vent.since >= 300);
  still(1_400);
  act(t, list[1], 'letGo', {});
  tick(TICK);
  assert.equal(pub(t).vent.since, null, 'let go: from the start');
  act(t, list[1], 'hold', { at: now() });
  still(VENT.hold + 200);
  assert.equal(rd(t).vent, null);
  assert.ok(Math.abs(t.room.timer.endsAt - end - VENT_BONUS) <= 20);
});

test('the vent: too late costs time, a phone that dropped does not', () => {
  const t = round(make(4));
  const list = ventNow(t);
  const end = t.room.timer.endsAt;
  tick(VENT.from + 2 * TICK);
  assert.equal(rd(t).vent, null);
  assert.ok(Math.abs(end - t.room.timer.endsAt - COST.vent) <= 20);
  assert.equal(list.length, 2);

  const [a, b] = ventNow(t);
  t.drop(b);
  act(t, a, 'hold', { at: now() });
  for (let i = 0; i < 17; i++) { act(t, a, 'still', {}); tick(200); }
  assert.equal(t.did('vented').length, 1, 'one is enough now');

  const both = ventNow(t);
  const before = t.room.timer.endsAt;
  for (const id of both) t.drop(id);
  tick(2 * TICK);
  assert.equal(rd(t).vent, null);
  assert.equal(t.room.timer.endsAt, before, 'nobody left to hold it');
});

test('dropped out: a blip changes nothing, then the machine and the parts move, and they come back', () => {
  const t = round(make(4));
  const id = who(t, 'oven');
  const list = [give(t, id), give(t, id), give(t, id, { bomb: FUSE })];
  t.drop(id);
  tick(AWAY - 300);
  assert.equal(who(t, 'oven'), id);
  tick(600);
  const heir = who(t, 'oven');
  assert.notEqual(heir, id);
  for (const n of list) assert.equal(part(t, n).at, heir);
  check(t);
  // A part that was on its way to them finds the way too.
  const n = give(t, heir);
  Object.assign(part(t, n), { at: null, fly: { from: null, to: id, at: now(), land: now() + FLY_MS, back: false } });
  tick(FLY_MS + TICK);
  assert.equal(part(t, n).at, heir);
  t.join(t.room.players.get(id).name);
  tick(TICK);
  assert.equal(who(t, 'oven'), id);
});

test('down to one: they have every machine, and can still finish', () => {
  const t = round(make(3));
  const [me, ...others] = t.ids;
  for (const id of others) t.drop(id);
  tick(AWAY + TICK);
  assert.ok(pub(t).units.every((u) => u.by === me));
  const recipe = rd(t).wants[0];
  const n = give(t, me, { recipe });
  for (const kind of recipe) act(t, me, 'work', { n, kind, held: OVEN.from + 100 });
  act(t, me, 'slam', { n });
  assert.equal(pub(t).done, 1);
});

test('removed by the host: with two it goes on, with one it is over', () => {
  const t = round(make(3));
  t.room.removePlayer(t.ids[1]);
  assert.equal(t.room.phase, 'REPAIR');
  tick(TICK);
  check(t);
  t.room.removePlayer(t.ids[2]);
  assert.equal(t.room.phase, 'GAME_END');
});

test('somebody new waits, and the round goes on without them', () => {
  const t = round(make(3));
  const id = t.join('Late');
  tick(1_000);
  assert.ok(!pub(t).units.some((u) => u.by === id));
  assert.equal(t.room.privateSnapshot(id).working, false);
});

test('pause: nothing moves, and everything has the time it had left', () => {
  const t = round(make(4));
  const id = who(t, 'hammer');
  const bomb = give(t, id, { bomb: 5_000 });
  const n = give(t, id);
  act(t, id, 'flick', { n, to: 'oven' });
  tick(TICK);
  const [clock, fuse, air] = [left(t), part(t, bomb).bomb - now(), part(t, n).fly.land - now()];
  t.room.pauseTimer();
  tick(20_000);
  act(t, id, 'flick', { n: bomb, to: 'airlock' });
  assert.equal(part(t, bomb).at, id);
  t.room.resumeTimer();
  assert.deepEqual([left(t), part(t, bomb).bomb - now(), part(t, n).fly.land - now()], [clock, fuse, air]);
  tick(FLY_MS);
  assert.ok(part(t, n).at);
});

test('no time left: boom. The host skips: it counts. The host ends it: nothing does', () => {
  const t = round(make(3));
  tick(CLOCK.start);
  assert.deepEqual([t.room.phase, pub(t).outcome, ufoMode.crew(t.room)], ['OVER', 'boom', 0]);
  until(t.room, 'GAME_END');
  assert.equal(pub(t).tally.fixed, 0);

  const a = round(make(3));
  tick(5_000);
  a.room.hostSkip();
  assert.deepEqual([a.room.phase, pub(a).outcome], ['OVER', 'fixed']);
  assert.ok(pub(a).left > 60_000, 'what is left carries over');

  const b = round(make(3));
  b.room.endGame();
  assert.equal(pub(b).outcome, null);
  assert.equal(ufoMode.crew(b.room), null);
});

test('nonsense from phones does nothing', () => {
  const t = round(make(4));
  const id = who(t, 'hammer');
  const n = give(t, id);
  const was = JSON.stringify(pub(t).parts);
  for (const what of ['flick', 'pick', 'work', 'slam', 'throw', 'hold', 'still', 'letGo']) for (const payload of [{}, { n: 999 }, { n, to: 'constructor', kind: 'oven', held: NaN }, { n: 'x', to: null, kind: null, at: 'soon' }]) if (!(what === 'pick' && payload.n === n) && !(what === 'slam' && payload.n === n)) assert.ok(!act(t, id, what, payload).error);
  assert.equal(JSON.stringify(pub(t).parts), was);
  assert.equal(pub(t).done, 0);
});

// ---------- whole rounds ----------
const bots = (t, skill = {}) => { Object.assign(botSkill, { t: 1.2, slip: 0.08, burn: 0.08 }, skill); for (const id of t.ids) Object.assign(t.room.players.get(id), { bot: true, socketId: null }); };
for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  test(`full rounds with ${n}: they get it fixed, and nobody waits long for work`, () => {
    const waits = [];
    let fixed = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const t = make(n, { seed });
      bots(t);
      t.room.startGame();
      until(t.room, 'REPAIR');
      const log = rd(t).log;
      while (t.room.phase === 'REPAIR') { tick(TICK); if (t.room.phase === 'REPAIR') check(t); }
      waits.push(log.wait);
      fixed += pub(t).outcome === 'fixed';
      until(t.room, 'GAME_END');
      t.room.destroy();
    }
    assert.ok(fixed >= 6, `${fixed} of 8 fixed`);
    const avg = waits.reduce((a, b) => a + b, 0) / waits.length;
    assert.ok(avg < 6_000, `longest wait ${avg} ms on average`);
  });
}

test('nobody does anything: boom, and nothing breaks', () => {
  for (const n of [3, 6, 10]) {
    const t = make(n);
    t.room.startGame();
    until(t.room, 'REPAIR');
    while (t.room.phase === 'REPAIR') { tick(TICK); if (t.room.phase === 'REPAIR') check(t); }
    assert.equal(pub(t).outcome, 'boom');
    t.room.destroy();
  }
});

test('phones dropping in and out, with pauses: every part can always be finished', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const n = 3 + (seed % 8);
    const t = make(n, { seed });
    bots(t);
    t.room.startGame();
    until(t.room, 'REPAIR');
    const { rng } = t.room;
    for (let i = 0; t.room.phase === 'REPAIR' && i < 6_000; i++) {
      tick(TICK);
      if (t.room.phase !== 'REPAIR') break;
      check(t);
      const p = t.room.players.get(rng.pick(t.ids));
      if (rng.next() < 0.03) Object.assign(p, p.connected ? { connected: false, goneAt: now() } : { connected: true, goneAt: null });
      if (i % 170 === 169) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
      // The clock isn't what this is about.
      if (left(t) < 40_000) t.room.startTimer(75_000, { raw: true });
    }
    assert.equal(t.room.phase, 'OVER', `seed ${seed}: stuck`);
    assert.equal(pub(t).outcome, 'fixed');
    assert.equal(pub(t).tally.fixed, needFor(n));
    t.room.destroy();
  }
});

// Ugga Ugga mode tests (docs/SPEC-ugga-ugga.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { modes } from '../server/modes/index.js';
import { FAMILIES, drawWords, oddPart } from '../server/modes/ugga-words.js';
import { makeRng } from '../server/engine/rng.js';
import {
  uggaUggaMode, paceOf, jobsFor, harm, DIFFICULTY, NEAR, START, AFTER_GRAB, GRACE, LATE, OFF_MS, AWAY, HOLD_MS, TICK, BOOK, CREATURE_MORE, EAT_MS, ROCK_GRACE,
} from '../server/modes/ugga-ugga.js';

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });
const tick = (ms) => { for (let left = ms; left > 0; left -= 20) mock.timers.tick(Math.min(20, left)); };
const now = () => Date.now();
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

function make(n = 4, { difficulty = 'chase', seed = 7, onSend = null } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => { const m = { to, event, payload: structuredClone(payload), at: now() }; sent.push(m); onSend?.(m); };
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: { 'ugga-ugga': uggaUggaMode }, roomCode: 'CAVE', seed });
  room.dev = true;
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit(e, p) { send(this.data.playerId, e, p); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name });
    assert.ok(!res.error, res.error?.message);
    return res.player.id;
  };
  const ids = NAMES.slice(0, n).map(join);
  room.pickMode('ugga-ugga');
  room.applySettings({ difficulty });
  return { room, ids, join, of: (e) => sent.filter((m) => m.event === e).map((m) => m.payload), drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const until = (room, phase) => { for (let i = 0; i < 5_000 && room.phase !== phase; i++) tick(TICK); assert.equal(room.phase, phase); };
const act = (t, id, what, payload) => t.room.act(id, `player:${what}`, payload);
const priv = (t, id) => t.room.privateSnapshot(id);
const pub = (t) => t.room.publicSnapshot();
const near = (t) => t.room.gameData.near;
const wordsOn = (t, id) => priv(t, id).words.map((w) => w.word);
const boss = (t) => pub(t).boss;
const rolesOf = (t, id) => priv(t, id).roles.map((r) => r.role);
const throwOf = (t, id, what) => t.room.gameData.throws.set(id, { what, used: false });

// In a leg with nothing coming: tests send their own dangers and boulders.
function leg(t, round = 1) {
  const { room } = t;
  if (room.phase === 'LOBBY') room.startGame();
  if (round > 1) { room.round = round - 1; room.setPhase('REST'); }
  until(room, 'LEG');
  room.roundData.slots.forEach((s) => { s.next = null; });
  room.roundData.boulders = [];
  return t;
}
// More about a danger that isn't a plain one: { kind: 'creature', reader, pic, word } or
// { kind: 'growl', side }.
function danger(t, caller, by, i = 0, more = {}) {
  const { room } = t;
  const time = DIFFICULTY[room.settings.difficulty].time[room.round - 1];
  const d = { n: ++room.gameData.seq, slot: {}, caller, by, kind: 'plain', reader: null, side: null, word: more.kind === 'growl' ? null : wordsOn(t, by)[i], pic: 'log', at: now(), end: now() + time, bot: null, ...more };
  room.roundData.dangers.push(d);
  // Its place stays empty, so nothing new starts.
  Object.defineProperty(d.slot, 'next', { get: () => null, set() {} });
  return d;
}
function boulder(t, need) {
  t.room.roundData.boulders = [0];
  tick(TICK);
  assert.ok(pub(t).boulder);
  if (need) t.room.roundData.boulder.need = need;
}
const grab = (t) => { t.room.gameData.near = 100; tick(TICK); return t.of('ugga:grabbed').at(-1).who; };
// A creature, a growl: whoever has to read or shine, with the first caller that fits.
function creature(t) {
  const reader = pub(t).shamans[0];
  const entry = priv(t, reader).book.find((b) => !wordsOn(t, reader).includes(b.word) && t.ids.some((id) => wordsOn(t, id).includes(b.word)));
  const by = t.ids.find((id) => wordsOn(t, id).includes(entry.word));
  const caller = t.ids.find((id) => id !== by && id !== reader);
  return danger(t, caller, by, 0, { kind: 'creature', reader, pic: entry.creature, word: entry.word });
}
function growl(t, side = 'left') {
  const by = t.ids.find((id) => priv(t, id).torch.some((s) => s.side === side));
  return danger(t, t.ids.find((id) => !pub(t).torches.includes(id)), by, 0, { kind: 'growl', side, pic: null });
}
// Three different people for a creature, two for the rest, and each of them can do it.
function checkDangers(t) {
  const { mouth } = t.room.gameData;
  for (const d of t.room.roundData.dangers) {
    const who = [d.caller, d.by, ...(d.kind === 'creature' ? [d.reader] : [])];
    assert.equal(new Set(who).size, who.length, `${d.kind}: ${who}`);
    assert.ok(!mouth.includes(d.by) && !mouth.includes(d.reader));
    if (d.kind === 'growl') assert.ok(!pub(t).torches.includes(d.caller));
    if (t.room.timer.paused) continue;
    if (d.kind === 'growl') assert.ok(priv(t, d.by).torch.some((s) => s.side === d.side));
    else assert.ok(wordsOn(t, d.by).includes(d.word));
    if (d.kind === 'creature') assert.ok(priv(t, d.reader).book.some((b) => b.creature === d.pic && b.word === d.word));
  }
}
// Every word on one free phone at most, nobody with more than 4.
function checkWords(t) {
  const all = t.ids.flatMap((id) => wordsOn(t, id));
  assert.equal(new Set(all).size, all.length, 'a word on two phones');
  for (const id of t.ids) assert.ok(wordsOn(t, id).length <= 4);
  return all;
}

test('the word list keeps its own rules', () => {
  const all = FAMILIES.flat();
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.length >= 75 && all.length <= 100);
  for (const w of all) assert.match(w, /^[A-Z]{4,9}$/);
  assert.ok(FAMILIES.length >= 29 && FAMILIES.every((f) => f.length >= 2) && FAMILIES.filter((f) => f.length > 2).length >= 15);
  const familyOf = (w) => FAMILIES.findIndex((f) => f.includes(w));
  for (let seed = 1; seed <= 100; seed++) for (const n of [11, 15, 17, 23, 29]) {
    const rng = makeRng(seed);
    const before = [];
    for (const alike of [false, false, true]) {
      const words = drawWords(rng, n, { alike, before });
      assert.equal(new Set(words).size, n);
      const families = new Set(words.map(familyOf)).size;
      if (alike) assert.ok(families <= n / 1.9, `${families} families in ${n} words`);
      else assert.equal(families, n);
      if (before.length) assert.ok(!words.some((w) => before.at(-1).includes(w)), 'nothing from the leg before');
      before.push(words);
    }
  }
});

test('it is in the pack: any room can pick it, and Full is every game', () => {
  const room = new Room({ io: { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) }, modes, roomCode: 'TEST', seed: 1 });
  for (let i = 0; i < 4; i++) room.newSeat(`P${i}`);
  room.openTotal();
  assert.equal(pub({ room }).tour.setup.sizes.full, Object.keys(modes).length);
  room.toPicker();
  assert.ok(!room.pickMode('ugga-ugga').error);
});
test('a game that isn’t finished (devOnly): only a dev room can pick it, also in Total Panic', () => {
  const room = new Room({ io: { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) }, modes: { ...modes, 'ugga-ugga': { ...uggaUggaMode, devOnly: true } }, roomCode: 'TEST', seed: 1 });
  assert.ok(room.pickMode('ugga-ugga').error);
  for (let i = 0; i < 4; i++) room.newSeat(`P${i}`);
  room.openTotal();
  room.setTotal({ length: 'full', how: 'pick', toggle: 'ugga-ugga' });
  assert.deepEqual(room.total.picked, []);
  assert.equal(pub({ room }).tour.setup.sizes.full, Object.values(modes).filter((m) => !m.devOnly).length - 1);
  room.dev = true;
  room.setTotal({ toggle: 'ugga-ugga' });
  assert.deepEqual(room.total.picked, ['ugga-ugga']);
  room.toPicker();
  assert.ok(!room.pickMode('ugga-ugga').error);
});

test('the deal: jobs and words by size, and nobody gets the same job twice', () => {
  for (let n = 3; n <= 10; n++) {
    const t = make(n, { seed: n });
    t.room.startGame();
    const had = [];
    for (let round = 1; round <= 3; round++) {
      leg(t, round);
      const { words } = paceOf(n);
      const jobs = jobsFor(n).filter((job) => round > 1 || job !== 'torch').sort();
      assert.deepEqual(t.ids.flatMap((id) => rolesOf(t, id)).filter((r) => r !== 'hunter').sort(), jobs);
      const view = pub(t);
      assert.deepEqual([...view.shamans, ...view.torches, view.boss].length, jobs.length);
      const book = [];
      const torch = [];
      for (const id of t.ids) {
        const p = priv(t, id);
        assert.equal(p.roles.length, 1);
        assert.equal(p.words.length, words + (p.roles[0].role === 'hunter' ? 1 : 0));
        for (const b of p.book) assert.ok(!wordsOn(t, id).includes(b.word), 'the Shaman has to ask somebody else');
        if (p.roles[0].role !== 'hunter') had.push(`${id} ${p.roles[0].role}`);
        book.push(...p.book);
        torch.push(...p.torch.map((s) => s.side));
      }
      assert.equal(new Set(book.map((b) => b.creature)).size, BOOK[round - 1]);
      assert.equal(new Set(book.map((b) => b.word)).size, BOOK[round - 1]);
      assert.ok(book.every((b) => checkWords(t).includes(b.word)));
      assert.deepEqual(torch.sort(), round === 1 ? [] : ['left', 'right']);
    }
    assert.equal(new Set(had).size, had.length, had.join(', '));
    t.room.destroy();
  }
});

test('a hit: the right word on the right phone, a bit of air', () => {
  const t = leg(make(4));
  const [a, b, c] = t.ids;
  const d = danger(t, a, b);
  assert.deepEqual(priv(t, a).cards.map((x) => x.word), [d.word]);
  assert.deepEqual([priv(t, b).cards, priv(t, c).cards], [[], []]);
  act(t, c, 'word', { word: d.word }); // not theirs
  act(t, a, 'word', { word: d.word }); // the caller can't
  assert.equal(near(t), START);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + NEAR.hit);
  assert.deepEqual(pub(t).dangers, []);
  assert.equal(t.of('ugga:hit')[0].by, b);
  act(t, b, 'word', { word: d.word }); // a double tap
  assert.equal(near(t), START + NEAR.hit);
});

test('a miss, a wrong word, and just too late', () => {
  const t = leg(make(4));
  const [a, b] = t.ids;
  const d = danger(t, a, b);
  tick(d.end + GRACE + TICK - now());
  assert.equal(near(t), START + harm(t.room, 'miss'));
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + harm(t.room, 'miss'), 'just too late is no crime');
  tick(LATE + TICK);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + harm(t.room, 'miss') + harm(t.room, 'wrong'));
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + harm(t.room, 'miss') + harm(t.room, 'wrong'), 'the button is off');
  assert.ok(priv(t, b).words.find((w) => w.word === d.word).off > now());
  tick(OFF_MS + TICK);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + harm(t.room, 'miss') + 2 * harm(t.room, 'wrong'));
});

test('the boulder: exactly the right hands, for two seconds, and the clock waits', () => {
  const t = leg(make(6));
  const others = t.ids.filter((id) => id !== boss(t));
  const had = Object.fromEntries(t.ids.map((id) => [id, wordsOn(t, id)]));
  const eaten = grab(t);
  boulder(t, 2);
  assert.equal(priv(t, boss(t)).need, 2);
  const can = others.filter((id) => id !== eaten && id !== boss(t));
  const hold = (ids, ms) => { for (let i = 0; i < ms; i += 200) { for (const id of ids) act(t, id, 'still'); tick(200); } };
  act(t, eaten, 'hold');
  assert.deepEqual(pub(t).boulder.hands, [], 'nobody pushes from the mouth');
  const before = near(t);
  hold(can.slice(0, 1), 4_000);
  assert.ok(near(t) > before + 4, 'it keeps coming');
  hold(can.slice(0, 3), 4_000);
  assert.ok(pub(t).boulder, 'too many');
  act(t, can[2], 'letGo');
  const { left } = pub(t).boulder;
  hold(can.slice(0, 2), HOLD_MS + 200);
  assert.equal(pub(t).boulder, null);
  assert.equal(t.of('ugga:boulder').at(-1).why, 'rolled');
  assert.deepEqual(t.of('ugga:boulder').at(-1).freed, [eaten]);
  assert.deepEqual(pub(t).mouth, []);
  assert.ok(t.room.timer.endsAt - now() > left - 500, 'no running was lost');
  assert.deepEqual(wordsOn(t, eaten), had[eaten]);
});

test('a silent finger lets go, and a Boss who pushes doesn’t see the number', () => {
  const t = leg(make(5));
  boulder(t, 3);
  const id = boss(t);
  act(t, id, 'hold');
  assert.equal(priv(t, id).need, undefined);
  assert.deepEqual(pub(t).boulder.hands, [id]);
  tick(1_300);
  assert.deepEqual(pub(t).boulder.hands, []);
  assert.equal(priv(t, id).need, 3);
});

test('the number of hands goes down when somebody is gone, and it is always possible', () => {
  const t = leg(make(5));
  boulder(t, 4);
  t.drop(t.ids.find((id) => id !== boss(t)));
  tick(AWAY - TICK);
  assert.equal(priv(t, boss(t)).need, 4);
  tick(3 * TICK);
  assert.equal(priv(t, boss(t)).need, 3);
});

test('caught at a boulder: somebody is grabbed, the path is open, nobody is freed', () => {
  const t = leg(make(8));
  const first = grab(t);
  boulder(t);
  const second = grab(t);
  assert.notEqual(first, second);
  assert.deepEqual(pub(t).mouth, [first, second]);
  assert.equal(pub(t).boulder, null);
  assert.equal(t.of('ugga:boulder').at(-1).why, 'stamped');
  assert.equal(near(t), AFTER_GRAB);
  t.room.gameData.near = 100;
  tick(TICK);
  assert.equal(t.room.phase, 'HOME', 'its mouth was full');
  assert.deepEqual([pub(t).outcome, pub(t).stars, pub(t).missing.length], ['extinct', 0, 8]);
});

test('grabbed: words go to others at once, dangers get their time back, and all comes back', () => {
  for (let n = 3; n <= 10; n++) for (let seed = 1; seed <= 5; seed++) {
    const t = leg(make(n, { seed }));
    const before = Object.fromEntries(t.ids.map((id) => [id, wordsOn(t, id)]));
    const wasBoss = boss(t);
    // Every phone has a danger to hit, so whoever is grabbed has one too.
    const all = t.ids.map((id, i) => danger(t, t.ids[(i + 1) % n], id));
    tick(2_000);
    const eaten = grab(t);
    assert.deepEqual([wordsOn(t, eaten), priv(t, eaten).roles, priv(t, eaten).eaten], [[], [], true]);
    assert.equal(priv(t, eaten).cards.length, 1, 'still yelling');
    const held = checkWords(t);
    const d = all[t.ids.indexOf(eaten)];
    const taker = t.ids.find((id) => wordsOn(t, id).includes(d.word));
    if (t.room.roundData.dangers.includes(d)) {
      assert.ok(held.includes(d.word));
      assert.notEqual(taker, d.caller, 'never the caller’s own phone');
      assert.ok(d.end - now() > DIFFICULTY.chase.time[0] - 2 * TICK);
      assert.ok(priv(t, taker).words.find((w) => w.word === d.word).lent);
    } else assert.equal(t.of('ugga:missed').length, 0, 'gone without harm');
    if (eaten === wasBoss) assert.ok(boss(t) && boss(t) !== eaten);
    t.room.gameData.mouth = [];
    t.room.roundData.dangers = [];
    tick(TICK);
    assert.deepEqual(Object.fromEntries(t.ids.map((id) => [id, wordsOn(t, id)])), before);
    assert.equal(boss(t), wasBoss);
    t.room.destroy();
  }
});

test('freed while yelling your own word: it stays away until that danger is over', () => {
  const t = leg(make(5));
  const eaten = grab(t);
  const own = t.room.roundData.words.find((w) => w.owner === eaten && w.by);
  const d = danger(t, eaten, own.by, wordsOn(t, own.by).indexOf(own.word));
  t.room.gameData.mouth = [];
  tick(TICK);
  assert.ok(!wordsOn(t, eaten).includes(d.word));
  act(t, d.by, 'word', { word: d.word });
  tick(TICK);
  assert.ok(wordsOn(t, eaten).includes(d.word));
});

test('dropped out: a blip changes nothing, after 3 seconds the words move, and they come back', () => {
  const t = leg(make(5));
  const [a, b, c] = t.ids;
  const words = wordsOn(t, b);
  const d = danger(t, a, b);
  const e = danger(t, b, c); // their own yell goes with them
  t.drop(b);
  tick(AWAY - 2 * TICK);
  assert.equal(d.by, b);
  tick(4 * TICK);
  assert.notEqual(d.by, b);
  assert.ok(d.end - now() > DIFFICULTY.chase.time[0] - 5 * TICK);
  assert.ok(!t.room.roundData.dangers.includes(e));
  assert.ok(words.every((w) => t.ids.some((id) => id !== b && wordsOn(t, id).includes(w))));
  assert.equal(near(t), START, 'no harm');
  assert.equal(t.join('Ana'), b);
  tick(TICK);
  assert.deepEqual(wordsOn(t, b), words);
});

test('the T. rex never takes somebody who is away, and prefers a new face', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const t = leg(make(5, { seed }));
    t.drop(t.ids[0]);
    const first = grab(t);
    assert.notEqual(first, t.ids[0]);
    t.room.gameData.mouth = [];
    assert.ok(![first, t.ids[0]].includes(grab(t)));
    t.room.destroy();
  }
});

test('too few left to run: it lets somebody go, and two can still play', () => {
  const t = leg(make(5));
  const first = grab(t);
  const second = grab(t);
  const free = t.ids.filter((id) => ![first, second].includes(id));
  t.drop(free[0]);
  t.drop(free[1]);
  tick(AWAY + 2 * TICK);
  assert.deepEqual(pub(t).mouth, [second], 'the first one in is the first one out');
  t.drop(first);
  tick(AWAY + 2 * TICK); // free[2] runs, the other one yells from the mouth
  assert.deepEqual(pub(t).mouth, [second]);
  t.room.roundData.boulders = [0];
  tick(3 * TICK);
  assert.equal(pub(t).boulder, null, 'no boulder for one');
  t.room.roundData.slots[0].next = now();
  tick(2 * TICK);
  assert.equal(priv(t, second).cards.length, 1);
});

test('a boulder rolls away when only one is left to push', () => {
  const t = leg(make(3));
  boulder(t);
  t.drop(t.ids[0]);
  t.drop(t.ids[1]);
  tick(AWAY + 2 * TICK);
  assert.equal(pub(t).boulder, null);
  assert.equal(t.of('ugga:boulder').at(-1).why, 'gone');
});

test('three legs, the headcount and the stars', () => {
  for (const [n, eaten, stars] of [[5, 0, 3], [5, 1, 2], [5, 2, 1], [10, 3, 1]]) {
    const t = make(n);
    t.room.startGame();
    for (let i = 1; i <= 3; i++) {
      leg(t);
      assert.equal(t.room.round, i);
      if (i === 2) assert.equal(near(t), 0, 'the rest is worth 20');
      if (i === 3) for (let k = 0; k < eaten; k++) grab(t);
      until(t.room, i < 3 ? 'REST' : 'HOME');
    }
    assert.deepEqual([t.room.phase, pub(t).outcome, pub(t).stars, pub(t).home.length, pub(t).missing.length], ['HOME', 'home', stars, n - eaten, eaten]);
    until(t.room, 'GAME_END');
    assert.equal(pub(t).home.length, n - eaten);
    t.room.destroy();
  }
});

test('away at the end doesn’t count, and the host’s early end has no stars', () => {
  let t = leg(make(4), 3);
  t.drop(t.ids[0]);
  tick(AWAY + TICK);
  t.room.hostSkip();
  assert.deepEqual([pub(t).stars, pub(t).home.length, pub(t).missing.length], [3, 3, 0]);
  t = leg(make(4));
  t.room.endGame();
  assert.deepEqual([pub(t).outcome, pub(t).stars, pub(t).home], [null, 0, []]);
});

test('in the mouth through a rest: they stay, and get a job once they’re out', () => {
  const t = leg(make(6));
  const eaten = grab(t);
  leg(t, 2);
  assert.deepEqual(pub(t).mouth, [eaten]);
  assert.notEqual(boss(t), eaten);
  assert.deepEqual(wordsOn(t, eaten), []);
  t.room.gameData.mouth = [];
  tick(TICK);
  assert.ok(wordsOn(t, eaten).length >= 2);
});

test('pause: nothing can be read, nothing moves, and all times carry over', () => {
  const t = leg(make(5));
  const [a, b] = t.ids;
  const d = danger(t, a, b);
  boulder(t, 2);
  tick(1_000);
  const [was, left] = [near(t), d.end - now()];
  t.room.pauseTimer();
  for (const id of t.ids) { const p = priv(t, id); assert.deepEqual([p.words, p.cards, p.book, p.torch, p.throw, p.open, p.need], [[], [], [], [], null, null, undefined]); }
  act(t, b, 'word', { word: d.word });
  act(t, b, 'hold');
  tick(60_000);
  assert.equal(near(t), was);
  assert.deepEqual(pub(t).boulder.hands, []);
  t.room.resumeTimer();
  assert.equal(d.end - now(), left);
  assert.equal(priv(t, a).cards[0].n, d.n);
});

test('latecomers wait for the next leg; with one left it is over', () => {
  const t = leg(make(3));
  const late = t.join('Lee');
  assert.deepEqual([priv(t, late).running, priv(t, late).roles, priv(t, late).throw], [false, [], null]);
  leg(t, 2);
  assert.ok(priv(t, late).running && wordsOn(t, late).length >= 3 && priv(t, late).throw);
  for (const id of [late, t.ids[0], t.ids[1]]) t.room.removePlayer(id);
  assert.equal(t.room.phase, 'GAME_END');
});

test('nonsense from phones does nothing', () => {
  const t = leg(make(4));
  for (const id of t.ids) for (const what of ['word', 'torch', 'rock', 'hold', 'still', 'letGo']) for (const payload of [{}, { word: null, to: null }, { word: {}, to: {} }, { word: '__proto__', to: '__proto__' }]) act(t, id, what, payload);
  assert.equal(near(t), START);
});

test('a creature: a picture for the caller, the word in the book, and three people', () => {
  for (let n = 3; n <= 10; n++) {
    const t = leg(make(n, { seed: n }));
    const d = creature(t);
    const [card] = priv(t, d.caller).cards;
    assert.deepEqual([card.kind, card.pic, card.word], ['creature', d.pic, undefined]);
    for (const id of t.ids) assert.equal(priv(t, id).book.some((b) => b.word === d.word), id === d.reader);
    act(t, d.by, 'word', { word: d.word });
    assert.equal(near(t), START + NEAR.hit);
    // Whoever has to read it is grabbed: somebody else has the book, or it's gone.
    const e = creature(t);
    t.room.gameData.mouth = [e.reader];
    tick(TICK);
    checkDangers(t);
    if (n === 3) assert.deepEqual(pub(t).dangers, [], 'two free people and the caller is one of them');
    else assert.ok(t.room.roundData.dangers.includes(e) && e.reader !== pub(t).mouth[0]);
    assert.ok(t.room.roundData.jobs.every((j) => j.by));
    assert.equal(t.of('ugga:missed').length, 0);
    t.room.destroy();
  }
});

test('creatures get three seconds more, and need three people', () => {
  const t = leg(make(4));
  const { slots } = t.room.roundData;
  const seen = new Map();
  for (let i = 0; i < 400 && t.room.phase === 'LEG'; i++) {
    if (!t.room.roundData.dangers.length) slots[0].next = now();
    tick(TICK);
    for (const d of t.room.roundData.dangers) { seen.set(d.n, d); act(t, d.by, 'word', { word: d.word }); }
  }
  const kinds = [...seen.values()];
  for (const d of kinds) assert.equal(d.end - d.at, DIFFICULTY.chase.time[0] + (d.kind === 'creature' ? CREATURE_MORE : 0));
  const share = kinds.filter((d) => d.kind === 'creature').length / kinds.length;
  assert.ok(share > 0.1 && share < 0.35, `${share}`);
  assert.ok(!kinds.some((d) => d.kind === 'growl'), 'nothing growls by day');
  // Two left: no creatures at all.
  t.drop(t.ids[0]);
  t.drop(t.ids[1]);
  leg(t, 3);
  for (let i = 0; i < 300 && t.room.phase === 'LEG'; i++) {
    if (!t.room.roundData.dangers.length) t.room.roundData.slots[0].next = now();
    tick(TICK);
    for (const d of [...t.room.roundData.dangers]) { assert.notEqual(d.kind, 'creature'); act(t, d.by, d.word ? 'word' : 'torch', { word: d.word, to: d.side }); }
  }
});

test('a growl: only the right side of the torch, and the wrong one counts', () => {
  for (const n of [3, 5, 8, 10]) {
    const t = leg(make(n), 2);
    const { torches } = pub(t);
    assert.equal(torches.length, n >= 7 ? 2 : 1);
    if (torches.length === 2) for (const id of torches) assert.equal(priv(t, id).torch.length, 1);
    const d = growl(t);
    assert.equal(priv(t, d.caller).cards[0].side, 'left');
    assert.deepEqual(pub(t).dangers.map((x) => [x.growl, 'side' in x]), [[true, false]]);
    act(t, d.caller, 'torch', { to: 'left' }); // no torch
    const from = near(t);
    const right = torches.find((id) => priv(t, id).torch.some((s) => s.side === 'right'));
    act(t, right, 'torch', { to: 'right' });
    assert.equal(near(t), from + harm(t.room, 'wrong'));
    act(t, right, 'torch', { to: 'right' });
    assert.equal(near(t), from + harm(t.room, 'wrong'), 'off for a second');
    act(t, d.by, 'torch', { to: 'left' });
    assert.deepEqual(pub(t).dangers, []);
    assert.equal(t.of('ugga:hit').at(-1).kind, 'growl');
    // The torch goes to somebody else, but never to whoever it growls at.
    const e = growl(t, 'right');
    t.room.gameData.mouth = [e.by];
    tick(TICK);
    checkDangers(t);
    assert.deepEqual(t.ids.flatMap((id) => priv(t, id).torch.map((s) => s.side)).sort(), ['left', 'right']);
    t.room.destroy();
  }
});

test('one throw each: both kinds, about half of each, and it lasts all game', () => {
  for (let n = 3; n <= 10; n++) for (let seed = 1; seed <= 5; seed++) {
    const t = make(n, { seed });
    t.room.startGame();
    const dealt = () => t.ids.map((id) => priv(t, id).throw);
    const first = dealt();
    const rocks = first.filter((w) => w === 'rock').length;
    assert.ok(rocks >= 1 && Math.abs(2 * rocks - n) <= 1 && first.every((w) => ['rock', 'meat'].includes(w)));
    leg(t, 2);
    assert.deepEqual(dealt(), first);
    t.room.destroy();
  }
});

test('a rock: only while the mouth is open, only those inside see that, longest in is out first', () => {
  const t = leg(make(8));
  const [a, b, c, d] = t.ids;
  for (const id of t.ids) throwOf(t, id, 'rock');
  act(t, a, 'rock');
  assert.equal(priv(t, a).throw, 'rock', 'nobody to free: they keep it');
  const first = grab(t);
  const second = grab(t);
  const free = t.ids.filter((id) => ![first, second].includes(id));
  const opened = () => { for (let i = 0; i < 80 && !priv(t, first).open; i++) tick(TICK); assert.ok(priv(t, first).open); return priv(t, first).open; };
  if (priv(t, first).open) tick(DIFFICULTY.chase.open + TICK);
  act(t, free[0], 'rock'); // too early
  assert.deepEqual(t.of('ugga:rock').at(-1), { by: free[0], freed: null });
  assert.equal(priv(t, free[0]).throw, null);
  const { at, end } = opened();
  assert.equal(end - at, DIFFICULTY.chase.open);
  assert.ok(priv(t, second).open);
  for (const id of free) assert.equal(priv(t, id).open, null);
  act(t, second, 'rock'); // not from in there
  act(t, free[0], 'rock'); // theirs is gone
  assert.deepEqual(pub(t).mouth, [first, second]);
  act(t, free[1], 'rock');
  assert.deepEqual([pub(t).mouth, t.of('ugga:rock').at(-1)], [[second], { by: free[1], freed: first }]);
  assert.ok(wordsOn(t, first).length && priv(t, first).throw === 'rock', 'back to work, with their own rock');
  // Just after it closed still counts, a bit later doesn't.
  const next = t.room.roundData.jaw;
  tick(next.end + ROCK_GRACE - 50 - now());
  assert.equal(priv(t, second).open, null);
  act(t, free[2], 'rock');
  assert.deepEqual(pub(t).mouth, []);
  t.room.gameData.mouth = [d];
  tick(TICK);
  for (let i = 0; i < 80 && !priv(t, d).open; i++) tick(TICK);
  tick(DIFFICULTY.chase.open + ROCK_GRACE + TICK);
  act(t, free.find((id) => id !== d && priv(t, id).throw), 'rock');
  assert.deepEqual(pub(t).mouth, [d]);
  assert.ok([b, c]);
});

test('the mouth: open again every four to six seconds, also after a pause', () => {
  const t = leg(make(5, { difficulty: 'stroll' }));
  const eaten = grab(t);
  const opened = [];
  let was = null;
  for (let i = 0; i < 300; i++) {
    tick(TICK);
    const { open } = priv(t, eaten);
    if (open && open.at !== was) { opened.push(open.at); was = open.at; }
  }
  assert.ok(opened.length >= 4);
  for (let i = 1; i < opened.length; i++) assert.ok(opened[i] - opened[i - 1] >= 4_000 && opened[i] - opened[i - 1] <= 6_000 + TICK);
  while (!priv(t, eaten).open) tick(TICK);
  const left = priv(t, eaten).open.end - now();
  t.room.pauseTimer();
  throwOf(t, t.ids.find((id) => id !== eaten), 'rock');
  for (const id of t.ids) act(t, id, 'rock');
  assert.deepEqual(pub(t).mouth, [eaten]);
  tick(30_000);
  t.room.resumeTimer();
  assert.equal(priv(t, eaten).open.end - now(), left);
});

test('meat: five seconds in which it comes no closer and nothing new starts', () => {
  const t = leg(make(6));
  const [a, b, c, d] = t.ids;
  for (const id of t.ids) throwOf(t, id, 'meat');
  danger(t, a, b);
  boulder(t);
  tick(DIFFICULTY.chase.time[0] - 1_000);
  const from = near(t);
  t.room.roundData.slots[0].next = now();
  act(t, c, 'meat');
  assert.equal(pub(t).eating, now() + EAT_MS);
  act(t, d, 'meat');
  assert.equal(priv(t, d).throw, 'meat', 'one piece at a time');
  assert.equal(priv(t, c).throw, null);
  tick(2_000);
  t.room.pauseTimer();
  tick(20_000);
  t.room.resumeTimer();
  tick(2_800);
  assert.equal(t.of('ugga:missed').length, 1);
  act(t, d, 'word', { word: wordsOn(t, d)[0] });
  assert.equal(t.of('ugga:wrong').length, 1);
  assert.equal(near(t), from, 'whatever happens');
  assert.deepEqual(pub(t).dangers, []);
  assert.ok(pub(t).boulder, 'the boulder stays');
  tick(1_500);
  assert.equal(pub(t).eating, null);
  assert.ok(near(t) > from);
  assert.equal(pub(t).dangers.length, 1);
});

test('for the tournament: two points a star for everybody, nothing if it was ended early', () => {
  const t = leg(make(5), 3);
  assert.equal(uggaUggaMode.crew(t.room), null);
  grab(t);
  t.room.hostSkip();
  assert.equal(uggaUggaMode.crew(t.room), 4);
  Object.assign(t.room.gameData, { outcome: 'extinct', stars: 0 });
  assert.equal(uggaUggaMode.crew(t.room), 0);
});

// Plays by what the phones are sent, never by looking at the server.
function run(n, { skilled = true, seed = 3, difficulty = 'chase' } = {}) {
  const view = {};
  let state = null;
  const leaked = [];
  const words = new Set(FAMILIES.flat());
  let t = null;
  t = make(n, {
    seed,
    difficulty,
    onSend(m) {
      if (m.event === 'room:state') state = m.payload;
      if (m.event === 'player:private') view[m.to] = m.payload;
      check(m);
    },
  });
  // The whole point of the game: who may know what.
  function check(m) {
    const room = t?.room;
    const text = JSON.stringify(m.payload);
    if (m.to === 'room') {
      if ([...text.matchAll(/"([A-Z]{4,9})"/g)].some(([, w]) => words.has(w))) leaked.push(`${m.event} has a word: ${text}`);
      if (/"(need|word|words|cards|lent|roles|side|book|creature|reader|open|throw)":/.test(text)) leaked.push(`${m.event} ${text}`);
      // What a danger was may be told once it's over.
      if (/"(pic|caller)":/.test(text) && !['ugga:hit', 'ugga:missed'].includes(m.event)) leaked.push(`${m.event} ${text}`);
      return;
    }
    if (m.event !== 'player:private' || !room?.roundData) return;
    const rd = room.roundData;
    const p = m.payload;
    const mine = rd.dangers.filter((d) => d.caller === m.to);
    for (const c of p.cards ?? []) {
      const d = mine.find((x) => x.n === c.n);
      if (c.kind === 'creature' && 'word' in c) leaked.push(`${m.to} got the word for a creature`);
      if (p.torch.length && c.kind === 'growl') leaked.push(`${m.to} hears the growl and has the torch`);
      if (p.book.some((b) => b.creature === c.pic)) leaked.push(`${m.to} can read their own creature`);
      if (!d || (c.kind === 'plain' && c.word !== d.word)) leaked.push(`${m.to} got somebody else's danger`);
      if (p.words.some((w) => w.word === d?.word)) leaked.push(`${m.to} can hit their own danger`);
    }
    if ((p.words ?? []).some((w) => rd.words.find((x) => x.word === w.word).by !== m.to)) leaked.push(`${m.to} got somebody else's word`);
    if ('need' in p && !p.roles.some((r) => r.role === 'boss')) leaked.push(`${m.to} got the number of hands`);
    if (p.open && !p.eaten) leaked.push(`${m.to} sees the open mouth`);
    if (p.book?.length && !p.roles.some((r) => r.role === 'shaman')) leaked.push(`${m.to} got the book`);
  }
  const { room } = t;
  room.startGame();
  const seen = { cards: new Set(), kinds: new Set() };
  const since = new Map();
  let pushing = [];
  for (let i = 0; i < 6_000 && room.phase !== 'GAME_END'; i++) {
    tick(TICK);
    if (room.phase !== 'LEG') continue;
    for (const id of t.ids) for (const c of view[id].cards) {
      seen.cards.add(id);
      seen.kinds.add(c.kind);
      if (!since.has(c.n)) since.set(c.n, now());
      if (!skilled || now() - since.get(c.n) < 1_500) continue;
      if (c.kind === 'growl') {
        const torch = t.ids.find((q) => view[q].torch.some((s) => s.side === c.side));
        assert.ok(torch && torch !== id, 'every growl can be solved');
        act(t, torch, 'torch', { to: c.side });
        continue;
      }
      const reader = c.kind === 'creature' ? t.ids.find((q) => view[q].book.some((b) => b.creature === c.pic)) : null;
      const word = reader ? view[reader].book.find((b) => b.creature === c.pic).word : c.word;
      const hitter = t.ids.find((q) => view[q].words.some((w) => w.word === word));
      assert.ok(hitter && ![id, reader].includes(hitter) && reader !== id, 'every danger can be solved');
      act(t, hitter, 'word', { word });
    }
    if (!skilled || !state.boulder) { pushing = []; continue; }
    const need = view[state.boss].need ?? 0;
    if (!pushing.length) pushing = t.ids.filter((id) => id !== state.boss && !view[id].eaten).slice(0, need);
    for (const id of pushing) act(t, id, 'still');
  }
  assert.equal(room.phase, 'GAME_END');
  assert.deepEqual(leaked.slice(0, 3), []);
  return { t, state, seen };
}

test('for the awards: quickest finger, time in the mouth, one hand too many, the closest rescue', () => {
  const t = leg(make(6));
  const { room } = t;
  const stats = (id) => room.gameData.stats[id] ?? {};
  const [caller, hitter] = t.ids;
  for (const ms of [1_500, 700, 2_000]) {
    const d = danger(t, caller, hitter);
    tick(ms);
    act(t, hitter, 'word', { word: d.word });
    tick(LATE + TICK);
  }
  assert.ok(stats(hitter).fastest >= 700 && stats(hitter).fastest < 800, `${stats(hitter).fastest}`);
  boulder(t, 2);
  const [a, b, c] = t.ids.filter((id) => id !== boss(t));
  for (const id of [a, b, c]) act(t, id, 'hold');
  act(t, c, 'still');
  assert.deepEqual([a, b, c].map((id) => stats(id).tooMany ?? 0), [0, 0, 1], 'only the one too many, and once');
  assert.equal(pub(t).end, null, 'nobody hears of it before the end');
  room.gameData.near = 100;
  tick(TICK);
  const [eaten] = room.gameData.mouth;
  tick(2_000);
  assert.ok(stats(eaten).inside >= 1_900 && stats(eaten).inside < 2_400, `${stats(eaten).inside}`);
  const thrower = t.ids.find((id) => id !== eaten);
  throwOf(t, thrower, 'rock');
  for (let i = 0; i < 100 && !priv(t, eaten).open; i++) tick(TICK);
  act(t, thrower, 'rock');
  assert.deepEqual(stats(thrower).rescue, { near: Math.round(near(t)), who: eaten });
});
test('at night the phones know which letters tell words apart, on Stroll and by day there is no need', () => {
  assert.deepEqual(['GRONK', 'BONK', 'SPROYNG', 'ZUBBA'].map(oddPart), [2, 1, 3, 1]);
  for (const f of FAMILIES) assert.equal(new Set(f.map((w) => w.slice(0, oddPart(w)))).size, f.length, f.join());
  for (const [round, difficulty, want] of [[1, 'chase', false], [3, 'chase', true], [3, 'stroll', false]]) {
    const t = leg(make(4, { difficulty }), round);
    assert.ok(t.ids.every((id) => priv(t, id).words.every((w) => ('odd' in w) === want)), `${round} ${difficulty}`);
  }
});

for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  test(`a full game with ${n} players that hear each other: everybody home, and no secret gets out`, () => {
    for (const difficulty of Object.keys(DIFFICULTY)) {
      const { t, state, seen } = run(n, { difficulty });
      assert.deepEqual([state.outcome, state.stars, state.home.length], ['home', 3, n]);
      assert.equal(state.end.boulders, 4, 'one, one and two');
      assert.equal(seen.cards.size, n, 'everybody yelled');
      assert.equal(seen.kinds.size, 3, 'words, creatures and growls');
      assert.equal(t.of('ugga:missed').length, 0);
      t.room.destroy();
    }
  });
  test(`a full game with ${n} players that do nothing: extinct`, () => {
    const { t, state } = run(n, { skilled: false });
    assert.equal(state.outcome, 'extinct');
    assert.ok(t.of('ugga:grabbed').length);
  });
}

test('bots play whole games by themselves, with phones dropping in and out', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const t = make(3, { seed, difficulty: 'stampede' });
    t.room.setBots(5);
    t.room.startGame();
    for (const id of t.ids) Object.assign(t.room.players.get(id), { bot: true, socketId: null });
    const { rng } = t.room;
    for (let i = 0; i < 4_000 && t.room.phase !== 'GAME_END'; i++) {
      tick(TICK);
      const p = t.room.players.get(rng.pick(t.ids));
      if (rng.next() < 0.03) Object.assign(p, p.connected ? { connected: false, goneAt: now() } : { connected: true, goneAt: null });
      for (const s of t.room.seats()) t.room.privateSnapshot(s.id);
      if (t.room.phase === 'LEG') { const { ids } = t; t.ids = t.room.seats().map((s) => s.id); checkWords(t); checkDangers(t); t.ids = ids; }
      if (i % 700 === 699) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
    }
    assert.equal(t.room.phase, 'GAME_END');
    assert.ok(t.room.gameData.outcome);
    t.room.destroy();
  }
});

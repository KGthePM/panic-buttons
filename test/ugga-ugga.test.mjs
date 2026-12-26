// Ugga Ugga mode tests (docs/SPEC-ugga-ugga.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { modes } from '../server/modes/index.js';
import { FAMILIES, drawWords } from '../server/modes/ugga-words.js';
import { makeRng } from '../server/engine/rng.js';
import {
  uggaUggaMode, paceOf, DIFFICULTY, NEAR, START, AFTER_GRAB, GRACE, LATE, OFF_MS, AWAY, HOLD_MS, TICK,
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
function danger(t, caller, by, i = 0) {
  const { room } = t;
  const time = DIFFICULTY[room.settings.difficulty].time[room.round - 1];
  const d = { n: ++room.gameData.seq, slot: {}, caller, by, word: wordsOn(t, by)[i], pic: 'log', at: now(), end: now() + time, bot: null };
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

test('only a dev room can pick it, and it is never in Total Panic', () => {
  const room = new Room({ io: { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) }, modes, roomCode: 'TEST', seed: 1 });
  assert.ok(room.pickMode('ugga-ugga').error);
  room.dev = true;
  for (let i = 0; i < 4; i++) room.newSeat(`P${i}`);
  room.openTotal();
  room.setTotal({ length: 'full', how: 'pick', toggle: 'ugga-ugga' });
  assert.deepEqual(room.total.picked, []);
  assert.equal(pub({ room }).tour.setup.sizes.full, Object.keys(modes).length - 1);
  room.toPicker();
  assert.ok(!room.pickMode('ugga-ugga').error);
});

test('the deal: one Boss, words by size, and a new Boss every leg', () => {
  for (let n = 3; n <= 10; n++) {
    const t = make(n, { seed: n });
    t.room.startGame();
    const bosses = [];
    for (let round = 1; round <= 3; round++) {
      leg(t, round);
      bosses.push(boss(t));
      const { words } = paceOf(n);
      for (const id of t.ids) {
        const p = priv(t, id);
        assert.equal(p.role, id === boss(t) ? 'boss' : 'hunter');
        assert.equal(p.words.length, words + (id === boss(t) ? 0 : 1));
      }
      checkWords(t);
    }
    assert.equal(new Set(bosses).size, 3);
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
  assert.equal(near(t), START + NEAR.miss);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + NEAR.miss, 'just too late is no crime');
  tick(LATE + TICK);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + NEAR.miss + NEAR.wrong);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + NEAR.miss + NEAR.wrong, 'the button is off');
  assert.ok(priv(t, b).words.find((w) => w.word === d.word).off > now());
  tick(OFF_MS + TICK);
  act(t, b, 'word', { word: d.word });
  assert.equal(near(t), START + NEAR.miss + 2 * NEAR.wrong);
});

test('the boulder: exactly the right hands, for two seconds, and the clock waits', () => {
  const t = leg(make(6));
  const others = t.ids.filter((id) => id !== boss(t));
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
  assert.equal(wordsOn(t, eaten).length, priv(t, eaten).role === 'boss' ? 2 : 3);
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
    assert.deepEqual([wordsOn(t, eaten), priv(t, eaten).role, priv(t, eaten).eaten], [[], null, true]);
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
  assert.equal(wordsOn(t, eaten).length, 3);
});

test('pause: nothing can be read, nothing moves, and all times carry over', () => {
  const t = leg(make(5));
  const [a, b] = t.ids;
  const d = danger(t, a, b);
  boulder(t, 2);
  tick(1_000);
  const [was, left] = [near(t), d.end - now()];
  t.room.pauseTimer();
  for (const id of t.ids) { const p = priv(t, id); assert.deepEqual([p.words, p.cards, p.need], [[], [], undefined]); }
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
  assert.deepEqual([priv(t, late).running, priv(t, late).role], [false, null]);
  leg(t, 2);
  assert.ok(priv(t, late).running && wordsOn(t, late).length >= 3);
  for (const id of [late, t.ids[0], t.ids[1]]) t.room.removePlayer(id);
  assert.equal(t.room.phase, 'GAME_END');
});

test('nonsense from phones does nothing', () => {
  const t = leg(make(4));
  for (const id of t.ids) for (const what of ['word', 'hold', 'still', 'letGo']) for (const payload of [{}, { word: null }, { word: {} }, { word: '__proto__' }]) act(t, id, what, payload);
  assert.equal(near(t), START);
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
      if (/"(need|word|words|cards|lent|role)":/.test(text)) leaked.push(`${m.event} ${text}`);
      // What a danger was may be told once it's over.
      if (/"(pic|caller)":/.test(text) && !['ugga:hit', 'ugga:missed'].includes(m.event)) leaked.push(`${m.event} ${text}`);
      return;
    }
    if (m.event !== 'player:private' || !room?.roundData) return;
    const rd = room.roundData;
    const p = m.payload;
    const mine = rd.dangers.filter((d) => d.caller === m.to).map((d) => d.word);
    for (const c of p.cards ?? []) {
      if (!mine.includes(c.word)) leaked.push(`${m.to} got somebody else's danger`);
      if (p.words.some((w) => w.word === c.word)) leaked.push(`${m.to} can hit their own danger`);
    }
    if ((p.words ?? []).some((w) => rd.words.find((x) => x.word === w.word).by !== m.to)) leaked.push(`${m.to} got somebody else's word`);
    if ('need' in p && p.role !== 'boss') leaked.push(`${m.to} got the number of hands`);
  }
  const { room } = t;
  room.startGame();
  const seen = { cards: new Set(), rolled: 0 };
  const since = new Map();
  let pushing = [];
  for (let i = 0; i < 6_000 && room.phase !== 'GAME_END'; i++) {
    tick(TICK);
    if (room.phase !== 'LEG') continue;
    for (const id of t.ids) for (const c of view[id].cards) {
      seen.cards.add(id);
      if (!since.has(c.n)) since.set(c.n, now());
      if (!skilled || now() - since.get(c.n) < 1_500) continue;
      const hitter = t.ids.find((q) => view[q].words.some((w) => w.word === c.word));
      assert.ok(hitter && hitter !== id, 'every danger can be solved');
      act(t, hitter, 'word', { word: c.word });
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

for (const n of [3, 5, 8, 10]) {
  test(`a full game with ${n} players that hear each other: everybody home, and no secret gets out`, () => {
    for (const difficulty of Object.keys(DIFFICULTY)) {
      const { t, state, seen } = run(n, { difficulty });
      assert.deepEqual([state.outcome, state.stars, state.home.length], ['home', 3, n]);
      assert.equal(state.end.boulders, 4, 'one, one and two');
      assert.equal(seen.cards.size, n, 'everybody yelled');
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
      if (i % 700 === 699) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
    }
    assert.equal(t.room.phase, 'GAME_END');
    assert.ok(t.room.gameData.outcome);
    t.room.destroy();
  }
});

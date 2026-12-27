// Space Customs mode tests (docs/SPEC-space-customs.md), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { WIFI } from '../server/engine/quick-tap.js';
import { places } from '../server/engine/total.js';
import { modes } from '../server/modes/index.js';
import { HAND, MS, botPacks, chanceOf, cratesFor, inspectorsFor, searchesFor, spaceCustomsMode } from '../server/modes/space-customs.js';
import { COINS, ITEMS, VARIES, WEIGHTS, classOf, itemOf } from '../client/src/customs/items.js';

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

// check: sees every message before it goes out.
function make(n = 4, { seed = 7, bots = 0, using = { 'space-customs': spaceCustomsMode }, check = null } = {}) {
  const sent = [];
  const sockets = new Map();
  const send = (to, event, payload) => { const m = { to, event, payload: structuredClone(payload) }; sent.push(m); check?.(m, room); };
  const io = { sockets: { sockets }, to: () => ({ emit: (e, p) => send('room', e, p) }) };
  const room = new Room({ io, modes: using, roomCode: 'CRATE', seed });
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
  if (using['space-customs']) room.pickMode('space-customs');
  return { room, ids, join, sent, drop: (id) => room.markDisconnected(room.players.get(id).socketId), back: (id) => join(room.players.get(id).name) };
}
const until = (room, ok) => {
  const yes = typeof ok === 'string' ? () => room.phase === ok : ok;
  for (let i = 0; i < 20_000 && !yes(); i++) tick(50);
  assert.ok(yes(), `stuck in ${room.phase}`);
};
const pub = (t) => t.room.publicSnapshot();
const priv = (t, id) => t.room.privateSnapshot(id);
const rd = (t) => t.room.roundData;
const score = (t, id) => t.room.players.get(id).score;
const act = (t, id, type, payload) => t.room.act(id, `player:${type}`, payload);
const sealAll = (t) => { for (const id of pub(t).smugglers) act(t, id, 'seal', { cards: Array.from({ length: pub(t).each }, (_, i) => i) }); };
const toPack = (t) => { if (t.room.phase === 'LOBBY') t.room.startGame(); until(t.room, 'PACK'); };
const toBelt = (t) => { toPack(t); sealAll(t); assert.equal(t.room.phase, 'BELT'); };
const nextCrate = (t) => { const { gate } = rd(t); until(t.room, () => rd(t).gate && rd(t).gate !== gate); return rd(t).gate; };
// Whatever a test needs in the next crate.
const load = (crate, item) => Object.assign(crate, { item, kg: WEIGHTS[itemOf(item).weight] });

// ---------- the items ----------
test('no single clue gives an item away, and all weights of a class overlap', () => {
  for (const key of ['weight', 'shape']) {
    for (const value of new Set(ITEMS.map((i) => i[key]))) {
      const kinds = new Set(ITEMS.filter((i) => i[key] === value).map((i) => i.legal));
      assert.equal(kinds.size, 2, `${key} ${value}`);
    }
  }
  assert.ok(ITEMS.some((i) => i.id === 'toaster' && i.legal && i.coins === 2 && i.weight === 'medium' && i.shape === 'blocky'));
  for (const [name, kg] of Object.entries(WEIGHTS)) for (const f of [1 - VARIES, 1, 1 + VARIES]) assert.equal(classOf(Math.round(kg * f)), name);
  assert.equal(chanceOf(90, 'blocky'), 0, 'heavy and blocky is always the anvil');
});

test('every hand has five cards, at least one contraband and two legal', () => {
  for (let n = 3; n <= 10; n++) for (let seed = 1; seed <= 25; seed++) {
    const t = make(n, { seed });
    toPack(t);
    for (const id of pub(t).smugglers) {
      const { hand } = priv(t, id);
      assert.equal(hand.length, HAND);
      const legal = hand.filter((i) => itemOf(i).legal).length;
      assert.ok(legal >= 2 && legal <= 4, hand.join());
    }
    t.room.destroy();
  }
});

test('crates, searches and inspectors by player count', () => {
  const table = { 3: [6, 2], 4: [9, 3], 5: [12, 4], 6: [12, 4], 7: [10, 4], 8: [12, 4], 9: [18, 6], 10: [14, 5] };
  const inspectors = { 3: 1, 4: 1, 5: 1, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3 };
  const rounds = { 3: 6, 4: 4, 5: 5, 6: 3, 7: 4, 8: 4, 9: 3, 10: 4 };
  for (const [n, [crates, searches]] of Object.entries(table)) {
    const t = make(Number(n));
    toBelt(t);
    assert.deepEqual([pub(t).toCome, pub(t).searches, pub(t).inspectors.length], [crates, searches, inspectors[n]], `${n} players`);
    assert.equal(pub(t).rounds, rounds[n]);
    t.room.destroy();
  }
  assert.equal(cratesFor(5), 3);
  assert.equal(searchesFor(10), 4);
  assert.equal(inspectorsFor(2), 1);
});

test('7 players: whoever is alone in the last round gets a short one. With 10 nobody is alone', () => {
  for (const [n, crates, searches] of [[7, 6, 2]]) {
    const t = make(n);
    t.room.startGame();
    until(t.room, () => pub(t).inspectors.length === 1);
    toBelt(t);
    assert.deepEqual([pub(t).round, pub(t).each, pub(t).toCome, pub(t).searches], [4, 1, crates, searches]);
    t.room.destroy();
  }
  const t = make(10);
  t.room.startGame();
  const sizes = [];
  while (t.room.phase !== 'GAME_END') { if (t.room.phase === 'DEAL') sizes.push(pub(t).inspectors.length); t.room.hostSkip(); }
  assert.deepEqual(sizes, [3, 3, 2, 2]);
});

test('3 players: everybody inspects twice, never twice in a row', () => {
  const t = make(3);
  t.room.startGame();
  const seen = [];
  while (t.room.phase !== 'GAME_END') { if (t.room.phase === 'DEAL') seen.push(...pub(t).inspectors); t.room.hostSkip(); }
  assert.equal(seen.length, 6);
  assert.deepEqual(seen.slice(0, 3), seen.slice(3));
  assert.equal(new Set(seen).size, 3);
});

// ---------- packing ----------
test('packing: your own cards, sealed once, and time that runs out keeps what you picked', () => {
  const t = make(4);
  toPack(t);
  const [a, b, c] = pub(t).smugglers;
  const hand = priv(t, a).hand;
  assert.ok(act(t, a, 'seal', { cards: [0, 1] }).error);
  for (const bad of [[0, 0, 1], [0, 1, 9], [0, 1, 2, 3], ['0', 1, 2], 'x']) act(t, a, 'pack', { cards: bad });
  assert.deepEqual(priv(t, a).picks, []);
  act(t, a, 'seal', { cards: [4, 2, 0] });
  act(t, a, 'pack', { cards: [1] });
  assert.deepEqual(priv(t, a).picks, [4, 2, 0]);
  assert.deepEqual(pub(t).sealed, [a]);
  act(t, b, 'pack', { cards: [3] });
  tick(MS.pack);
  assert.equal(t.room.phase, 'BELT');
  assert.deepEqual(priv(t, a).crates.map((x) => x.item).sort(), [hand[4], hand[2], hand[0]].sort());
  assert.equal(priv(t, b).picks[0], 3);
  for (const id of [b, c]) { assert.equal(new Set(priv(t, id).picks).size, 3); assert.equal(priv(t, id).crates.length, 3); }
});

// ---------- the belt ----------
test('the belt: a crate every 5 seconds, claims, and coins only in the reveal', () => {
  const t = make(3);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  tick(MS.lead);
  let gate = rd(t).gate;
  assert.equal(gate.n, 1);
  const other = pub(t).smugglers.find((id) => id !== gate.owner);
  act(t, other, 'claim', { n: 1, item: 'socks' });
  act(t, gate.owner, 'claim', { n: 2, item: 'socks' });
  act(t, gate.owner, 'claim', { n: 1, item: 'nonsense' });
  assert.equal(pub(t).gate.claim, null);
  act(t, gate.owner, 'claim', { n: 1, item: 'socks' });
  act(t, gate.owner, 'claim', { n: 1, item: 'cow' });
  assert.equal(pub(t).gate.claim, 'socks', 'said is said');
  act(t, boss, 'wave', { n: 1 });
  act(t, boss, 'search', { n: 1 });
  assert.equal(pub(t).gate.search, null, 'waved is waved');
  for (let n = 2; n <= 6; n++) { tick(MS.crate - 1); assert.equal(rd(t).gate.n, n - 1); tick(1); assert.equal(rd(t).gate.n, n); }
  assert.deepEqual(t.ids.map((id) => score(t, id)), [10, 10, 10]);
  assert.ok(pub(t).past.every((c) => c.item === null && c.fate === 'passed'));
  tick(MS.crate);
  assert.equal(t.room.phase, 'REVEAL');
  for (const l of pub(t).lines) {
    assert.equal(l.coins, l.crates.reduce((sum, c) => sum + itemOf(c.item).coins, 0));
    assert.equal(score(t, l.id), COINS.start + l.coins);
  }
  assert.equal(score(t, boss), COINS.start, 'nothing for searches left over');
});

test('a catch: full value for the inspector, half as a fine, and the belt stops meanwhile', () => {
  const t = make(4);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  const crate = load(nextCrate(t), 'ducks');
  tick(2_000);
  act(t, boss, 'search', { n: 1 });
  assert.equal(pub(t).searches, 2);
  tick(MS.sweat - 1);
  assert.deepEqual([pub(t).gate.item, pub(t).gate.fate, pub(t).stopped], [null, null, true]);
  tick(1);
  assert.deepEqual([pub(t).gate.item, pub(t).gate.fate], ['ducks', 'caught']);
  assert.deepEqual([score(t, boss), score(t, crate.owner)], [16, 7]);
  assert.deepEqual(pub(t).jail, [{ item: 'ducks', owner: crate.owner, by: boss }]);
  tick(MS.search - MS.sweat);
  assert.deepEqual([pub(t).gate, pub(t).stopped], [null, false]);
  tick(MS.crate - 2_000 - 1);
  assert.equal(pub(t).gate, null);
  tick(1);
  assert.equal(pub(t).gate.n, 2, 'its 5 seconds, plus the search');
});

test('a wasted search costs 3, and coins never go below 0', () => {
  const t = make(4);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  t.room.players.get(boss).score = 2;
  const one = load(nextCrate(t), 'anvil');
  act(t, boss, 'search', { n: 1 });
  tick(MS.sweat);
  assert.deepEqual([score(t, boss), score(t, one.owner)], [0, 14], 'the station pays the rest');
  assert.equal(pub(t).coins[boss], -2);
  const two = load(nextCrate(t), 'cow');
  t.room.players.get(two.owner).score = 1;
  act(t, boss, 'search', { n: 2 });
  tick(MS.sweat);
  assert.deepEqual([score(t, boss), score(t, two.owner)], [10, 0]);
  nextCrate(t);
  act(t, boss, 'search', { n: 3 });
  nextCrate(t);
  act(t, boss, 'search', { n: 4 });
  assert.equal(pub(t).gate.search, null, 'none left');
});

test('slow wifi: a tap up to 0.4 s late still counts, later or by the wrong person never', () => {
  const t = make(4);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  const crate = nextCrate(t);
  assert.ok(MS.gap > WIFI, 'before the next crate is there');
  act(t, crate.owner, 'search', { n: 1 });
  assert.equal(pub(t).gate.search, null);
  tick(MS.crate - MS.gap + WIFI + 1);
  act(t, boss, 'search', { n: 1 });
  assert.equal(pub(t).gate.search, null, 'too late');
  const next = nextCrate(t);
  tick(MS.crate - MS.gap + WIFI);
  act(t, boss, 'search', { n: 1 });
  assert.equal(pub(t).gate.search, null, 'that one is gone');
  act(t, boss, 'search', { n: 2 });
  assert.equal(pub(t).gate.search.by, boss);
  assert.equal(next.n, 2);
});

test('the X-ray: once a round, and only the inspector learns the shape', () => {
  const t = make(5);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  load(nextCrate(t), 'cow');
  act(t, pub(t).smugglers[0], 'xray', { n: 1 });
  assert.equal(pub(t).xrayUsed, false);
  act(t, boss, 'xray', { n: 1 });
  assert.deepEqual(priv(t, boss).xray, { n: 1, shape: 'lumpy' });
  assert.deepEqual([pub(t).xrayUsed, pub(t).gate.xrayed], [true, true]);
  assert.ok(!JSON.stringify(pub(t)).includes('lumpy'));
  for (const id of pub(t).smugglers) assert.equal(priv(t, id).xray, null);
  nextCrate(t);
  act(t, boss, 'xray', { n: 2 });
  assert.equal(priv(t, boss).xray.n, 1);
});

test('a tip: once a game, about somebody else, and nobody learns from whom', () => {
  const t = make(5);
  toBelt(t);
  nextCrate(t);
  const [boss] = pub(t).inspectors;
  const [a, b, c] = pub(t).smugglers;
  act(t, a, 'tip', { to: a });
  act(t, a, 'tip', { to: boss });
  act(t, boss, 'tip', { to: a });
  assert.equal(pub(t).tips, 0);
  act(t, a, 'tip', { to: b });
  act(t, a, 'tip', { to: c });
  assert.equal(pub(t).tips, 1);
  const n = rd(t).line.find((x) => x.owner === b).n;
  assert.deepEqual(priv(t, boss).tips, [{ n, to: b }]);
  assert.deepEqual([priv(t, a).canTip, priv(t, b).canTip, priv(t, b).tips, priv(t, c).tips], [false, true, [], []]);
  rd(t).line = rd(t).line.filter((x) => x.owner !== c);
  assert.ok(act(t, b, 'tip', { to: c }).error);
  assert.equal(priv(t, b).canTip, true, 'not used up');
});

// ---------- two inspectors ----------
test('a pair shares the gate, the searches and the X-ray, and one waving leaves it to the other', () => {
  const t = make(8);
  toBelt(t);
  const [x, y] = pub(t).inspectors;
  load(nextCrate(t), 'eggs');
  act(t, x, 'xray', { n: 1 });
  assert.equal(priv(t, y).xray.shape, 'glow');
  act(t, x, 'wave', { n: 1 });
  act(t, y, 'search', { n: 1 });
  act(t, x, 'search', { n: 1 });
  tick(MS.sweat);
  assert.deepEqual([score(t, x), score(t, y), pub(t).searches], [10, 18, 3]);
});

test('Team Panic: they come from both teams for as long as that works', () => {
  for (const [n, split, mixed] of [[6, 3, 3], [8, 4, 4], [10, 4, 4], [9, 5, 3], [7, 2, 2]]) {
    const t = make(n, { seed: n });
    t.room.toPicker();
    t.room.openTeams();
    t.ids.forEach((id, i) => t.room.teams.of.set(id, i < split ? 0 : 1));
    t.room.closeTeams({ on: true });
    t.room.pickMode('space-customs');
    t.room.startGame();
    const pairs = [];
    let round = 0;
    while (t.room.phase !== 'GAME_END') {
      if (t.room.round !== round) { round = t.room.round; pairs.push(pub(t).inspectors); }
      t.room.hostSkip();
    }
    assert.deepEqual(pairs.flat().sort(), [...t.ids].sort());
    assert.equal(pairs.filter((p) => new Set(p.map((id) => t.room.teams.of.get(id))).size === 2).length, mixed, `${split} against ${n - split}`);
    t.room.destroy();
  }
});

// ---------- pausing and skipping ----------
test('a pause: the crate, the search and packing go on where they were', () => {
  const t = make(4);
  toPack(t);
  tick(10_000);
  t.room.pauseTimer();
  sealAll(t);
  assert.deepEqual(pub(t).sealed, []);
  tick(60_000);
  t.room.resumeTimer();
  assert.equal(t.room.phase, 'PACK');
  sealAll(t);
  const [boss] = pub(t).inspectors;
  load(nextCrate(t), 'hole');
  tick(1_000);
  t.room.pauseTimer();
  tick(60_000);
  act(t, boss, 'search', { n: 1 });
  act(t, boss, 'xray', { n: 1 });
  assert.deepEqual([pub(t).gate.search, pub(t).xrayUsed], [null, false]);
  t.room.resumeTimer();
  tick(3_000);
  act(t, boss, 'search', { n: 1 });
  tick(500);
  t.room.pauseTimer();
  tick(60_000);
  assert.equal(pub(t).gate.item, null);
  t.room.resumeTimer();
  tick(500);
  assert.equal(pub(t).gate.item, 'hole');
  tick(MS.search - MS.sweat);
  tick(MS.crate - 4_000 - 1);
  assert.equal(pub(t).gate, null);
  tick(1);
  assert.equal(pub(t).gate.n, 2);
});

test('skipping: a search that is on still counts, the rest goes through, also while paused', () => {
  for (const paused of [false, true]) {
    const t = make(4);
    toBelt(t);
    const [boss] = pub(t).inspectors;
    load(nextCrate(t), 'cow');
    act(t, boss, 'search', { n: 1 });
    if (paused) t.room.pauseTimer();
    t.room.hostSkip();
    assert.equal(t.room.phase, 'REVEAL');
    assert.equal(score(t, boss), 20);
    assert.equal(pub(t).lines.flatMap((l) => l.crates).length, 9);
    t.room.hostSkip();
    assert.equal(t.room.phase, 'DEAL');
    t.room.hostSkip();
    t.room.hostSkip();
    assert.equal(t.room.phase, 'BELT', 'packed for them');
  }
});

// ---------- phones that drop ----------
test('a smuggler drops: nobody waits, the crates roll with a random claim, and they can come back', () => {
  const t = make(4);
  toPack(t);
  const [a, b, c] = pub(t).smugglers;
  for (const id of [b, c]) act(t, id, 'seal', { cards: [0, 1, 2] });
  assert.equal(t.room.phase, 'PACK');
  t.drop(a);
  assert.equal(t.room.phase, 'BELT');
  assert.equal(rd(t).line.filter((x) => x.owner === a).length, 3);
  until(t.room, () => rd(t).gate?.owner === a);
  assert.equal(pub(t).gate.claim, null);
  tick(MS.awayClaim);
  assert.ok(itemOf(pub(t).gate.claim));
  t.back(a);
  assert.equal(priv(t, a).crates.length, 3);
  const { n } = rd(t).gate;
  until(t.room, () => rd(t).gate?.owner === a && rd(t).gate.n !== n);
  tick(MS.awayClaim);
  assert.equal(pub(t).gate.claim, null, 'up to them again');
  t.drop(a); // right at the gate
  tick(MS.awayClaim);
  assert.ok(pub(t).gate.claim);
  until(t.room, 'REVEAL');
  assert.ok(score(t, a) > COINS.start);
  until(t.room, 'PACK');
  assert.ok(!pub(t).smugglers.includes(a), 'still away: not dealt in');
  until(t.room, () => t.room.phase === 'DEAL');
  t.back(a);
  until(t.room, 'PACK');
  assert.ok([...pub(t).smugglers, ...pub(t).inspectors].includes(a));
});

test('the inspector drops: two crates roll past, then the rest at once. Back in time: on with it', () => {
  const t = make(5);
  toBelt(t);
  const [boss] = pub(t).inspectors;
  nextCrate(t);
  t.drop(boss);
  nextCrate(t);
  t.back(boss);
  const crate = nextCrate(t);
  load(crate, 'cow');
  act(t, boss, 'search', { n: crate.n });
  tick(MS.sweat);
  assert.equal(score(t, boss), 20);
  t.drop(boss);
  const { n } = rd(t).gate;
  assert.equal(nextCrate(t).n, n + 1);
  assert.equal(nextCrate(t).n, n + 2);
  tick(MS.crate);
  assert.equal(t.room.phase, 'REVEAL');
  assert.equal(pub(t).lines.flatMap((l) => l.crates).length, 12);
  until(t.room, 'DEAL');
  t.back(boss);
  const seen = [boss];
  while (t.room.phase !== 'GAME_END') { if (t.room.phase === 'DEAL') seen.push(...pub(t).inspectors); t.room.hostSkip(); }
  assert.deepEqual(seen.sort(), [...t.ids].sort(), 'that was their turn');
});

test('one of a pair drops: the other carries on alone', () => {
  const t = make(7);
  toBelt(t);
  const [x, y] = pub(t).inspectors;
  t.drop(x);
  for (let n = 1; n <= 5; n++) assert.equal(nextCrate(t).n, n);
  load(rd(t).gate, 'cow');
  act(t, y, 'search', { n: 5 });
  tick(MS.sweat);
  assert.equal(score(t, y), 20);
});

test("away when it's their turn: somebody else goes first, and who stays away isn't waited for", () => {
  const t = make(4);
  t.room.startGame();
  const last = t.room.gameData.todo.at(-1);
  t.drop(last);
  const seen = [];
  for (let i = 0; i < 3; i++) { until(t.room, 'DEAL'); seen.push(...pub(t).inspectors); until(t.room, 'REVEAL'); }
  assert.ok(!seen.includes(last));
  until(t.room, () => t.room.phase !== 'REVEAL');
  assert.equal(t.room.phase, 'GAME_END');

  const u = make(4);
  u.room.startGame();
  const late = u.room.gameData.todo.at(-1);
  u.drop(late);
  for (let i = 0; i < 3; i++) { until(u.room, 'DEAL'); until(u.room, 'REVEAL'); }
  u.back(late);
  until(u.room, () => u.room.phase !== 'REVEAL');
  assert.deepEqual([u.room.phase, pub(u).inspectors], ['DEAL', [late]]);
});

test('somebody new joins halfway: 10 coins, and they get their turn too', () => {
  const t = make(3);
  toBelt(t);
  const id = t.join('Nia');
  assert.equal(priv(t, id).role, null);
  act(t, id, 'claim', { n: 1, item: 'cow' });
  until(t.room, 'DEAL');
  assert.equal(score(t, id), COINS.start);
  assert.equal(pub(t).rounds, 7);
  const seen = [];
  while (t.room.phase !== 'GAME_END') { if (t.room.phase === 'DEAL') seen.push(...pub(t).inspectors); t.room.hostSkip(); }
  assert.equal(seen.filter((q) => q === id).length, 1);
  assert.equal(seen.length, 6);
});

test('left for good, in every phase and role: the game goes on without a trace of them', () => {
  const phases = ['DEAL', 'PACK', 'BELT', 'search', 'opened', 'REVEAL'];
  for (const n of [4, 8]) for (const phase of phases) for (const role of ['inspectors', 'smugglers']) for (const paused of [false, true]) {
    const t = make(n);
    t.room.startGame();
    until(t.room, ['search', 'opened'].includes(phase) ? () => rd(t)?.gate : phase);
    let id = pub(t)[role][0];
    if (rd(t).gate) {
      load(rd(t).gate, 'cow');
      if (role === 'smugglers') id = rd(t).gate.owner;
      act(t, pub(t).inspectors[0], 'search', { n: 1 });
      if (phase === 'opened') tick(MS.sweat);
    }
    if (paused) t.room.pauseTimer();
    t.room.removePlayer(id);
    if (paused) t.room.resumeTimer();
    if (role === 'inspectors' && n === 4 && phase === 'DEAL') assert.equal(t.room.round, 1, 'the same round, somebody else');
    const seen = new Set();
    let round = 0;
    until(t.room, () => { // everything after this belongs to the others
      if (rd(t) && t.room.round !== round) { round = t.room.round; for (const q of pub(t).inspectors) seen.add(q); }
      return t.room.phase === 'GAME_END';
    });
    const view = pub(t);
    assert.ok(!view.end.order.flat().includes(id) && !(id in view.end.stats));
    assert.equal(view.end.order.flat().length, n - 1);
    assert.ok(view.jail.every((j) => j.owner !== id && j.by !== id));
    t.room.destroy();
  }
});

test('too few people left: it ends', () => {
  const t = make(3);
  toBelt(t);
  t.room.removePlayer(t.ids[0]);
  assert.equal(t.room.phase, 'BELT');
  t.room.removePlayer(t.ids[1]);
  assert.equal(t.room.phase, 'GAME_END');
});

// ---------- secrets ----------
// Every message to the TV and the phones, checked against what's really in the crates.
function guard({ to, event, payload }, room) {
  const d = room.roundData;
  if (!d || room.mode?.id !== 'space-customs') return;
  if (event === 'room:state') {
    const text = JSON.stringify(payload);
    assert.ok(!/"(hand|hands|picks|shape|deck|bots|lies|smuggled)"/.test(text), text);
    const shown = [payload.gate, ...payload.coming, ...payload.past].filter(Boolean);
    for (const c of shown) {
      const real = [...d.past, d.gate, ...d.line].find((q) => q?.n === c.n);
      if (real.open) continue;
      assert.equal(c.item, null);
      assert.ok(c.fate === null || c.fate === 'passed');
    }
    if (payload.phase !== 'REVEAL') {
      assert.equal(payload.lines, null);
      // Coins may only have moved for crates that everybody saw open.
      const opened = new Set(d.past.concat(d.gate ?? []).filter((c) => c.open).flatMap((c) => [c.owner, c.search?.by]));
      for (const id of Object.keys(payload.coins)) assert.ok(opened.has(id), 'coins say what rolled through');
    }
  }
  if (event === 'player:private') {
    if (payload.role === 'inspector') {
      assert.deepEqual([payload.hand, payload.crates, payload.picks], [[], [], []]);
      assert.ok(payload.tips.every((x) => Object.keys(x).sort().join() === 'n,to'), 'never from whom');
      assert.ok(!payload.xray || Object.keys(payload.xray).sort().join() === 'n,shape');
    } else {
      assert.deepEqual([payload.xray, payload.tips], [null, []]);
      const all = [...d.past, d.gate, ...d.line].filter(Boolean);
      for (const c of payload.crates) assert.equal(all.find((q) => q.n === c.n).owner, to);
      if (payload.hand.length) assert.deepEqual(payload.hand, d.hands.get(to).cards);
    }
  }
}

// ---------- whole games ----------
// People on phones that only know what they were sent, plus one phone that
// drops now and then.
for (const [n, minutes] of [[3, 9], [6, 12], [7, 12], [10, 13]]) {
  test(`full games with ${n} players: everybody gets their turns, and no secret gets out`, () => {
    for (let seed = 1; seed <= 4; seed++) {
      const t = make(n, { seed, check: guard });
      t.room.startGame();
      const began = Date.now();
      const inspected = [];
      let round = 0;
      let claimed = null;
      while (t.room.phase !== 'GAME_END') {
        assert.ok(Date.now() - began < 20 * 60_000, 'never ends');
        const view = pub(t);
        if (view.round !== round) { round = view.round; inspected.push(...view.inspectors); }
        if (view.phase === 'PACK' && view.timer.endsAt - Date.now() < 15_000) {
          for (const id of view.smugglers) act(t, id, 'seal', { cards: botPacks(priv(t, id).hand, view.each, ['careful', 'normal', 'bold'][seed % 3]) });
        }
        if (view.gate && view.gate.n !== claimed) {
          claimed = view.gate.n;
          act(t, view.gate.owner, 'claim', { n: claimed, item: 'socks' });
          for (const id of view.inspectors) act(t, id, claimed % 2 ? 'search' : 'wave', { n: claimed });
          if (claimed === 2) act(t, view.smugglers[0], 'tip', { to: view.smugglers[1] });
          if (claimed === 2) act(t, view.inspectors[0], 'xray', { n: 2 });
        }
        if (view.phase === 'BELT' && seed === 4 && claimed === 3 && t.room.players.get(t.ids[1]).connected) t.drop(t.ids[1]);
        if (view.phase === 'REVEAL' && !t.room.players.get(t.ids[1]).connected) t.back(t.ids[1]);
        if (view.phase !== 'BELT') claimed = null;
        tick(250);
      }
      assert.ok(Date.now() - began < minutes * 60_000, `${(Date.now() - began) / 60_000} minutes`);
      assert.deepEqual(inspected.sort(), (n === 3 ? [...t.ids, ...t.ids] : [...t.ids]).sort());
      const { end } = pub(t);
      const coins = end.order.map((ids) => score(t, ids[0]));
      assert.deepEqual(coins, [...coins].sort((a, b) => b - a));
      assert.deepEqual(end.winners, end.order[0]);
      assert.deepEqual(places(t.room), end.order);
      assert.ok(end.awards.some((a) => a.award === 'liar'));
      assert.equal(logs.filter((l) => l.startsWith('⏱ Space Customs')).length, round);
      logs.length = 0;
      t.room.destroy();
    }
  });
}

for (const n of [3, 6, 7, 10]) {
  test(`bots play a whole game with ${n}, and keep the secrets too`, () => {
    const seen = { search: 0, xray: 0, tip: 0, claim: 0 };
    for (let seed = 1; seed <= 6; seed++) {
      const t = make(0, { bots: n, seed, check: guard });
      t.room.startGame();
      until(t.room, () => {
        if (t.room.phase === 'REVEAL' && rd(t).past.length) {
          seen.search += rd(t).past.filter((c) => c.search).length;
          seen.claim += rd(t).past.filter((c) => c.claim).length;
          seen.xray += rd(t).xray ? 1 : 0;
          seen.tip += rd(t).tips.length;
        }
        return t.room.phase === 'GAME_END';
      });
      assert.equal(pub(t).end.order.flat().length, n);
      t.room.destroy();
    }
    for (const [what, count] of Object.entries(seen)) assert.ok(count > 0, what);
  });
}

test('the host ends it: before the first reveal nobody wins, after it the coins count', () => {
  const t = make(4);
  toBelt(t);
  nextCrate(t);
  t.room.endGame();
  assert.deepEqual([pub(t).end.winners, places(t.room)], [[], null]);
  const u = make(4);
  toBelt(u);
  until(u.room, 'DEAL');
  u.room.endGame();
  assert.equal(places(u.room).flat().length, 4);
});

test('in Total Panic with the other games, with teams and without', () => {
  for (const teams of [false, true]) {
    const t = make(1, { bots: 6, using: { 'hot-wire': modes['hot-wire'], 'high-moon': modes['high-moon'], 'space-customs': spaceCustomsMode } });
    t.room.toPicker();
    if (teams) { t.room.openTeams(); t.room.setTeams({ how: 'random' }); t.room.closeTeams({ on: true }); }
    const kai = t.room.players.get(t.ids[0]);
    t.room.openTotal();
    kai.bot = true; kai.socketId = null; // plays along by itself
    t.room.setTotal({ how: 'pick', length: 'full' });
    for (const id of ['hot-wire', 'high-moon', 'space-customs']) t.room.setTotal({ toggle: id });
    assert.ok(!t.room.startTotal().error);
    for (let i = 0; t.room.phase !== 'CHAMPION'; i += 1) {
      assert.ok(i < 60_000, `stuck in ${t.room.mode?.id} ${t.room.phase}`);
      if (t.room.phase === 'LOBBY') assert.ok(!t.room.startGame().error);
      if (t.room.phase === 'GAME_END') { assert.ok(!pub(t).tour.early); t.room.nextTotal('GAME_END'); }
      tick(100);
    }
    assert.ok(pub(t).tour.table.every((r) => r.points > 0));
    t.room.destroy();
  }
});

test('it is in the game list', () => assert.equal(modes['space-customs'], spaceCustomsMode));

// This UFO Will Blow, round 3: start the ship (docs/SPEC-ufo.md, section 5), on a virtual clock.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/engine/Room.js';
import { AWAY, CLOCK, ufoMode } from '../server/modes/ufo.js';
import { CHANGES, MERCY, NEXT, START_TICK, STUCK, WRONG, startSkill, startsFor } from '../server/modes/ufo-start.js';
import { BLINK, CODES, DARK, KINDS, LIGHTS, ON, RULES, SIGNS, answer, makePart, nextLights, pageOf, possible, same } from '../server/modes/ufo-rules.js';
import { PARTS } from '../client/src/ufo/ufo-ui.js';
import { makeRng } from '../server/engine/rng.js';

const usual = { ...startSkill };
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', (...a) => { throw new Error(a.join(' ')); });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Object.assign(startSkill, usual); });
const tick = (ms) => { for (let left = ms; left > 0; left -= 25) mock.timers.tick(Math.min(25, left)); };
const NAMES = ['Kai', 'Ana', 'Jo', 'Lee', 'Max', 'Zed', 'Ty', 'Bo', 'Sam', 'Ivy'];

// In round 3. Everything that leaves the server is kept, with who it went to.
function make(n, { seed = 7, bots = false, rest = false } = {}) {
  const sent = [];
  const sockets = new Map();
  const io = { sockets: { sockets }, to: (to) => ({ emit: (event, p) => sent.push({ to, event, payload: structuredClone(p) }) }) };
  const room = new Room({ io, modes: { ufo: ufoMode }, roomCode: 'SHIP', seed });
  room.dev = true;
  let s = 0;
  const join = (name) => {
    const socket = { id: `s${++s}`, data: {}, join() {}, leave() {}, emit: (event, p) => sent.push({ to: id, event, payload: structuredClone(p) }) };
    sockets.set(socket.id, socket);
    const id = room.joinPlayer({ socket, name }).player.id;
    return id;
  };
  const ids = NAMES.slice(0, n).map(join);
  if (bots) for (const id of ids) room.players.get(id).bot = true;
  if (bots) for (const id of ids) room.players.get(id).socketId = null;
  room.pickMode('ufo');
  room.startGame();
  room.round = 2;
  room.setPhase('REST');
  const rd = room.roundData;
  const t = { room, ids, rd, sent, join };
  t.act = (id, v, n_ = rd.parts.get(id)?.n) => room.act(id, 'player:try', { n: n_, v });
  t.right = (id) => answer(rd.parts.get(id), rd.board);
  t.wrong = (id) => { const p = rd.parts.get(id); const all = { wires: [0, 1, 2, 3], dial: [1, 2, 3], signs: [[...p.keys ?? []].slice(0, 3), [...p.keys ?? []].slice(1)], lever: ['up', 'down'] }[p.kind]; return all.find((v) => !same(v, t.right(id))); };
  t.solve = (id) => { assert.ok(rd.parts.get(id).v === undefined, 'something to fix'); t.act(id, t.right(id)); assert.ok(rd.parts.get(id).v !== undefined, 'fixed'); };
  t.did = (what) => sent.filter((m) => m.event === 'ufo:did' && m.payload.what === what).map((m) => m.payload);
  t.left = () => room.timer.endsAt - Date.now();
  t.here = () => ids.filter((id) => { const p = room.players.get(id); return p && !p.kicked && (p.connected || Date.now() - p.goneAt < AWAY); });
  t.drop = (id) => Object.assign(room.players.get(id), { connected: false, goneAt: Date.now() });
  t.back = (id) => Object.assign(room.players.get(id), { connected: true, goneAt: null });
  if (!rest) { room.hostSkip(); assert.equal(room.phase, 'START'); tick(START_TICK); }
  return t;
}
// Nobody reads to themselves, nobody has two pages, and every open part has a reader.
function check(t, { mutual = false, ids = t.here() } = {}) {
  const { reader, parts } = t.rd;
  const by = [...reader.values()];
  assert.equal(new Set(by).size, by.length, 'one page each');
  for (const [to, from] of reader) {
    assert.ok(ids.includes(to) && ids.includes(from));
    assert.notEqual(to, from, 'never your own page');
    if (!mutual) assert.notEqual(reader.get(from), to, 'not two who read to each other');
  }
  for (const id of ids) if (parts.get(id)?.v === undefined && parts.has(id)) assert.ok(reader.has(id), 'every part has a reader');
}

// ---------- the rules ----------
const orders = SIGNS.flatMap((a) => SIGNS.flatMap((b) => SIGNS.map((c) => [a, b, c]))).filter((s) => new Set(s).size === 3);
test('every rule has exactly one right answer on every board, before and after a light changes', () => {
  assert.equal(LIGHTS.length, 24);
  for (const l of LIGHTS) assert.ok(nextLights(l).length >= 4 && nextLights(l).every((q) => new Set(q).size > 1));
  const rng = makeRng(3);
  for (const kind of KINDS) for (const rule of RULES[kind]) {
    const seen = new Set();
    for (let i = 0; i < 12; i++) for (const signs of orders) {
      const part = makePart(rng, kind, rule, { signs });
      for (const lights of LIGHTS) for (const code of CODES) {
        const board = { lights, signs, code };
        const v = answer(part, board);
        assert.ok(possible(part, v), `${rule.id}: ${v}`);
        assert.ok(same(v, answer(part, board)));
        seen.add(String(v));
      }
      if (i) break; // the signs only matter to the signs
    }
    assert.ok(seen.size > 1, `${kind} ${rule.id} needs the TV`);
  }
});

// The rules are read by people, so read them like one: the words have to match the answer.
test('the words say the same as the answer', () => {
  const rng = makeRng(5);
  const n = (b, w) => b.lights.filter((l) => l === w).length;
  const holds = (text, b) => {
    const s = ['Left', 'Middle', 'Right'].findIndex((x) => text.startsWith(`${x} light`));
    if (s >= 0) return b.lights[s] === (text.includes('blinking?') ? BLINK : DARK);
    if (text.startsWith('Any light dark?')) return n(b, DARK) > 0;
    if (text.startsWith('Any light blinking?')) return n(b, BLINK) > 0;
    if (text.startsWith('Two lights dark?')) return n(b, DARK) === 2;
    if (text.includes('number even?')) return [2, 4, 6].includes(b.code);
    if (text.includes('over three?')) return [4, 5, 6].includes(b.code);
    return null;
  };
  for (const kind of KINDS) for (const rule of RULES[kind]) for (let i = 0; i < 300; i++) {
    const b = { lights: rng.pick(LIGHTS), signs: rng.shuffle(SIGNS).slice(0, 3), code: rng.pick(CODES) };
    const part = makePart(rng, kind, rule, b);
    const text = pageOf(part);
    const yes = holds(text, b);
    let want;
    if (kind === 'wires') {
      const named = [...text.matchAll(/[A-Z]{3,}|bottom|top/g)].map(([w]) => (w === 'bottom' ? 3 : w === 'top' ? 0 : part.wires.indexOf(w)));
      assert.equal(named.length, 2, text);
      assert.notEqual(named[0], named[1], text);
      want = named[yes ? 0 : 1];
    } else if (kind === 'lever') want = text.match(/UP|DOWN/g)[yes ? 0 : 1].toLowerCase();
    else if (kind === 'dial') {
      if (yes !== null) want = Number(text.match(/\d/g)[yes ? 0 : 1]);
      else want = text.startsWith('Ten') ? 10 - b.code : b.code + (text.includes('dark') ? n(b, DARK) : text.includes('blinking') ? n(b, BLINK) : 0);
    } else {
      const [l, m, r] = b.signs;
      if (text.startsWith('Middle')) want = text.indexOf('left') < text.indexOf('right') ? [m, l, r] : [m, r, l];
      else want = text.match(/LEFT to RIGHT|RIGHT to LEFT/g)[yes === false ? 1 : 0] === 'LEFT to RIGHT' ? [l, m, r] : [r, m, l];
    }
    assert.ok(same(want, answer(part, b)), `${text} ${JSON.stringify(b)}: ${want}, not ${answer(part, b)}`);
  }
});

test('one breath: 12 words at most, 4 to 6 rules of each kind', () => {
  const rng = makeRng(1);
  for (const kind of KINDS) {
    assert.ok(PARTS[kind]);
    assert.ok(RULES[kind].length >= 4 && RULES[kind].length <= 6);
    for (const rule of RULES[kind]) for (let i = 0; i < 40; i++) {
      const text = pageOf(makePart(rng, kind, rule, { signs: [0, 1, 2] }));
      assert.ok(text.split(' ').length <= 12, text);
    }
  }
});

// ---------- the round ----------
test('everybody has a part and a page, in one circle, and the clock carries over', () => {
  for (let n = 3; n <= 10; n++) {
    const t = make(n, { seed: n });
    check(t);
    assert.equal(t.rd.parts.size, n);
    let at = t.ids[0];
    const round = new Set();
    while (!round.has(at)) { round.add(at); at = t.rd.reader.get(at); }
    assert.equal(round.size, n, 'one circle');
    assert.equal(t.room.publicSnapshot().need, startsFor(n));
    assert.ok(Math.abs(t.left() - CLOCK.added) <= START_TICK + 50);
    t.room.destroy();
  }
  assert.deepEqual([3, 4, 5, 10].map(startsFor), [8, 8, 10, 20]);
});

test('a page goes to its reader only: not to the TV, not to the player it is for', () => {
  for (const n of [3, 6, 10]) {
    const t = make(n, { seed: n, rest: true });
    assert.ok(!JSON.stringify(t.room.publicSnapshot()).includes('"kind"'), 'nothing in the rest');
    for (const id of t.ids) assert.ok(!t.room.privateSnapshot(id).page);
    t.sent.length = 0;
    t.room.hostSkip();
    let i = 0;
    while (t.room.phase === 'START' && i < 400) {
      tick(START_TICK);
      const id = t.ids[i++ % n];
      if (t.rd.parts.get(id)?.v === undefined && t.rd.parts.has(id)) { if (i % 5 === 0) t.act(id, t.wrong(id)); else t.act(id, t.right(id)); }
      for (const q of t.ids) {
        const { page, part } = t.room.privateSnapshot(q);
        if (page) { assert.notEqual(page.to, q); assert.equal(t.rd.reader.get(page.to), q); assert.equal(page.text, pageOf(t.rd.parts.get(page.to))); }
        if (part) assert.ok(!('rule' in part) && !('with' in part) && !('text' in part));
      }
      if (t.left() < 20_000) t.room.startTimer(60_000, { raw: true });
    }
    assert.equal(t.room.phase, 'OVER');
    const priv = t.sent.filter((m) => m.event === 'player:private');
    assert.ok(priv.some((m) => m.payload.page));
    for (const m of priv) if (m.payload.page) assert.notEqual(m.payload.page.to, m.to);
    // What the whole room gets, the TV included.
    const all = t.sent.filter((m) => m.event !== 'player:private');
    assert.ok(all.length > 5);
    for (const m of all) assert.ok(!/light |Ship’s|Cut |Lever |Tap the|Set it|Ten minus|first\.|"rule"|"with"|"text"|"page"/.test(JSON.stringify({ ...m.payload, settingDefs: 0 })), JSON.stringify(m.payload));
    t.room.destroy();
  }
});

test('right: a lamp, and a new part of another kind within two seconds', () => {
  const t = make(4);
  const [id] = t.ids;
  const was = t.rd.parts.get(id);
  const by = t.rd.reader.get(id);
  t.solve(id);
  assert.equal(t.room.publicSnapshot().done, 1);
  assert.equal(t.room.privateSnapshot(by).page, null);
  t.act(id, t.right(id));
  assert.equal(t.rd.done, 1, 'once');
  tick(NEXT + 2 * START_TICK);
  const p = t.rd.parts.get(id);
  assert.ok(p.n !== was.n && p.kind !== was.kind && p.v === undefined);
  assert.equal(t.room.privateSnapshot(by).page.to, id, 'nobody else was free');
  check(t);
});

test('wrong: 5 seconds, never says who on the TV, and a double tap costs once', () => {
  const t = make(5);
  const [id] = t.ids;
  const left = t.left();
  t.act(id, t.wrong(id));
  t.act(id, t.wrong(id));
  assert.equal(left - t.left(), WRONG.cost);
  assert.equal(t.did('wrong').length, 1);
  t.act(id, t.right(id));
  assert.equal(t.rd.done, 0, 'not at once');
  tick(WRONG.shut + START_TICK);
  t.solve(id);
});

test('nonsense from phones does nothing', () => {
  const t = make(6);
  const left = t.left();
  for (const id of t.ids) {
    for (const v of [undefined, null, 'x', -1, 10, 1.5, NaN, [], [0], [0, 0, 0], [9, 8, 7], {}, 'UP', [[0], 1, 2]]) t.act(id, v);
    t.act(id, t.right(id), -4);
    for (const what of ['tap', 'move', 'flick', 'hold']) t.room.act(id, `player:${what}`, {});
  }
  t.room.act('nobody', 'player:try', { n: 1, v: 1 });
  assert.deepEqual([t.left(), t.rd.done], [left, 0]);
});

test('halfway one light changes: the old answer still counts for a moment, then only the new one', () => {
  let tried = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const t = make(4, { seed });
    const was = { ...t.rd.board };
    for (let i = 0; i < 3; i++) { t.solve(t.ids[i % 2]); tick(NEXT + 300); }
    assert.equal(t.did('lights').length, 0);
    t.solve(t.ids[0]);
    assert.equal(t.did('lights').length, 1);
    assert.equal(t.rd.board.lights.filter((l, i) => l !== was.lights[i]).length, 1);
    assert.deepEqual([t.rd.board.signs, t.rd.board.code], [was.signs, was.code]);
    const hit = t.ids.slice(1).filter((id) => !same(answer(t.rd.parts.get(id), was), t.right(id)));
    if (hit.length) {
      tried += 1;
      const p = t.rd.parts.get(hit[0]);
      if (seed % 2) { tick(MERCY - 200); t.act(hit[0], answer(p, was)); assert.equal(t.did('wrong').length, 0); assert.ok(p.v !== undefined); } else {
        tick(MERCY + START_TICK);
        t.act(hit[0], answer(p, was));
        assert.equal(t.did('wrong').length, 1);
      }
    }
    while (t.room.phase === 'START') { tick(100); for (const id of t.ids) if (t.room.phase === 'START' && t.rd.parts.get(id).v === undefined) t.act(id, t.right(id)); }
    assert.equal(t.did('lights').length, CHANGES);
    t.room.destroy();
  }
  assert.ok(tried >= 27, 'and it nearly always matters to somebody');
});

test('several free at once: they change partners, and it stays a good circle', () => {
  let changed = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const t = make(8, { seed });
    const was = new Map(t.rd.reader);
    for (const id of t.rd.crew.filter((_, i) => i % 2 === 0)) t.solve(id);
    tick(NEXT + 300);
    check(t);
    assert.equal(t.rd.reader.size, 8);
    if (t.rd.crew.some((id) => was.get(id) !== t.rd.reader.get(id))) changed += 1;
    t.room.destroy();
  }
  assert.ok(changed >= 25, `${changed} of 30`);
});

test('somebody drops out: the circle closes, nobody waits for their page, and they can come back', () => {
  for (const n of [4, 6, 10]) {
    const t = make(n, { seed: n });
    const id = t.ids[1];
    const to = [...t.rd.reader].find(([, by]) => by === id)[0];
    const n0 = t.rd.parts.get(to).n;
    t.drop(id);
    tick(AWAY - 500);
    assert.equal(t.rd.reader.get(to), id, 'a blip changes nothing');
    tick(700);
    assert.ok(!t.rd.parts.has(id));
    assert.equal(t.rd.parts.get(to).n, n0, 'the same part');
    assert.equal(t.rd.reader.size, n - 1);
    check(t);
    t.back(id);
    tick(STUCK + 300);
    assert.equal(t.rd.reader.size, n);
    assert.ok(t.rd.parts.get(id).v === undefined);
    check(t);
    t.room.destroy();
  }
});

test('down to two they read to each other, and alone you read your own', () => {
  const t = make(3);
  const [a, b, c] = t.ids;
  t.drop(c);
  tick(AWAY + 200);
  assert.deepEqual([t.rd.reader.get(a), t.rd.reader.get(b)], [b, a]);
  t.solve(a); t.solve(b);
  tick(NEXT + 300);
  assert.deepEqual([t.rd.reader.get(a), t.rd.reader.get(b)], [b, a]);
  t.drop(b);
  tick(AWAY + 200);
  assert.equal(t.room.privateSnapshot(a).page.to, a);
  t.back(b); t.back(c);
  tick(STUCK + 500);
  t.solve(a);
  tick(STUCK + 500);
  check(t);
  assert.equal(t.rd.reader.size, 3);
});

test('removed by the host: with two it goes on, with one it is over', () => {
  const t = make(3);
  t.room.removePlayer(t.ids[2]);
  tick(300);
  assert.equal(t.room.phase, 'START');
  check(t, { mutual: true });
  t.room.removePlayer(t.ids[1]);
  assert.equal(t.room.phase, 'GAME_END');
});

test('a pause: nothing works, and everything has the time it had left', () => {
  const t = make(4);
  const [id] = t.ids;
  t.solve(id);
  tick(500);
  const left = t.left();
  t.room.pauseTimer();
  tick(20_000);
  t.act(t.ids[1], t.right(t.ids[1]));
  assert.equal(t.rd.done, 1);
  assert.ok(t.rd.parts.get(id).v !== undefined, 'no new part in a pause');
  t.room.resumeTimer();
  assert.ok(Math.abs(t.left() - left) <= 1);
  tick(NEXT);
  assert.ok(t.rd.parts.get(id).v === undefined);
});

test('one who walks in later waits. No time left: boom. Skip: it counts', () => {
  const t = make(3);
  const id = t.join('Late');
  tick(200);
  assert.equal(t.room.privateSnapshot(id).working, false);
  assert.ok(!t.room.privateSnapshot(id).page);
  t.act(id, 'up', 1);
  tick(CLOCK.added + 200);
  assert.deepEqual([t.room.phase, t.room.publicSnapshot().outcome], ['OVER', 'boom']);
  const s = make(3);
  s.room.hostSkip();
  assert.deepEqual([s.room.phase, s.room.publicSnapshot().outcome], ['OVER', 'fixed']);
  tick(5_000);
  assert.equal(s.room.phase, 'REST', 'and on to the flight');
});

// ---------- whole rounds ----------
for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
  test(`full rounds with ${n}: the ship starts, and nobody waits long for a part or a page`, () => {
    for (let seed = 1; seed <= 8; seed++) {
      const t = make(n, { seed, bots: true });
      t.room.startTimer(300_000, { raw: true });
      const waits = new Map();
      while (t.room.phase === 'START') {
        tick(START_TICK);
        if (t.room.phase !== 'START') break;
        check(t);
        for (const id of t.ids) {
          const w = t.rd.reader.has(id) ? 0 : (waits.get(id) ?? 0) + START_TICK;
          waits.set(id, w);
          assert.ok(w <= 2_300, `seed ${seed}: ${w} ms without a part`);
        }
      }
      assert.equal(t.room.publicSnapshot().outcome, 'fixed');
      assert.equal(t.rd.done, startsFor(n));
      t.room.destroy();
    }
  });
}

test('phones dropping in and out, with pauses: it can always be finished', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const n = 3 + (seed % 8);
    const t = make(n, { seed, bots: true });
    const { rng } = t.room;
    const alone = new Map();
    for (let i = 0; t.room.phase === 'START' && i < 8_000; i++) {
      tick(START_TICK);
      if (t.room.phase !== 'START') break;
      const here = t.here();
      if (here.length > 1) for (const id of here) {
        assert.ok(t.rd.reader.get(id) !== id || t.rd.reader.get(id) === undefined || (alone.get(id) ?? 0) < 60, 'not their own for long');
        alone.set(id, t.rd.reader.has(id) && t.rd.reader.get(id) !== id ? 0 : (alone.get(id) ?? 0) + 1);
        assert.ok(alone.get(id) < 60, `seed ${seed}: 6 seconds without a reader`);
      }
      const p = t.room.players.get(rng.pick(t.ids));
      if (rng.next() < 0.03) { if (p.connected) t.drop(p.id); else t.back(p.id); }
      if (i % 170 === 169) { t.room.pauseTimer(); tick(1_000); t.room.resumeTimer(); }
      if (t.left() < 40_000) t.room.startTimer(75_000, { raw: true });
    }
    assert.equal(t.room.phase, 'OVER', `seed ${seed}: stuck`);
    t.room.destroy();
  }
});

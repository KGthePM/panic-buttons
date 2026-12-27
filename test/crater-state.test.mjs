// Crater Crashers on the screens: smooth buggies, the camera, the right thumb and the words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIEW, cameraFor, drawOrder, makeMotion, spread } from '../client/src/crater/motion.js';
import { DRIVE, WARM } from '../client/src/crater/drive.js';
import { THUMB, makeThumb } from '../client/src/crater/thumb.js';
import { awardsOf, countTo, heatWord, nth, padWord, placeOf, standings, winTitle } from '../client/src/crater/crater-ui.js';

const live = (t, x, more = {}) => ({ t, b: [['a', x, more.y ?? 0, more.h ?? 0, more.look ?? 'go', 0]], c: [], m: [], off: [] });
// Updates every 50 ms that arrive up to 40 ms late, drawn 60 times a second.
function drive(xAt, ms = 3_000) {
  const m = makeMotion();
  const words = [];
  for (let t = 0; t <= ms; t += 50) words.push([5_000 + t + ((t / 50) % 3) * 20, live(t, Math.round(xAt(t)))]);
  const drawn = [];
  for (let now = 5_000; now < 5_000 + ms; now += 1000 / 60) {
    while (words.length && words[0][0] <= now) { const [at, w] = words.shift(); m.push(w, at); }
    m.step(now);
    drawn.push({ t: now - 5_000, x: m.buggies.get('a').x });
  }
  return drawn;
}

test('a buggy glides: every frame about as far as the last, and close to where it is', () => {
  const drawn = drive((t) => t * 0.5).filter((d) => d.t > 500);
  const steps = drawn.slice(1).map((d, i) => d.x - drawn[i].x);
  const fair = 0.5 * (1000 / 60);
  assert.ok(Math.min(...steps) > fair * 0.6 && Math.max(...steps) < fair * 1.4, `${Math.min(...steps)} to ${Math.max(...steps)}, fair is ${fair}`);
  assert.ok(drawn.every((d) => Math.abs(d.x - d.t * 0.5) < 30));
});

test('it never goes backwards, also when it stops dead in a crater', () => {
  const drawn = drive((t) => Math.min(t, 1_500) * 0.6);
  assert.ok(drawn.every((d, i) => !i || d.x >= drawn[i - 1].x));
  assert.ok(drawn.at(-1).x - 900 < 40);
});

test('no words from the server: it goes on for a moment and then waits. An old word changes nothing', () => {
  const m = makeMotion();
  for (let t = 0; t <= 1_000; t += 50) { m.push(live(t, t * 0.5), t); m.step(t); }
  for (let now = 1_000; now < 4_000; now += 16) m.step(now);
  const { x } = m.buggies.get('a');
  assert.ok(x >= 500 && x < 570, `${x}`);
  m.push(live(400, 200), 4_000);
  assert.equal(m.live.t, 1_000);
  m.push({ ...live(1_050, 525), b: [] }, 4_050); // removed by the host
  m.step(4_066);
  assert.equal(m.buggies.size, 0);
});

test('the camera: the leader always sees far enough ahead, and whoever is home is left out', () => {
  const at = (...list) => new Map(list.map(([x, look = 'go'], i) => [i, { x, y: 0, look }]));
  for (const last of [9_900, 9_000, 5_000]) {
    const cam = cameraFor(at([10_000], [last]), 25_000);
    assert.ok(10_000 - cam <= VIEW.w - 650 && 10_000 - cam > 0, `${last}: ${cam}`);
  }
  assert.ok(cameraFor(at([25_300, 'done'], [20_000]), 25_000) < 20_000);
  assert.equal(cameraFor(new Map(), 25_000), -500);
});

test('lower lanes are drawn later, and arrows at the edge never cover each other', () => {
  const b = new Map([['x', { y: 3 }], ['y', { y: 0.2 }], ['z', { y: 2.9 }]]);
  assert.deepEqual(drawOrder(b, (id) => 'zyx'.indexOf(id)), ['y', 'z', 'x']);
  const out = spread(Array.from({ length: 9 }, (_, i) => ({ id: i, y: 700 })), 46, 767);
  assert.ok(out.every((o, i) => o.y <= 767 && (!i || o.y - out[i - 1].y >= 45.9)));
  assert.deepEqual(spread([], 46, 767), []);
});

test('the right thumb: a tap jumps, a swipe changes lanes, and never both', () => {
  const did = [];
  let timers = [];
  const thumb = makeThumb({ jump: () => did.push('jump'), lane: (by) => did.push(by), later: (fn, ms) => { timers.push({ fn, ms }); return timers.at(-1); }, never: (t) => { timers = timers.filter((q) => q !== t); } });
  const wait = () => { const all = timers; timers = []; all.forEach((t) => t.fn()); };
  const did_ = () => did.splice(0);
  thumb.down(1, 300); thumb.up(1); wait();
  assert.deepEqual(did_(), ['jump']); // quick: once, not again when the time is up
  thumb.down(1, 300); wait();
  assert.deepEqual(did_(), ['jump']); // held: it doesn't wait for the thumb to lift
  thumb.move(1, 200); thumb.up(1);
  assert.deepEqual(did_(), []);
  thumb.down(1, 300); thumb.move(1, 300 - THUMB.moves - 1); wait(); thumb.move(1, 300 - THUMB.lane - 1); thumb.up(1);
  assert.deepEqual(did_(), [-1]);
  thumb.down(1, 300); thumb.move(1, 330); thumb.move(1, 360); thumb.move(1, 395); thumb.up(1);
  assert.deepEqual(did_(), [1, 1]); // a long one is two lanes
  thumb.down(1, 300); thumb.move(2, 100); thumb.up(2); // that's the other hand
  assert.deepEqual(did_(), []);
  thumb.clear(); wait();
  assert.deepEqual(did_(), []);
});

test('words: the count, the heat, the pad and the places', () => {
  assert.deepEqual([9_000, 7_500, 6_001, 5_999, 5_001, 5_000, 4_300, 4_200].map((left) => countTo(10_000, 15_000 - left)), [3, 3, 2, 1, 1, 0, 0, null]);
  assert.equal(countTo(null, 5), null);
  const go = { look: 'go', heat: 10 };
  assert.deepEqual([heatWord(go, false), heatWord(go, true), heatWord({ ...go, heat: 60 }), heatWord({ ...go, heat: 85 }), heatWord({ look: 'stall', heat: 90 })], ['Hold', 'Go, go!', 'Hot and fast', 'Too hot, let go!', 'Stalled!']);
  assert.deepEqual([{ warn: 'meteor', air: true }, { warn: 'crater', air: true }, { warn: 'cow' }, { warn: null }].map(padWord), ['METEOR! JUMP!', 'Whee!', 'COW!', 'JUMP']);
  assert.deepEqual([1, 2, 3, 4, 10].map(nth), ['1st', '2nd', '3rd', '4th', '10th']);
  const players = [['a', 'Ana', 10], ['b', 'Ben', 16], ['c', 'Cy', 10]].map(([id, name, score]) => ({ id, name, score, pending: false }));
  const st = { players, end: { winners: ['b'], order: [['b'], ['a', 'c'], ['gone']], awards: [{ award: 'cows', n: 1, ids: ['a', 'gone'] }, { award: 'stalls', n: 3, ids: ['gone'] }] } };
  assert.deepEqual(standings(st).map((r) => [r.id, r.place]), [['b', 1], ['a', 2], ['c', 2]]);
  assert.deepEqual(['b', 'a', 'c', 'x'].map((id) => placeOf(st, id)), [1, 2, 2, null]);
  assert.equal(winTitle(st), 'Ben wins!');
  assert.equal(winTitle({ players, end: { winners: [] } }), 'No winner this time');
  assert.deepEqual(awardsOf(st).map((a) => [a.who, a.value]), [['Ana', 'hit 1 cow']]);
});

test('red comes early enough to let go: at least 0.8 s before it stalls', () => {
  assert.ok(((100 - WARM.red) / DRIVE.heatUp) * 1000 >= 800);
  assert.ok(WARM.yellow < WARM.red);
});

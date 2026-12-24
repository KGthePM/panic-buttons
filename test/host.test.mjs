// The show host: the intro, waiting for a sentence to end, and what a moment is worth.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Room } from '../server/engine/Room.js';
import { hostTalks } from '../server/engine/host.js';
import { modes } from '../server/modes/index.js';
import { LONGEST, breakMoment, endMoment, lookMoment, worthSaying } from '../client/src/dontmove/host.js';

// What Nell calls PLAYER_COLORS (client/src/ui.jsx), in that order.
const PLAYER_COLORS_ORDER = ['Gold', 'Mint', 'Purple', 'Blue', 'Coral', 'Lime', 'Pink', 'Teal', 'Sand', 'White'];
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const CLIPS = read('../client/src/audio/host-clips.json');
const SCRIPT = read('../scripts/dj_script.json').games;
import * as wire from '../client/src/hotwire/host.js';
import { pieces } from '../client/src/audio/captions.js';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());

function make({ tv = true, djs = true, game = 'dont-move' } = {}) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes, roomCode: 'HOST', seed: 3 });
  if (tv) room.tvSockets.add('tv');
  room.radio.djs = djs;
  room.pickMode(game);
  room.addBots(4);
  return room;
}
const left = (room) => room.timer.endsAt - Date.now();

test('every line in the script is recorded, with its captions', () => {
  assert.deepEqual(Object.keys(CLIPS), Object.keys(SCRIPT));
  const files = [];
  for (const [game, moments] of Object.entries(SCRIPT)) {
    assert.ok(modes[game], game);
    for (const [moment, lines] of Object.entries(moments)) {
      const said = CLIPS[game][moment].map((c) => c.turns.map((t) => `${t.who}: ${t.text}`));
      assert.deepEqual(said, lines.map((l) => [l].flat()), `${game} ${moment}: run scripts/render_djs.py --game ${game}`);
      for (const c of CLIPS[game][moment]) { files.push(c.file); assert.ok(c.turns.every((t, i) => t.at < c.s && (i === 0 ? t.at === 0 : t.at > c.turns[i - 1].at))); }
    }
  }
  assert.deepEqual(readdirSync(new URL('../client/public/audio/host/', import.meta.url)).sort(), files.sort());
});

test('during a race nobody says run, hold or let go, and every difficulty has short lines', () => {
  const dm = CLIPS['dont-move'];
  for (const moment of ['caught', 'caught-leader', 'caught-many', 'caught-again', 'rocket', 'color', 'nobody', 'mirror', 'whistle', 'out']) {
    for (const c of dm[moment]) for (const t of c.turns) assert.doesNotMatch(t.text, /\b(run|hold|let go|stop|go now)\b/i);
  }
  for (const max of Object.values(LONGEST)) assert.ok(dm.caught.filter((c) => c.s <= max).length >= 5);
  assert.equal(dm.color.length, PLAYER_COLORS_ORDER.length);
  dm.color.forEach((c, i) => assert.ok(c.turns[0].text.startsWith(PLAYER_COLORS_ORDER[i])));
});

test('the intro: long the first time, short after that, none without a TV or with the DJs off', () => {
  const room = make();
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.deepEqual(room.publicSnapshot().intro, { again: false });
  hostTalks(room, { phase: 'INTRO', round: 0, ms: 15_000 });
  mock.timers.tick(14_900);
  assert.equal(room.phase, 'INTRO');
  mock.timers.tick(200);
  assert.equal(room.phase, 'READY');
  assert.equal(room.publicSnapshot().intro, null);
  room.endGame();
  room.startGame();
  assert.deepEqual(room.publicSnapshot().intro, { again: true });
  room.hostSkip();
  assert.equal(room.phase, 'READY');
  for (const without of [{ tv: false }, { djs: false }]) {
    const quiet = make(without);
    quiet.startGame();
    assert.equal(quiet.phase, 'READY');
  }
});

test('a TV that says nothing holds nobody up, and leaving during the intro breaks nothing', () => {
  const room = make();
  room.startGame();
  mock.timers.tick(3_100);
  assert.equal(room.phase, 'READY');
  const other = make();
  other.startGame();
  for (const p of other.seats().slice(1)) other.removePlayer(p.id);
  assert.equal(other.phase, 'GAME_END');
});

test('a phase waits for the end of a sentence, and nothing else does', () => {
  const room = make();
  room.startGame();
  room.hostSkip();
  const talk = (ms, extra) => hostTalks(room, { phase: room.phase, round: room.round, ms, ...extra });
  talk(1_000);
  assert.equal(left(room), 3_000, 'never shorter');
  talk(6_000, { round: 9 });
  talk(6_000, { phase: 'BREAK' });
  talk('6000');
  assert.equal(left(room), 3_000);
  talk(6_000);
  assert.equal(left(room), 6_000);
  talk(9e9);
  assert.equal(left(room), 25_000);
  room.hostSkip();
  assert.equal(room.phase, 'LIVE');
  const race = left(room);
  talk(200_000);
  assert.equal(left(room), race, 'a race never gets longer');
  room.pauseTimer();
  assert.doesNotThrow(() => talk(5_000));
});

test('a look: the best thing that happened wins', () => {
  const runners = { a: { caught: 1, k: 1 }, b: { caught: 2, k: 1 }, c: { caught: 1, k: 3 } };
  const hit = (id, d = 10, more) => ({ id, d, ...more });
  const say = (hits, more) => lookMoment({ hits, runners, ...more }, () => 0.9);
  assert.equal(say([]), 'nobody');
  assert.equal(say([hit('a', 10, { saved: true })]), 'mirror');
  assert.equal(say([hit('a')]), 'caught');
  assert.equal(lookMoment({ hits: [hit('a')], runners }, () => 0.1), 'color');
  assert.equal(say([hit('b')]), 'caught-again');
  assert.equal(say([hit('c')]), 'rocket');
  assert.equal(say([hit('a')], { whistled: true }), 'whistle');
  assert.equal(say([hit('a')], { sudden: true }), 'out');
  assert.equal(say([hit('a', 80)], { places: { b: 40 } }), 'caught-leader');
  assert.equal(say([hit('a', 80)], { places: { b: 90 } }), 'caught');
  assert.equal(say([hit('a'), hit('b'), hit('c')]), 'caught-many');
  assert.equal(worthSaying('caught', { quietFor: 5_000 }, () => 0), false);
  assert.equal(worthSaying('mirror', { quietFor: 5_000 }, () => 0.99), true);
  assert.equal(worthSaying('caught', { first: true }, () => 0.99), true);
});

test('between races and at the end: what really happened, else a bit', () => {
  const order = [{ id: 'a', place: 1, points: 5 }, { id: 'b', place: 2, points: 4 }];
  const about = (result, more) => breakMoment({ result: { why: 'finish', order, closest: null, ...result }, runners: { a: { caught: 1 } }, ...more }, () => 0).moment;
  assert.equal(about({}), 'between');
  assert.equal(about({ why: 'time' }), 'time-up');
  assert.equal(about({}, { runners: { a: { caught: 3 } } }), 'comeback');
  assert.equal(about({}, { runners: { a: { caught: 0 } } }), 'clean');
  assert.equal(about({}, { before: 'a' }), 'same-winner');
  assert.equal(about({}, { before: 'a', said: ['same-winner'] }), 'between');
  assert.equal(about({ closest: { margin: -20 } }), 'grace');
  assert.equal(about({ closest: { margin: 60 } }), 'close-call');
  assert.equal(about({ closest: { margin: 400 } }), 'between');
  assert.equal(endMoment({}), null);
  assert.equal(endMoment({ winners: ['a', 'b'] }), 'tie');
  assert.equal(endMoment({ winners: ['a'], stats: { a: { caught: 4 }, b: { caught: 2 } } }), 'winner-worst');
  assert.equal(endMoment({ winners: ['a'], stats: { a: { caught: 2 }, b: { caught: 2 } } }), 'winner');
});

// ---------- Hot Wire ----------
const HW = CLIPS['hot-wire'];

test('Hot Wire: while the wire is live nobody says a number, a direction or an order', () => {
  for (const moment of ['live', 'bicker', 'speech', 'static']) {
    for (const c of HW[moment]) for (const t of c.turns) assert.doesNotMatch(t.text, /\b(left|right|up|dots?|pattern|two|three|four|five|six|seven|eight|nine|pass it)\b/i);
  }
  assert.equal(HW.color.length, PLAYER_COLORS_ORDER.length);
  HW.color.forEach((c, i) => assert.ok(c.turns[0].text.startsWith(PLAYER_COLORS_ORDER[i])));
  // Whoever was cut off complains, or it's a line that fits everybody.
  for (const who of ['Lefty', 'The Other Lefty', 'Roxy Fuse']) for (const i of wire.complaint(who)) assert.ok(HW.interrupted[i]);
  for (const i of [0, 1, 2, 3]) assert.equal(HW.interrupted[i].turns[0].who, 'The Other Lefty');
});

test('Hot Wire: the first round is quiet, and so is the one after two with talking', () => {
  assert.equal(wire.liveTalk({ round: 1 }, () => 0), null);
  assert.equal(wire.liveTalk({ round: 5, streak: 2 }, () => 0), null);
  assert.equal(wire.liveTalk({ round: 2 }, () => 0.9), null);
  assert.deepEqual(wire.liveTalk({ round: 2 }, () => 0), { moment: 'speech', at: 18_000 });
  assert.equal(wire.liveTalk({ round: 5 }, () => 0).at, 18_000 * 1.35);
  assert.equal(wire.liveTalk({ round: 5, difficulty: 'easy' }, () => 0).at, 18_000);
  assert.equal(wire.nextStreak({ streak: 1, spoke: false }), 0);
  assert.equal(wire.nextStreak({ streak: 0, spoke: true }, () => 0.9), 1);
  assert.equal(wire.nextStreak({ streak: 0, spoke: true }, () => 0.1), 2);
  assert.equal(wire.worthStatic({ planned: true }, () => 0), false);
  assert.equal(wire.worthStatic({ spoke: true }, () => 0), false);
  assert.equal(wire.worthStatic({ streak: 2 }, () => 0), false);
});

test('Hot Wire: one reaction to a boom, the best one', () => {
  const boom = { id: 'a', livesLeft: 2, out: false };
  const p = (from, to) => ({ from, to });
  const base = { round: 4, boom, left: 4, maxLives: 3, passes: [p('b', 'c'), p('c', 'a')] };
  const after = (more, rnd = () => 0.9) => wire.afterBoom({ ...base, ...more }, rnd)?.moment ?? null;
  assert.equal(after(), null, 'mostly nothing');
  assert.equal(after({}, () => 0.5), 'between');
  assert.equal(after({}, () => 0.1), 'color');
  assert.equal(after({ spoke: true }, () => 0.1), null);
  assert.equal(after({ round: 1 }), 'first-boom');
  assert.equal(after({ round: 1, streak: 2 }), null);
  assert.equal(after({ clutch: ['b'] }), 'clutch');
  assert.equal(after({ clutch: ['b'], said: ['clutch'] }), null);
  assert.equal(after({ passes: [p('a', 'b'), p('b', 'a')] }), 'boomerang');
  assert.equal(after({ passes: [p('a', 'b'), p('b', 'a')], left: 2 }), null, 'with two it always comes back');
  assert.equal(after({ passes: [] }), 'never-moved');
  assert.equal(after({ passes: null }), null, 'a TV that came late knows nothing');
  assert.equal(after({ jammed: ['a'] }), 'haunted');
  assert.equal(after({ before: 'a' }), 'same-victim');
  assert.equal(after({ boom: { ...boom, livesLeft: 1 } }), 'last-life');
  const out = { id: 'a', livesLeft: 0, out: true };
  assert.equal(after({ boom: out }), 'first-spark');
  assert.equal(after({ boom: out, left: 2, cut: true, streak: 2 }), 'two-left');
  assert.equal(after({ boom: out, left: 1, cut: true }), null, 'the winner is next');
  assert.equal(after({ cut: true, spoke: true, clutch: ['b'] }), 'interrupted');
  assert.equal(wire.endMoment({}), null);
  assert.equal(wire.endMoment({ winner: 'a', booms: [{ id: 'b' }] }), 'winner-clean');
  assert.equal(wire.endMoment({ winner: 'a', booms: [{ id: 'a' }] }, { lives: { a: 1 }, maxLives: 3 }), 'winner-last-life');
  assert.equal(wire.endMoment({ winner: 'a', booms: [{ id: 'a' }] }, { lives: { a: 2 }, maxLives: 3 }), 'winner');
});

test('Hot Wire: the intro, and somebody leaving during it', () => {
  const room = make({ game: 'hot-wire' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => room.publicSnapshot());
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO', 'three are enough to go on');
  hostTalks(room, { phase: 'INTRO', round: 0, ms: 9_000 });
  mock.timers.tick(9_100);
  assert.equal(room.phase, 'ARM');
  room.hostSkip();
  assert.equal(room.phase, 'LIVE');
  const fuse = room.timer.endsAt;
  hostTalks(room, { phase: 'LIVE', round: 1, ms: 24_000 });
  assert.equal(room.timer.endsAt, fuse, 'talking never touches the fuse');
  room.hostSkip();
  hostTalks(room, { phase: 'BOOM', round: 1, ms: 4_000 });
  assert.equal(left(room), 4_000);
  const small = make({ game: 'hot-wire' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
});

test('captions come in pieces that fit, in order, with nothing lost', () => {
  for (const lines of Object.values(HW)) for (const c of lines) {
    const all = c.turns.flatMap((t, i) => {
      const cut = pieces(t, c.turns[i + 1]?.at ?? c.s, 40);
      assert.equal(cut.map((x) => x.text).join(' '), t.text);
      return cut;
    });
    for (const x of all) assert.ok(x.text.length <= 40, x.text);
    all.forEach((x, i) => assert.ok(x.at < c.s && (i === 0 || x.at > all[i - 1].at)));
  }
});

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

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());

function make({ tv = true, djs = true } = {}) {
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
  const room = new Room({ io, modes, roomCode: 'HOST', seed: 3 });
  if (tv) room.tvSockets.add('tv');
  room.radio.djs = djs;
  room.pickMode('dont-move');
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

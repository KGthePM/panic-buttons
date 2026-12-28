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
import * as moon from '../client/src/highmoon/host.js';
import * as rocket from '../client/src/rocket/host.js';
import * as sewer from '../client/src/sewer/host.js';
import * as mayday from '../client/src/mayday/host.js';
import * as ugga from '../client/src/ugga/host.js';
import * as ufo from '../client/src/ufo/host.js';
import * as customs from '../client/src/customs/host.js';
import * as nueve from '../client/src/crater/host.js';
import { TRACKS } from '../client/src/crater/tracks.js';
import { justDealt } from '../client/src/mayday/mayday-state.js';
import { CHURN, FAKE_MS } from '../server/engine/quick-tap.js';
import { replayAt } from '../client/src/highmoon/moon-state.js';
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
    assert.ok(modes[game] || ['lobby', 'total', 'teams'].includes(game), game);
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
  assert.equal(left(room), 30_000);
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
  assert.deepEqual(wire.liveTalk({ round: 2 }, () => 0), { moment: 'speech', at: 12_500 * 0.95 });
  assert.equal(wire.liveTalk({ round: 5 }, () => 0).at, 12_500 * 1.35 * 0.8);
  assert.equal(wire.liveTalk({ round: 5, difficulty: 'easy' }, () => 0).at, 10_000);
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

// ---------- High Moon ----------
const HM = CLIPS['high-moon'];

test('High Moon: the lines fit the game', () => {
  assert.equal(HM.color.length, PLAYER_COLORS_ORDER.length);
  HM.color.forEach((c, i) => assert.ok(c.turns[0].text.startsWith(PLAYER_COLORS_ORDER[i])));
  // A fake out is over well before the next thing can happen, and never sounds like the real one.
  for (const c of HM['fake-out']) { assert.ok(c.s <= 2.2, c.file); assert.doesNotMatch(c.turns[0].text, /\b(draw|shoot|fire|zap|now|bell)\b/i); }
  // Dante is out of his jar or in it. Either way every moment has something to say.
  for (const inJar of [true, false]) {
    for (const [moment, lines] of Object.entries(HM)) if (moment !== 'dante-jarred') assert.ok(lines.some(moon.fitsDante(inJar)), moment);
  }
  assert.ok(HM['dante-jarred'].every(moon.fitsDante(true)));
  assert.ok(!HM['fake-out'].filter(moon.fitsDante(true)).some((c) => c.dj.startsWith('Dante')));
});

test('High Moon: one reaction to a draw, the best one', () => {
  const zap = (id, target, t = 450) => ({ id, target, t, what: 'zap' });
  const result = { duel: false, sheriff: [], back: [], steps: [zap('a', 'b')], gone: ['b'], fastest: { id: 'a', ms: 450 }, sundown: false, fooled: null };
  const after = (r, more, rnd = 0.1) => moon.afterDraw({ result: { ...result, ...r }, next: 'draw', ...more }, () => rnd);
  const about = (...a) => after(...a)?.moment ?? null;
  assert.equal(moon.afterDraw({ result: null }), null, 'somebody left');
  assert.equal(about({}), 'color');
  assert.equal(about({}, {}, 0.9), null);
  assert.equal(about({}, { next: 'ride' }), null);
  assert.equal(about({}, { streak: 2 }), null);
  assert.equal(about({ back: ['a', 'b'], sheriff: ['a', 'b'], fooled: 'host' }, { faker: 'Tank' }), 'early-all');
  const early = { sheriff: ['b'], steps: [], fastest: null, fooled: 'host' };
  assert.deepEqual(after(early, { faker: 'Dante Sparks', dante: true }), { moment: 'fell-for-it', only: [3] });
  assert.equal(about(early, { faker: 'Ruby Nightcap' }), 'early');
  assert.equal(about({}, { dante: true, next: 'duel', streak: 2 }), 'dante-jarred');
  assert.equal(about({ sundown: true, gone: [] }), 'sundown');
  assert.equal(about({ duel: true, gone: [], steps: [{ id: 'a', target: 'b', what: 'miss' }] }, { next: 'duel' }), 'duel-tie');
  assert.equal(about({}, { next: 'duel', streak: 2 }, 0.9), 'duel', 'the first duel always');
  assert.equal(about({}, { next: 'duel', streak: 2, said: ['duel'] }, 0.9), null);
  assert.equal(about({ sheriff: ['b'], steps: [], fooled: 'rattle' }), 'rattle');
  assert.equal(about({ sheriff: ['b', 'c'], steps: [] }), 'early-many');
  assert.equal(about({ steps: [zap('a', 'b'), zap('b', 'c'), zap('c', 'd')], gone: ['b', 'c', 'd'] }), 'zap-many');
  assert.equal(about({}, { payback: true }), 'payback');
  assert.equal(about({}, { payback: true, said: ['payback'] }), 'color');
  assert.equal(about({ steps: [zap('a', 'b'), { id: 'c', target: 'shield', what: 'shield' }] }), 'wasted-shield');
  assert.equal(about({ steps: [], gone: [], fastest: null }), 'nobody');
});

test('High Moon: the ride and the end', () => {
  const order = [{ id: 'a', place: 1 }, { id: 'b', place: 2 }];
  const ride = (more) => moon.rideMoment({ order, out: [{ id: 'b', by: 'a' }], ...more }, () => 0.1);
  assert.equal(ride(), 'ride');
  assert.equal(ride({ order: [] }), null);
  assert.equal(ride({ order: [order[0], { id: 'b', place: 1 }] }), 'ride-shared');
  assert.equal(ride({ result: { duel: true, sheriff: ['b'] } }), 'ride-gift');
  assert.equal(ride({ last: { winner: 'a', first: 'b' } }), 'ride-again');
  assert.equal(ride({ last: { winner: 'a', first: 'b' }, said: ['ride-again'] }), 'ride');
  assert.equal(ride({ last: { winner: 'b', first: 'a' } }), 'ride-comeback');
  assert.equal(ride({ out: [{ id: 'b', by: null }] }), 'ride-no-zaps');
  const end = (e, g) => moon.endMoment(e, { bounties: 3, bountiesWon: { a: 1 }, ...g }, () => 0.1);
  assert.equal(end({}), null);
  assert.equal(end({ winners: ['a', 'b'] }), 'tie');
  assert.equal(end({ winners: ['a'] }), 'winner');
  assert.equal(end({ winners: ['b'] }), 'winner-no-cow');
  assert.equal(end({ winners: ['a'] }, { bountiesWon: { a: 3 } }), 'winner-all');
  assert.equal(end({ winners: ['a'], grudge: {} }), 'winner-grudge');
});

test('High Moon: the replay waits for the punchline and stays where it was', () => {
  const room = make({ game: 'high-moon' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO');
  room.hostSkip();
  assert.equal(room.phase, 'READY');
  for (let i = 0; i < 9_000 && room.phase !== 'REPLAY'; i++) {
    if (room.phase === 'DRAW') hostTalks(room, { phase: 'DRAW', round: 1, ms: 20_000 });
    mock.timers.tick(10);
  }
  assert.equal(room.phase, 'REPLAY', 'talking never holds up a draw');
  mock.timers.tick(500);
  const at = () => { const st = room.publicSnapshot(); return replayAt(st, Date.now()); };
  const before = at();
  hostTalks(room, { phase: 'REPLAY', round: 1, ms: 15_000 });
  assert.equal(left(room), 15_000);
  assert.equal(at(), before);
  const small = make({ game: 'high-moon' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
});

test('High Moon: some fake outs are the hosts, but not without a TV or with the DJs off', () => {
  const kinds = (options) => {
    const room = make({ game: 'high-moon', ...options });
    const seen = [];
    const emit = room.emitRoom.bind(room);
    room.emitRoom = (e, p) => { if (e === 'moon:fake') seen.push(p); emit(e, p); };
    for (let game = 0; game < 12; game++) {
      room.startGame();
      for (let i = 0; i < 60_000 && room.phase !== 'GAME_END'; i++) mock.timers.tick(20);
    }
    assert.ok(seen.length > 10);
    assert.ok(seen.every((f) => !(f.rattle && f.kind === 'host')));
    return seen.filter((f) => f.kind === 'host').length / seen.length;
  };
  const share = kinds();
  assert.ok(share > 0.15 && share < 0.6, `${share}`);
  assert.equal(kinds({ tv: false }), 0);
  assert.equal(kinds({ djs: false }), 0);
});

// ---------- Last Rocket Out ----------
const LRO = CLIPS['last-rocket-out'];

test('Last Rocket Out: the lines fit the game', () => {
  assert.equal(LRO.color.length, PLAYER_COLORS_ORDER.length);
  LRO.color.forEach((c, i) => assert.ok(c.turns[0].text.startsWith(PLAYER_COLORS_ORDER[i])));
  // A word about a burp is over before the lava can go calm, and sounds like no instruction.
  for (const c of [...LRO.burp, ...LRO['burp-sent']]) {
    assert.ok(rocket.BURP_AT + c.s * 1000 < FAKE_MS + CHURN, c.file);
    assert.doesNotMatch(c.turns[0].text, /\b(jump|tap|go|now|calm|rock)\b/i);
  }
});

test('Last Rocket Out: one reaction to a splash, the best one', () => {
  const result = { final: false, landed: ['a', 'b', 'c', 'd'], fallen: ['e'], fastest: { id: 'a', ms: 450 }, closest: null, fooled: [] };
  const about = (r, more, mem, rnd = 0.1) => rocket.splashMoment({ round: 2, jumps: 1, alive: ['a', 'b', 'c', 'd'], result: { ...result, ...r }, ...more }, mem, () => rnd);
  assert.equal(rocket.splashMoment({ result: null, alive: [] }), null, 'somebody left');
  assert.equal(about(), 'color');
  assert.equal(about({}, {}, {}, 0.9), null);
  assert.equal(about({}, {}, { streak: 2 }), null);
  assert.equal(about({}, { round: 1 }, {}, 0.9), 'first-splash');
  assert.equal(about({}, { alive: ['a', 'b'] }, { streak: 2 }, 0.9), 'two-left', 'the first time always');
  assert.equal(about({}, { alive: ['a', 'b'] }, { streak: 2, said: ['two-left'] }, 0.9), null);
  assert.equal(about({}, { last: { first: 'e' } }), 'same-first');
  assert.equal(about({ fooled: ['e'] }, { slipped: ['e'] }), 'burped-in');
  assert.equal(about({}, { slipped: ['e'] }), 'slipped-in');
  assert.equal(about({}, { slipped: ['e'] }, { said: ['slipped-in'] }), 'color');
  assert.equal(about({}, { slipped: ['a'] }), 'slipped-safe');
  assert.equal(about({ fallen: ['e', 'f'] }), 'splash-many');
  assert.equal(about({ fallen: ['e', 'f'] }, {}, { said: ['splash-many'] }), null, 'color and splash are about one');
  assert.equal(about({}, { jumps: 2 }), 'first-spectator');
  assert.equal(about({}, { jumps: 2, alive: ['a', 'b', 'c'] }), 'color');
  assert.equal(about({ closest: { ms: 12 } }), 'photo-finish');
  assert.equal(about({}, { bounced: ['e'] }), 'bounced');
  assert.equal(about({ fastest: { ms: 300 } }), 'fastest');
  assert.equal(about({ fastest: { ms: 1_200 } }), 'slowpokes');
});

test('Last Rocket Out: the shore, the launch and the end', () => {
  const order = [{ id: 'a', place: 1 }, { id: 'b', place: 2 }];
  const result = { final: true, landed: ['a'], fallen: ['b'] };
  const launch = (more, mem) => rocket.launchMoment({ order, result, ...more }, mem, () => 0.1);
  assert.equal(launch(), 'launch');
  assert.equal(launch({ order: [] }), null);
  assert.equal(launch({ order: [order[0], { id: 'b', place: 1 }], result: null }), 'launch-shared');
  assert.equal(launch({ result: { ...result, final: false } }), 'launch-free');
  assert.equal(launch({ result: null }), 'launch', 'the others left');
  assert.equal(launch({ slipped: ['b'] }), 'launch-gift');
  assert.equal(launch({ last: { winner: 'a' } }), 'launch-again');
  assert.equal(launch({ last: { winner: 'a' } }, { said: ['launch-again'] }), 'launch');
  assert.equal(launch({ last: { winner: 'b', first: 'a' } }), 'launch-comeback');
  assert.equal(rocket.shoreMoment({ round: 1, runs: 1 }, () => 0), null);
  assert.equal(rocket.shoreMoment({ round: 3, runs: 3 }, () => 0.1), 'last-run');
  assert.equal(rocket.shoreMoment({ round: 2, runs: 3 }, () => 0.1), 'between');
  const end = (e, won, runs = 3) => rocket.endMoment(e, { runs, runsWon: won }, () => 0.1);
  assert.equal(end({}), null);
  assert.equal(end({ winners: ['a', 'b'] }), 'tie');
  assert.equal(end({ winners: ['a'] }, { a: 1 }), 'winner');
  assert.equal(end({ winners: ['a'] }, { b: 3 }), 'winner-no-rocket');
  assert.equal(end({ winners: ['a'] }, { a: 3 }), 'winner-all');
  assert.equal(end({ winners: ['a'] }, { a: 1 }, 1), 'winner');
  assert.equal(end({ winners: ['a'], stats: { b: { burped: 2 } } }, { a: 1 }), 'winner-burper');
});

test('Last Rocket Out: the intro, a splash that waits, and a jump that never does', () => {
  const room = make({ game: 'last-rocket-out' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO');
  room.hostSkip();
  assert.equal(room.phase, 'READY');
  mock.timers.tick(3_600);
  assert.equal(room.phase, 'JUMP');
  const { endsAt } = room.timer;
  hostTalks(room, { phase: 'JUMP', round: 1, ms: 24_000 });
  assert.equal(room.timer.endsAt, endsAt);
  for (let i = 0; i < 9_000 && room.phase === 'JUMP'; i++) mock.timers.tick(10);
  assert.equal(room.phase, 'SPLASH');
  assert.ok(Array.isArray(room.publicSnapshot().result.fooled));
  hostTalks(room, { phase: 'SPLASH', round: 1, ms: 7_000 });
  assert.equal(left(room), 7_000);
  const small = make({ game: 'last-rocket-out' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
});

test('Sewer Slap: short words during a round, none that sound like an instruction', () => {
  const lines = CLIPS['sewer-slap'];
  for (const moment of ['live', 'king-hit', 'knockout', ...Object.keys(sewer.DELAY)]) {
    assert.ok(lines[moment].length >= 4, moment);
    for (const c of lines[moment]) {
      assert.ok(c.s < 3.2 && c.turns.length === 1, c.file);
      assert.doesNotMatch(c.turns[0].text, /\b(slap|tap|hit|now|wait|stop|hands off)\b/i);
    }
  }
  assert.equal(lines.color.length, PLAYER_COLORS_ORDER.length);
  lines.color.forEach((c, i) => assert.match(c.turns[0].text, new RegExp(`^${PLAYER_COLORS_ORDER[i]}\\b`)));
  // Tank stays stuck until this very line (useHost.js)
  assert.deepEqual(Object.values(lines).flat().filter((c) => c.turns.some((t) => t.text.startsWith('I\'m out!'))).map((c) => c.file), ['sewer-slap-winner-1.mp3']);
  for (const c of lines['intro-gentle']) assert.doesNotMatch(c.turns.map((t) => t.text).join(' '), /never the cop/i);
});

test('Sewer Slap: what a pop, a round and a game are worth', () => {
  const pop = (kind, why, more) => ({ kind, done: { why, ...more } });
  const about = (p, mem, rnd = 0.1) => sewer.popMoment(p, mem, () => rnd);
  assert.equal(about(pop('dweller', 'hit')), null);
  assert.equal(about(pop('cop', 'hit')), 'cop');
  assert.equal(about(pop('cop', 'hit'), {}, 0.9), null);
  assert.equal(about(pop('golden', 'hit')), 'golden');
  assert.equal(about(pop('golden', 'hit', { bonus: 2 })), 'streak');
  assert.equal(about(pop('dweller', 'hit'), { king: { health: 3 } }), 'king-hit');
  assert.equal(about(pop('dweller', 'hit'), { king: { health: 0 } }), null);
  assert.equal(about(pop('gator', 'escaped')), 'gator-away');
  assert.equal(about(pop('dweller', 'escaped'), { misses: 1 }), null);
  assert.equal(about(pop('dweller', 'escaped'), { misses: 2 }), 'escaped');
  assert.equal(about(pop('cop', 'escaped'), { misses: 5 }), null, 'that was right');
  assert.equal(about(pop('dweller', 'stuck'), { misses: 5 }), null);
  assert.equal(sewer.quipsIn({ roundType: 'normal', round: 1 }), 1);
  assert.equal(sewer.quipsIn({ roundType: 'sudden', round: 6 }), 0);

  assert.equal(sewer.introMoment({ settings: { difficulty: 'gentle' } }), 'intro-gentle');
  assert.equal(sewer.introMoment({ settings: { difficulty: 'hard' } }), 'intro');
  const ready = (difficulty, more) => sewer.readyMoment({ roundType: 'normal', round: 1, settings: { difficulty }, ...more }, () => 0.1);
  assert.equal(ready('normal'), null);
  assert.equal(ready('hard'), 'gator-tip');
  assert.equal(ready('extra'), 'fake-tip');
  assert.equal(ready('hard', { round: 2 }), null);
  assert.equal(ready('normal', { roundType: 'mayhem', round: 5 }), 'mayhem');

  const best = { by: 'a', r: 400 };
  const pause = (more, mem, rnd = 0.1) => sewer.breakMoment({ round: 2, difficulty: 'normal', players: [{ id: 'a', score: 10 }, { id: 'b', score: 8 }, { id: 'c', score: 7 }], result: { best, deltas: { a: 3, b: 3, c: 3 } }, ...more }, mem, () => rnd);
  assert.equal(pause(), 'tank-bonked');
  assert.equal(pause({}, { said: ['tank-bonked'] }), 'color');
  assert.equal(pause({}, {}, 0.9), 'between');
  assert.equal(pause({}, { streak: 2 }), null);
  assert.equal(pause({ round: 1 }), 'first-break');
  assert.equal(pause({ result: { best: null, deltas: { a: -2 } } }, { streak: 2 }), 'nobody');
  assert.equal(pause({ result: { best, deltas: { a: 9, b: 1, c: 1 } } }), 'comeback');
  assert.equal(pause({ result: { best, deltas: { a: 3, b: -1, c: 3 } } }), 'minus');
  assert.equal(pause({ cops: { b: 2 } }), 'cop-many');
  assert.equal(pause({ lastBest: 'a' }), 'same-hand');
  assert.equal(pause({ lastBest: 'a' }, { said: ['same-hand'] }), 'tank-bonked');
  assert.equal(pause({ players: [{ id: 'a', score: 20 }, { id: 'b', score: 8 }] }), 'runaway');
  assert.equal(pause({ round: 3, players: [{ id: 'a', score: 9 }, { id: 'b', score: 8 }] }), 'close');
  assert.equal(pause({ result: { best: { by: 'a', r: 240 }, deltas: { a: 3, b: 3, c: 3 } } }), 'fastest');

  const players = [{ id: 'a', score: 9 }, { id: 'b', score: 4 }];
  const end = (e, rnd = 0) => sewer.endMoment({ winners: ['a'], players, difficulty: 'normal', ...e }, () => rnd);
  assert.equal(end({ winners: [] }), null);
  assert.equal(end({ winners: ['a', 'b'] }), 'tie');
  assert.equal(end(), 'winner');
  assert.equal(end({ stats: { a: { cops: 2 }, b: { cops: 1 } } }), 'winner-cops');
  assert.equal(end({ stats: { b: { cops: 1 } } }), 'winner-clean');
  assert.equal(end({ stats: { a: { golden: 3 } } }), 'winner-golden');
  assert.equal(end({ king: { health: 2 } }), 'king-lives');
  assert.equal(end({ king: { health: 0 } }), 'king-down');
  assert.equal(end({ king: { health: 0 } }, 0.9), 'winner');
  assert.equal(end({ players: [players[0], { id: 'b', score: -1 }] }), 'last-minus');
});

test('Sewer Slap: the intro, a break that waits, and a round that never does', () => {
  const room = make({ game: 'sewer-slap' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO');
  room.hostSkip();
  assert.equal(room.phase, 'RING');
  room.hostSkip();
  assert.equal(room.phase, 'READY');
  hostTalks(room, { phase: 'READY', round: 1, ms: 6_000 });
  assert.equal(left(room), 6_000);
  room.hostSkip();
  assert.equal(room.phase, 'LIVE');
  const { endsAt } = room.timer;
  hostTalks(room, { phase: 'LIVE', round: 1, ms: 24_000 });
  assert.equal(room.timer.endsAt, endsAt);
  room.hostSkip();
  assert.equal(room.phase, 'BREAK');
  hostTalks(room, { phase: 'BREAK', round: 1, ms: 9_000 });
  assert.equal(left(room), 9_000);
  const small = make({ game: 'sewer-slap' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
  assert.doesNotThrow(() => small.publicSnapshot());
});

// ---------- Mayday ----------
test('Ugga Ugga: what a rest, the headcount and the end are worth', () => {
  const rest = (more, said, rnd = 0.4) => ugga.restMoment({ round: 2, grabbed: ['a'], ...more }, said, () => rnd);
  assert.equal(rest({ round: 1 }), null, 'the intro was just now');
  assert.equal(rest({}).moment, 'dusk');
  assert.equal(rest({ round: 3 }).moment, 'night');
  assert.equal(rest({ grabbed: ['a', 'b', 'a'], seen: { freed: 1 } }).moment, 'twice');
  assert.equal(rest({ seen: { freed: 1, nose: 2 } }).moment, 'freed');
  assert.equal(rest({ seen: { freed: 1, nose: 2 } }, ['freed']).moment, 'nose', 'each once a game');
  assert.equal(rest({ last: { wrong: 4, over: 0 } }).moment, 'wrong-words');
  assert.equal(rest({ last: { wrong: 3, over: 1 } }).moment, 'dusk');
  assert.equal(rest({ grabbed: [] }).moment, 'nobody-yet');
  assert.equal(rest({ mouth: 2 }).moment, 'mouth-two');
  assert.equal(rest({ mouth: 1 }).moment, 'mouth');

  const home = (more, rnd = 0.5) => ugga.homeMoment({ outcome: 'home', round: 3, grabbed: ['a'], ...more }, () => rnd);
  assert.equal(home({}), 'home');
  assert.equal(home({ grabbed: [] }), 'home-untouched');
  assert.equal(home({ missing: 2 }), 'missing');
  assert.equal(home({ missing: 1 }, 0.3), 'missing-one');
  assert.equal(home({ missing: 1 }, 0.1), 'missing-nigel');
  assert.equal(home({ outcome: 'extinct', round: 1 }), 'extinct-early');
  assert.equal(home({ outcome: 'extinct' }), 'extinct');
  assert.equal(home({ outcome: null }), null);

  const end = (more, rnd = 0.5) => ugga.endMoment({ outcome: 'home', stats: {}, ...more }, () => rnd);
  assert.equal(end({ outcome: 'extinct' }).moment, 'museum');
  assert.equal(end({}, 0.05).moment, 'bag');
  assert.equal(end({ told: true }, 0.05).moment, 'bag-phone');
  assert.equal(end({ missing: 1 }, 0.05), null);
  assert.equal(end({}), null);
  assert.deepEqual(end({ stats: { a: { calls: 9, inside: 9_000, tooMany: 2, bonks: 2 }, b: {} } }).only, [0, 1, 2, 3]);
  assert.deepEqual(end({ stats: { a: { calls: 9 }, b: { calls: 9 }, c: { bonks: 2 } } }).only, [3], 'nobody is the one when two are');
});

test('Ugga Ugga: the lines fit the game', () => {
  const clips = CLIPS['ugga-ugga'];
  const text = (moment, i) => clips[moment][i].turns.map((t) => t.text).join(' ');
  for (const [i, about] of [/yelled so well/, /in my mouth/, /pushed when nobody/, /hitting my nose/].entries()) assert.match(text('tribe', i), about);
  // While somebody is in her mouth, only Nigel can talk clearly.
  const muffled = ['mouth', 'mouth-two', 'missing', 'missing-one', 'missing-nigel', 'extinct', 'extinct-nigel', 'extinct-early'];
  for (const moment of muffled) for (const { turns } of clips[moment]) for (const t of turns) assert.notEqual(t.who, 'Brenda', `${moment}: ${t.text}`);
  // A leg like that, with somebody in there: the one line picked is his too.
  for (const about of [{ grabbed: ['a', 'a'] }, { last: { wrong: 0, over: 2 } }, { last: { wrong: 4, over: 0 } }]) {
    const { moment, only } = ugga.restMoment({ round: 2, mouth: 1, grabbed: ['a'], ...about }, [], () => 0.1);
    assert.ok(clips[moment][only].turns.every((t) => t.who === 'Nigel Fossil'), moment);
  }
  // He puts his glasses on after her third turn.
  assert.match(clips.bag[0].turns[3].text, /Oh\. Hello/);
});

test('Ugga Ugga: the intro, a rest that waits, and a leg that never does', () => {
  const room = make({ game: 'ugga-ugga' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO');
  room.hostSkip();
  assert.equal(room.phase, 'REST');
  hostTalks(room, { phase: 'REST', round: 1, ms: 14_000 });
  assert.equal(left(room), 14_000);
  room.hostSkip();
  assert.equal(room.phase, 'LEG');
  const { endsAt } = room.timer;
  hostTalks(room, { phase: 'LEG', round: 1, ms: 90_000 });
  assert.equal(room.timer.endsAt, endsAt);
  const small = make({ game: 'ugga-ugga' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
  assert.doesNotThrow(() => small.publicSnapshot());
});

test('This UFO Will Blow: what a rest, the landing and the end are worth', () => {
  const oops = { burnt: 0, boom: 0, floor: 1, steam: 0, ouch: 0 }; // something small went wrong
  const rest = (more, said, rnd = 0.4) => ufo.restMoment({ round: 2, left: 40_000, tally: oops, ...more }, said, () => rnd);
  assert.equal(rest({ round: 1, left: 0, tally: null }, [], 0), 'repair', 'no time on the clock yet is not a short time');
  assert.deepEqual([2, 3, 4].map((round) => rest({ round })), ['hands', 'start', 'fly']);
  assert.equal(rest({ left: 9_000 }), 'low');
  assert.equal(rest({ left: 9_000 }, ['low']), 'hands');
  assert.equal(rest({ tally: { ...oops, boom: 1, burnt: 5 } }), 'bomb');
  assert.equal(rest({ tally: { ...oops, burnt: 3 } }), 'burnt');
  assert.equal(rest({ tally: { ...oops, burnt: 3 } }, [], 0.9), 'hands');
  assert.equal(rest({ round: 3, tally: { ...oops, ouch: 1 } }), 'squashed');
  assert.equal(rest({ round: 3, tally: { ...oops, floor: 0 } }), 'clean');
  assert.equal(rest({ round: 4, tally: { ...oops, floor: 0, wrong: 1 } }), 'fly');
  assert.equal(rest({ left: 80_000 }), 'early');
  assert.equal(rest({ left: 80_000, settings: { difficulty: 'cadet' } }), 'hands');

  const over = (more, rnd = 0.6) => ufo.overMoment({ outcome: 'home', round: 4, left: 30_000, stars: 2, ...more }, () => rnd);
  assert.equal(over({ outcome: 'fixed', round: 2 }), null);
  assert.equal(over(), 'home');
  assert.equal(over({ left: 3_000, stars: 1 }), 'home-barely');
  assert.equal(over({ stars: 3 }, 0.1), 'home-stars');
  assert.equal(over({ outcome: 'boom', round: 1, left: 0 }), 'boom-first');
  assert.equal(over({ outcome: 'boom', round: 2, left: 0 }, 0.1), 'boom');
  assert.equal(over({ outcome: 'boom', left: 0 }, 0.1), 'boom-flight');

  const end = (more, rnd = 0.4) => ufo.endMoment({ outcome: 'home', stats: {}, ...more }, () => rnd);
  assert.equal(end({ outcome: null }), null);
  assert.equal(end().moment, 'quiet');
  assert.equal(end({ outcome: 'boom' }), null);
  assert.deepEqual(end({ presser: 'a', stats: { a: { works: 9, shots: 3 }, b: { works: 7, pages: 4, burnt: 4 } } }), { moment: 'crew', only: [0, 1, 2, 3, 4] });
  assert.deepEqual(end({ presser: 'a', stats: { a: { works: 9 }, b: { works: 9 }, c: { burnt: 1 } } }).only, [0], 'nobody is the one when two are');
});

test('This UFO Will Blow: the story takes an evening, in the right order', () => {
  let story = null;
  let now = 1_000_000;
  const play = (outcome = 'home') => {
    story = ufo.nextGame(story, now += 600_000);
    const moment = ufo.endMoment({ outcome, stats: {}, story }, () => 0.1)?.moment;
    story = ufo.nextStep(story, moment);
    return moment;
  };
  assert.deepEqual([play(), play(), play()], ['quiet', 'quiet', 'how']);
  assert.equal(play('boom'), undefined, 'the rest only when they get home');
  assert.deepEqual([play(), play(), play()], ['button', 'lid', 'quiet']);
  play();
  now += 24 * 3_600_000;
  assert.equal(play(), 'quiet', 'yesterday does not count');
});

test('This UFO Will Blow: the lines fit the game', () => {
  const clips = CLIPS.ufo;
  const text = (moment, i = 0) => clips[moment][i].turns.map((t) => t.text).join(' ');
  for (const [i, about] of [/pressed the button/, /burnt nearly everything/, /did all the work/, /reading voice/, /on that cannon/].entries()) assert.match(text('crew', i), about);
  assert.match(text('how'), /How are you/);
  assert.match(text('button'), /really for/);
  assert.match(text('lid'), /turns to the left/);
  assert.ok(Object.values(clips).flat().every((c) => c.s < 24), 'the server waits 25 seconds at most');
  assert.doesNotMatch(CLIPS.lobby.open[0].turns[0].text, /(six|seven|eight|nine) games/i, 'no number, so it never has to be recorded again');
});

test('This UFO Will Blow: the intro, a rest that waits, and a round that never does', () => {
  const room = make({ game: 'ufo' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.hostSkip();
  assert.equal(room.phase, 'PRESS');
  const press = room.timer.endsAt;
  hostTalks(room, { phase: 'PRESS', round: 0, ms: 20_000 });
  assert.equal(room.timer.endsAt, press, 'the button is timed to the second');
  mock.timers.tick(press - Date.now() + 10);
  assert.equal(room.phase, 'REST');
  hostTalks(room, { phase: 'REST', round: 1, ms: 18_000 });
  assert.equal(left(room), 18_000);
  room.hostSkip();
  assert.equal(room.phase, 'REPAIR');
  const { endsAt } = room.timer;
  hostTalks(room, { phase: 'REPAIR', round: 1, ms: 24_000 });
  assert.equal(room.timer.endsAt, endsAt);
  const small = make({ game: 'ufo' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
  assert.doesNotThrow(() => small.publicSnapshot());
});

test('Mayday: what a calm, the finale and the end are worth', () => {
  const calm = (more, said, rnd = 0.1) => mayday.calmMoment({ round: 2, from: 40, ...more }, said, () => rnd);
  assert.equal(calm({ round: 1, from: undefined }), null, 'the intro was just now');
  assert.equal(calm(), 'calm-one');
  assert.equal(calm({ round: 3 }), 'calm-last');
  assert.equal(calm({ from: 80 }), 'calm-full');
  assert.equal(calm({ from: 80 }, [], 0.9), 'calm-one');
  assert.equal(calm({ from: 80, round: 3 }, ['calm-full']), 'calm-last');
  assert.equal(calm({ from: 0 }), 'calm-dry');
  assert.equal(calm({ monsters: 1 }), 'calm-monster');
  assert.equal(calm({ down: { a: 1, b: 1 } }), 'calm-one');
  assert.equal(calm({ down: { a: 2 } }), 'calm-knocked');

  const end = (more, rnd = 0.1) => mayday.finaleMoment({ outcome: 'rescued', round: 3, storms: 3, water: 40, difficulty: 'rough', ...more }, () => rnd);
  assert.equal(end({ outcome: null }), null);
  assert.equal(end().moment, 'rescued');
  assert.equal(end({ water: 85, difficulty: 'hurricane' }).moment, 'rescued-barely');
  assert.equal(end({ difficulty: 'hurricane' }).moment, 'rescued-hurricane');
  assert.deepEqual(end({ water: 0 }), { moment: 'rescued-dry', only: null });
  assert.deepEqual(end({ water: 6 }), { moment: 'rescued-dry', only: [0, 1] });
  assert.equal(end({ outcome: 'sunk', round: 1 }).moment, 'sunk-early');
  assert.deepEqual(end({ outcome: 'sunk', round: 3 }), { moment: 'sunk', only: null });
  // Two lines are only true now and then. They're picked by their place in the list.
  const text = (moment, i) => CLIPS.mayday[moment][i].turns.map((t) => t.text).join(' ');
  assert.match(text('sunk', 1), /four minutes/);
  assert.ok(!end({ outcome: 'sunk', round: 2 }).only.includes(1));
  assert.match(text('rescued-dry', 2), /Not a drop/);
  assert.match(text('crew', 0), /pumped/);
  assert.match(text('crew', 1), /lying down/);

  const over = (more, rnd = 0.3) => mayday.endMoment({ outcome: 'rescued', pumped: { ids: ['a'], n: 20 }, down: { ids: ['b'], n: 2 }, ...more }, () => rnd);
  assert.equal(over({ outcome: null }), null);
  assert.equal(over({}, 0.05).moment, 'dinner');
  assert.notEqual(over({ outcome: 'sunk' }, 0.05).moment, 'dinner');
  assert.deepEqual(over(), { moment: 'crew', only: [0, 1] });
  assert.deepEqual(over({ down: { ids: ['b', 'c'], n: 2 } }), { moment: 'crew', only: [0] });
  assert.equal(over({ pumped: null, down: null }), null);
  assert.equal(over({}, 0.9), null);
});

test('Mayday: the intro, a calm that waits, and a storm that never does', () => {
  const room = make({ game: 'mayday' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO');
  room.hostSkip();
  assert.equal(room.phase, 'CALM');
  hostTalks(room, { phase: 'CALM', round: 1, ms: 14_000 });
  assert.equal(left(room), 14_000);
  assert.ok(justDealt(room.publicSnapshot(), Date.now()));
  mock.timers.tick(2_600);
  assert.ok(!justDealt(room.publicSnapshot(), Date.now()), 'the reels stop on time, also in a longer calm');
  room.hostSkip();
  assert.equal(room.phase, 'STORM');
  const { endsAt } = room.timer;
  hostTalks(room, { phase: 'STORM', round: 1, ms: 24_000 });
  hostTalks(room, { phase: 'STORM', round: 1, ms: 90_000 });
  assert.equal(room.timer.endsAt, endsAt);
  const small = make({ game: 'mayday' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
  assert.doesNotThrow(() => small.publicSnapshot());
});

// ---------- Space Customs ----------
const crate = (item, fate = 'passed', more = {}) => ({ item, fate, claim: null, xrayed: false, ...more });
test('Space Customs: what a round was worth, and only what is true', () => {
  const what = (past, tips = 0, freed = false) => customs.whatHappened({ past, tips }, freed);
  assert.deepEqual(what([crate('map'), crate('rocks')]), ['honest']);
  assert.deepEqual(what([crate('cow', 'caught', { claim: 'socks' })]), ['cow-caught', 'said-socks']);
  assert.deepEqual(what([crate('hole', 'passed', { claim: 'hole', xrayed: true })], 1), ['hole-through', 'truth', 'xray', 'tip']);
  assert.ok(what([crate('socks', 'wasted'), crate('anvil', 'wasted'), crate('eggs')]).includes('all-wrong'));
  assert.ok(!what([crate('socks', 'wasted'), crate('eggs', 'caught')]).includes('all-wrong'));
  assert.ok(what([crate('cow', 'caught'), crate('ducks', 'caught')]).includes('all-right'));
  assert.ok(what([crate('cow'), crate('eggs'), crate('ducks')]).includes('nobody-caught'));
  assert.ok(what([crate('map', 'passed', { claim: 'cow' })]).includes('lie'));
  assert.ok(!what([crate('map', 'passed', { claim: 'map' })]).includes('lie'));
  assert.ok(what([crate('toaster')]).includes('toaster-through'));
  assert.ok(!what([crate('toaster'), crate('toaster', 'wasted')], 0, true).some((m) => m.startsWith('toaster')), 'he knows they are legal now');
});

test('Space Customs: one story and one guest a game, never after the last round', () => {
  const past = [crate('cow'), crate('socks', 'wasted'), crate('eggs', 'caught')];
  const names = new Set(Object.keys(CLIPS['space-customs']));
  for (const rounds of [3, 4, 6]) for (let i = 0; i < 300; i++) {
    let story = customs.nextGame(null, 1);
    const game = { said: [], story: false, guest: false };
    let stories = 0; let guests = 0;
    for (let round = 1; round <= rounds; round++) {
      const line = customs.revealMoment({ past, tips: 1, round, rounds }, game, story);
      if (!line) continue;
      assert.ok(names.has(line.moment), line.moment);
      const guest = customs.GUESTS.includes(line.moment);
      if (guest || line.moment === 'duchess') assert.ok(round < rounds);
      if (guest) { guests += 1; game.guest = true; } else if (line.moment === 'duchess') { stories += 1; game.story = true; } else { assert.ok(!game.said.includes(line.moment), 'not twice in a game'); game.said.push(line.moment); }
      story = customs.afterLine(story, line);
    }
    assert.equal(stories, 1, 'the Duchess always comes');
    assert.ok(guests <= 1);
  }
  assert.equal(customs.revealMoment({ past: [], tips: 0, round: 1, rounds: 3 }, { said: [] }, customs.nextGame(null, 1)), null);
});

test('Space Customs: the stories go in order, and the ending waits for all of it', () => {
  const end = { winners: ['a'], awards: [] };
  const jail = [{}];
  let s = customs.nextGame(null, 1_000);
  for (const step of [0, 1, 2]) {
    assert.notEqual(customs.endMoment({ end, jail }, s, () => 0).moment, 'x-ray-eyes');
    const line = customs.revealMoment({ past: [crate('cow')], tips: 0, round: 2, rounds: 3 }, { said: [], guest: true }, s, () => 0);
    assert.deepEqual(line, { moment: 'duchess', only: step });
    s = customs.afterLine(s, line);
  }
  s = customs.nextGame(s, 1_000 + 86_400_000);
  assert.equal(s.duchess, 3, 'it goes on another evening');
  assert.equal(customs.endMoment({ end, jail }, s, () => 0).moment, 'x-ray-eyes');
  s = customs.afterLine(s, { moment: 'x-ray-eyes' });
  const after = customs.revealMoment({ past: [crate('cow')], tips: 0, round: 2, rounds: 3 }, { said: [], guest: true }, s, () => 0);
  assert.notEqual(after.moment, 'duchess', 'no mystery left tonight');
  assert.equal(customs.nextGame(s, s.at + 86_400_000).duchess, 0, 'another evening starts over');
  // The guests, one after another. Pete is free only after he was told, and then it isn't told again.
  let g = customs.nextGame(null, 1_000);
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const line = customs.revealMoment({ past: [crate('map', 'passed', { claim: 'map' })], tips: 0, round: 1, rounds: 3 }, { said: [], guest: false }, g, () => 0);
    if (!customs.GUESTS.includes(line.moment)) break;
    seen.push(line.moment + (line.only ?? ''));
    g = customs.afterLine(g, line);
  }
  assert.deepEqual(seen, ['tank-cow', 'pete0', 'ruby-parcel', 'pete1', 'tank-sandwich', 'ruby-jar', 'ruby-cards', 'tank-cow']);
});

test('Space Customs: the end only says what is true', () => {
  const s = customs.nextGame(null, 1);
  const say = (more, rnd = 0.5) => customs.endMoment({ end: { winners: ['a'], awards: [] }, jail: [{}], ...more }, s, () => rnd);
  assert.equal(say({ end: null }), null);
  assert.equal(say({ end: { winners: [] } }), null);
  assert.equal(say().moment, 'end');
  assert.equal(say({ jail: [] }).moment, 'end-empty');
  assert.equal(say({ jail: Array(12).fill({}) }, 0.1).moment, 'end-full');
  assert.equal(say({ end: { winners: ['a', 'b'], awards: [] } }).moment, 'end-tie');
  const awards = [{ award: 'smuggler', n: 3, ids: ['a'] }, { award: 'inspector', n: 9, ids: ['a', 'b'] }, { award: 'wasted', n: 1, ids: ['c'] }, { award: 'liar', n: 2, ids: ['b'] }];
  assert.deepEqual(say({ end: { winners: ['a'], awards } }), { moment: 'about', only: [0, 3] });
  const clips = CLIPS['space-customs'];
  assert.deepEqual(clips.about.map((c) => c.turns[0].text.match(/more past him|drives me|opening crates|lies the way/)?.[0]), ['more past him', 'drives me', 'opening crates', 'lies the way']);
  for (const c of clips.pack) assert.ok(c.s < 8, 'short: they have to pack');
});

test('Space Customs: the intro, a reveal that waits without starting over, and a gate that never does', () => {
  const room = make({ game: 'space-customs' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO', 'somebody left, the rest still listens');
  room.hostSkip();
  assert.equal(room.phase, 'DEAL');
  room.hostSkip();
  for (const phase of ['PACK', 'BELT']) {
    assert.equal(room.phase, phase);
    const { endsAt } = room.timer;
    hostTalks(room, { phase, round: 1, ms: 20_000 });
    assert.equal(room.timer.endsAt, endsAt);
    room.hostSkip();
  }
  assert.equal(room.phase, 'REVEAL');
  const { revealAt } = room.publicSnapshot();
  assert.equal(revealAt, Date.now());
  hostTalks(room, { phase: 'REVEAL', round: 1, ms: 20_000 });
  assert.equal(left(room), 20_000);
  assert.equal(room.publicSnapshot().revealAt, revealAt, 'or the lines would come in all over again');
  room.destroy();
});

// ---------- Crater Crashers ----------
// A race as the TV sees it: buggies as [id, x, look], best first.
function watching(more = {}) {
  const track = TRACKS[0];
  const w = nueve.watchRace({ track, rnd: () => 0, ...more });
  const live = (t, buggies, m = []) => w.push('live', { t, b: buggies.map(([id, x, look = 'go']) => [id, x, 0, 0, look, 0]), c: [], m, off: [] }, t);
  const did = (t, what, e = {}) => w.push('did', { what, ...e }, t);
  live(0, [['a', 0], ['b', -90]]);
  return { w, track, live, did, facts: () => w.facts() };
}
const PACK = [['a', 5_000], ['b', 4_800], ['c', 4_600]];

test('Crater Crashers: short in the race, with every line a moment can have', () => {
  const clips = CLIPS['crater-crashers'];
  for (const moment of ['leader', 'crater', 'cow', 'sky-cow', 'meteor', 'saved', 'stall', 'stall-flag', 'bump', 'pile-up', 'herd', 'shower-over', 'flag']) {
    assert.ok(clips[moment]?.length, moment);
    for (const c of clips[moment]) { assert.ok(c.s < 3.6, c.file); assert.equal(c.turns.length, 1); }
  }
  for (const [moment, only] of nueve.STEPS) assert.ok(clips[moment][only], `${moment} ${only}`);
  for (const m of ['sunny', 'gerald', 'commander', 'miles']) assert.equal(clips[m].length, nueve.STEPS.filter(([s]) => s === m).length, `every ${m} line is in the order`);
  for (const c of Object.values(clips).flat()) assert.ok(c.s < 25);
});

test('Crater Crashers: the race. Quiet at the start, between lines and over every warning', () => {
  let q = watching();
  q.live(2_000, PACK);
  assert.equal(q.did(2_000, 'stall', { id: 'b' }), null, 'too early');
  q.live(6_000, PACK);
  assert.equal(q.did(6_000, 'stall', { id: 'b' }).say, 'stall');
  q.w.said('stall', 6_000, 2_000);
  assert.equal(q.did(13_000, 'spin', { id: 'b', why: 'crater' }), null, 'they just talked');
  assert.equal(q.did(17_000, 'stall', { id: 'c' }), null, 'once a track');
  assert.equal(q.did(17_000, 'spin', { id: 'b', why: 'crater' }).say, 'crater');
  // a meteor: whoever talks stops, and nobody starts while it's in the air
  assert.deepEqual(q.did(20_000, 'meteor', { by: 'b', on: 'a' }), { hush: true });
  assert.equal(q.did(20_500, 'spin', { id: 'c', why: 'cow' }), null);
  q.live(21_600, PACK, [[9, 5_000, 0, 300, 'a']]);
  assert.equal(q.did(21_600, 'spin', { id: 'c', why: 'cow' }), null, 'another one is still coming');
  q.live(23_000, PACK);
  assert.equal(q.did(23_000, 'spin', { id: 'b', why: 'meteor' }), null, 'not in first place');
  assert.equal(q.did(24_500, 'spin', { id: 'a', why: 'meteor' }).say, 'meteor');
  // the herd
  q = watching();
  q.live(10_000, PACK);
  assert.deepEqual(q.did(10_000, 'herd', { in: 2_000 }), { hush: true });
  assert.equal(q.did(11_900, 'stall', { id: 'b' }), null);
  assert.equal(q.live(12_100, PACK), null);
  assert.equal(q.live(13_900, PACK).say, 'herd');
  // the shower: quiet from the warning until the rings are gone
  q = watching();
  q.live(10_000, PACK);
  assert.deepEqual(q.did(10_000, 'shower'), { hush: true });
  q.live(11_000, PACK, [[9, 5_000, 0, 900, null]]);
  assert.equal(q.did(12_500, 'stall', { id: 'b' }), null, 'between two rings');
  assert.equal(q.live(13_500, PACK), null);
  assert.equal(q.live(13_700, PACK).say, 'shower-over');
  // the last seconds tick
  q = watching();
  q.live(50_000, PACK);
  q.did(50_000, 'finish', { id: 'a', place: 1 });
  assert.equal(q.did(53_000, 'stall', { id: 'b' }).say, 'stall');
  assert.equal(q.did(57_000, 'stall', { id: 'b' }), null);
  // never more than five
  q = watching();
  q.live(6_000, PACK);
  ['a', 'b', 'c', 'd', 'e'].forEach((m) => q.w.said(m, 0, 0));
  assert.equal(q.did(60_000, 'stall', { id: 'b' }), null);
  assert.equal(watching({ once: ['bump'] }).did(9_000, 'bump', { id: 'b' }), null);
});

test('Crater Crashers: a new leader, a pile-up, the flag, and what they remember', () => {
  const { track, live, did, facts } = watching();
  live(5_000, PACK);
  live(6_000, [['b', 5_100], ['a', 5_050], ['c', 4_600]]);
  assert.equal(live(6_500, PACK), null, 'half a second in front is nothing');
  assert.equal(live(12_000, [['c', 9_000], ['a', 8_900], ['b', 8_000]]).say, 'leader');
  for (const [t, id] of [[13_000, 'a'], [13_300, 'b']]) did(t, 'spin', { id, why: 'crater' });
  assert.equal(did(13_600, 'spin', { id: 'c', why: 'cow', sky: true }).say, 'pile-up');
  live(30_000, [['c', track.length / 2 + 10], ['a', 12_000], ['b', 11_000]]);
  const near = track.length - 1_000;
  assert.equal(live(50_000, [['c', near], ['a', near - 100], ['b', near - 900]]).say, 'flag');
  assert.equal(did(50_100, 'stall', { id: 'c' }).say, 'stall-flag');
  assert.deepEqual(facts(), { stalls: 1, cows: 1, sky: true, lost: ['c'], back: 'b', whole: true });
});

const track1 = (more = {}) => {
  const results = [['a', 58_000], ['b', 59_000], ['c', 60_000], ['d', 61_000]].map(([id, time], i) => ({ id, time, place: i + 1 }));
  return { results, races: [results], track: 'flats', round: 1, tracks: 3, ...more };
};
const FACTS = { stalls: 1, cows: 1, sky: false, lost: [], back: 'd', whole: true };
test('Crater Crashers: after a track they only say what is true', () => {
  const what = (st = {}, f = {}) => nueve.whatHappened(track1(st), { ...FACTS, ...f });
  assert.deepEqual(what(), []);
  assert.deepEqual(what({}, { stalls: 0 }), ['no-stalls']);
  assert.deepEqual(what({}, { stalls: 0, whole: false }), [], 'the TV came in halfway');
  assert.deepEqual(what({}, { stalls: 5, lost: ['b'], back: 'a', sky: true }), ['lost-it', 'from-the-back', 'cow-on-a-friend', 'many-stalls']);
  assert.deepEqual(what({}, { lost: ['a'] }), [], 'they won it after all');
  assert.deepEqual(what({ track: 'cows' }, { cows: 0 }), ['no-cows']);
  const close = track1().results.map((r) => ({ ...r, time: r.id === 'd' ? null : 58_000 + r.place * 100 }));
  assert.deepEqual(what({ results: close, races: [close] }), ['photo', 'not-home']);
  const { races: [r] } = track1();
  assert.deepEqual(what({ round: 2, races: [r, r] }), ['same-winner']);
  assert.deepEqual(what({ round: 3, races: [r, r, r] }), [], 'that would give the podium away');
  assert.deepEqual(nueve.whatHappened(track1(), null), []);
  assert.deepEqual(what({ results: track1().results.map((r) => ({ ...r, time: null })) }, { stalls: 0 }), [], 'the host ended it');
});

test('Crater Crashers: one step of the stories a game, in order, and never before the podium', () => {
  const names = CLIPS['crater-crashers'];
  let story = nueve.storyOf(null);
  const steps = [];
  let endings = 0;
  for (let n = 0; n < 200; n++) {
    const game = { said: [], step: false, facts: { ...FACTS, stalls: n % 6 } };
    for (let round = 1; round <= 3; round++) {
      const line = nueve.resultsMoment(track1({ round, track: TRACKS[round - 1].id, races: [1, 2, 3].slice(0, round).map(() => track1().results) }), game, story);
      if (!line) continue;
      assert.ok(names[line.moment]?.[line.only ?? 0], line.moment);
      if (nueve.isStep(line)) { assert.ok(round < 3); game.step = true; steps.push([line.moment, line.only]); } else { assert.ok(!game.said.includes(line.moment)); game.said.push(line.moment); }
      story = nueve.afterLine(story, line);
    }
    assert.ok(game.step, 'every game has one');
    const end = nueve.endMoment({ end: { winners: ['a'], awards: [] }, races: [track1().results], tracks: 3 }, story);
    if (end.moment === 'houston') { endings += 1; assert.ok(steps.some(([m, i]) => m === 'commander' && i === 2)); }
    story = nueve.afterLine(story, end);
    assert.ok(names[end.moment]);
  }
  steps.forEach((s, i) => assert.deepEqual(s, nueve.STEPS[i % nueve.STEPS.length]));
  assert.ok(endings > 5 && endings <= 200 / nueve.STEPS.length + 1, `${endings} endings`);
});

test('Crater Crashers: over the podium', () => {
  const won = (...ids) => ids.map((id) => [{ id, place: 1 }, { id: id === 'a' ? 'b' : 'a', place: 2 }]);
  const say = (end, races, story = {}, rnd = 0.5) => nueve.endMoment({ end: end && { awards: [], ...end }, races, tracks: 3 }, nueve.storyOf(story), () => rnd);
  assert.equal(say(null, []), null);
  assert.equal(say({ winners: [] }, []), null);
  assert.equal(say({ winners: ['a'] }, won('a', 'b', 'a')).moment, 'podium');
  assert.equal(say({ winners: ['a'] }, won('a', 'a', 'a')).moment, 'podium-all');
  assert.equal(say({ winners: ['a'] }, won('a', 'a')).moment, 'podium', 'one was skipped');
  assert.equal(say({ winners: ['a'] }, won('b', 'c', 'b')).moment, 'podium-none');
  assert.equal(say({ winners: ['a', 'b'] }, won('a', 'b', 'c')).moment, 'podium-tie');
  assert.equal(say({ winners: ['a'] }, won('a', 'b', 'a'), { houston: true }).moment, 'houston');
  const awards = [{ award: 'stalls', n: 5, ids: ['a'] }, { award: 'cows', n: 9, ids: ['a', 'b'] }, { award: 'landed', n: 1, ids: ['c'] }, { award: 'streak', n: 12, ids: ['b'] }];
  assert.deepEqual(say({ winners: ['a'], awards }, won('a', 'b', 'a')), { moment: 'about', only: [0, 3] });
  assert.deepEqual(CLIPS['crater-crashers'].about.map((c) => c.turns[0].text.match(/stood still|cow, after|dropped rocks|crater after/)?.[0]), ['stood still', 'cow, after', 'dropped rocks', 'crater after']);
});

test('Crater Crashers: the intro, results that wait, and a race that never does', () => {
  const room = make({ game: 'crater-crashers' });
  room.startGame();
  assert.equal(room.phase, 'INTRO');
  assert.doesNotThrow(() => { room.publicSnapshot(); room.mode.privateView(room, room.seats()[0].id); });
  room.removePlayer(room.seats()[3].id);
  assert.equal(room.phase, 'INTRO', 'somebody left, the rest still listens');
  room.hostSkip();
  for (const phase of ['GRID', 'RACE']) {
    assert.equal(room.phase, phase);
    const { endsAt } = room.timer;
    hostTalks(room, { phase, round: 1, ms: 29_000 });
    assert.equal(room.timer.endsAt, endsAt);
    room.hostSkip();
  }
  assert.equal(room.phase, 'RESULTS');
  hostTalks(room, { phase: 'RESULTS', round: 1, ms: 15_000 });
  assert.equal(left(room), 15_000);
  room.destroy();
  const small = make({ game: 'crater-crashers' });
  small.startGame();
  for (const p of small.seats().slice(1)) small.removePlayer(p.id);
  assert.equal(small.phase, 'GAME_END');
  assert.doesNotThrow(() => small.publicSnapshot());
});

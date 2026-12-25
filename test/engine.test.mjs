// The engine without a real network: seats, host, lobby button, timers, secrets.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room, MAX_SEATS } from '../server/engine/Room.js';

// A tiny game: one phase, one secret, one action.
const toy = {
  id: 'toy', name: 'Toy', minPlayers: 3, maxPlayers: 8, firstPhase: 'PLAY',
  settings: [{ key: 'speed', label: 'Speed', options: ['slow', 'fast'], default: 'slow', validate: (v) => ['slow', 'fast'].includes(v) }],
  newGame: () => ({ taps: 0 }),
  onPlayerKicked: (room, id) => { room.gameData.kicked = id; },
  phases: {
    PLAY: {
      onEnter: (room) => room.startTimer(10_000),
      onTimeout: (room) => { if (room.gameData.bug) throw new Error('boom'); return { to: 'GAME_END' }; },
      actions: { 'player:tap': (room) => { room.gameData.taps += 1; } },
    },
    GAME_END: {},
  },
  publicView: (room) => ({ taps: room.gameData.taps }),
  privateView: (_room, id) => ({ secret: `secret-${id}` }),
};

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());
const tick = (ms) => mock.timers.tick(ms);

function make(names = []) {
  const sent = [];
  const sockets = new Map();
  const io = { sockets: { sockets }, to: () => ({ emit: (event, payload) => sent.push({ to: 'room', event, payload: structuredClone(payload) }) }) };
  const room = new Room({ io, modes: { toy, other: { ...toy, id: 'other' }, crew: { ...toy, id: 'crew', name: 'Crew', bots: false } }, roomCode: 'TEST', seed: 1 });
  let n = 0;
  const join = (name, token) => {
    const socket = { id: `s${++n}`, data: {}, join() {}, leave() { this.left = true; }, emit(event, payload) { sent.push({ to: this.data.playerId, event, payload: structuredClone(payload) }); } };
    sockets.set(socket.id, socket);
    const res = room.joinPlayer({ socket, name, token });
    room.checkReady();
    return { ...res, socket };
  };
  const ids = names.map((name) => join(name).player.id);
  return { room, join, sent, ids, drop: (id) => room.markDisconnected(room.players.get(id).socketId) };
}
const press = (room, ids) => ids.forEach((id) => room.pressReady(id));

test('a room starts on the picker; everyone pressing the button starts the game', () => {
  const { room, ids } = make(['Kai', 'Ana', 'Jo']);
  assert.equal(room.phase, 'PICK');
  assert.ok(!room.pickMode('toy').error);
  assert.equal(room.phase, 'LOBBY');
  press(room, ids.slice(0, 2));
  assert.equal(room.phase, 'LOBBY');
  press(room, [ids[2], ids[2]]);
  assert.equal(room.phase, 'COUNTDOWN');
  tick(3_000);
  assert.equal(room.phase, 'PLAY');
});

test('the button never starts a game with too few or too many players', () => {
  const few = make(['Kai', 'Ana']);
  few.room.pickMode('toy');
  press(few.room, few.ids);
  assert.equal(few.room.phase, 'LOBBY');
  assert.match(few.room.publicSnapshot().blocked, /needs 3/);
  assert.ok(few.room.startGame().error);
  const many = make([...'ABCDEFGHI']);
  many.room.pickMode('toy');
  press(many.room, many.ids);
  assert.equal(many.room.phase, 'LOBBY');
  assert.match(many.room.publicSnapshot().blocked, /up to 8/);
});

test('the countdown stops when someone walks in or too few are left, and a locked phone does not block it', () => {
  const { room, join, ids, drop } = make(['Kai', 'Ana', 'Jo', 'Lee']);
  room.pickMode('toy');
  press(room, ids.slice(0, 3));
  drop(ids[3]); // Lee never pressed, but their phone is asleep
  assert.equal(room.phase, 'COUNTDOWN');
  const late = join('Max').player.id;
  assert.equal(room.phase, 'LOBBY');
  room.pressReady(late);
  assert.equal(room.phase, 'COUNTDOWN');
  drop(ids[0]); drop(ids[1]);
  assert.equal(room.phase, 'LOBBY');
  tick(10_000);
  assert.equal(room.phase, 'LOBBY');
});

test('rejoin: by token, or by name if that phone dropped; never into a live seat', () => {
  const { room, join, ids, drop } = make(['Kai', 'Ana', 'Jo']);
  const { token } = room.players.get(ids[1]);
  assert.equal(join('ana ').error.code, 'NAME_TAKEN');
  drop(ids[1]);
  assert.equal(room.players.get(ids[1]).connected, false);
  const back = join('whatever', token);
  assert.equal(back.player.id, ids[1]);
  assert.equal(back.player.name, 'Ana');
  drop(ids[1]);
  assert.equal(join('ANA').player.id, ids[1]);
  assert.equal(join('   ').error.code, 'BAD_NAME');
  assert.equal(join({ evil: 1 }).error.code, 'BAD_NAME');
});

test('a drop mid-game keeps the seat; an old socket closing later does not log the phone out', () => {
  const { room, join, ids, drop } = make(['Kai', 'Ana', 'Jo']);
  room.pickMode('toy');
  room.startGame();
  const p = room.players.get(ids[1]);
  const oldSocket = p.socketId;
  join('Ana', p.token); // back on a new socket before the old one timed out
  room.markDisconnected(oldSocket);
  assert.equal(p.connected, true);
  drop(ids[1]);
  assert.equal(p.pending, false, 'still in the game');
});

test('seats: full at 10, colors stay put when someone leaves, and get reused', () => {
  const { room, join, ids } = make([...'ABCDEFGHIJ']);
  assert.equal(ids.length, MAX_SEATS);
  assert.equal(join('K').error.code, 'ROOM_FULL');
  const colorOfC = room.players.get(ids[2]).color;
  room.removePlayer(ids[1]);
  assert.equal(room.players.get(ids[2]).color, colorOfC);
  const k = join('K').player;
  assert.equal(new Set(room.seats().map((p) => p.color)).size, 10);
  assert.equal(k.color, 1);
});

test('host: first in, passes on when they leave, can be claimed only while they are gone', () => {
  const { room, ids, drop } = make(['Kai', 'Ana', 'Jo']);
  assert.equal(room.hostId, ids[0]);
  assert.ok(room.claimHost(ids[1]).error);
  drop(ids[0]);
  assert.equal(room.hostId, ids[0], 'a locked phone does not lose the remote by itself');
  assert.ok(!room.claimHost(ids[1]).error);
  assert.equal(room.hostId, ids[1]);
  assert.ok(room.giveHost(ids[0]).error, 'not to a phone that is gone');
  room.removePlayer(ids[1]);
  assert.equal(room.hostId, ids[2]);
});

test('switching games keeps phones and seats, resets scores, and remembers settings', () => {
  const { room, ids } = make(['Kai', 'Ana', 'Jo']);
  room.pickMode('toy');
  assert.ok(room.applySettings({ speed: 'warp' }).error);
  room.applySettings({ speed: 'fast' });
  room.startGame();
  assert.ok(room.applySettings({ speed: 'slow' }).error);
  assert.ok(room.pickMode('other').error);
  room.players.get(ids[0]).score = 9;
  room.endGame();
  room.toPicker();
  assert.equal(room.publicSnapshot().mode, null);
  room.pickMode('other');
  assert.equal(room.settings.speed, 'slow');
  room.pickMode('toy');
  assert.equal(room.settings.speed, 'fast');
  assert.equal(room.seats().length, 3);
  assert.equal(room.players.get(ids[0]).score, 0);
  for (const bad of ['nope', 'constructor', '__proto__']) assert.ok(room.pickMode(bad).error);
});

test('late joiners and absent phones wait; removed players are gone for the next game', () => {
  const { room, join, ids, drop } = make(['Kai', 'Ana', 'Jo', 'Lee']);
  room.pickMode('toy');
  drop(ids[3]);
  room.startGame();
  assert.equal(room.players.get(ids[3]).pending, true);
  assert.equal(join('Zed').player.pending, true);
  room.removePlayer(ids[2]);
  assert.equal(room.gameData.kicked, ids[2]);
  assert.ok(!room.publicSnapshot().players.some((p) => p.id === ids[2]));
  room.endGame();
  room.toLobby();
  assert.ok(!room.players.has(ids[2]));
  assert.equal(room.players.get(ids[3]).pending, false);
});

test('pause stops the clock and keeps the time left; hidden timers never leak', () => {
  const { room } = make(['Kai', 'Ana', 'Jo']);
  room.pickMode('toy');
  room.startGame();
  tick(4_000);
  room.pauseTimer();
  tick(60_000);
  assert.equal(room.phase, 'PLAY');
  assert.equal(room.publicSnapshot().timer.remainingMs, 6_000);
  room.resumeTimer();
  tick(5_999);
  assert.equal(room.phase, 'PLAY');
  tick(1);
  assert.equal(room.phase, 'GAME_END');
  room.startGame();
  room.startTimer(5_000, { hidden: true });
  const t = room.publicSnapshot().timer;
  assert.deepEqual([t.endsAt, t.remainingMs, t.hidden], [null, null, true]);
  room.pauseTimer();
  assert.equal(room.publicSnapshot().timer.remainingMs, null);
});

test('a bug in a game timer does not throw, and the host can still end the game', () => {
  const { room } = make(['Kai', 'Ana', 'Jo']);
  const quiet = mock.method(console, 'error', () => {});
  room.pickMode('toy');
  room.startGame();
  room.gameData.bug = true;
  tick(10_000);
  assert.equal(quiet.mock.callCount(), 1);
  assert.equal(room.phase, 'PLAY');
  assert.ok(!room.endGame().error);
  quiet.mock.restore();
});

test('private info goes only to its own phone, tokens to nobody', () => {
  const { room, sent, ids } = make(['Kai', 'Ana', 'Jo']);
  room.pickMode('toy');
  room.startGame();
  for (const m of sent) {
    const text = JSON.stringify(m.payload);
    if (m.to === 'room') assert.ok(!text.includes('secret-'));
    else for (const id of ids) if (id !== m.to) assert.ok(!text.includes(`secret-${id}`));
    for (const p of room.players.values()) assert.ok(!text.includes(p.token));
    assert.ok(!text.includes(room.tvToken));
  }
  assert.ok(sent.some((m) => m.payload.secret === `secret-${ids[0]}` && m.to === ids[0]));
});

test('actions only work in their phase', () => {
  const { room, ids } = make(['Kai', 'Ana', 'Jo']);
  assert.ok(room.act(ids[0], 'player:tap').error);
  room.pickMode('toy');
  assert.ok(room.act(ids[0], 'player:tap').error);
  room.startGame();
  assert.ok(!room.act(ids[0], 'player:tap').error);
  assert.equal(room.gameData.taps, 1);
});

test('sweep: drops long-gone lobby seats, keeps game seats, and empties dead rooms', () => {
  const { room, ids, drop } = make(['Kai', 'Ana', 'Jo', 'Lee']);
  room.pickMode('toy');
  drop(ids[3]);
  tick(4 * 60_000);
  assert.equal(room.sweep(), false);
  assert.equal(room.seats().length, 3);
  room.startGame();
  drop(ids[2]);
  tick(4 * 60_000);
  room.sweep();
  assert.ok(room.seats().some((p) => p.id === ids[2]), 'not dropped while a game is on screen');
  drop(ids[0]); drop(ids[1]);
  assert.equal(room.sweep(), false);
  tick(31 * 60_000);
  assert.equal(room.sweep(), true);
});

test('bots are always ready and never become host', () => {
  const { room, ids } = make(['Kai']);
  room.pickMode('toy');
  room.setBots(3);
  assert.equal(room.seats().length, 4);
  room.pressReady(ids[0]);
  assert.equal(room.phase, 'COUNTDOWN');
  assert.equal(room.hostId, ids[0]);
  room.setBots(0);
  assert.equal(room.phase, 'LOBBY');
  room.destroy();
});

test('filling up with bots: the host presses again, and only then it starts', () => {
  const { room, ids } = make(['Kai']);
  room.pickMode('toy');
  room.pressReady(ids[0]);
  for (let n = 1; n <= 3; n++) room.setBots(n);
  assert.equal(room.phase, 'LOBBY');
  room.pressReady(ids[0]);
  assert.equal(room.phase, 'COUNTDOWN');
  room.startGame();
  assert.ok(room.setBots(1).error, 'not in the middle of a game');
  room.destroy();
});

test('people come first: a bot leaves a full room and gives up its name', () => {
  const { room, join } = make(['Kai']);
  room.pickMode('toy');
  room.setBots(99);
  assert.equal(room.seats().length, Math.min(10, room.mode.maxPlayers), 'no more than the game takes');
  const full = room.seats().length;
  assert.ok(!join('Ben').error);
  assert.equal(room.seats().length, full);
  const bens = room.seats().filter((p) => p.name === 'Ben');
  assert.deepEqual(bens.map((p) => p.bot), [false]);
  assert.equal(new Set(room.seats().map((p) => p.name)).size, full);
  room.pressReady(room.hostId);
  room.pressReady(bens[0].id);
  room.startGame();
  assert.ok(!join('Late').error, 'also in the middle of a game');
  assert.equal(room.seats().length, full);
  room.endGame();
  room.toPicker();
  room.setBots(99);
  assert.equal(room.seats().length, 10);
  room.pickMode('toy');
  assert.equal(room.seats().length, full, 'a smaller game sends some away');
  room.setBots(0);
  assert.ok(room.seats().every((p) => !p.bot) && room.seats().length === 3);
  room.destroy();
});

test('a game for people only sends the bots away, except in a dev room', () => {
  const { room, ids, sent } = make(['Kai', 'Ana', 'Jo']);
  room.setBots(2);
  room.pickMode('crew');
  assert.deepEqual(room.seats().map((p) => p.id), ids);
  assert.equal(room.phase, 'LOBBY');
  assert.ok(sent.some((m) => m.event === 'toast'), 'and says so');
  assert.equal(room.publicSnapshot().botsAllowed, false);
  assert.ok(room.setBots(1).error);
  assert.equal(room.seats().length, 3);
  room.toPicker();
  assert.ok(!room.setBots(1).error, 'back on the game list they can come in again');
  room.setBots(0);
  room.setDev(true);
  room.setBots(2);
  room.pickMode('crew');
  assert.equal(room.seats().length, 5);
  assert.ok(!room.setBots(3).error);
  room.destroy();
});

test('a person can play a bot\'s seat, and the bot is back when they leave', () => {
  const { room, join, sent, ids, drop } = make(['Kai']);
  room.dev = true;
  room.pickMode('toy');
  room.setBots(3);
  const bots = room.seats().filter((p) => p.bot);
  assert.equal(join(undefined, bots[0].token).player.id, bots[0].id);
  assert.equal(room.isBot(bots[0].id), false);
  room.pressReady(ids[0]);
  assert.equal(room.phase, 'LOBBY', 'the opened seat has not pressed yet');
  drop(bots[0].id);
  assert.equal(room.phase, 'COUNTDOWN');
  assert.ok(bots[0].connected && room.botPlays(bots[0].id));
  room.setBots(4);
  assert.deepEqual(room.seats().filter((p) => p.bot).slice(0, 3).map((p) => p.id), bots.map((p) => p.id), 'more bots leave the others alone');
  const all = JSON.stringify(sent.filter((m) => m.event !== 'player:joined'));
  for (const p of room.players.values()) assert.ok(!all.includes(p.token), 'phones never get a key');
  room.destroy();
});

test('bots alone wait for the PC to start; dev mode is for the picker, and off clears it all', () => {
  const { room } = make();
  assert.ok(room.pauseBots(true).error, 'not in a real room');
  room.setDev(true);
  room.setBots(4);
  room.pickMode('toy');
  assert.equal(room.phase, 'LOBBY');
  assert.ok(room.setDev(false).error);
  assert.ok(!room.startGame().error);
  room.pauseBots(true);
  assert.ok(!room.botPlays(room.seats()[0].id));
  room.endGame();
  room.toPicker();
  room.setDev(false);
  assert.equal(room.seats().length, 0);
  assert.equal(room.botsPaused, false);
  room.destroy();
});

test('the host can go straight back to the game list, also in the middle of a game', () => {
  const { room, ids } = make(['Kai', 'Ana', 'Jo']);
  room.pickMode('toy');
  press(room, ids);
  tick(3_000);
  assert.equal(room.phase, 'PLAY');
  room.toPicker();
  assert.equal(room.phase, 'PICK');
  tick(60_000); // the old game's timer is gone
  assert.equal(room.phase, 'PICK');
  assert.equal(room.players.size, 3);
  assert.ok(!room.pickMode('other').error);
});

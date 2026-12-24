// Who may run a room, over real sockets: the PC that shows it, the host's phone,
// and nobody else.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

const PORT = 3391;
let server;
const open = [];
before(async () => {
  server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => { if (String(d).includes('Panic Buttons')) resolve(); });
    server.on('exit', () => reject(new Error('the server stopped')));
  });
});
after(() => { for (const s of open) s.close(); server.kill(); });

// A page: remembers the last message of each kind.
async function page() {
  const s = io(`http://127.0.0.1:${PORT}`, { transports: ['websocket'], forceNew: true });
  open.push(s);
  s.last = {};
  s.heard = [];
  s.onAny((event, payload) => { s.last[event] = payload; s.heard.push(event); });
  await new Promise((r) => s.on('connect', r));
  return s;
}
const until = async (fn, what) => {
  for (let i = 0; i < 200; i += 1) { if (fn()) return; await new Promise((r) => setTimeout(r, 10)); }
  assert.fail(`never happened: ${what}`);
};
async function tv(opts = {}) {
  const s = await page();
  s.emit('tv:create', opts);
  await until(() => s.last['room:state'], 'a room');
  return s;
}
async function phone(roomCode, name) {
  const s = await page();
  s.emit('player:join', { roomCode, name });
  await until(() => s.last['player:joined'], `${name} joins`);
  return s;
}
const phaseIs = (s, phase) => until(() => s.last['room:state'].phase === phase, phase);
const refused = async (s, event, payload) => {
  delete s.last.oops;
  s.emit(event, payload);
  await until(() => s.last.oops, `${event} refused`);
  return s.last.oops.code;
};

test('the PC runs a whole game next to the host\'s phone, and a guest cannot', async () => {
  const pc = await tv();
  const code = pc.last['tv:room'].roomCode;
  const host = await phone(code, 'Alex');
  const guest = await phone(code, 'Ana');
  await phone(code, 'Jo');

  assert.equal(await refused(guest, 'host:pick', { mode: 'hot-wire' }), 'NOT_ALLOWED');
  pc.emit('host:radio', { tune: 'sunburn' });
  await until(() => pc.last['room:state'].radio.tune === 'sunburn', 'the radio');
  pc.emit('host:pick', { mode: 'hot-wire' });
  await phaseIs(pc, 'LOBBY');
  pc.emit('host:settings', { difficulty: 'easy' });
  await until(() => pc.last['room:state'].settings.difficulty === 'easy', 'settings');
  pc.emit('host:start');
  await phaseIs(pc, 'INTRO');
  pc.emit('host:skip');
  await phaseIs(pc, 'ARM');
  pc.emit('host:pause');
  await until(() => pc.last['room:state'].timer.paused, 'pause');
  host.emit('host:resume'); // the phone still works: the last tap wins
  await until(() => !pc.last['room:state'].timer.paused, 'resume');
  assert.equal(await refused(guest, 'host:end'), 'NOT_ALLOWED');
  pc.emit('host:end');
  await phaseIs(pc, 'GAME_END');
  pc.emit('host:lobby');
  await phaseIs(pc, 'LOBBY');
  assert.ok(!pc.heard.includes('player:private'), 'the PC never gets private info');
});

test('the PC can remove the host, and the next phone takes over', async () => {
  const pc = await tv();
  const code = pc.last['tv:room'].roomCode;
  const host = await phone(code, 'Alex');
  const guest = await phone(code, 'Ana');
  pc.emit('host:kick', { playerId: host.last['player:joined'].playerId });
  await until(() => host.last['player:out']?.why === 'kicked', 'the host is out');
  await until(() => pc.last['room:state'].hostId === guest.last['player:joined'].playerId, 'a new host');
});

test('the PC presses Redo ring in the host\'s name', async () => {
  const pc = await tv();
  const code = pc.last['tv:room'].roomCode;
  const crew = [];
  for (const name of ['Alex', 'Ana', 'Jo']) crew.push(await phone(code, name));
  pc.emit('host:pick', { mode: 'sewer-slap' });
  await phaseIs(pc, 'LOBBY');
  pc.emit('host:start');
  await phaseIs(pc, 'INTRO');
  pc.emit('host:skip');
  await phaseIs(pc, 'RING');
  crew[0].emit('player:ringTap');
  await until(() => pc.last['room:state'].ring.length === 1, 'a tap');
  pc.emit('host:redoRing');
  await until(() => pc.last['room:state'].ring.length === 0, 'an empty ring');
  assert.equal(await refused(crew[1], 'host:redoRing'), 'NOT_ALLOWED');
});

test('a PC only reaches the room it shows', async () => {
  const mine = await tv();
  const other = await tv();
  const code = other.last['tv:room'].roomCode;
  assert.equal(await refused(await page(), 'host:pick', { mode: 'hot-wire' }), 'NO_SEAT');
  mine.emit('tv:resume', { roomCode: code, tvToken: 'guess' });
  await until(() => mine.heard.includes('tv:gone'), 'a wrong token is refused');
  mine.emit('host:pick', { mode: 'hot-wire', roomCode: code });
  await phaseIs(mine, 'LOBBY');
  assert.equal(other.last['room:state'].phase, 'PICK');
});

test('the host fills up a real room with bots, a guest cannot, and nobody gets their keys', async () => {
  const pc = await tv();
  const code = pc.last['tv:room'].roomCode;
  const host = await phone(code, 'Alex');
  const guest = await phone(code, 'Ana');
  pc.emit('host:pick', { mode: 'dont-move' });
  await phaseIs(pc, 'LOBBY');
  assert.equal(await refused(guest, 'host:bots', { count: 3 }), 'NOT_ALLOWED');
  const bots = () => pc.last['room:state'].players.filter((p) => p.bot).length;
  host.emit('host:bots', { count: 3 });
  await until(() => bots() === 3, 'from the phone');
  pc.emit('host:bots', { count: 2 });
  await until(() => bots() === 2, 'from the PC');
  assert.ok(!pc.heard.includes('dev:seats'));
  host.emit('player:ready');
  guest.emit('player:ready');
  await phaseIs(pc, 'COUNTDOWN');
});

test('dev mode: only the PC turns it on and gets the keys, and only the bots\'', async () => {
  const pc = await tv();
  const code = pc.last['tv:room'].roomCode;
  const host = await phone(code, 'Alex');
  for (const [event, payload] of [['host:devFast', { on: true }], ['host:botsPause', { on: true }]]) {
    assert.equal(await refused(pc, event, payload), 'NOT_ALLOWED', `${event} in a real room`);
  }
  assert.equal(await refused(host, 'host:dev', { on: true }), 'NOT_ALLOWED');
  assert.ok(!pc.heard.includes('dev:seats'), 'no keys in a real room');
  pc.emit('host:dev', { on: true });
  await until(() => pc.last['room:state'].dev, 'dev mode');
  pc.emit('host:bots', { count: 2 });
  await until(() => Object.keys(pc.last['dev:seats']).length === 2, 'two keys');
  const { playerId, token } = host.last['player:joined'];
  assert.ok(!(playerId in pc.last['dev:seats']) && !Object.values(pc.last['dev:seats']).includes(token));
  assert.ok(!host.heard.includes('dev:seats'));
  const [id, key] = Object.entries(pc.last['dev:seats'])[0];
  const seat = await page();
  seat.emit('player:join', { roomCode: code, token: key });
  await until(() => seat.last['player:private']?.playerId === id, 'the bot\'s phone');
  await until(() => pc.last['room:state'].players.find((p) => p.id === id).driven, 'driven');
  seat.close();
  await until(() => !pc.last['room:state'].players.find((p) => p.id === id).driven, 'the bot is back');
});

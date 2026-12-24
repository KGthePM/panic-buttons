// Phones on a tunnel: a dead connection is noticed, and strangers can't open rooms.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { io } from 'socket.io-client';
import { checkAlive } from '../client/src/wake.js';

const PORT = 3392;
const URL = `http://127.0.0.1:${PORT}`;
const TUNNEL = { 'cf-connecting-ip': '203.0.113.9' };
let server;
const open = [];
before(async () => {
  server = fork('server/index.js', { env: { ...process.env, PORT, BAR: '1' }, silent: true });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => { if (String(d).includes('Panic Buttons')) resolve(); });
    server.on('exit', () => reject(new Error('the server stopped')));
  });
});
after(() => { for (const s of open) s.close(); server.kill(); });

const connect = async (extraHeaders) => {
  const s = io(URL, { transports: ['websocket'], forceNew: true, extraHeaders });
  open.push(s);
  await new Promise((r) => { s.once('connect', r); });
  return s;
};
const next = (s, event) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`no ${event}`)), 8_000);
  s.once(event, (p) => { clearTimeout(t); resolve(p); });
});
const ask = (s, event, payload, answer) => { const p = next(s, answer); s.emit(event, payload); return p; };

test('the TV waits for the public address, then gets it, and hears when it goes', async () => {
  const tv = await connect();
  const first = await ask(tv, 'tv:create', {}, 'tv:room');
  assert.equal(first.opening, true);
  let heard = next(tv, 'tv:room');
  server.send({ publicOrigin: 'https://some-words.trycloudflare.com' });
  const up = await heard;
  assert.deepEqual([up.publicOrigin, up.opening, up.roomCode], ['https://some-words.trycloudflare.com', false, first.roomCode]);
  heard = next(tv, 'tv:room');
  server.send({ publicOrigin: null });
  assert.equal((await heard).opening, true);
});

test('through the tunnel you can play, but not open a room', async () => {
  const tv = await connect();
  const { roomCode } = await ask(tv, 'tv:create', {}, 'tv:room');
  const far = await connect(TUNNEL);
  assert.equal((await ask(far, 'tv:create', {}, 'oops')).code, 'NOT_ALLOWED');
  assert.equal((await ask(far, 'player:join', { roomCode, name: 'Ana' }, 'player:joined')).name, 'Ana');
});

test('a silent connection is replaced on wake, and the seat comes back while the old one still looks alive', async () => {
  const tv = await connect();
  const { roomCode } = await ask(tv, 'tv:create', {}, 'tv:room');
  const phone = await connect(TUNNEL);
  const me = await ask(phone, 'player:join', { roomCode, name: 'Jo' }, 'player:joined');
  assert.equal(await checkAlive(phone), true);

  const oldId = phone.id;
  const ws = phone.io.engine.transport.ws;
  ws.send = () => {}; // the signal is gone and nobody says so
  ws.close = () => {};
  const back = next(phone, 'connect');
  assert.equal(await checkAlive(phone), false);
  await back;
  assert.notEqual(phone.id, oldId);
  const again = await ask(phone, 'player:join', { roomCode, token: me.token }, 'player:joined');
  assert.equal(again.playerId, me.playerId);
});

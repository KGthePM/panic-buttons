// Phones on a tunnel: a dead connection is noticed, and strangers can't open rooms.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import { checkAlive } from '../client/src/wake.js';

const PORT = 3392;
const URL = `http://127.0.0.1:${PORT}`;
const TUNNEL = { 'cf-connecting-ip': '203.0.113.9' };
const dir = mkdtempSync(join(tmpdir(), 'pb-'));
const fake = join(dir, 'cloudflared.cjs');
let server;
const open = [];
before(async () => {
  // Stands in for cloudflared: says it's connected, then stays.
  writeFileSync(fake, `#!${process.execPath}\nconsole.error('Registered tunnel connection'); setInterval(() => {}, 1000);\n`);
  chmodSync(fake, 0o755);
  server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT, CLOUDFLARED: fake, TUNNEL_TOKEN: 'x', PUBLIC_URL: URL }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => { if (String(d).includes('Panic Buttons')) resolve(); });
    server.on('exit', () => reject(new Error('the server stopped')));
  });
});
after(() => { for (const s of open) s.close(); server.kill(); rmSync(dir, { recursive: true }); });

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

test('the TV turns bar mode on and off, and its code follows', async () => {
  const tv = await connect();
  const seen = [];
  tv.on('tv:room', (r) => seen.push([r.bar, r.publicOrigin]));
  await ask(tv, 'tv:create', {}, 'tv:room');
  await ask(tv, 'host:bar', { on: true }, 'tv:room');
  if (seen.at(-1)[0] !== 'on') await next(tv, 'tv:room');
  await ask(tv, 'host:bar', { on: false }, 'tv:room');
  assert.deepEqual(seen, [['off', null], ['opening', null], ['on', URL], ['off', null]]);
});

test('a phone cannot switch bar mode, not even the host', async () => {
  const tv = await connect();
  const { roomCode } = await ask(tv, 'tv:create', {}, 'tv:room');
  const phone = await connect();
  await ask(phone, 'player:join', { roomCode, name: 'Alex' }, 'player:joined');
  assert.equal((await ask(phone, 'host:bar', { on: true }, 'oops')).code, 'NOT_ALLOWED');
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

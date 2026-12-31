// Panic Buttons server: the TV page, the phone page and the game sockets.
// Plain HTTP on the home network, port 3003 (PORT overrides). For a public
// address, bar mode puts a Cloudflare tunnel in front (tunnel.js). Without any
// network, camping mode makes a wifi (camp.js).
import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { createRoom, getRooms, startSweep } from './engine/Room.js';
import { hostTalks } from './engine/host.js';
import { setVolume, songOver, startShuffled, tuneRadio } from './engine/radio.js';
import { modes } from './modes/index.js';
import { makeTunnel } from './tunnel.js';
import { makeCamp } from './camp.js';
import { lanAddress } from './lan.js';

const PORT = Number(process.env.PORT ?? 3003);
// The app keeps the built pages somewhere else (desktop/app/main.mjs).
const DIST = process.env.PAGES_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');

// ---------- pages ----------
const app = express();
const http = createServer(app);
// Phones on cell data can go dead without a goodbye. Both sides notice within
// about 10 seconds (the defaults take 45), so the seat is soon free again.
const io = new Server(http, { pingInterval: 4000, pingTimeout: 6000 });

// Cloudflare puts this header on everything that comes through its tunnel.
const viaTunnel = (req) => !!req.headers['cf-connecting-ip'];

app.get('/api/status', (_req, res) => res.json({ status: 'Panic Buttons server running', rooms: getRooms().size, modes: Object.keys(modes) }));
if (existsSync(DIST)) {
  app.use(express.static(DIST, { index: false }));
  // An old page asking for an old file must get a 404, not HTML posing as JavaScript.
  app.get('/assets/*', (_req, res) => res.status(404).end());
  app.get('*', (req, res) => {
    // Strangers with the link get the phone page. Only this network opens rooms.
    if (viaTunnel(req) && !req.path.startsWith('/play')) return res.redirect('/play');
    res.set('Cache-Control', 'no-store');
    res.sendFile('index.html', { root: DIST }); // a root, or a hidden folder on the way there gives a 404
  });
} else {
  app.get('*', (_req, res) => res.status(503).send('Page not built yet. Run: npm run build-client'));
}

// Null without a network: then no phone can get in.
const lanOrigin = () => { const ip = camp.ip ?? lanAddress(); return ip && `http://${ip}:${PORT}`; };

// Every TV redraws its code when the address phones need comes, goes or changes.
const everyTv = (event, make) => { for (const room of getRooms().values()) for (const id of room.tvSockets) io.to(id).emit(event, make(room)); };
const tunnel = makeTunnel({
  port: PORT,
  onChange: () => everyTv('tv:room', tvRoom),
  onProblem: (message) => everyTv('oops', () => ({ code: 'BAR', message })),
});
const camp = makeCamp({
  onChange: () => everyTv('tv:room', tvRoom),
  onProblem: (message) => everyTv('oops', () => ({ code: 'CAMP', message })),
});
const CAN_CAMP = process.platform === 'linux';
const tvRoom = (room) => ({ roomCode: room.roomCode, tvToken: room.tvToken, lanOrigin: lanOrigin(), publicOrigin: tunnel.origin, bar: tunnel.state, camp: CAN_CAMP ? { state: camp.state, name: camp.name, password: camp.password } : null });
let shown = lanOrigin();
setInterval(() => { const now = lanOrigin(); if (now !== shown) { shown = now; everyTv('tv:room', tvRoom); } }, 3_000).unref();
// Neither may outlive the game.
process.on('exit', () => { tunnel.stop(); camp.stopNow(); });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(0));

// ---------- sockets ----------
// Every action any game listens to, so a new game needs no change here.
const ACTIONS = new Set(Object.values(modes).flatMap((m) => Object.values(m.phases).flatMap((p) => Object.keys(p.actions ?? {}))));

const findRoom = (code) => getRooms().get(String(code ?? '').trim().toUpperCase());

io.on('connection', (socket) => {
  const fail = (e) => socket.emit('oops', { code: e.code, message: e.message });
  const FAIL = { room: { code: 'ROOM_NOT_FOUND', message: "Can't find that room. Check the code on the TV." }, seat: { code: 'NO_SEAT', message: 'Join the room first.' }, host: { code: 'NOT_ALLOWED', message: 'Only the host can do that.' } };

  // Every handler runs in here: one bug can't take down the other rooms.
  const on = (event, fn) => socket.on(event, (payload) => {
    try {
      const res = fn(payload && typeof payload === 'object' ? payload : {});
      if (res?.error) fail(res.error);
    } catch (e) {
      console.error(`💥 ${event} from ${socket.id}:`, e);
      fail({ code: 'SERVER', message: 'Something went wrong. Try again.' });
    }
  });

  // Clock sync (client/src/server-clock.js): answer at once, nothing else.
  socket.on('clock:ping', (ack) => { if (typeof ack === 'function') ack(Date.now()); });

  // ----- the TV: it shows the room, and whoever is at its mouse may host too -----
  const watch = (room) => {
    unwatch();
    socket.data.tvRoom = room.roomCode;
    room.tvSockets.add(socket.id);
    socket.join(room.roomCode);
    socket.emit('tv:room', tvRoom(room));
    socket.emit('room:state', room.publicSnapshot());
    room.sendDevSeats();
  };
  const unwatch = () => {
    const room = getRooms().get(socket.data.tvRoom);
    room?.tvSockets.delete(socket.id);
    if (room) socket.leave(room.roomCode);
    socket.data.tvRoom = null;
  };
  const savedRoom = ({ roomCode, tvToken }) => {
    const room = findRoom(roomCode);
    return room && room.tvToken === tvToken ? room : null;
  };
  // music, djs, shuffle, volume: how this TV had the radio last time.
  on('tv:create', ({ dev, music, djs, shuffle, volume }) => {
    if (viaTunnel(socket.handshake)) return { error: { code: 'NOT_ALLOWED', message: 'Open the TV page on the computer that runs the game.' } };
    const room = createRoom({ io, modes });
    room.dev = dev === true;
    room.radio.on = music !== false;
    room.radio.djs = djs !== false;
    setVolume(room, volume);
    if (shuffle === true) startShuffled(room);
    watch(room);
    console.log(`📺 Room ${room.roomCode} opened${room.dev ? ' (dev)' : ''}`);
    return {};
  });
  on('tv:resume', (saved) => {
    const room = savedRoom(saved);
    if (room) watch(room);
    else socket.emit('tv:gone');
  });
  on('tv:songOver', (song) => {
    const room = getRooms().get(socket.data.tvRoom);
    return room ? songOver(room, song) : {};
  });
  on('tv:hostTalks', (talk) => {
    const room = getRooms().get(socket.data.tvRoom);
    return room ? hostTalks(room, talk) : {};
  });
  // Is the room this TV had last time still worth going back to?
  on('tv:peek', (saved) => {
    const room = savedRoom(saved);
    const players = room?.seats().filter((p) => p.connected && !p.bot).length ?? 0;
    if (players) socket.emit('tv:peeked', { roomCode: room.roomCode, players });
  });

  // ----- phones -----
  const seat = () => {
    const room = getRooms().get(socket.data.roomCode);
    const player = room?.players.get(socket.data.playerId);
    // A second tab on the same seat takes it over; the old one goes quiet.
    return player && !player.kicked && player.socketId === socket.id ? { room, player } : null;
  };
  const drop = () => {
    const s = seat();
    if (s) { socket.leave(s.room.roomCode); s.room.markDisconnected(socket.id); }
    socket.data.roomCode = socket.data.playerId = null;
  };
  const onPlayer = (event, fn) => on(event, (payload) => {
    const s = seat();
    return s ? fn(s.room, s.player, payload) : { error: FAIL.seat };
  });

  on('player:join', ({ roomCode, name, token }) => {
    const room = findRoom(roomCode);
    if (!room) return { error: FAIL.room };
    const s = seat();
    if (s && (s.room !== room || s.player.token !== token)) drop();
    const res = room.joinPlayer({ socket, name, token });
    if (res.error) return res;
    const { player } = res;
    socket.emit('player:joined', { playerId: player.id, token: player.token, name: player.name, roomCode: room.roomCode });
    room.checkReady();
    room.broadcast();
    return {};
  });
  onPlayer('player:leave', (room, player) => {
    room.removePlayer(player.id);
    socket.data.roomCode = socket.data.playerId = null;
    socket.emit('player:out', { why: 'left' });
  });
  onPlayer('player:ready', (room, player) => room.pressReady(player.id));
  onPlayer('player:teamPick', (room, player, { playerId }) => room.pickForTeam(player.id, playerId));
  onPlayer('player:claimHost', (room, player) => room.claimHost(player.id));
  for (const type of ACTIONS) onPlayer(type, (room, player, payload) => room.act(player.id, type, payload));

  // ----- hosting: the host's phone, or the PC that shows the room -----
  // Both work at once and the last one wins. A PC only ever reaches the room it
  // shows, and it got in there by opening it or with its tvToken. No player then.
  const onHost = (event, fn) => on(event, (payload) => {
    const s = seat();
    if (s) return s.room.hostId === s.player.id ? fn(s.room, payload, s.player) : { error: FAIL.host };
    const room = getRooms().get(socket.data.tvRoom);
    return room?.tvSockets.has(socket.id) ? fn(room, payload, null) : { error: FAIL.seat };
  });
  onHost('host:pick', (room, { mode }) => room.pickMode(String(mode)));
  onHost('host:picker', (room) => room.toPicker());
  onHost('host:total', (room) => room.openTotal());
  onHost('host:totalSet', (room, patch) => room.setTotal(patch));
  onHost('host:totalStart', (room) => room.startTotal());
  onHost('host:totalNext', (room, { from }) => room.nextTotal(from));
  onHost('host:totalSwap', (room) => room.swapTotal());
  onHost('host:teams', (room) => room.openTeams());
  onHost('host:teamsSet', (room, patch) => room.setTeams(patch));
  onHost('host:teamsMove', (room, { playerId }) => room.moveTeam(playerId));
  onHost('host:teamsDone', (room, how) => room.closeTeams(how));
  onHost('host:lobby', (room) => (room.phase === 'GAME_END' ? room.toLobby() : { error: { code: 'WRONG_PHASE', message: 'End this game first.' } }));
  onHost('host:settings', (room, patch) => room.applySettings(patch));
  onHost('host:radio', (room, patch) => tuneRadio(room, patch));
  onHost('host:start', (room) => (['LOBBY', 'GAME_END'].includes(room.phase) ? room.startGame() : { error: { code: 'WRONG_PHASE', message: 'Already started.' } }));
  onHost('host:pause', (room) => room.pauseTimer());
  onHost('host:resume', (room) => room.resumeTimer());
  onHost('host:skip', (room) => room.hostSkip());
  onHost('host:end', (room) => room.endGame());
  onHost('host:give', (room, { playerId }) => room.giveHost(playerId));
  onHost('host:kick', (room, { playerId }, me) => {
    if (playerId === me?.id) return { error: { code: 'BAD_INPUT', message: "You can't remove yourself." } };
    const target = room.players.get(playerId);
    const sock = io.sockets.sockets.get(target?.socketId);
    if (!room.removePlayer(playerId)) return { error: { code: 'BAD_INPUT', message: 'They already left.' } };
    if (sock) { sock.data.roomCode = sock.data.playerId = null; sock.emit('player:out', { why: 'kicked' }); }
    return {};
  });
  // The host's own buttons inside a game, pressed on the PC in the host's name.
  onHost('host:redoRing', (room) => room.act(room.hostId, 'player:redoRing'));
  onHost('host:reassign', (room) => room.act(room.hostId, 'player:reassign'));
  onHost('host:bots', (room, { count }) => room.setBots(count));
  // Testing. The room itself refuses all of it outside dev mode, and only the PC
  // can turn that on.
  onHost('host:dev', (room, { on: dev }, me) => (me ? { error: FAIL.host } : room.setDev(dev === true)));
  // Only the PC, and only from this network: it opens the game to the internet.
  onHost('host:bar', (_room, { on: bar }, me) => {
    if (me || viaTunnel(socket.handshake)) return { error: FAIL.host };
    if (bar === true) { camp.stop(); tunnel.start(); } else tunnel.stop();
    return {};
  });
  // Only the TV page on this very computer: any other screen would cut itself off.
  onHost('host:camp', (_room, { on: camping }, me) => {
    if (me || viaTunnel(socket.handshake) || !CAN_CAMP) return { error: FAIL.host };
    if (!/^(::1|(::ffff:)?127\.)/.test(socket.handshake.address)) return { error: { code: 'NOT_ALLOWED', message: `Turn camping mode on at the computer itself, at localhost:${PORT}/tv.` } };
    if (camping === true) { tunnel.stop(); camp.start(); } else camp.stop();
    return {};
  });
  onHost('host:botsPause', (room, { on: pause }) => room.pauseBots(pause === true));
  onHost('host:devFast', (room, { on: fast }) => (room.dev ? room.setDevFast(fast === true) : { error: FAIL.host }));

  socket.on('disconnect', () => {
    try { drop(); unwatch(); } catch (e) { console.error('💥 disconnect:', e); }
  });
});

// Last line of defence. Log it loudly, keep the party going.
process.on('uncaughtException', (e) => {
  if (e?.code === 'EADDRINUSE') { console.error(`❌ Port ${PORT} is already in use.`); process.exit(1); }
  console.error('💥 uncaught:', e);
});
process.on('unhandledRejection', (e) => console.error('💥 unhandled rejection:', e));

startSweep(io);
http.listen(PORT, '0.0.0.0', () => {
  console.log(`🔴 Panic Buttons\n   TV:     ${lanOrigin() ?? `http://localhost:${PORT}`}/tv\n   Phones: ${lanOrigin() ?? 'no network yet'}`);
  if (CAN_CAMP) camp.recover();
  if (process.argv.includes('--bar')) tunnel.start();
});

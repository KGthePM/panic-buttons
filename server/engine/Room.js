// The Panic Buttons engine: one room, its seats, its host, the lobby button,
// timers and snapshots. A game (see modes/) plugs in phases, actions and views.
//
// The room outlives its games. Phones scan once and keep their seat while the
// host switches games. Engine phases: PICK (choose a game), LOBBY (everyone
// smashes the button), COUNTDOWN (all pressed). Everything after that belongs
// to the game, except GAME_END, which every game must have. A tournament adds
// TOTAL, STANDINGS and CHAMPION between games (see total.js), and TEAMS is where
// the players are split up (see teams.js).
//
// The host is a player, and their phone is the remote. The PC that shows the TV
// page can press the same buttons (onHost in index.js), but never sees secrets.
import { makeRoomCode, makeToken } from './codes.js';
import { makeRng } from './rng.js';
import { gameOnFm, newRadio, radioView } from './radio.js';
import { wantsIntro } from './host.js';
import { BETWEEN } from '../../client/src/phases.js';
import { HOWS, SCORES, captainPicks, joinTeam, leaveTeam, move, newTeams, split, teamsView, whyNoTeams, whyNotTeams } from './teams.js';
import { STANDINGS_MS, book, drawLineup, enter, isLast, makeItFit, newTotal, setUp, swap, table, teamTable, totalView, whyNotGo } from './total.js';

const CLEANUP_MS = 30 * 60 * 1000; // a room with nobody connected for this long is deleted
const LOBBY_SEAT_MS = 3 * 60 * 1000; // between games, a phone gone for this long loses its seat
const COUNTDOWN_MS = 3_000;
export const MAX_SEATS = 10;
const DEV_FAST_FACTOR = 4; // dev "fast timers"
const DEV_FAST_MIN_MS = 3_000; // ...but never shorter than this
const BOT_TICK_MS = 1_500;
const BOT_NAMES = ['Ava', 'Ben', 'Cleo', 'Dez', 'Elle', 'Finn', 'Gus', 'Hana', 'Ike', 'June'];

const err = (code, message) => ({ error: { code, message } });
const rooms = new Map(); // code -> Room
export const getRooms = () => rooms;

export function createRoom({ io, modes, seed }) {
  const room = new Room({ io, modes, seed, roomCode: makeRoomCode(rooms) });
  rooms.set(room.roomCode, room);
  return room;
}

export class Room {
  constructor({ io, modes, roomCode, seed }) {
    this.io = io;
    this.modes = modes;
    this.mode = null;
    this.roomCode = roomCode;
    this.tvToken = makeToken();
    this.tvSockets = new Set();
    this.rng = makeRng(seed ?? Math.floor(Math.random() * 2 ** 31));

    this.players = new Map(); // playerId -> player, in join order
    this.nextPlayerNum = 1;
    this.hostId = null;
    this.ring = []; // seating order, for games that need it (see ring.js)

    this.savedSettings = {}; // modeId -> settings, kept when the host switches games
    this.settings = {};
    this.phase = 'PICK';
    this.round = 0;
    this.roundData = null; // owned by the game
    this.gameData = {}; // owned by the game
    this.total = null; // Total Panic, while one is on (see total.js)
    this.teams = null; // Team Panic, while it's on (see teams.js)

    this.timerHandle = null;
    this.timer = { endsAt: null, paused: false, remainingMs: null };
    this.events = new Set(); // small timers inside a phase (see after)

    this.radio = newRadio();
    this.introduced = new Set(); // games the show host has introduced here
    this.introAgain = false;
    this.totalBefore = {}; // how the last tournament was set up
    this.teamsBefore = {}; // and the last teams

    this.dev = false; // a room for testing: fast timers, pausing the bots, opening a bot's phone
    this.devFast = false;
    this.botsPaused = false;
    this.botHandle = null;
    this.lastSeenAt = Date.now();
  }

  // ---------- seats ----------
  seats() {
    return [...this.players.values()].filter((p) => !p.kicked);
  }
  // A bot's seat with nobody playing it. In a dev room a person may open its
  // phone and play instead; the bot is back when they close it.
  isBot(playerId) {
    const p = this.players.get(playerId);
    return !!p?.bot && !p.socketId;
  }
  // Is it up to the bot to move? Games ask this, never p.bot.
  botPlays(playerId) {
    return !this.botsPaused && this.isBot(playerId);
  }
  // Seats in the current game: not waiting for the next round.
  activePlayers() {
    return this.seats().filter((p) => !p.pending);
  }
  inGame() {
    return !BETWEEN.includes(this.phase) && this.phase !== 'GAME_END';
  }

  newSeat(name, extra = {}, oldToken = null) {
    const used = new Set(this.seats().map((p) => p.color));
    const color = [...Array(MAX_SEATS).keys()].find((c) => !used.has(c)) ?? 0;
    const player = {
      id: `p${this.nextPlayerNum++}`,
      name,
      token: makeToken(),
      color, // kept for as long as the seat is, whoever else leaves
      connected: true,
      socketId: null,
      goneAt: null,
      score: 0,
      ready: false,
      pending: this.inGame(), // joined mid-game: dealt in next round
      kicked: false,
      bot: false,
      ...extra,
    };
    this.players.set(player.id, player);
    if (this.teams) joinTeam(this, player, oldToken);
    if (this.total) enter(this, player, oldToken);
    return player;
  }

  joinPlayer({ socket, name, token }) {
    const clean = typeof name === 'string' ? name.trim().slice(0, 16).trim() : '';
    const byToken = token ? this.seats().find((p) => p.token === token) : null;
    const byName = clean ? this.seats().find((p) => p.name.toLowerCase() === clean.toLowerCase()) : null;
    let player = byToken;
    if (!player && byName) {
      // Same name on a phone that dropped: it's them, back without their token.
      if (this.isBot(byName.id)) this.renameBot(byName); // people come first
      else if (byName.connected) return err('NAME_TAKEN', 'Someone here already has that name.');
      else player = byName;
    }
    const rejoin = !!player;
    if (!player) {
      if (!clean) return err('BAD_NAME', 'Type your name first.');
      if (this.seats().length >= this.cap()) this.dropBot();
      if (this.seats().length >= MAX_SEATS) return err('ROOM_FULL', `This room is full (${MAX_SEATS} players).`);
      player = this.newSeat(clean, {}, token);
    }
    if (this.isBot(player.id) && this.phase === 'LOBBY') player.ready = false; // now a person presses the button
    player.connected = true;
    player.socketId = socket.id;
    player.goneAt = null;
    socket.join(this.roomCode);
    socket.data.roomCode = this.roomCode;
    socket.data.playerId = player.id;
    this.ensureHost();
    return { player, rejoin };
  }

  // Called when a socket goes away. The seat stays: a locked phone comes back to it.
  markDisconnected(socketId) {
    const p = this.seats().find((q) => q.socketId === socketId);
    if (!p) return;
    p.socketId = null;
    if (p.bot) { // its tab closed: the bot plays on
      if (this.phase === 'LOBBY') p.ready = true;
    } else {
      p.connected = false;
      p.goneAt = Date.now();
    }
    this.mode?.onPlayerDisconnected?.(this, p.id);
    this.checkReady();
    this.broadcast();
  }

  // Gone for good: kicked by the host, or they left on purpose.
  removePlayer(playerId) {
    const p = this.players.get(playerId);
    if (!p || p.kicked) return false;
    const socketId = p.socketId;
    p.kicked = true;
    p.connected = false;
    p.socketId = null;
    this.ring = this.ring.filter((id) => id !== playerId);
    if (this.teams) leaveTeam(this, p);
    if (this.inGame()) this.mode.onPlayerKicked?.(this, playerId);
    if (BETWEEN.includes(this.phase)) this.players.delete(playerId);
    this.io.sockets.sockets.get(socketId)?.leave?.(this.roomCode);
    this.ensureHost();
    this.checkReady();
    this.broadcast();
    return true;
  }

  // ---------- the host ----------
  ensureHost() {
    const people = this.seats().filter((p) => !p.bot);
    if (people.some((p) => p.id === this.hostId)) return;
    this.hostId = (people.find((p) => p.connected) ?? people[0])?.id ?? null;
  }
  giveHost(playerId) {
    const p = this.players.get(playerId);
    if (!p || p.kicked || p.bot || !p.connected) return err('BAD_INPUT', "They can't host right now.");
    this.hostId = playerId;
    this.broadcast();
    return {};
  }
  // Anyone may take over, but only while the host's phone is gone.
  claimHost(playerId) {
    if (this.players.get(this.hostId)?.connected) return err('NOT_ALLOWED', 'The host is back.');
    return this.giveHost(playerId);
  }

  // ---------- picking a game ----------
  pickMode(modeId) {
    const mode = Object.hasOwn(this.modes, modeId) ? this.modes[modeId] : null;
    if (!mode || (mode.devOnly && !this.dev)) return err('BAD_INPUT', "That game isn't ready yet.");
    if (this.inGame()) return err('WRONG_PHASE', 'End this game first.');
    if (this.total) return err('WRONG_PHASE', 'Stop Total Panic first.');
    if (whyNoTeams(this, mode)) return err('BAD_INPUT', `${mode.name} is for people only. Pick other teams first.`);
    this.loadMode(mode);
    this.toLobby();
    if (!this.botsAllowed() && this.seats().some((p) => p.bot)) {
      this.setBots(0);
      this.toast(`${mode.name} is for people only, so the bots left.`);
    }
    return {};
  }
  loadMode(mode) {
    gameOnFm(this);
    this.mode = mode;
    while (this.seats().length > this.cap() && this.dropBot()); // this game may take fewer
    this.settings = this.savedSettings[mode.id] ??= Object.fromEntries(mode.settings.map((s) => [s.key, s.default]));
  }
  toLobby() {
    this.resetGame();
    for (const p of this.players.values()) p.ready = this.isBot(p.id);
    this.setPhase('LOBBY');
  }
  toPicker() {
    this.total = null;
    this.leaveMode('PICK');
  }
  leaveMode(phase) {
    this.resetGame();
    this.mode = null;
    this.settings = {};
    this.setPhase(phase);
  }
  resetGame() {
    for (const [id, p] of this.players) {
      if (p.kicked) this.players.delete(id);
      p.score = 0;
      p.pending = false;
      p.ready = false;
    }
    this.round = 0;
    this.roundData = null;
    this.gameData = this.mode?.newGame?.() ?? {};
  }

  // ---------- Team Panic (teams.js) ----------
  // Between games they stay as they are, until the host turns them off.
  openTeams() {
    if (!['PICK', 'TOTAL'].includes(this.phase)) return err('WRONG_PHASE', 'Go back to the game list first.');
    if (!this.teams) newTeams(this, this.teamsBefore);
    this.setPhase('TEAMS');
    return {};
  }
  setTeams({ how, score }) {
    if (this.phase !== 'TEAMS') return err('WRONG_PHASE', 'Change the teams between games.');
    if (SCORES.includes(score)) this.teams.score = score;
    if (HOWS.includes(how)) { this.teams.how = how; split(this); } // the same one again: a new draw
    this.teamsBefore = { how: this.teams.how, score: this.teams.score };
    this.broadcast();
    return {};
  }
  moveTeam(playerId) {
    if (!['TEAMS', 'PICK', 'TOTAL', 'LOBBY', 'STANDINGS'].includes(this.phase)) return err('WRONG_PHASE', 'Change the teams between games.');
    if (move(this, playerId)) this.broadcast();
    return {};
  }
  pickForTeam(captainId, playerId) {
    if (this.phase === 'TEAMS' && captainPicks(this, captainId, playerId)) this.broadcast();
    return {};
  }
  // Teams are made: on to the game list, or back to Total Panic.
  closeTeams({ on, total }) {
    if (this.phase !== 'TEAMS') return {};
    if (on === false) this.teams = null;
    const why = whyNotTeams(this);
    if (why) return err('BAD_INPUT', why);
    if (total && !this.total) this.total = newTotal(this, this.totalBefore);
    this.setPhase(this.total ? 'TOTAL' : 'PICK');
    return {};
  }
  teamOf(id) {
    return this.mode?.crew ? null : this.teams?.of.get(id) ?? null;
  }
  // Is everybody in this list on the same team? Then a game has nothing left to decide.
  oneTeam(ids) {
    return ids.length > 0 && this.teamOf(ids[0]) !== null && ids.every((id) => this.teamOf(id) === this.teamOf(ids[0]));
  }
  // Whom a bot goes for: the other team, or anybody if there are no teams.
  foes(id, ids) {
    const mine = this.teamOf(id);
    const them = mine === null ? ids : ids.filter((q) => this.teamOf(q) !== mine);
    return them.length ? them : ids;
  }

  // ---------- Total Panic, the tournament (total.js) ----------
  // Set it up, from the game list or for another go.
  openTotal() {
    if (!['PICK', 'CHAMPION'].includes(this.phase)) return err('WRONG_PHASE', 'Go back to the game list first.');
    this.total = newTotal(this, this.total ?? this.totalBefore);
    this.leaveMode('TOTAL');
    return {};
  }
  setTotal(patch) {
    if (this.phase !== 'TOTAL') return err('WRONG_PHASE', 'Total Panic has already started.');
    setUp(this, patch);
    this.totalBefore = { length: this.total.length, how: this.total.how };
    this.broadcast();
    return {};
  }
  startTotal() {
    if (this.phase !== 'TOTAL') return err('WRONG_PHASE', 'Total Panic has already started.');
    const why = whyNotGo(this);
    if (why) return err('BAD_INPUT', why);
    drawLineup(this);
    this.loadMode(this.modes[this.total.lineup[0]]);
    this.toLobby();
    return {};
  }
  // On to the standings, the next game or the winner. from: the phase the host
  // was looking at, so a double tap doesn't skip one.
  nextTotal(from) {
    if (!this.total || from !== this.phase) return {};
    if (this.phase === 'STANDINGS') { this.toLobby(); return {}; }
    if (this.phase !== 'GAME_END') return err('WRONG_PHASE', 'End this game first.');
    book(this);
    if (isLast(this.total)) {
      this.total.champion = [...table(this)].sort((a, b) => b.proof - a.proof); // stays, whoever leaves now
      this.total.championTeams = teamTable(this);
      this.leaveMode('CHAMPION');
      return {};
    }
    this.total.at += 1;
    this.resetGame(); // whoever was removed is really gone now
    makeItFit(this);
    this.loadMode(this.modes[this.total.lineup[this.total.at]]);
    this.resetGame();
    this.setPhase('STANDINGS');
    return {};
  }
  // Not this game: another one, or none.
  swapTotal() {
    if (!this.total || this.phase !== 'LOBBY') return err('WRONG_PHASE', 'Only before a game starts.');
    swap(this);
    makeItFit(this);
    this.loadMode(this.modes[this.total.lineup[this.total.at]]);
    this.toLobby();
    return {};
  }

  applySettings(patch) {
    if (this.phase !== 'LOBBY') return err('WRONG_PHASE', 'Settings are locked once the game starts.');
    for (const def of this.mode.settings) {
      const v = patch?.[def.key];
      if (v === undefined) continue;
      if (!def.validate(v)) return err('BAD_INPUT', `Can't set ${def.label} to that.`);
      this.settings[def.key] = v;
    }
    this.broadcast();
    return {};
  }

  // ---------- the big red button ----------
  pressReady(playerId) {
    const p = this.players.get(playerId);
    if (!p || p.ready || this.phase !== 'LOBBY') return {}; // extra smashes are just fun
    p.ready = true;
    this.checkReady();
    this.broadcast();
    return {};
  }
  whyNotStart() {
    const n = this.seats().filter((p) => p.connected).length;
    if (n < this.mode.minPlayers) return `${this.mode.name} needs ${this.mode.minPlayers} players. You have ${n}.`;
    if (n > this.mode.maxPlayers) return `${this.mode.name} takes up to ${this.mode.maxPlayers} players. You have ${n}.`;
    return this.mode.crew ? null : whyNotTeams(this);
  }
  // All connected phones pressed: start counting. Bots alone never start by
  // themselves, only when the PC says so. Someone new walks in, or too
  // few are left: stop counting.
  checkReady() {
    if (this.phase !== 'LOBBY' && this.phase !== 'COUNTDOWN') return;
    const here = this.seats().filter((p) => p.connected);
    const go = here.some((p) => !this.isBot(p.id)) && here.every((p) => p.ready) && !this.whyNotStart();
    if (go && this.phase === 'LOBBY') this.setPhase('COUNTDOWN');
    else if (!go && this.phase === 'COUNTDOWN') this.setPhase('LOBBY');
  }
  startGame() {
    const why = this.whyNotStart();
    if (why) { if (this.phase === 'COUNTDOWN') this.setPhase('LOBBY'); return err('BAD_INPUT', why); }
    this.resetGame();
    // A phone that isn't here now is dealt in when it comes back.
    for (const p of this.players.values()) p.pending = !p.connected;
    gameOnFm(this); // before the intro: its hosts can't talk over a song
    if (wantsIntro(this)) {
      this.introAgain = this.introduced.has(this.mode.id);
      this.introduced.add(this.mode.id);
      this.setPhase('INTRO');
    } else this.setPhase(this.mode.firstPhase);
    return {};
  }

  // ---------- phases ----------
  setPhase(phase) {
    this.clearTimer();
    this.clearEvents();
    this.phase = phase;
    if (phase === 'COUNTDOWN') this.startTimer(COUNTDOWN_MS, { raw: true });
    if (phase === 'STANDINGS') this.startTimer(STANDINGS_MS, { raw: true });
    this.mode?.phases[phase]?.onEnter?.(this);
    this.broadcast();
  }

  // One action from a phone (or a bot). Games return { to } to change phase,
  // { silent } when they sent their own small events, { error } to complain.
  act(playerId, type, payload = {}) {
    const handler = this.mode?.phases[this.phase]?.actions?.[type];
    if (!handler) return err('WRONG_PHASE', "Can't do that right now.");
    const res = handler(this, playerId, payload) ?? {};
    if (res.error) return res;
    if (res.to) this.setPhase(res.to);
    else if (!res.silent) this.broadcast();
    return res;
  }

  hostSkip() {
    if (!this.inGame()) return err('WRONG_PHASE', 'Nothing to skip.');
    const res = this.mode.phases[this.phase]?.onTimeout?.(this);
    if (res?.to) this.setPhase(res.to);
    else this.broadcast();
    return {};
  }
  endGame() {
    if (!this.inGame()) return err('WRONG_PHASE', 'No game is running.');
    this.setPhase('GAME_END');
    return {};
  }

  // ---------- timers ----------
  scaleMs(ms) {
    if (!(this.dev && this.devFast)) return ms;
    return Math.max(Math.min(ms, DEV_FAST_MIN_MS), Math.round(ms / DEV_FAST_FACTOR));
  }
  setDevFast(on) {
    this.devFast = !!on;
    if (this.timerHandle && !this.timer.paused && !BETWEEN.includes(this.phase)) {
      const left = Math.max(0, this.timer.endsAt - Date.now());
      const scaled = on ? Math.max(Math.min(left, DEV_FAST_MIN_MS), Math.round(left / DEV_FAST_FACTOR)) : left * DEV_FAST_FACTOR;
      this.startTimer(scaled, { raw: true, hidden: this.timer.hidden });
    }
    this.broadcast();
  }

  // hidden: a deadline phones and TV must not know (Hot Wire's fuse). They learn
  // that a timer runs, never when it ends, not even while it is paused.
  startTimer(ms, { raw = false, hidden = false } = {}) {
    if (!raw) ms = this.scaleMs(ms);
    this.clearTimer();
    this.timer = { endsAt: Date.now() + ms, paused: false, remainingMs: null, hidden };
    this.armTimer(ms);
  }
  armTimer(ms) {
    this.timerHandle = setTimeout(() => this.onTimerFired(), ms);
    this.timerHandle.unref?.(); // the HTTP server keeps the process alive, not the games
  }
  clearTimer() {
    clearTimeout(this.timerHandle);
    this.timerHandle = null;
    this.timer = { endsAt: null, paused: false, remainingMs: null };
  }
  // A bug in one game's timer must not take down every room.
  onTimerFired() {
    this.timerHandle = null;
    try {
      if (this.phase === 'COUNTDOWN') { this.startGame(); return; }
      if (this.phase === 'STANDINGS') { this.toLobby(); return; }
      const res = this.mode?.phases[this.phase]?.onTimeout?.(this);
      if (res?.to) this.setPhase(res.to);
      else this.broadcast();
    } catch (e) {
      console.error(`💥 timer error in ${this.roomCode}/${this.phase}:`, e);
      this.toast('Something broke. The host can skip ahead or end the game.', 'warn');
    }
  }
  // Runs fn in ms, inside the current phase. As many as a game needs, next to the
  // one phase timer. Changing phase or pausing drops them all, so a game that
  // uses these and can be paused restarts them in its phase's onResume.
  after(ms, fn) {
    const handle = setTimeout(() => {
      this.events.delete(handle);
      try {
        fn();
      } catch (e) {
        console.error(`💥 event error in ${this.roomCode}/${this.phase}:`, e);
      }
    }, Math.max(0, ms));
    handle.unref?.();
    this.events.add(handle);
  }
  clearEvents() {
    for (const handle of this.events) clearTimeout(handle);
    this.events.clear();
  }
  pauseTimer() {
    if (!this.inGame() || !this.timerHandle || this.timer.paused) return;
    clearTimeout(this.timerHandle);
    this.timerHandle = null;
    this.timer.paused = true;
    this.timer.remainingMs = Math.max(0, this.timer.endsAt - Date.now());
    this.clearEvents();
    this.mode.phases[this.phase]?.onPause?.(this);
    this.broadcast();
  }
  resumeTimer() {
    if (!this.timer.paused) return;
    this.timer.paused = false;
    this.timer.endsAt = Date.now() + this.timer.remainingMs;
    this.armTimer(this.timer.remainingMs);
    this.timer.remainingMs = null;
    this.mode.phases[this.phase]?.onResume?.(this);
    this.broadcast();
  }

  // ---------- bots ----------
  // The host adds them to fill up a game. They never take a person's place.
  cap() {
    return Math.min(MAX_SEATS, this.mode?.maxPlayers ?? MAX_SEATS);
  }
  // A game can say no to bots (bots: false). Dev rooms always get them, for testing.
  botsAllowed() {
    return this.dev || this.mode?.bots !== false;
  }
  dropBot() {
    const bot = this.seats().filter((p) => this.isBot(p.id)).at(-1);
    return !!bot && this.removePlayer(bot.id);
  }
  freeBotNames() {
    const taken = new Set(this.seats().map((p) => p.name.toLowerCase()));
    return BOT_NAMES.filter((name) => !taken.has(name.toLowerCase()));
  }
  renameBot(bot) {
    bot.name = this.freeBotNames()[0] ?? `${bot.name} Bot`;
  }
  addBots(count) {
    for (const name of this.freeBotNames()) {
      if (count <= 0 || this.seats().length >= this.cap()) break;
      this.newSeat(name, { bot: true, ready: true });
      count -= 1;
    }
    this.checkReady();
    this.broadcast();
  }
  setBots(count) {
    if (this.inGame()) return err('WRONG_PHASE', 'Change bots between games.');
    const want = Math.min(MAX_SEATS, Math.max(0, Math.round(Number(count)) || 0));
    if (want && !this.botsAllowed()) return err('NOT_ALLOWED', `${this.mode.name} is for people only.`);
    const bots = this.seats().filter((p) => p.bot);
    for (const p of bots.slice(want)) {
      const tab = this.io.sockets.sockets.get(p.socketId);
      this.removePlayer(p.id);
      tab?.emit('player:out', { why: 'kicked' });
    }
    // The host is still filling up: don't let the third one start the countdown.
    const host = this.players.get(this.hostId);
    if (host && this.phase === 'LOBBY' && want > bots.length) host.ready = false;
    this.addBots(want - bots.length);
    clearInterval(this.botHandle);
    this.botHandle = null;
    if (this.seats().some((p) => p.bot)) {
      this.botHandle = setInterval(() => this.botsAct(), BOT_TICK_MS);
      this.botHandle.unref?.();
    }
    return {};
  }
  setDev(on) {
    if (this.phase !== 'PICK') return err('WRONG_PHASE', 'Go back to the game list first.');
    if (!on && this.dev) this.setBots(0);
    this.dev = on;
    this.devFast = false;
    this.botsPaused = false;
    this.broadcast();
    return {};
  }
  pauseBots(on) {
    if (!this.dev) return err('NOT_ALLOWED', 'Only in dev mode.');
    this.botsPaused = on;
    this.broadcast();
    return {};
  }
  // The keys to the bots' phones: only for the TV page of a dev room, never for
  // phones, and never a real player's.
  sendDevSeats() {
    if (!this.dev) return;
    const seats = Object.fromEntries(this.seats().filter((p) => p.bot).map((p) => [p.id, p.token]));
    for (const id of this.tvSockets) this.io.sockets.sockets.get(id)?.emit('dev:seats', seats);
  }
  // Every bot does at most one thing. What it does is the game's business.
  botsAct() {
    const before = this.phase;
    for (const bot of this.activePlayers().filter((p) => this.botPlays(p.id))) {
      try {
        const move = this.mode?.botAct?.(this, bot.id);
        if (move) this.act(bot.id, move.type, move.payload);
      } catch (e) {
        console.error(`🤖 bot error in ${this.roomCode}/${this.phase}:`, e);
      }
      if (this.phase !== before) break;
    }
  }

  // ---------- lifecycle ----------
  // Run by the server every minute. Returns true when the room can go.
  sweep(now = Date.now()) {
    const phones = this.seats().some((p) => p.connected && !p.bot);
    if (phones || this.tvSockets.size) this.lastSeenAt = now;
    if (now - this.lastSeenAt > CLEANUP_MS) return true;
    if (phones && BETWEEN.includes(this.phase)) {
      for (const p of this.seats()) if (!p.connected && now - p.goneAt > LOBBY_SEAT_MS) this.removePlayer(p.id);
    }
    return false;
  }
  destroy() {
    this.clearTimer();
    this.clearEvents();
    clearInterval(this.botHandle);
  }

  // ---------- messages ----------
  toast(text, kind = 'info') {
    this.emitRoom('toast', { text, kind });
  }
  // A small event for the TV and every phone, for games that are too fast to
  // send the whole room on every tap. Pair it with { silent: true }.
  emitRoom(event, payload) {
    this.io.to(this.roomCode).emit(event, payload);
  }
  privateTo(playerId, event, payload) {
    const p = this.players.get(playerId);
    if (p?.socketId) this.io.sockets.sockets.get(p.socketId)?.emit(event, payload);
  }
  broadcast() {
    this.emitRoom('room:state', this.publicSnapshot());
    for (const p of this.seats()) if (p.connected) this.privateTo(p.id, 'player:private', this.privateSnapshot(p.id));
    this.sendDevSeats();
  }

  // What everyone may see. Secrets belong in the game's privateView.
  publicSnapshot() {
    const m = this.mode;
    const view = m && this.phase !== 'PICK' ? m.publicView(this) : {};
    return {
      roomCode: this.roomCode,
      mode: m?.id ?? null,
      modeName: m?.name ?? null,
      minPlayers: m?.minPlayers ?? null,
      maxPlayers: m?.maxPlayers ?? MAX_SEATS,
      botsAllowed: this.botsAllowed(),
      phase: this.phase,
      round: this.round,
      hostId: this.hostId,
      blocked: this.phase === 'LOBBY' ? this.whyNotStart() : null,
      settingDefs: (m?.settings ?? []).map((s) => ({ key: s.key, label: s.label, options: s.options ?? null, optionLabels: s.optionLabels ?? null })),
      settings: { ...this.settings },
      dev: this.dev,
      devFast: this.dev && this.devFast,
      botsPaused: this.dev && this.botsPaused,
      radio: radioView(this),
      tour: totalView(this), // not `total`: in Hot Wire that word is a secret the tests look for
      teams: teamsView(this),
      intro: this.phase === 'INTRO' ? { again: this.introAgain } : null,
      players: this.seats().map((p) => ({
        id: p.id, name: p.name, color: p.color, connected: p.connected, score: p.score, ready: p.ready, pending: p.pending, bot: p.bot, driven: p.bot && !!p.socketId,
      })),
      timer: {
        endsAt: this.timer.hidden ? null : this.timer.endsAt,
        paused: this.timer.paused,
        remainingMs: this.timer.hidden ? null : this.timer.remainingMs,
        hidden: !!this.timer.hidden,
        serverNow: Date.now(),
      },
      ...view,
    };
  }
  // What only this player may see.
  privateSnapshot(playerId) {
    const p = this.players.get(playerId);
    const view = this.mode && this.phase !== 'PICK' ? this.mode.privateView(this, playerId) : {};
    return { playerId, name: p?.name, pending: !!p?.pending, ...view };
  }
}

export function startSweep(io) {
  const t = setInterval(() => {
    for (const [code, room] of rooms) {
      try {
        if (!room.sweep()) continue;
        room.destroy();
        rooms.delete(code);
        io.in(code).socketsLeave(code);
        console.log(`🧹 Room ${code} removed (empty for 30 min)`);
      } catch (e) {
        console.error(`💥 sweep error in ${code}:`, e);
      }
    }
  }, 60_000);
  t.unref?.();
  return t;
}

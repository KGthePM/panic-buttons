// Sewer Slap. Phones lie face up in a ring, each one a manhole. Slap what pops
// out of yours. See docs/SPEC-sewer-slap.md. Yanking from a neighbor is built but
// switched off for now: see `yanks` in the mode below.
//
// How a pop works:
// - The server plans it LEAD ms ahead and tells everyone (sewer:pop) which phone,
//   which kind and the server time `at` it opens. Clients show it at that moment.
// - A phone measures its own reaction, `r` ms from showing the pop to the tap,
//   so slow wifi costs nobody a point.
// - The first tap to ARRIVE isn't always the first tap MADE. The server waits
//   GRACE ms for a quicker one still on its way, then the smallest `r` wins.
//
// Hard and Extra hard add Gators, hot lids, bursts and fake outs: see LEVELS.
//
// Taps return SILENT and send small events: sewer:pop, sewer:chomp, sewer:hit,
// sewer:gone and sewer:cool to the room, sewer:freeze to one phone. Nothing here is secret: the TV shows
// every kind in the tunnels.
import { INTRO } from '../engine/host.js';
import { leftOf, rightOf, neighborsOf } from '../engine/ring.js';

const ROUNDS = 4;
const MAX_PLAYERS = 8;
const MS = {
  ringDone: 3_000, // the "You" badges
  ready: 3_000,
  mayhemReady: 4_500, // the King climbs out
  break: 4_000,
  freeze: 1_000,
};
export const LEAD = 2_200; // tunnels, then...
export const RUMBLE = 1_200; // ...the lid wobbles this long before the pop (less on Hard)
export const GRACE = 250; // how long a tap may take to reach us
const CLOCK_SLACK = 150; // a tap "from the future" by more than this is a bad message
const STALE = 1_000; // a Yank this long after the pop closed is about nothing

const KINDS = {
  dweller: { points: 1 },
  golden: { points: 3, window: 450 },
  cop: { points: -2, extra: 300 }, // waits a beat longer
  gator: { points: 3 }, // takes GATOR_SLAPS slaps, or it gets away
  fake: { points: 0, window: 500 }, // only peeks out: slap it and you freeze
};
export const GATOR_SLAPS = 3;
const SLAP_GAP = 100; // closer together than this is two fingers of one slap
const ODDS = { golden: 1 / 12, cop: 1 / 8 };
const KING_BONUS = 3;

// deck: every player draws from their own shuffled pile, so everybody gets the
// same share of Gators, gold and trouble. Normal has none and goes by ODDS.
// hot: what a plain dweller turns into this often on a hot lid.
const LEVELS = {
  gentle: { stretch: 1.3, cops: false },
  normal: {},
  hard: {
    rumble: 650, gap: 0.55, more: 1, king: 1.7, gator: 1_500,
    window: { normal: [850, 500], mayhem: [700, 500] },
    deck: { dweller: 9, golden: 1, cop: 2, gator: 2 },
    hot: { cop: 0.25, fake: 0 },
  },
  extra: {
    rumble: 500, gap: 0.42, more: 2, king: 2.1, gator: 1_300,
    window: { normal: [780, 480], mayhem: [650, 480] },
    deck: { dweller: 6, golden: 1, cop: 2, gator: 2, burst: 2, fake: 3 },
    hot: { cop: 0.2, fake: 0.2 },
  },
};
for (const l of Object.values(LEVELS)) for (const [k, v] of Object.entries({ stretch: 1, cops: true, rumble: RUMBLE, gap: 1, more: 0, king: 1, window: {}, deck: null })) l[k] ??= v;
const level = (room) => LEVELS[room.settings.difficulty];
const REST = 150; // Hard: a lid lies still this long before it rumbles again
// The perk and its price: every STREAK hits in a row pay a bonus, and from then
// on your own lid is hot until you miss, slap a cop or slap too soon.
export const STREAK = 5;
export const STREAK_BONUS = 2; // never doubled, or one hot lid would decide Mayhem
const HOT_WINDOW = 0.85;
const HELP_AFTER = 3; // this many misses in a row: an easy one next
const HELP_WINDOW = 1.3;
// Several out of one lid, one after another. Never a cop first.
const BURST = { window: 520, step: 640, cop: 0.4 };
export const TOO_QUICK = 120; // in a burst, a tap this soon was meant for the one before

// [start of the round, end of the round]. gap: time between pops at 3 players.
const TYPES = {
  normal: { ms: 30_000, window: [900, 550], gap: [1_300, 700], live: 2, liveLate: 3, times: 1 },
  mayhem: { ms: 20_000, window: [750, 550], gap: [900, 500], live: 3, liveLate: 3, times: 2 },
  sudden: { ms: 10_000, window: [450, 450], gap: [900, 700], live: 2, liveLate: 2, times: 1 },
};
const LATE_MS = 10_000; // liveLate counts for this much of the round's end
// More phones, more pops, or a full table would mostly sit and wait.
const crowd = (n) => 1 - 0.08 * Math.max(0, n - 3);
// Tuned with bots: they knock him out about 9 games in 10, with some 3 s left.
// Without Yanks fewer pops get hit, so he has a little less.
export const kingHealth = (n, difficulty = 'normal') => Math.round(((sewerSlapMode.yanks ? 6 : 4) + 2 * n) * LEVELS[difficulty].king);

const SILENT = { silent: true };
const ignore = () => SILENT; // taps that cross a phase change are normal
const IGNORE_TAPS = { 'player:slap': ignore, 'player:yank': ignore, 'player:ringTap': ignore };
const lerp = ([a, b], t) => a + (b - a) * t;

// ---------- the ring ----------
const connected = (room, id) => !!room.players.get(id)?.connected;

function addToRing(room, id) {
  if (room.ring.includes(id) || room.ring.length >= MAX_PLAYERS) return false;
  room.ring.push(id);
  room.players.get(id).pending = false;
  return true;
}
// Everyone here has tapped: show the badges, then play. A late tap restarts it.
function checkRing(room) {
  const here = room.activePlayers().filter((p) => p.connected);
  const done = room.ring.length >= 2 && here.length > 0 && here.every((p) => room.ring.includes(p.id));
  if (done) room.startTimer(MS.ringDone);
  else room.clearTimer();
  room.roundData.ringDone = done;
}
function ringTap(room, playerId) {
  if (!addToRing(room, playerId)) return SILENT;
  checkRing(room);
  return {};
}
function redoRing(room, playerId) {
  if (room.hostId !== playerId) return { error: { code: 'NOT_ALLOWED', message: 'Only the host can do that.' } };
  room.ring = [];
  return { to: 'RING' };
}

// ---------- planning pops ----------
const inPlay = (room, id) => room.roundData.players.includes(id);
// The neighbors who may Yank from this phone. In sudden death only tied players.
const yankers = (room, id) => (sewerSlapMode.yanks ? neighborsOf(room.ring, id).filter((q) => inPlay(room, q)) : []);
const endOf = (pop) => pop.at + pop.window;

const isHot = (room, id) => (room.roundData.streaks[id] ?? 0) >= STREAK;

function pickKind(room) {
  const x = room.rng.next();
  if (x < ODDS.golden) return 'golden';
  if (x < ODDS.golden + ODDS.cop) return level(room).cops ? 'cop' : 'dweller';
  return 'dweller';
}
// The next card for this phone, on Hard and up.
function drawCard(room, id) {
  const { deck, hot } = level(room);
  const { decks } = room.gameData;
  if (!decks[id]?.length) decks[id] = room.rng.shuffle(Object.entries(deck).flatMap(([kind, n]) => Array(n).fill(kind)));
  const card = decks[id].pop();
  if (card !== 'dweller' || !isHot(room, id)) return card;
  const x = room.rng.next();
  return x < hot.cop ? 'cop' : x < hot.cop + hot.fake ? 'fake' : card;
}
function windowFor(room, kind, t, id) {
  const { type } = room.roundData;
  const lv = level(room);
  const { window, extra = 0 } = KINDS[kind];
  if (window) return Math.round(window * lv.stretch);
  const ms = kind === 'gator' ? lv.gator : lerp(lv.window[type] ?? TYPES[type].window, t) + extra;
  return Math.round(ms * lv.stretch * (isHot(room, id) ? HOT_WINDOW : 1));
}
// What comes out of this lid next: [{ kind, window, wait }], nearly always one.
function nextUp(room, id, t, time) {
  const rd = room.roundData;
  const one = (kind) => [{ kind, window: windowFor(room, kind, t, id), wait: 0 }];
  if (rd.type === 'sudden') return one('golden');
  if (!level(room).deck) return one(pickKind(room));
  if ((rd.misses[id] ?? 0) >= HELP_AFTER) {
    rd.misses[id] = 0;
    const [{ kind, window }] = one('dweller');
    return [{ kind, window: Math.round(window * HELP_WINDOW), wait: 0 }];
  }
  const card = drawCard(room, id);
  const { rng } = room;
  let out;
  if (card === 'burst') {
    const many = rng.int(3, 4);
    const cop = rng.next() < BURST.cop ? rng.int(1, many - 1) : -1;
    out = Array.from({ length: many }, (_, i) => ({ kind: i === cop ? 'cop' : 'dweller', window: BURST.window, wait: i * BURST.step }));
  } else out = one(card);
  const last = out.at(-1);
  if (last.wait + last.window <= time) return out;
  room.gameData.decks[id].push(card); // no time left for it: first thing next round
  return one('dweller');
}

// Announces the pop due at `at`, then lines up the next one.
function planPop(room, at) {
  const rd = room.roundData;
  const type = TYPES[rd.type];
  const lv = level(room);
  const endsAt = room.timer.endsAt;
  const time = endsAt - at - GRACE; // no pop is ever cut off by the bell
  if (time <= 0) return;

  // With Yanks, one phone always stays free to do it.
  const most = sewerSlapMode.yanks ? Math.max(1, rd.players.length - 1) : rd.players.length;
  const cap = Math.min((endsAt - at <= LATE_MS ? type.liveLate : type.live) + lv.more, most);
  const pops = [...rd.pops.values()];
  const live = new Set(pops.filter((p) => !p.done && endOf(p) > at).map((p) => p.id)).size;
  // A lid finishes one pop before it starts to rumble for the next.
  const pause = lv.rumble + (lv.deck ? REST : 0);
  const free = rd.players.filter((id) => connected(room, id)
    && !pops.some((p) => p.id === id && endOf(p) + pause > at));
  if (live >= cap || !free.length) {
    lineUp(room, at + 100);
    return;
  }
  // Points come from your own lid, so everybody gets about as many pops.
  const fewest = Math.min(...free.map((id) => rd.count[id] ?? 0));
  const id = room.rng.pick(free.filter((q) => (rd.count[q] ?? 0) === fewest));
  const t = Math.min(1, Math.max(0, 1 - (endsAt - at) / rd.ms));
  const next = nextUp(room, id, t, time);
  if (next[0].window > time) return;
  rd.count[id] = fewest + 1;

  for (const { kind, window, wait } of next) {
    const pop = { n: ++room.gameData.popSeq, id, kind, at: at + wait, window, rumble: wait ? 0 : lv.rumble, follows: wait > 0, slaps: [], claims: [], done: null };
    rd.pops.set(pop.n, pop);
    room.emitRoom('sewer:pop', popView(pop));
    room.after(endOf(pop) + GRACE - Date.now(), () => settle(room, pop));
    botsPlan(room, pop);
  }
  const speed = rd.type === 'sudden' ? 1 : lv.gap;
  const gap = lerp(type.gap, t) * speed * crowd(rd.players.length) * (0.7 + 0.6 * room.rng.next());
  lineUp(room, at + Math.round(gap));
}
const lineUp = (room, at) => room.after(at - LEAD - Date.now(), () => planPop(room, at));
// follows: the second or later one of a burst. It comes without a rumble.
const popView = ({ n, id, kind, at, window, rumble, follows }) => ({ n, id, kind, at, window, rumble, follows });

function cancelPop(room, pop) {
  if (pop.done) return;
  pop.done = { why: 'stuck' };
  room.emitRoom('sewer:gone', { n: pop.n, id: pop.id, why: 'stuck' });
}

// ---------- streaks ----------
// Hits in a row this round. Returns the bonus, if this hit earned one.
function warmUp(room, id) {
  const rd = room.roundData;
  if (!level(room).deck || rd.type === 'sudden') return 0;
  rd.misses[id] = 0;
  const streak = (rd.streaks[id] ?? 0) + 1;
  rd.streaks[id] = streak;
  const s = statsOf(room.gameData, id);
  s.streak = Math.max(s.streak, streak);
  if (streak % STREAK) return 0;
  award(room, id, STREAK_BONUS);
  return STREAK_BONUS;
}
function coolOff(room, id) {
  const { streaks } = room.roundData;
  if (!streaks[id]) return;
  streaks[id] = 0;
  room.emitRoom('sewer:cool', { id });
}

// ---------- slaps and Yanks ----------
function freeze(room, id, from) {
  const f = { from, until: from + MS.freeze };
  room.roundData.frozen.set(id, f);
  room.privateTo(id, 'sewer:freeze', f);
}
const isFrozen = (room, id, at) => {
  const f = room.roundData.frozen.get(id);
  return !!f && at >= f.from && at < f.until;
};

// { pop, r, tapAt } for a tap that makes sense, or null.
function readTap(room, playerId, payload) {
  const pop = room.roundData.pops.get(payload?.n);
  const { r } = payload ?? {};
  if (!pop || !Number.isFinite(r) || room.timer.paused) return null;
  const tapAt = pop.at + r;
  if (tapAt > Date.now() + CLOCK_SLACK || isFrozen(room, playerId, tapAt)) return null;
  return { pop, r, tapAt };
}

function slap(room, playerId, payload) {
  const tap = readTap(room, playerId, payload);
  if (!tap || tap.pop.id !== playerId || tap.pop.done) return SILENT;
  const { pop, r, tapAt } = tap;
  // Slapping a lid that's still rumbling freezes you. Without this, mashing
  // through the rumble would hit everything the moment it opens.
  if (r < 0) {
    if (r >= -pop.rumble) {
      freeze(room, playerId, tapAt);
      coolOff(room, playerId);
    }
    return SILENT;
  }
  if (r > pop.window || (pop.follows && r < TOO_QUICK)) return SILENT;
  if (pop.kind === 'fake') {
    pop.done = { why: 'fooled' };
    freeze(room, playerId, tapAt);
    coolOff(room, playerId);
    room.emitRoom('sewer:gone', { n: pop.n, id: pop.id, why: 'fooled' });
    return SILENT;
  }
  if (pop.kind === 'gator') {
    if (r - (pop.slaps.at(-1) ?? -Infinity) < SLAP_GAP) return SILENT;
    pop.slaps.push(r);
    if (pop.slaps.length < GATOR_SLAPS) {
      room.emitRoom('sewer:chomp', { n: pop.n, slaps: pop.slaps.length });
      return SILENT;
    }
  }
  claim(room, pop, playerId, r);
  return SILENT;
}

function yank(room, playerId, payload) {
  const tap = readTap(room, playerId, payload);
  if (!tap || !yankers(room, tap.pop.id).includes(playerId)) return SILENT;
  const { pop, r } = tap;
  if (['gator', 'fake'].includes(pop.kind)) return SILENT; // the owner's own business
  if (pop.done?.why === 'stuck' || r > pop.window + STALE) return SILENT;
  if (pop.claims.some((c) => c.id === playerId)) return SILENT;
  if (pop.done) {
    // Beaten, or too late. Unless their tap was good and the wifi was slow:
    // that is bad luck enough.
    if (r >= (pop.done.r ?? pop.window)) freeze(room, playerId, Date.now());
  } else if (r < 0 || r > pop.window) {
    freeze(room, playerId, Date.now());
  } else {
    claim(room, pop, playerId, r);
  }
  return SILENT;
}

function claim(room, pop, id, r) {
  if (pop.claims.some((c) => c.id === id)) return;
  pop.claims.push({ id, r });
  if (pop.kind !== 'gator') noteTiming(room, id, r, Date.now() - (pop.at + r));
  // Nobody left who could have been quicker, or wait for one still on its way.
  if (pop.claims.length > yankers(room, pop.id).length) settle(room, pop);
  else room.after(pop.at + r + GRACE - Date.now(), () => settle(room, pop));
}

function settle(room, pop) {
  if (pop.done) return;
  if (!pop.claims.length) {
    pop.done = { why: 'escaped' };
    room.emitRoom('sewer:gone', { n: pop.n, id: pop.id, why: 'escaped' });
    if (pop.kind !== 'cop' && pop.kind !== 'fake') { // those you should let go
      coolOff(room, pop.id);
      room.roundData.misses[pop.id] = (room.roundData.misses[pop.id] ?? 0) + 1;
    }
    return;
  }
  const rd = room.roundData;
  const g = room.gameData;
  const owner = (c) => (c.id === pop.id ? 0 : 1);
  const [win, ...beaten] = [...pop.claims].sort((a, b) => a.r - b.r || owner(a) - owner(b));
  pop.done = { why: 'hit', id: win.id, r: win.r };
  for (const c of beaten) if (c.id !== pop.id) freeze(room, c.id, Date.now());

  const points = KINDS[pop.kind].points * TYPES[rd.type].times;
  const stolen = win.id !== pop.id;
  award(room, win.id, points);
  const s = statsOf(g, win.id);
  if (stolen) s.steals += 1;
  let bonus = 0;
  if (pop.kind === 'cop') {
    s.cops += 1;
    coolOff(room, win.id);
  } else {
    bonus = warmUp(room, win.id);
    if (pop.kind === 'golden') s.golden += 1;
    if (rd.type === 'sudden') g.sudden[win.id] = (g.sudden[win.id] ?? 0) + 1;
    if (pop.kind !== 'gator') { // three slaps are no quick one
      s.fastest = Math.min(s.fastest ?? Infinity, win.r);
      if (!rd.best || win.r < rd.best.r) rd.best = { ...popView(pop), by: win.id, r: win.r, stolen };
    }
    hitKing(room, win.id);
  }
  room.emitRoom('sewer:hit', {
    n: pop.n, id: pop.id, kind: pop.kind, by: win.id, r: Math.round(win.r), stolen, points, bonus, streak: rd.streaks[win.id] ?? 0,
    king: rd.king && { ...rd.king },
    scores: Object.fromEntries(room.ring.map((id) => [id, room.players.get(id).score])),
  });
}

// Whoever lands the last hit gets the bonus.
function hitKing(room, id) {
  const { king } = room.roundData;
  if (!king?.health) return;
  king.health -= 1;
  if (king.health > 0) return;
  king.knockedOutBy = id;
  award(room, id, KING_BONUS);
}
function award(room, id, n) {
  const { deltas } = room.roundData;
  room.players.get(id).score += n;
  deltas[id] = (deltas[id] ?? 0) + n;
}
const statsOf = (g, id) => (g.stats[id] ??= { steals: 0, cops: 0, golden: 0, fastest: null, streak: 0 });

// ---------- playtest log ----------
function noteTiming(room, id, r, delay) {
  const l = room.roundData.timing.get(id) ?? { n: 0, r: 0, delay: 0, max: -Infinity };
  room.roundData.timing.set(id, { n: l.n + 1, r: l.r + r, delay: l.delay + delay, max: Math.max(l.max, delay) });
}
function logTiming(room) {
  const parts = [...room.roundData.timing].map(([id, l]) =>
    `${room.players.get(id)?.name ?? id} reacts ${Math.round(l.r / l.n)}ms, delay ${Math.round(l.delay / l.n)}ms (max ${Math.round(l.max)}ms)`);
  if (parts.length) console.log(`⏱ Sewer Slap ${room.roomCode} r${room.round}: ${parts.join('; ')}`);
}

// ---------- ending ----------
// Top score, then most golden slaps. More than one: a real tie.
function leaders(room) {
  const { stats } = room.gameData;
  const top = (list, val) => {
    const best = Math.max(...list.map(val));
    return list.filter((x) => val(x) === best);
  };
  return top(top(room.ring, (id) => room.players.get(id).score), (id) => stats[id]?.golden ?? 0);
}
function endRound(room) {
  const rd = room.roundData;
  const g = room.gameData;
  // Only the host's Skip gets here with a pop still open.
  for (const pop of rd.pops.values()) if (pop.claims.length) settle(room, pop); else cancelPop(room, pop);
  logTiming(room);
  if (rd.type === 'normal') return { to: 'BREAK' };
  if (rd.type === 'mayhem') {
    g.winners = leaders(room);
    g.contenders = g.winners;
    // With teams a tie between two players decides nothing.
    return { to: g.winners.length > 1 && !room.teams ? 'READY' : 'GAME_END' };
  }
  const still = rd.players; // sudden death: most golden pops; still level, they share it
  const most = Math.max(...still.map((id) => g.sudden[id] ?? 0));
  g.winners = still.filter((id) => (g.sudden[id] ?? 0) === most);
  return { to: 'GAME_END' };
}

// ---------- dev bots ----------
// The engine's bot tick is far too slow for a 900 ms window, so bots decide the
// moment a pop is planned.
function botsPlan(room, pop) {
  const { rng } = room;
  const plan = (id, chance, handler, r) => {
    if (!room.botPlays(id) || rng.next() > chance) return;
    room.after(pop.at + r - Date.now(), () => { if (!pop.done && room.botPlays(id)) handler(room, id, { n: pop.n, r }); });
  };
  const cop = pop.kind === 'cop';
  const r = rng.int(280, 700);
  if (pop.kind === 'gator') {
    if (rng.next() < 0.8) for (let i = 0; i < GATOR_SLAPS; i++) plan(pop.id, 1, slap, r + i * 180);
    return;
  }
  plan(pop.id, cop || pop.kind === 'fake' ? 0.15 : 0.8, slap, r);
  for (const id of yankers(room, pop.id).filter((q) => room.teamOf(q) === null || room.teamOf(q) !== room.teamOf(pop.id))) plan(id, cop ? 0.05 : 0.2, yank, rng.int(320, 750));
}

// ---------- the mode ----------
export const sewerSlapMode = {
  id: 'sewer-slap',
  name: 'Sewer Slap',
  music: 'sugar-rush',
  hostWaits: ['INTRO', 'READY', 'BREAK'], // Kiki and the others get to finish, unless it's a round
  minPlayers: 3,
  maxPlayers: MAX_PLAYERS,
  // Stealing from the phones beside you. Off since Dec 23: too much to watch at
  // once. To bring it back, also put it in the rules (sewer-ui.jsx, TvSewerSlap.jsx).
  yanks: false,

  settings: [
    // See LEVELS.
    {
      key: 'difficulty', label: 'Difficulty', options: Object.keys(LEVELS), default: 'normal',
      optionLabels: { gentle: 'Gentle (slower, no cops)', normal: 'Normal', hard: 'Hard (faster, Gators, hot lids)', extra: 'Extra hard (fake outs too)' },
      validate: (v) => typeof v === 'string' && Object.hasOwn(LEVELS, v),
    },
  ],

  newGame() {
    return {
      popSeq: 0,
      stats: {}, // playerId -> { steals, cops, golden, fastest, streak }
      decks: {}, // playerId -> what is still to come out of their lid (Hard)
      contenders: null, // tied after Manhole Mayhem: they play sudden death
      sudden: {}, // golden pops won in sudden death
      winners: null,
    };
  },

  firstPhase: 'RING',

  onPlayerDisconnected(room, playerId) {
    if (room.phase === 'RING') checkRing(room);
    if (room.phase === 'LIVE') for (const pop of room.roundData.pops.values()) if (pop.id === playerId) cancelPop(room, pop);
  },
  // The ring closes behind them (the engine already took them out of it).
  onPlayerKicked(room, playerId) {
    if (room.phase === 'INTRO') { // no ring yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    const g = room.gameData;
    const rd = room.roundData;
    g.contenders = g.contenders?.filter((id) => id !== playerId) ?? null;
    g.winners = g.winners?.filter((id) => id !== playerId) ?? null;
    if (room.phase === 'RING') { checkRing(room); return; }
    rd.players = rd.players.filter((id) => id !== playerId);
    for (const pop of rd.pops.values()) {
      if (pop.id === playerId) cancelPop(room, pop);
      pop.claims = pop.claims.filter((c) => c.id !== playerId);
    }
    if (rd.best && [rd.best.by, rd.best.id].includes(playerId)) rd.best = null;
    if (rd.players.length < 2) {
      if (rd.type === 'sudden') g.winners = rd.players;
      room.setPhase('GAME_END');
    }
  },

  botAct(room, playerId) {
    return room.phase === 'RING' && !room.ring.includes(playerId) ? { type: 'player:ringTap' } : null;
  },

  phases: {
    INTRO,

    // Everyone taps in seating order, clockwise. The same people as last game
    // keep their ring and just see the badges.
    RING: {
      onEnter(room) {
        room.ring = room.ring.filter((id) => room.players.has(id) && !room.players.get(id).pending);
        room.roundData = { ringDone: false };
        checkRing(room);
      },
      // Also the host's Skip: whoever hasn't tapped goes in join order.
      onTimeout(room) {
        for (const p of room.activePlayers()) if (p.connected) addToRing(room, p.id);
        return { to: room.ring.length >= 2 ? 'READY' : 'GAME_END' };
      },
      actions: { ...IGNORE_TAPS, 'player:ringTap': ringTap, 'player:redoRing': redoRing },
    },

    // 3, 2, 1. Lids closed.
    READY: {
      onEnter(room) {
        const g = room.gameData;
        room.round += 1;
        // Latecomers sit between the last player in the ring and the first.
        for (const p of room.seats()) if (p.connected) addToRing(room, p.id);
        const type = g.contenders ? 'sudden' : room.round > ROUNDS ? 'mayhem' : 'normal';
        const health = kingHealth(room.ring.length, room.settings.difficulty);
        room.roundData = {
          type,
          players: type === 'sudden' ? [...g.contenders] : [...room.ring],
          ms: 0, // the round's real length, set when it starts
          pops: new Map(), // n -> pop, every pop of this round
          count: {}, // playerId -> pops so far
          streaks: {}, // playerId -> hits in a row (Hard)
          misses: {}, // playerId -> misses in a row (Hard)
          frozen: new Map(),
          timing: new Map(),
          deltas: {},
          best: null, // quickest good slap, for the replay
          king: type === 'mayhem' ? { health, max: health, knockedOutBy: null } : null,
        };
        room.startTimer(type === 'mayhem' ? MS.mayhemReady : MS.ready);
      },
      onTimeout() {
        return { to: 'LIVE' };
      },
      actions: IGNORE_TAPS,
    },

    LIVE: {
      onEnter(room) {
        const rd = room.roundData;
        rd.ms = room.scaleMs(TYPES[rd.type].ms);
        room.startTimer(rd.ms, { raw: true });
        lineUp(room, Date.now() + LEAD);
      },
      onTimeout: endRound,
      // Pops already have a time on everyone's clock, so a pause calls them off.
      onPause(room) {
        for (const pop of room.roundData.pops.values()) cancelPop(room, pop);
      },
      onResume(room) {
        lineUp(room, Date.now() + LEAD);
      },
      actions: { ...IGNORE_TAPS, 'player:slap': slap, 'player:yank': yank },
    },

    // Scoreboard and the best slap again, in slow motion.
    BREAK: {
      onEnter(room) {
        room.startTimer(MS.break);
      },
      onTimeout() {
        return { to: 'READY' };
      },
      actions: { ...IGNORE_TAPS, 'player:redoRing': redoRing },
    },

    GAME_END: {
      onEnter(room) {
        const g = room.gameData;
        // The host ended it early: whoever leads takes it, if anyone scored.
        const scored = room.ring.some((id) => room.players.get(id).score > 0);
        g.winners ??= scored ? leaders(room) : [];
        room.roundData = null;
      },
      actions: IGNORE_TAPS,
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { ring: room.ring, yanks: sewerSlapMode.yanks, ringDone: false, rounds: ROUNDS, roundType: null, contenders: g.contenders, pops: [], streaks: {}, king: null, result: null, end: null };
    if (room.phase === 'GAME_END') out.end = { winners: g.winners ?? [], stats: g.stats };
    if (!rd || room.phase === 'INTRO') return out;
    if (room.phase === 'RING') { out.ringDone = rd.ringDone; return out; }
    out.roundType = rd.type;
    out.pops = [...rd.pops.values()].filter((p) => !p.done).map(popView); // for a phone that just came back
    out.streaks = rd.streaks;
    out.king = rd.king;
    if (room.phase === 'BREAK') out.result = { deltas: rd.deltas, best: rd.best };
    return out;
  },

  privateView(room, playerId) {
    const f = room.roundData?.frozen?.get(playerId);
    return {
      left: leftOf(room.ring, playerId),
      right: rightOf(room.ring, playerId),
      frozenUntil: f && f.until > Date.now() ? f.until : null,
    };
  },
};

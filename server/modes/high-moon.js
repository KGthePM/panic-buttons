// High Moon. A group quick draw with cowboy aliens: wait for the bell, then tap
// who to zap, or Shield. See docs/SPEC-high-moon.md, the box at the top wins.
//
// A game is a few bounties, a bounty is a few draws, one phase (DRAW) per draw:
// - The stare down is a hidden wait, maybe with a fake out, then the bell. All of
//   that is server/engine/quick-tap.js.
// - Everyone gets one action. Nobody learns who shot whom until everybody has
//   acted (or the time is up). Then the shots land in the order people tapped,
//   and the REPLAY phase shows them.
// - An early tap: the sheriff zaps you at once. If that leaves only two, the draw
//   is cut short and the duel comes next.
// - With two left the draw is the duel: no targets, no shields, first tap wins.
//
// Nothing about a draw touches the bounty before endDraw, so a draw can always
// start over (a pause, somebody leaves) as if it never happened.
//
// Taps return SILENT and send small events (moon:*). Secrets: when the bell or a
// fake out comes, who aimed at whom, and which jar rattled.
import {
  SLIP, WIFI, canForce, earlyTap, forceFake, noteTap, reaction, signalNow, startWait, stopWait, timingText,
} from '../engine/quick-tap.js';
import { INTRO, hasHost } from '../engine/host.js';

const MS = {
  ready: 4_000, // everyone walks into the circle
  ride: 7_000, // off on the cow, then the standings
  backstop: 60_000, // no draw takes this long; the timer is there for pause and skip
};
const STARE = [3_000, 10_000];
const WINDOW = 3_000;
const GENTLE_WINDOW = 5_000;
export const TIE = 10;
export const SHIELDS = 1;
const POINTS = [10, 6, 4, 3, 2, 1]; // by place, then nothing
const ZAP_POINTS = 2;
const FAKE_KINDS = ['tumbleweed', 'hiccup', 'honk'];
const HOST_FAKES = 0.45; // of the natural fake outs are somebody on the TV who can't keep quiet
// Draws in a row that got nobody: this many until Sundown, then until whoever is
// standing shares the bounty. A duel has its own count.
const QUIET = { sundown: 2, share: 3, duel: 2 };

// The replay, in ms. What happened to each action:
//   zap      it hit
//   blocked  the target was shielded
//   shield   not a shot: their shield went up
//   slow     they were zapped before they tapped
//   gone     the target was already in a jar
//   stopped  only two were left, so it didn't count
//   miss     a tie in the duel
const STEP = { zap: 1_000, blocked: 800, miss: 800, shield: 400, slow: 500, gone: 500, stopped: 400 };
export const REPLAY = { intro: 700, steps: 7_000, jars: 1_800, nothing: 1_000, sundown: 2_500 };

const SILENT = { silent: true };
const ignore = () => SILENT; // taps that cross a phase change are normal
const IGNORE_TAPS = { 'player:draw': ignore, 'player:early': ignore, 'player:rattle': ignore };

const statsOf = (g, id) => (g.stats[id] ??= { zaps: 0, best: null, early: 0, fooled: 0, rattled: 0, shotAt: {} });
const nameOf = (room, id) => room.players.get(id)?.name ?? id;

// ---------- one draw ----------
const blankDraw = () => ({
  wait: null,
  duel: false,
  bell: null, // { n, at, until, duel } once it's announced
  cut: false, // the sheriff's zap ended the draw
  acts: new Map(), // playerId -> { target: id or 'shield', t }
  sheriff: [], // zapped for firing early: { id, at }
  jammed: new Set(), // Gentle mode: fired early, so no action this draw
  late: new Map(), // Gentle duel: how much later their ZAP button shows up
  early: [], // for the log
  caught: new Set(), // fake outs that already earned their jar a point
  bonus: {}, // the jars' points, paid with the draw
});
const standing = (rd) => rd.alive.filter((id) => !rd.draw.sheriff.some((s) => s.id === id));
const inJar = (rd, id) => rd.out.some((o) => o.id === id) || rd.draw.sheriff.some((s) => s.id === id);

// Also after a pause, or when somebody left: everyone is unharmed.
function stareDown(room) {
  const rd = room.roundData;
  const g = room.gameData;
  room.clearEvents();
  room.startTimer(MS.backstop, { raw: true, hidden: true });
  const d = blankDraw();
  rd.draw = d;
  d.duel = rd.alive.length === 2;
  // 1 stare down in 3 has a natural fake out, never two in a row: 1 in 2 after one
  // without comes to exactly that.
  const odds = g.faked === null ? 1 / 3 : g.faked ? 0 : 1 / 2;
  g.faked = false;
  d.wait = startWait(room, {
    min: STARE[0], max: STARE[1], odds,
    onFake: (f) => {
      if (!f.by) g.faked = true;
      f.kind = !f.by && hasHost(room) && room.rng.next() < HOST_FAKES ? 'host' : room.rng.pick(FAKE_KINDS);
      room.emitRoom('moon:fake', fakeView(f));
      botsFallForIt(room, f);
    },
    onSignal: (at) => ringBell(room, at),
  });
  botsWait(room);
}
const fakeView = ({ at, until, by, kind }) => ({ at, until, kind, rattle: !!by }); // never who

function ringBell(room, at) {
  const rd = room.roundData;
  const d = rd.draw;
  const until = at + (room.settings.gentle ? GENTLE_WINDOW : WINDOW);
  d.bell = { n: ++room.gameData.bellSeq, at, until, duel: d.duel };
  room.emitRoom('moon:bell', d.bell);
  room.after(at - Date.now(), () => endIfAllActed(room)); // nobody here who can act
  room.after(until + WIFI - Date.now(), () => finishDraw(room));
  for (const id of standing(rd)) botDraws(room, id);
}

// ---------- taps ----------
function early(room, id, payload) {
  const rd = room.roundData;
  const d = rd.draw;
  if (room.timer.paused || !standing(rd).includes(id) || d.acts.has(id)) return SILENT;
  // Gentle duel, again while waiting for the button: that wait starts over.
  if (d.bell && payload.n === d.bell.n) {
    const { r } = payload;
    const late = d.late.get(id);
    if (late && r < late && reaction(d.bell.at, r) !== null) slip(room, id, r + SLIP);
    return SILENT;
  }
  const tap = earlyTap(d.wait, payload.at);
  if (!tap || d.jammed.has(id) || d.late.has(id)) return SILENT;
  // Their phone hadn't heard about the bell yet. Not their fault, so not early.
  if (d.bell && tap.at >= d.bell.at) return SILENT;

  const s = statsOf(room.gameData, id);
  s.early += 1;
  if (tap.fake) s.fooled += 1;
  d.early.push({ id, ...tap });
  const by = tap.fake?.by;
  if (by && !d.caught.has(tap.fake) && !room.players.get(by)?.kicked) {
    d.caught.add(tap.fake);
    d.bonus[by] = (d.bonus[by] ?? 0) + 1;
    statsOf(room.gameData, by).rattled += 1;
  }
  if (room.settings.gentle) {
    if (d.duel) slip(room, id, SLIP);
    else {
      d.jammed.add(id);
      room.emitRoom('moon:early', { id, out: false, late: 0 });
      if (d.bell && Date.now() >= d.bell.at) endIfAllActed(room);
    }
    return SILENT;
  }
  d.sheriff.push({ id, at: tap.at });
  room.emitRoom('moon:early', { id, out: true, late: 0 });
  if (!d.cut && (standing(rd).length <= (d.duel ? 1 : 2) || room.oneTeam(standing(rd)))) cutShort(room);
  return SILENT;
}
function slip(room, id, late) {
  room.roundData.draw.late.set(id, late);
  room.emitRoom('moon:early', { id, out: false, late });
}
// The sheriff left one or two standing. Others may have fallen for the same thing
// a moment later, on slower wifi: their taps still count until it's over. A phone
// that knows the draw is over sends none.
function cutShort(room) {
  const d = room.roundData.draw;
  const { signal, next } = d.wait;
  d.cut = true;
  d.bellWas = signal ?? (next?.fake ? null : next?.at ?? null);
  d.bell = null;
  stopWait(d.wait);
  room.clearEvents();
  room.after(WIFI, () => finishDraw(room));
  room.broadcast();
}

function draw(room, id, payload) {
  const rd = room.roundData;
  const d = rd.draw;
  if (room.timer.paused || !d.bell || payload.n !== d.bell.n || !standing(rd).includes(id)
    || d.acts.has(id) || d.jammed.has(id)) return SILENT;
  const target = d.duel ? standing(rd).find((q) => q !== id) : payload.target;
  const ok = target === 'shield'
    ? shieldsLeft(rd, id) > 0
    : target !== id && standing(rd).includes(target); // the sheriff may just have got them
  const t = reaction(d.bell.at, payload.r, d.late.get(id) ?? 0);
  if (!ok || t === null || d.bell.at + t > d.bell.until) {
    room.privateTo(id, 'moon:refused', { n: d.bell.n }); // not used up
    return SILENT;
  }
  if (!room.isBot(id)) noteTap(rd.timing, id, payload.r, Date.now() - (d.bell.at + (d.late.get(id) ?? 0) + payload.r));
  d.acts.set(id, { target, t });
  room.emitRoom('moon:drawn', { n: d.bell.n, id }); // never at whom
  // In the duel a quicker tap can only still be on its way for so long.
  if (d.duel) room.after(d.bell.at + t + WIFI - Date.now(), () => finishDraw(room));
  endIfAllActed(room);
  return SILENT;
}
const shieldsLeft = (rd, id) => (rd.sundown ? 0 : SHIELDS - (rd.shieldsUsed[id] ?? 0));

function rattle(room, id) {
  const rd = room.roundData;
  if (room.timer.paused || !inJar(rd, id) || rd.draw.duel || !forceFake(room, rd.draw.wait, id)) return SILENT;
  // Only the jars hear that it's used up. The others must not see it coming.
  for (const p of room.activePlayers()) if (inJar(rd, p.id)) room.privateTo(p.id, 'moon:rattleUsed', { mine: p.id === id });
  return SILENT;
}

// ---------- the draw is over ----------
function endIfAllActed(room) {
  const rd = room.roundData;
  const { bell, acts, jammed } = rd.draw;
  if (!bell || Date.now() < bell.at) return;
  const waitingFor = standing(rd).some((id) => !acts.has(id) && !jammed.has(id) && room.players.get(id).connected);
  if (!waitingFor) finishDraw(room);
}
function finishDraw(room) {
  endDraw(room);
  room.setPhase('REPLAY');
}

// The shots in the order people tapped. Returns the steps of the replay.
function resolve(room, rd) {
  const { acts, duel } = rd.draw;
  const list = [...acts].map(([id, a]) => ({ id, ...a })).sort((a, b) => a.t - b.t);
  const step = (a, what) => ({ id: a.id, target: a.target, t: Math.round(a.t), what });
  if (duel) {
    if (list.length === 2 && list[1].t - list[0].t <= TIE) return list.map((a) => step(a, 'miss'));
    return list.map((a, i) => step(a, i ? 'slow' : 'zap'));
  }
  const up = new Set(standing(rd));
  const shielded = new Set();
  const steps = [];
  while (list.length) {
    // Everything within TIE ms of the quickest happens at the same moment: the
    // shields are up in time, and whoever gets zapped still fires.
    const same = list.splice(0, list.filter((a) => a.t <= list[0].t + TIE).length);
    const armed = new Set(same.filter((a) => up.has(a.id)));
    const order = [...same.filter((a) => a.target === 'shield'), ...same.filter((a) => a.target !== 'shield')];
    for (const a of order) {
      let what;
      if (!armed.has(a)) what = 'slow';
      else if (a.target === 'shield') { what = 'shield'; shielded.add(a.id); }
      else if (!up.has(a.target)) what = 'gone';
      else if (shielded.has(a.target)) what = 'blocked';
      else if (up.size <= 2 || room.oneTeam([...up])) what = 'stopped'; // those two get their duel, that team has won
      else { what = 'zap'; up.delete(a.target); }
      steps.push(step(a, what));
    }
  }
  return steps;
}

function endDraw(room) {
  const rd = room.roundData;
  const g = room.gameData;
  const d = rd.draw;
  const before = rd.alive;
  const left = standing(rd);
  const back = left.length ? [] : before; // the sheriff got everybody: once more
  const steps = d.bell && left.length ? resolve(room, rd) : [];
  const zaps = steps.filter((s) => s.what === 'zap');
  const deltas = { ...d.bonus };
  const add = (id, n) => { deltas[id] = (deltas[id] ?? 0) + n; };

  for (const s of steps) {
    if (s.target === 'shield') { if (s.what === 'shield') rd.shieldsUsed[s.id] = (rd.shieldsUsed[s.id] ?? 0) + 1; continue; }
    const { shotAt } = statsOf(g, s.id);
    shotAt[s.target] = (shotAt[s.target] ?? 0) + 1;
  }
  for (const s of zaps) {
    const mine = statsOf(g, s.id);
    mine.zaps += 1;
    mine.best = Math.min(mine.best ?? Infinity, s.t);
    g.zappedBy[s.target] = s.id;
    add(s.id, ZAP_POINTS);
  }
  const [quick] = zaps;
  if (quick) add(quick.id, 1);

  // First out, lowest place. The sheriff's come below everyone who got zapped.
  const sheriff = back.length ? [] : [...d.sheriff].sort((a, b) => a.at - b.at).map((s) => s.id);
  const gone = [...sheriff, ...zaps.map((s) => s.target)];
  gone.forEach((id, i) => rd.out.push({ id, place: before.length - i, by: sheriff.includes(id) ? null : zaps[i - sheriff.length].id }));
  rd.alive = before.filter((id) => !gone.includes(id));

  let sundown = false;
  if (gone.length) rd.quiet = 0;
  else if (!steps.some((s) => s.what === 'miss')) rd.quiet += 1; // a tie isn't standing around
  if (d.duel) rd.shared = rd.quiet >= QUIET.duel;
  else if (rd.sundown) rd.shared = rd.quiet >= QUIET.share;
  else if (rd.quiet >= QUIET.sundown) { sundown = rd.sundown = true; rd.quiet = 0; }

  for (const e of d.early) {
    const bell = d.bell?.at ?? d.bellWas;
    rd.log.push(`${nameOf(room, e.id)} ${e.fake ? `fell for a ${e.fake.by ? 'rattle' : 'fake out'}` : bell ? `early by ${Math.round(bell - e.at)}ms` : 'early'}`);
  }
  const { ms, timed } = timeReplay(steps, gone.length > 0, sundown);
  rd.unpaid = deltas;
  rd.result = {
    duel: d.duel, before, sheriff: d.sheriff.map((s) => s.id), back, steps: timed, ms, deltas, sundown,
    gone, fastest: quick ? { id: quick.id, ms: quick.t } : null,
    hold: 0, // how much longer it takes because a host is still talking
    fooled: d.early.some((e) => e.fake?.kind === 'host') ? 'host' : d.caught.size ? 'rattle' : null,
  };
}
// When each shot is shown, so the TV and the phones tell it at the same moment.
function timeReplay(steps, someoneGone, sundown) {
  const squeeze = Math.min(1, REPLAY.steps / steps.reduce((sum, s) => sum + STEP[s.what], 1));
  let ms = REPLAY.intro;
  const timed = steps.map((s) => {
    const from = Math.round(ms);
    ms += STEP[s.what] * squeeze;
    return { ...s, from };
  });
  ms += (someoneGone ? REPLAY.jars : REPLAY.nothing) + (sundown ? REPLAY.sundown : 0);
  return { ms: Math.round(ms), timed };
}

// Points show up when the replay is over, or they'd give it away.
function payUp(room) {
  const rd = room.roundData;
  for (const [id, n] of Object.entries(rd?.unpaid ?? {})) room.players.get(id).score += n;
  if (rd) rd.unpaid = {};
}
const isOver = (room, rd) => rd.shared || rd.alive.length < 2 || room.oneTeam(rd.alive);
function afterReplay(room) {
  const rd = room.roundData;
  payUp(room);
  if (!isOver(room, rd)) return 'DRAW';
  // More than one winner when nobody would shoot, or when only one team is left. They split the points of the
  // places they fill. None when the winner just left: then it's the next best.
  const winners = rd.alive.length ? rd.alive : rd.out.filter((o) => o.place === Math.min(...rd.out.map((q) => q.place))).map((o) => o.id);
  const share = Math.round(winners.reduce((sum, _, i) => sum + (POINTS[i] ?? 0), 0) / winners.length);
  rd.order = [
    ...winners.map((id) => ({ id, place: 1, points: share })),
    ...rd.out.filter((o) => !winners.includes(o.id)).map(({ id, place }) => ({ id, place, points: POINTS[place - 1] ?? 0 })).sort((a, b) => a.place - b.place),
  ];
  for (const o of rd.order) room.players.get(o.id).score += o.points;
  for (const id of winners) room.gameData.bountiesWon[id] = (room.gameData.bountiesWon[id] ?? 0) + 1;
  return 'RIDE';
}

// Most points, then most bounties. Still level: they share it.
function leaders(room) {
  const { bountiesWon } = room.gameData;
  const top = (list, val) => {
    const best = Math.max(...list.map(val));
    return list.filter((x) => val(x) === best);
  };
  const scored = room.seats().filter((p) => p.score > 0);
  return scored.length ? top(top(scored, (p) => p.score), (p) => bountiesWon[p.id] ?? 0).map((p) => p.id) : [];
}
// Who kept shooting at the same one. Once or twice is no grudge.
function grudge(g) {
  let worst = null;
  for (const [by, s] of Object.entries(g.stats)) {
    for (const [over, n] of Object.entries(s.shotAt)) if (n >= 3 && n > (worst?.n ?? 0)) worst = { by, over, n };
  }
  return worst;
}
function logBounty(room) {
  const { timing, draws, log } = room.roundData;
  console.log(`⏱ High Moon ${room.roomCode} bounty ${room.round}: ${[...timingText(room, timing), `${draws} draws`, ...log].join('; ')}`);
}

// ---------- bots ----------
// Some quick, some slow, for the whole game. They see what a person would see.
const between = (room, a, b) => a + (b - a) * room.rng.next();
const skillOf = (room, id) => (room.gameData.bots[id] ??= {
  mid: between(room, 330, 470), spread: between(room, 60, 110), fooled: between(room, 0.03, 0.12), careful: between(room, 0.05, 0.35),
});
function botReaction(room, id) {
  const { mid, spread } = skillOf(room, id);
  return Math.round(Math.min(650, Math.max(300, mid + spread * between(room, -1, 1))));
}
function botDraws(room, id) {
  if (!room.botPlays(id)) return;
  const rd = room.roundData;
  const { bell, late } = rd.draw;
  const slow = late.get(id) ?? 0;
  room.after(bell.at + slow + botReaction(room, id) - Date.now(), () => {
    if (room.botPlays(id)) draw(room, id, { n: bell.n, target: botAims(room, id), r: Date.now() - bell.at - slow });
  });
}
function botAims(room, id) {
  const rd = room.roundData;
  if (shieldsLeft(rd, id) > 0 && room.rng.next() < skillOf(room, id).careful) return 'shield';
  const others = room.foes(id, standing(rd).filter((q) => q !== id));
  const enemy = room.gameData.zappedBy[id];
  return others.includes(enemy) && room.rng.next() < 0.5 ? enemy : room.rng.pick(others);
}
const botTaps = (room, id, ms) => room.after(ms, () => { if (room.botPlays(id)) early(room, id, { at: Date.now() }); });
function botsFallForIt(room, f) {
  for (const id of standing(room.roundData)) {
    if (room.botPlays(id) && room.rng.next() < skillOf(room, id).fooled) botTaps(room, id, f.at + botReaction(room, id) - Date.now());
  }
}
function botsWait(room) {
  const { alive, out } = room.roundData;
  for (const id of alive) if (room.botPlays(id) && room.rng.next() < 0.01) botTaps(room, id, between(room, 1_200, 2_800));
  const jars = out.filter((o) => room.botPlays(o.id));
  if (!jars.length || room.rng.next() > 0.35) return;
  const { id } = room.rng.pick(jars);
  room.after(between(room, 800, 5_000), () => { if (room.botPlays(id)) rattle(room, id); });
}

// ---------- the mode ----------
// Everyone who's here plays. A phone that's away is in from the next bounty.
// The circle keeps its order, so a name is always in the same place.
function gather(room) {
  for (const p of room.seats()) p.pending = !p.connected;
  const rd = room.roundData;
  rd.alive = room.activePlayers().map((p) => p.id);
  rd.circle = rd.alive;
}

export const highMoonMode = {
  id: 'high-moon',
  name: 'High Moon',
  music: 'heavy-boots',
  quietIn: ['DRAW', 'REPLAY'], // the silence is the game
  hostWaits: ['INTRO', 'READY', 'REPLAY', 'RIDE'], // Tank and Ruby get to finish, unless it's a draw
  minPlayers: 3,
  maxPlayers: 10,

  settings: [
    { key: 'bounties', label: 'Bounties', options: [1, 3, 5], default: 3, validate: (v) => [1, 3, 5].includes(v) },
    { key: 'gentle', label: 'Gentle mode', default: false, optionLabels: { false: 'Off', true: 'On: early taps only cost a turn, more time' }, validate: (v) => typeof v === 'boolean' },
  ],

  newGame() {
    return {
      bellSeq: 0,
      faked: null, // did the last stare down have a natural fake out?
      stats: {}, // see statsOf
      bountiesWon: {},
      zappedBy: {}, // who got them last, for the bots' grudges
      bots: {},
      winners: null,
      order: null, // of the last bounty
    };
  },

  firstPhase: 'READY',

  onHostTalks(room, ms) {
    if (room.phase === 'REPLAY' && room.roundData.result) room.roundData.result.hold += ms;
  },

  onPlayerDisconnected(room) {
    if (room.phase === 'DRAW' && !room.timer.paused) endIfAllActed(room);
  },

  onPlayerKicked(room, id) {
    if (room.phase === 'INTRO') { // no bounty yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    const g = room.gameData;
    const rd = room.roundData;
    delete g.stats[id];
    delete g.bountiesWon[id];
    for (const s of Object.values(g.stats)) delete s.shotAt[id];
    if (g.order) g.order = g.order.filter((o) => o.id !== id);
    const wasAlive = rd.alive.includes(id);
    const others = (list) => list.filter((q) => q !== id);
    rd.alive = others(rd.alive);
    rd.circle = others(rd.circle);
    rd.out = rd.out.filter((o) => o.id !== id);
    if (rd.order) rd.order = rd.order.filter((o) => o.id !== id);
    delete rd.unpaid[id];
    delete rd.draw.bonus[id];
    rd.result = null; // its shots may be theirs
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (wasAlive && rd.alive.length === 2) rd.quiet = 0; // the duel counts for itself
    if (!wasAlive || room.phase !== 'DRAW') return; // REPLAY looks at who's left when it ends
    if (isOver(room, rd)) room.setPhase(afterReplay(room));
    else if (!room.timer.paused) stareDown(room); // a paused one starts over anyway
  },

  phases: {
    INTRO,

    // Into the circle, before the first draw of a bounty.
    READY: {
      onEnter(room) {
        room.round += 1;
        room.roundData = {
          circle: [], // everyone in this bounty, in the TV's order
          alive: [],
          out: [], // in jars: { id, place, by }, by null for the sheriff
          draws: 0,
          quiet: 0,
          sundown: false,
          shared: false, // nobody would shoot, so they share the bounty
          shieldsUsed: {},
          draw: blankDraw(),
          result: null, // of the last draw
          unpaid: {},
          order: null, // when the bounty is over: { id, place, points }
          timing: new Map(),
          log: [],
        };
        gather(room);
        room.startTimer(MS.ready);
      },
      onTimeout(room) {
        gather(room);
        return { to: room.roundData.alive.length > 1 ? 'DRAW' : 'GAME_END' };
      },
      actions: IGNORE_TAPS,
    },

    DRAW: {
      onEnter(room) {
        room.roundData.draws += 1;
        room.roundData.result = null;
        stareDown(room);
      },
      // The host's Skip: first the bell, then the end of the draw.
      onTimeout(room) {
        if (!room.roundData.draw.wait) stareDown(room); // skipped while paused
        const { wait, bell, cut } = room.roundData.draw;
        if (cut || (bell && Date.now() >= bell.at)) {
          endDraw(room);
          return { to: 'REPLAY' };
        }
        room.startTimer(MS.backstop, { raw: true, hidden: true });
        signalNow(room, wait);
        return {};
      },
      onPause(room) {
        room.roundData.draw = { ...blankDraw(), duel: room.roundData.draw.duel };
      },
      onResume: stareDown,
      actions: { 'player:draw': draw, 'player:early': early, 'player:rattle': rattle },
    },

    // The shots in slow motion, then the jars. How far it is: result.ms + hold
    // minus the time left on the timer, also after a pause.
    REPLAY: {
      onEnter(room) {
        room.roundData.draw = blankDraw();
        room.startTimer(room.roundData.result.ms, { raw: true });
      },
      onTimeout: (room) => ({ to: afterReplay(room) }),
      actions: IGNORE_TAPS,
    },

    RIDE: {
      onEnter(room) {
        room.gameData.order = room.roundData.order;
        room.startTimer(MS.ride);
      },
      onTimeout(room) {
        logBounty(room);
        return { to: room.round < room.settings.bounties ? 'READY' : 'GAME_END' };
      },
      actions: IGNORE_TAPS,
    },

    GAME_END: {
      onEnter(room) {
        payUp(room);
        room.gameData.winners = leaders(room);
        room.roundData = null;
      },
      actions: IGNORE_TAPS,
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = {
      bounties: room.settings.bounties, bountiesWon: g.bountiesWon, circle: [], alive: [], out: [], draws: 0, duel: false, sundown: false,
      from: null, fake: null, bell: null, over: false, drawn: [], jammed: [], result: null, next: null, order: null, end: null,
    };
    if (room.phase === 'GAME_END') {
      const stats = Object.fromEntries(Object.entries(g.stats).map(([id, { shotAt, ...s }]) => [id, s]));
      out.end = { winners: g.winners ?? [], stats, grudge: grudge(g), order: g.order };
    }
    if (!rd?.draw) return out; // nor during the intro
    const d = rd.draw;
    const lastFake = d.wait?.fakes.at(-1);
    return Object.assign(out, {
      circle: rd.circle,
      alive: standing(rd),
      out: rd.out, // whoever the sheriff got this draw joins when the draw is over
      draws: rd.draws,
      duel: room.phase === 'DRAW' && d.duel,
      sundown: rd.sundown,
      from: d.wait?.from ?? null, // the stare down began: early taps count SETTLE_IN later
      fake: lastFake && lastFake.until > Date.now() ? fakeView(lastFake) : null,
      bell: d.bell,
      over: d.cut, // the sheriff ended this draw
      drawn: [...d.acts.keys()],
      jammed: [...d.jammed],
      result: rd.result,
      next: room.phase === 'REPLAY' ? (isOver(room, rd) ? 'ride' : rd.alive.length === 2 ? 'duel' : 'draw') : null,
      order: rd.order,
    });
  },

  privateView(room, id) {
    const rd = room.roundData;
    if (!rd?.draw) return { jarred: false, canRattle: false, shields: 0, aimed: null, late: 0 };
    const d = rd.draw;
    const jarred = inJar(rd, id);
    return {
      jarred,
      canRattle: room.phase === 'DRAW' && jarred && !d.duel && canForce(d.wait),
      shields: rd.alive.includes(id) ? shieldsLeft(rd, id) : 0,
      aimed: d.acts.get(id)?.target ?? null, // what they tapped this draw
      late: d.late.get(id) ?? 0,
    };
  },
};

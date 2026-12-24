// High Moon on the client: what the street is doing, what a tap means, and how far
// the replay is. Pure functions; `now` is always the server's clock (serverNow).
// The numbers are the server's (a test compares them).
export const SETTLE_IN = 1_000; // presses this soon after a stare down began don't count
export const HIT = 300; // ms into a step of the replay: the shot arrives
export const TAIL = { jars: 1_800, nothing: 1_000, sundown: 2_500 }; // after the last shot

export const NO_MOON = {
  key: null, // the room
  round: null,
  draw: null, // which draw the replay below belongs to
  from: null, // when this stare down began, null while nothing is going on
  fake: null, // { at, until, kind, rattle }
  bell: null, // { n, at, until, duel }
  over: false, // the sheriff ended this draw
  alive: [],
  early: {}, // id -> { out, late, at }: fired early in this draw
  drawn: [], // who has acted
  aimed: null, // this phone: an id, 'shield' or 'zap'
  shields: 0, // this phone
  canRattle: false, // jars
  rattled: null, // jars: { mine } once this draw's rattle is used up
  refused: 0, // when a tap of this phone last didn't count
  got: {}, // id -> who zapped them last, in any bounty of this game
  payback: [], // the steps of this replay that settle a score
};

// ---------- what the server says ----------
const DRAW = { fake: null, bell: null, over: false, early: {}, drawn: [], aimed: null, rattled: null, refused: 0 };

export function onSnapshot(s, st) {
  if (st?.mode !== 'high-moon') return NO_MOON;
  const newGame = s.key !== st.roomCode || (st.phase === 'READY' && st.round === 1);
  let base = newGame ? { ...NO_MOON, key: st.roomCode } : s;
  if (st.round !== base.round) base = { ...base, ...DRAW, round: st.round, draw: null };
  if (st.phase === 'DRAW') {
    if (st.from !== base.from) base = { ...base, ...DRAW }; // also after a pause
    const early = {};
    for (const id of st.circle) {
      if (st.jammed.includes(id)) early[id] = { late: 0, at: 0, ...base.early[id], out: false };
      else if (!st.alive.includes(id) && !st.out.some((o) => o.id === id)) early[id] = { late: 0, at: 0, ...base.early[id], out: true };
      else if (base.early[id]?.late) early[id] = base.early[id];
    }
    return { ...base, from: st.from, fake: st.fake, bell: st.bell, over: st.over, alive: st.alive, drawn: st.drawn, early, payback: [] };
  }
  // The replay still wants to know when the sheriff fired.
  return score({ ...base, from: null, alive: st.alive }, st);
}
// Who got whom, once per replay.
function score(s, st) {
  const draw = `${st.round}/${st.draws}`;
  if (st.phase !== 'REPLAY' || !st.result || s.draw === draw) return s;
  const got = { ...s.got };
  const payback = [];
  st.result.steps.forEach((x, i) => {
    if (x.what !== 'zap') return;
    if (s.got[x.id] === x.target) { payback.push(i); delete got[x.id]; }
    got[x.target] = x.id;
  });
  return { ...s, draw, got, payback };
}

export function onPrivate(s, priv) {
  if (!s.key || !priv) return s;
  const early = { ...s.early };
  if (priv.late) early[priv.playerId] = { at: 0, ...early[priv.playerId], out: false, late: priv.late };
  // A tap still on its way isn't in here yet.
  return { ...s, early, shields: priv.shields, canRattle: priv.canRattle, aimed: priv.aimed ?? s.aimed };
}

export const onBell = (s, bell) => ({ ...s, bell });
export const onFake = (s, fake) => ({ ...s, fake });
export function onEarly(s, { id, out, late }, now, me) {
  const next = { ...s, early: { ...s.early, [id]: { out, late, at: now } } };
  if (!out) return next;
  return { ...next, alive: s.alive.filter((q) => q !== id), canRattle: s.canRattle || (id === me && !s.rattled) };
}
export const onDrawn = (s, { n, id }) => (s.bell?.n === n && !s.drawn.includes(id) ? { ...s, drawn: [...s.drawn, id] } : s);
export const onRefused = (s, { n }, now) => (s.bell?.n === n ? { ...s, aimed: null, refused: now } : s);
export const onRattleUsed = (s, { mine }) => ({ ...s, canRattle: false, rattled: { mine } });
// Straight from the finger, before the server has heard of it.
export const onAim = (s, target) => ({ ...s, aimed: target });

// ---------- the street ----------
// wait, fake, bell (draw!), over.
export function streetStage(s, now) {
  if (s.over) return 'over';
  if (s.bell && now >= s.bell.at) return now >= s.bell.until ? 'over' : 'bell';
  return s.fake && now >= s.fake.at && now < s.fake.until ? 'fake' : 'wait';
}
export const momentsOf = (s, id) => [
  s.fake?.at, s.fake?.until, s.bell?.at, s.bell?.until, s.bell && s.early[id]?.late ? s.bell.at + s.early[id].late : 0,
].filter(Boolean);

// How far apart the suns are, 1 to 0. They creep and never quite get there, so
// they say nothing about when the bell comes.
export const sunGap = (s, now) => (s.from === null ? 1 : 0.1 + 0.9 * Math.exp(-Math.max(0, now - s.from) / 3_500));

// ---------- this phone ----------
// aimed (they've acted), over, jammed, draw (buttons on), late (theirs come later),
// fake, wait.
export function phoneStage(s, id, now) {
  if (s.aimed) return 'aimed';
  const street = streetStage(s, now);
  if (street === 'over') return 'over';
  const mine = s.early[id];
  if (mine && !mine.late) return 'jammed';
  if (mine) return street === 'bell' && now >= s.bell.at + mine.late ? 'draw' : 'late';
  return street === 'bell' ? 'draw' : street;
}

// What pressing a button means: { what: 'draw' }, { what: 'early' }, { what: 'again', r }
// (Gentle duel: pressing while waiting for ZAP) or null. target: an id, 'shield' or
// 'zap'. Buttons that are off (no shield left, in a jar) mean nothing at any time.
export function readTap(s, id, target, now) {
  const works = target === 'zap' ? s.alive.length === 2 : target === 'shield' ? s.shields > 0 : target !== id && s.alive.includes(target);
  if (!target || !works || s.from === null || !s.alive.includes(id)) return null;
  const stage = phoneStage(s, id, now);
  if (stage === 'draw') return { what: 'draw' };
  if (stage === 'wait' || stage === 'fake') return now >= s.from + SETTLE_IN ? { what: 'early' } : null;
  if (stage === 'late' && s.bell && now >= s.bell.at) return { what: 'again', r: now - s.bell.at };
  return null;
}

// Where everybody is on the phone: two columns, the same circle as on the TV.
// Clockwise from the top right; with an odd number the last one down is wide.
export function tilesOf(circle) {
  const half = Math.floor(circle.length / 2);
  return circle.map((id, i) => {
    if (i < half) return { id, col: 2, row: i + 1, wide: false };
    if (circle.length % 2 && i === half) return { id, col: 1, row: half + 1, wide: true };
    return { id, col: 1, row: circle.length - i, wide: false };
  });
}
// The same on the TV: a point on a circle, x and y from -1 to 1.
export function placeOnCircle(i, n) {
  const a = ((i + 0.5) / n) * 2 * Math.PI;
  return { x: Math.sin(a), y: -Math.cos(a) };
}

// ---------- the replay ----------
// ms into it. True on every screen, also after a pause.
export function replayAt(st, now) {
  if (st.phase !== 'REPLAY' || !st.result) return Infinity;
  const { paused, remainingMs, endsAt } = st.timer;
  return st.result.ms + (st.result.hold ?? 0) - Math.max(0, paused ? remainingMs : endsAt - now);
}
export const tailFrom = (r) => r.ms - (r.gone.length ? TAIL.jars : TAIL.nothing) - (r.sundown ? TAIL.sundown : 0);
// The server times to look again.
export function replayMoments(st) {
  if (st.phase !== 'REPLAY' || !st.result || st.timer.paused) return [];
  const began = st.timer.endsAt - st.result.ms - (st.result.hold ?? 0);
  const r = st.result;
  return [...r.steps.flatMap((x) => [x.from, x.from + HIT, x.from + 2 * HIT]), tailFrom(r), r.ms - TAIL.sundown].map((ms) => began + ms);
}
// What has been shown so far. step: index of the shot on screen, -1 before the first.
export function shownAt(r, at) {
  const step = r.steps.findLastIndex((x) => at >= x.from);
  const landed = r.steps.filter((x) => at >= x.from + HIT);
  return {
    step,
    tail: at >= tailFrom(r),
    sundown: r.sundown && at >= r.ms - TAIL.sundown,
    zapped: new Set(landed.filter((x) => x.what === 'zap').map((x) => x.target)),
    shields: new Set(landed.filter((x) => x.what === 'shield').map((x) => x.id)),
  };
}
// What this phone may know by now: what became of their shot, and who got them.
export function storyOf(r, id, at) {
  const landed = r.steps.filter((x) => at >= x.from + HIT);
  return {
    mine: landed.find((x) => x.id === id) ?? null,
    by: landed.find((x) => x.what === 'zap' && x.target === id)?.id ?? null,
    stopped: landed.filter((x) => x.what === 'blocked' && x.target === id).map((x) => x.id),
  };
}

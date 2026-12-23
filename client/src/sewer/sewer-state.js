// Sewer Slap on the client: the pops everybody was told about, what is on this
// phone right now, and what a tap means. Pure functions; `now` is always the
// server's clock (serverNow).
export const LEAD = 2_200; // the server announces a pop this long before it opens
export const RUMBLE = 1_200; // the lid wobbles this long before the pop
const KEEP = 4_000; // finished pops stay this long, for the show on the TV
export const TAP_GAP = 150; // extra fingers of the same slap
const JUST_CLOSED = 200; // a tap this soon after your lid closed was meant for it
const RUMBLE_GRACE = 200; // nobody has heard the rumble yet
const LATE_YANK = 500; // the arrow just went out: that was a Yank, only too late

export const NO_SEWER = {
  key: null, // room and round
  pops: {}, // n -> { n, id, kind, at, window, done }
  tapped: {}, // n -> when this phone slapped or Yanked it
  lastTap: null, // 'slap' | 'yank' | 'early'
  scores: {},
  king: null,
  knockout: null, // { by, at }
  freeze: null, // { from, until, why }
  last: null, // the pop that finished last
};

// ---------- what the server says ----------
export function onSnapshot(s, st) {
  if (st?.mode !== 'sewer-slap') return NO_SEWER;
  const key = `${st.roomCode}/${st.round}`;
  const base = s.key === key ? s : { ...NO_SEWER, key };
  const open = new Set((st.pops ?? []).map((p) => p.n));
  // A pop that ended while this phone was away just goes.
  const pops = Object.fromEntries(Object.entries(base.pops).filter(([, p]) => p.done || open.has(p.n)));
  for (const p of st.pops ?? []) pops[p.n] ??= { ...p, done: null };
  return { ...base, pops, king: st.king ?? null, scores: Object.fromEntries(st.players.map((p) => [p.id, p.score])) };
}
// Only matters after a reload in the middle of a freeze.
export function onPrivate(s, priv) {
  return priv?.frozenUntil && !s.freeze ? { ...s, freeze: { from: 0, until: priv.frozenUntil, why: null } } : s;
}
export function onPop(s, pop, now) {
  const pops = Object.fromEntries(Object.entries(s.pops).filter(([, p]) => p.at + p.window + KEEP > now));
  return { ...s, pops: { ...pops, [pop.n]: { ...pop, done: null } } };
}
function finish(s, e, done) {
  const pop = { at: done.at, window: 0, ...s.pops[e.n], n: e.n, id: e.id, done };
  if (e.kind) pop.kind = e.kind;
  return { ...s, pops: { ...s.pops, [e.n]: pop }, last: pop };
}
export function onHit(s, e, now) {
  const next = finish(s, e, { why: 'hit', at: now, by: e.by, r: e.r, stolen: e.stolen, points: e.points });
  const down = s.king?.health > 0 && e.king?.health === 0;
  return { ...next, scores: { ...s.scores, ...e.scores }, king: e.king ?? null, knockout: down ? { by: e.king.knockedOutBy, at: now } : s.knockout };
}
export const onGone = (s, e, now) => finish(s, e, { why: e.why, at: now });
// The server doesn't say why: this phone's last tap does.
export const onFreeze = (s, { from, until }) => ({ ...s, freeze: { from, until, why: s.lastTap === 'yank' ? 'late' : s.lastTap } });
// An early slap doesn't use up the pop: there's still time to slap it for real.
export const onTap = (s, n, what, now) => ({ ...s, lastTap: what, tapped: what === 'early' ? s.tapped : { ...s.tapped, [n]: now } });

// ---------- one pop ----------
export const endOf = (p) => Math.min(p.at + p.window, p.done?.at ?? Infinity);
export function stageOf(p, now) {
  if (p.done || now >= endOf(p) || now < p.at - LEAD) return 'over';
  if (now >= p.at) return 'open';
  return now >= p.at - RUMBLE ? 'rumble' : 'tunnel';
}
// Every moment something changes on screen by itself.
export const momentsOf = (pops) => Object.values(pops).flatMap((p) => (p.done ? [] : [p.at - RUMBLE, p.at, p.at + p.window]));

// ---------- this phone ----------
// seat: { id, left, right, plays }. Your own pop beats an arrow, so arrows hide
// while your lid is up. An arrow never says what it points at.
export function phoneView(s, seat, now) {
  const pops = Object.values(s.pops);
  const mine = pops.filter((p) => p.id === seat.id);
  const at = (stage) => mine.find((p) => stageOf(p, now) === stage) ?? null;
  const open = at('open');
  const slapped = !!open && !!s.tapped[open.n];
  const sideOf = (p) => (p.id === seat.left ? 'left' : p.id === seat.right ? 'right' : null);
  const arrows = !seat.plays || (open && !slapped) ? []
    : pops.filter((p) => p.id !== seat.id && sideOf(p) && stageOf(p, now) === 'open').map((pop) => ({ pop, side: sideOf(pop), tapped: !!s.tapped[pop.n] }));
  return { open, slapped, rumble: open ? null : at('rumble'), arrows, frozen: !!s.freeze && now < s.freeze.until };
}

// What a tap on the `side` half of the screen means: { what, pop } or null.
export function readTap(s, seat, side, now) {
  const v = phoneView(s, seat, now);
  if (v.frozen || !seat.plays) return null;
  if (v.open && !v.slapped) return { what: 'slap', pop: v.open };

  const pops = Object.values(s.pops);
  const mine = pops.filter((p) => p.id === seat.id);
  const ended = (p, within) => now >= endOf(p) && now < endOf(p) + within;
  if (mine.some((p) => p.done?.why !== 'stuck' && !s.tapped[p.n] && ended(p, JUST_CLOSED))) return null;

  // One arrow: anywhere on the screen. Two: each has its half.
  if (v.arrows.length) {
    const a = v.arrows.length === 1 ? v.arrows[0] : v.arrows.find((x) => x.side === side);
    return a && !a.tapped ? { what: 'yank', pop: a.pop } : null;
  }
  // The arrow went out under your finger. Not if your own lid was hiding it.
  const seen = (p) => !mine.some((q) => endOf(p) >= q.at && endOf(p) < (s.tapped[q.n] ?? endOf(q)));
  const late = pops
    .filter((p) => [seat.left, seat.right].includes(p.id) && p.id !== seat.id && p.done?.why !== 'stuck' && !s.tapped[p.n] && ended(p, LATE_YANK) && seen(p))
    .sort((a, b) => endOf(b) - endOf(a))[0];
  if (late) return { what: 'yank', pop: late };

  if (v.rumble && !s.tapped[v.rumble.n] && now >= v.rumble.at - RUMBLE + RUMBLE_GRACE) return { what: 'early', pop: v.rumble };
  return null;
}

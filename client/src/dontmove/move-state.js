// Don't Move on the client: who runs where, and what the guard is doing. Pure
// functions; `now` is always the server's clock (serverNow).
export const TRACK = 100;
export const BEAT = 200; // tell the server this often that the finger is still down
export const GRACE = 100; // the server forgives letting go this late
const WALK = 1; // same curve as server/modes/dont-move.js (a test compares them)
const SPRINT = 3;
const SPEED_UP = 1.5;

export function runDistance(ms) {
  const t = Math.max(0, ms) / 1000;
  if (t >= SPEED_UP) return ((WALK + SPRINT) / 2) * SPEED_UP + SPRINT * (t - SPEED_UP);
  return WALK * t + ((SPRINT - WALK) * t * t) / (2 * SPEED_UP);
}

export const NO_MOVE = {
  key: null, // room and round
  runners: {}, // id -> { d, from, k, ramp, item, stun, savedIn, caught, caughtIn, out, finished }
  guard: null, // { n, kind: turn or fake, at, face, back }
  caughts: {}, // id -> { n, d, at }: the last time each was caught, for the show
  lastCaught: null,
  whistleAt: null, // the guard looked because somebody whistled
  boost: null, // who runs extra fast until it first looks
  tire: null, // the last one thrown: { by, id, from, to, at }
  stops: 0, // times the server ended this phone's run
};

// ---------- what the server says ----------
export function onSnapshot(s, st) {
  if (st?.mode !== 'dont-move') return NO_MOVE;
  const key = `${st.roomCode}/${st.round}`;
  const base = s.key === key ? s : { ...NO_MOVE, key, stops: s.stops };
  return { ...base, runners: st.runners ?? {}, guard: st.guard ?? null, boost: st.boost ?? null };
}
const patch = (s, id, change) => (s.runners[id] ? { ...s, runners: { ...s.runners, [id]: { ...s.runners[id], ...change } } } : s);

export const onGuard = (s, guard) => ({ ...s, guard: { back: null, ...guard } });
export const onBack = (s, { n, at }) => (s.guard?.n === n ? { ...s, boost: null, guard: { ...s.guard, back: at } } : s);
export const onRun = (s, { id, d, on, at, k = 1, ramp = 0 }) => patch(s, id, { d, from: on ? at : null, k, ramp, finished: !on && d >= TRACK });
export function onCaught(s, { id, n, d, out }, now) {
  const next = patch(s, id, { d: out ? d : 0, from: null, caught: (s.runners[id]?.caught ?? 0) + 1, caughtIn: n, out });
  const hit = { id, n, d, at: now, out };
  return { ...next, caughts: { ...s.caughts, [id]: hit }, lastCaught: hit };
}
// The mirror took it: they stay where they are, and stand still till it looks away.
export function onSaved(s, { id, n, d }, now) {
  const hit = { id, n, d, at: now, out: false, saved: true };
  return { ...patch(s, id, { d, from: null, item: null, caughtIn: n, savedIn: n }), caughts: { ...s.caughts, [id]: hit }, lastCaught: hit };
}
export const onItem = (s, { id, item }) => patch(s, id, { item });
export const onTire = (s, { by, id, from, to, until }, now) => ({ ...patch(s, id, { stun: until }), tire: { by, id, from, to, at: now } });
export const onWhistle = (s, now) => ({ ...s, whistleAt: now });
export const onStop = (s) => ({ ...s, stops: s.stops + 1 });

// ---------- the guard ----------
// away: run. warn: it's turning. look: it sees you. fake: it only twitched.
export function guardStage(g, now) {
  if (!g || now < g.at) return 'away';
  if (now < g.face) return g.kind === 'fake' ? 'fake' : 'warn';
  if (g.kind === 'fake') return 'away';
  return g.back && now >= g.back ? 'away' : 'look';
}
export const momentsOf = (g) => (g ? [g.at, g.face, g.back ?? 0] : []);

// How far round its head is: 0 back turned, 1 facing the street. It gets there
// exactly at `face`, so the light reaches the start line when it counts.
const TURN_BACK = 450;
const ease = (p) => p * p * (3 - 2 * p);
export function headTurn(g, now) {
  if (!g || now < g.at) return 0;
  if (g.kind === 'fake') {
    const p = (now - g.at) / (g.face - g.at);
    return p >= 1 ? 0 : 0.3 * Math.sin(p * Math.PI) * (1 + 0.35 * Math.sin(p * 40));
  }
  if (now < g.face) return ease((now - g.at) / (g.face - g.at));
  if (!g.back || now < g.back) return 1;
  return now >= g.back + TURN_BACK ? 0 : 1 - ease((now - g.back) / TURN_BACK);
}

// The whistle in a race. ready: tap it. wait: the guard is busy. blown: it's about
// to look, and only you know. blownAt: when this phone blew it; has: the server
// says there's one left.
export function whistleStage({ has, blownAt, guard, now }) {
  if (has) return guardStage(guard, now) === 'away' ? 'ready' : 'wait';
  if (!blownAt) return null;
  return guard?.kind === 'turn' && guard.at > blownAt && now >= guard.face ? null : 'blown';
}

// ---------- the runners ----------
export function placeAt(r, g, now) {
  if (!r.from) return r.d;
  const face = g?.kind === 'turn' && g.face > r.from ? g.face : Infinity; // nobody moves while it looks
  return Math.min(TRACK, r.d + (r.k ?? 1) * (runDistance((r.ramp ?? 0) + Math.max(0, Math.min(now, face) - r.from)) - runDistance(r.ramp ?? 0)));
}
// Locked out of the start by last place. Same rule as the server: if the guard is
// busy when the time is up, it lasts until it looks away.
export function isLocked(lock, id, g, now) {
  if (lock?.id !== id) return false;
  return now < lock.until || (g?.kind === 'turn' && g.at < lock.until && !(g.back && now >= g.back));
}
// Knocked over by a tire.
export const isDown = (r, id, g, now) => !!r?.stun && isLocked({ id, until: r.stun }, id, g, now);
// Caught, and the guard is still looking.
export const isGrey = (r, g, now) => r?.caughtIn != null && r.caughtIn === g?.n && guardStage(g, now) === 'look';
// Level runners share a place. People who are out don't count.
export function livePlace(runners, id, g, now) {
  const mine = placeAt(runners[id], g, now);
  return 1 + Object.entries(runners).filter(([other, r]) => other !== id && !r.out && placeAt(r, g, now) > mine).length;
}

// The show after a catch in a race: held in the light, then dragged back.
export const HELD = 750;
export const DRAG = 850;
export function dragAt(hit, r, now) {
  if (!hit || hit.out || hit.saved || r?.from || now >= hit.at + HELD + DRAG) return null;
  const p = Math.max(0, (now - hit.at - HELD) / DRAG);
  return { d: hit.d * (1 - ease(p)), held: p === 0 };
}

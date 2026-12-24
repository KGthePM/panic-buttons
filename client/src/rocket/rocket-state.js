// Last Rocket Out on the client: what the lava is doing, who jumps where, and
// what a tap means. Pure functions; `now` is always the server's clock (serverNow).
// The numbers are the server's (a test compares them).
export const SETTLE_IN = 1_000; // taps this soon after an eruption began don't count
export const SLIP = 700; // an early tap: your rocks show up this much later
export const spotsFor = (rocks) => (rocks <= 4 ? 6 : 12); // places on the phone's grid

export const NO_ROCKET = {
  key: null, // room and run
  from: null, // when this eruption began, null while nothing is going on
  burp: null, // { at, until, sent }
  calm: null, // { n, at, until, final, rocks: { A: { owner, jumping: [ids] } } }
  late: {}, // id -> who slipped, and how much later their rocks show up
  spots: null, // this phone's rocks: letter -> place on the grid
  leaps: {}, // id -> { rock, at }: the last jump, for the show
  backs: {}, // id -> { rock, at }: the last time they bounced off
  missed: null, // { rock, at }: this phone tapped a rock that was gone
  burpUsed: null, // Spectators: { mine }
  row: [], // who stood where when this jump began, left to right
  next: [], // and on which rocks they landed: the order of the next row
};

// ---------- what the server says ----------
export function onSnapshot(s, st) {
  if (st?.mode !== 'last-rocket-out') return NO_ROCKET;
  const key = `${st.roomCode}/${st.round}`;
  const base = s.key === key ? s : { ...NO_ROCKET, key };
  const calm = st.calm ?? null;
  const late = Object.fromEntries((st.slipped ?? []).map((id) => [id, base.late[id] ?? SLIP]));
  const next = { ...base, from: st.from ?? null, burp: st.burp ?? null, calm, late };
  if (!calm) Object.assign(next, { spots: null, leaps: {}, backs: {}, missed: null });
  if (['READY', 'JUMP'].includes(st.phase)) next.row = [...st.alive].sort((a, b) => rank(base.next, a) - rank(base.next, b));
  else if (!base.row.length) next.row = [...st.alive, ...(st.result?.fallen ?? [])]; // after a reload
  if (st.phase === 'SPLASH' && calm) next.next = Object.keys(calm.rocks).sort().map((l) => calm.rocks[l].owner).filter(Boolean);
  return next;
}
const rank = (list, id) => { const i = list.indexOf(id); return i < 0 ? list.length : i; };

export function onPrivate(s, priv) {
  if (!s.key || !priv) return s;
  const late = { ...s.late };
  if (priv.late) late[priv.playerId] = priv.late; else delete late[priv.playerId];
  return { ...s, late, spots: priv.spots ?? null, burpUsed: priv.canBurp ? null : s.burpUsed };
}

export const onBurp = (s, burp) => ({ ...s, burp });
export const onCalm = (s, { rocks, ...calm }) => ({ ...s, calm: { ...calm, rocks: Object.fromEntries(rocks.map((l) => [l, { owner: null, jumping: [] }])) }, leaps: {}, backs: {} });
export const onSpots = (s, { n, spots, late }, me) => (s.calm?.n === n ? { ...s, spots, late: late ? { ...s.late, [me]: late } : without(s.late, me) } : s);
export const onSlip = (s, { id, late }) => ({ ...s, late: { ...s.late, [id]: late } });
export const onBurpUsed = (s, { mine }) => ({ ...s, burpUsed: { mine } });
const without = (o, key) => { const { [key]: _, ...rest } = o; return rest; };

const setRock = (s, letter, change) => ({ ...s, calm: { ...s.calm, rocks: { ...s.calm.rocks, [letter]: { ...s.calm.rocks[letter], ...change } } } });
const has = (s, e) => s.calm?.n === e.n && !!s.calm.rocks[e.rock];

// Also straight from the finger, before the server has heard of it.
export function onLeap(s, e, now) {
  if (!has(s, e)) return s;
  const { owner, jumping } = s.calm.rocks[e.rock];
  if (owner || jumping.includes(e.id)) return s;
  return { ...setRock(s, e.rock, { jumping: [...jumping, e.id] }), leaps: { ...s.leaps, [e.id]: { rock: e.rock, at: now } } };
}
export function onLand(s, e, now) {
  if (!has(s, e)) return s;
  const backs = { ...s.backs };
  for (const id of e.bounced) backs[id] = { rock: e.rock, at: now };
  // Whoever this phone sent up in the meantime is still waiting for an answer.
  const jumping = s.calm.rocks[e.rock].jumping.filter((id) => id !== e.id && !e.bounced.includes(id));
  return { ...setRock(s, e.rock, { owner: e.id, jumping }), backs };
}
// This phone only: the rock was gone, or it was too late.
export function onBounce(s, e, me, now) {
  if (!has(s, e)) return s;
  const { jumping } = s.calm.rocks[e.rock];
  return { ...setRock(s, e.rock, { jumping: jumping.filter((id) => id !== me) }), missed: { rock: e.rock, at: now }, backs: { ...s.backs, [me]: { rock: e.rock, at: now } } };
}

// ---------- the lava ----------
// churn: wait. burp: a fake. calm: jump! over: the calm is done, nobody can jump.
export function lavaStage(s, now) {
  if (s.calm && now >= s.calm.at) return now >= s.calm.until ? 'over' : 'calm';
  return s.burp && now >= s.burp.at && now < s.burp.until ? 'burp' : 'churn';
}
export const momentsOf = (s, id) => [
  s.burp?.at, s.burp?.until, s.calm?.at, s.calm?.until, s.calm && s.late[id] ? s.calm.at + s.late[id] : 0,
].filter(Boolean);

export const landedOn = (s, id) => Object.entries(s.calm?.rocks ?? {}).find(([, k]) => k.owner === id)?.[0] ?? null;
export const inAir = (s, id) => Object.entries(s.calm?.rocks ?? {}).find(([, k]) => k.jumping.includes(id))?.[0] ?? null;
export const isTaken = (k) => !!k.owner || k.jumping.length > 0;

// ---------- this phone ----------
// wait, burp, slipped (nothing to do but wait for the rocks), rocks, air, safe, over.
export function phoneStage(s, id, now) {
  if (landedOn(s, id)) return 'safe';
  if (inAir(s, id)) return 'air';
  const lava = lavaStage(s, now);
  if (lava === 'over') return 'over';
  const late = s.late[id];
  if (lava === 'calm') return now >= s.calm.at + (late ?? 0) ? 'rocks' : 'slipped';
  if (late) return 'slipped';
  return lava === 'burp' ? 'burp' : 'wait';
}

// What a tap means: { what: 'jump', rock }, { what: 'early' } on WAIT or "?",
// { what: 'again', r } while waiting for your rocks, or null. rock: the letter
// under the finger, if any.
export function readTap(s, id, rock, now) {
  const stage = phoneStage(s, id, now);
  if (stage === 'rocks') return rock && s.calm.rocks[rock] && !isTaken(s.calm.rocks[rock]) ? { what: 'jump', rock } : null;
  if (stage === 'wait' || stage === 'burp') return s.from !== null && now >= s.from + SETTLE_IN ? { what: 'early' } : null;
  if (stage === 'slipped' && s.calm && now >= s.calm.at) return { what: 'again', r: now - s.calm.at };
  return null;
}
// Show the slip at once, not after a trip to the server.
export const onEarly = (s, id, tap) => onSlip(s, { id, late: (tap.what === 'again' ? tap.r : 0) + SLIP });

// ---------- where everybody is on the TV ----------
export const FLY = 380; // ms in the air: just under the server's wait for slow wifi
export const FALL_BACK = 320;
export const DRIFT = 800; // the rocks they stand on come closer when a new jump begins
const clamp = (p) => Math.min(1, Math.max(0, p));

// { rock, p, up }: p goes from 0 (where they stood) to 1 (on that rock), up is how
// high they are, 0 to 1.
export function hopOf(s, id, now) {
  const on = landedOn(s, id) ?? inAir(s, id);
  if (on) {
    const leap = s.leaps[id]?.rock === on ? s.leaps[id].at : -Infinity;
    const p = clamp((now - leap) / FLY);
    return { rock: on, p, up: Math.sin(p * Math.PI) };
  }
  const back = s.backs[id];
  const q = back ? clamp((now - back.at) / FALL_BACK) : 1;
  return q < 1 ? { rock: back.rock, p: 1 - q, up: 0.5 * Math.sin(q * Math.PI) } : { rock: null, p: 0, up: 0 };
}

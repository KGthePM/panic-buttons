// What the TV and the phones work out for themselves in Ugga Ugga. No DOM in here,
// so it can be tested.
export const BEAT = 200; // how often a pushing phone says it's still there
const MOST_FX = 8;

// ---------- the store's part ----------
export const NO_UGGA = { near: 20, fx: [], seq: 0 };
export function onSnapshot(s, st) {
  if (st.mode !== 'ugga-ugga') return NO_UGGA;
  if (st.near == null) return s;
  // A new game: yesterday's stumbles are gone.
  return { ...s, near: st.near, fx: ['LOBBY', 'COUNTDOWN'].includes(st.phase) ? [] : s.fx };
}
export const onNear = (s, { near }) => ({ ...s, near });
// Things that just happened: { id, what, at (server time), ...the event }.
export const onFx = (what) => (s, e, at) => ({
  ...s, seq: s.seq + 1, near: e?.near ?? s.near, fx: [...s.fx.slice(1 - MOST_FX), { ...e, what, id: s.seq + 1, at }],
});

// ---------- time ----------
// 1 when a danger starts, 0 when it's too late.
export const leftOf = ({ at, end }, now) => (end > at ? Math.min(1, Math.max(0, (end - now) / (end - at))) : 0);
// How far along the whole way home, 0 to 1. At a boulder nobody gets any further.
export const LEG_MS = 60_000;
export function journey(st, now) {
  const legs = st.legs.length;
  if (['HOME', 'GAME_END'].includes(st.phase) && st.outcome === 'home') return 1;
  const left = st.boulder ? st.boulder.left : st.timer.paused ? st.timer.remainingMs : st.timer.endsAt - now;
  const done = st.phase === 'LEG' ? 1 - Math.min(1, Math.max(0, left / LEG_MS)) : 0;
  return (Math.max(0, st.round - 1) + done) / legs;
}
// The headcount: how many have run in by now, one every so often.
export const HOME_FROM = 1_200;
export const HOME_EACH = 600;
export const homeSteps = (n) => Array.from({ length: n }, (_, i) => HOME_FROM + i * HOME_EACH);

// A pause stops the picture too. holder: a ref that keeps the moment it stopped.
export function frozen(st, now, holder) {
  if (!st.timer.paused) { holder.current = null; return now; }
  return (holder.current ??= now);
}

// ---------- the TV's stage, in pixels of 1920 x 968 ----------
// Where the T. rex's nose is: the real distance to the tribe.
export const rexAt = (near) => 260 + near * 5.2;
export const LANES = [690, 895]; // where feet are, at the back and at the front
const COL = 128;
// Where everybody runs: two lanes, close together. At a boulder whoever pushes stands
// right up against it, and the others keep to the back.
export function placesFor(ids, hands = null) {
  const cols = Math.ceil(ids.length / 2);
  const right = hands ? 1_190 : 1_020 + ((cols - 1) * COL) / 2;
  const line = hands ? [...ids.filter((id) => hands.includes(id)), ...ids.filter((id) => !hands.includes(id))] : ids;
  // A gap, so everybody can see who isn't pushing.
  const gap = (i) => (hands && i >= hands.length && hands.length ? (cols > 4 ? 0 : 70) : 0);
  return Object.fromEntries(line.map((id, i) => [id, { x: right - Math.floor(i / 2) * COL + (i % 2 ? 58 : 0) - gap(i), y: LANES[i % 2] }]));
}
// Up and down again, slowly: there's hardly any gravity. 0 to 1.
export const arc = (k) => (k <= 0 || k >= 1 ? 0 : 4 * k * (1 - k));
// What's ahead passes under (or over) everybody, from right to left.
export const PASS_FROM = 1_560;
export const PASS_MS = 1_250;
export const passX = (age) => PASS_FROM - (age / PASS_MS) * 1_900;
// How far into their jump somebody at x is, when it comes by.
export const JUMP_MS = 820;
export const jumpOf = (x, age) => (age - ((PASS_FROM - x) / 1_900) * PASS_MS) / JUMP_MS + 0.5;
export const DUCKS = ['branch', 'rock', 'wings', 'jetpack']; // it comes over, not under
// Who the TV shows falling over a missed danger. Nobody's fault, so it's just a turn each.
export const stumbler = (e, ids) => (e.what === 'missed' && ids.length ? ids[e.n % ids.length] : null);
// How long a rock, some meat or a boulder is in the air before anything happens.
export const FLIGHT = { rock: 450, meat: 550, boulder: 850 };
export const freedBy = (e) => (e.what === 'rock' ? (e.freed ? [e.freed] : []) : e.what === 'boulder' ? e.freed ?? [] : []);
// The eclipse: the planet slides in front of the sun by the time it's night. 1 to 0.
export const sunLeft = (way) => Math.max(0, 1 - way / 0.66);

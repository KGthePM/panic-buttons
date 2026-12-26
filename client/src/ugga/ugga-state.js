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

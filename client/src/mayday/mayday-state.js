// What the TV and the phones work out for themselves in Mayday. No DOM in here,
// so it can be tested.
export const BEAT = 200; // how often a pumping phone says it's still there
export const MOST_FX = 8;

// ---------- the store's part ----------
export const NO_MAYDAY = { water: 0, pumping: [], fx: [], seq: 0 };
export function onSnapshot(s, st) {
  if (st.mode !== 'mayday') return NO_MAYDAY;
  if (st.water == null) return s;
  // A new game: yesterday's splashes are gone.
  const fx = ['LOBBY', 'COUNTDOWN'].includes(st.phase) ? [] : s.fx;
  return { ...s, water: st.water, pumping: st.pumping ?? [], fx };
}
export const onWater = (s, { water, pumping }) => ({ ...s, water, pumping });
// Things that just happened: { id, what, at (server time), ...the event }.
export const onFx = (what) => (s, e, at) => ({
  ...s, seq: s.seq + 1, water: e?.water ?? s.water, fx: [...s.fx.slice(1 - MOST_FX), { ...e, what, id: s.seq + 1, at }],
});

// ---------- time ----------
// Paused: the moment it stopped. On resume the server moves every deadline by
// the length of the pause, so nothing jumps.
export const gameNow = ({ timer }, now) => (timer.paused && timer.endsAt ? timer.endsAt - (timer.remainingMs ?? 0) : now);
// The 3-2-1, and the moments it changes.
export const countTo = (end, now) => Math.max(1, Math.ceil((end - now) / 1000));
export const beatsTo = (end) => Array.from({ length: 16 }, (_, i) => end - i * 1000);
// 1 when it starts, 0 when it lands.
export const leftOf = ({ at, end }, now) => (end > at ? Math.min(1, Math.max(0, (end - now) / (end - at))) : 0);
// How close the rescue boat is: 0 at the start, 1 when it arrives.
export const STORM_MS = 75_000;
export function voyage(st, now) {
  if (st.phase === 'FINALE' || st.phase === 'GAME_END') return st.outcome === 'rescued' ? 1 : Math.min(0.95, st.round / st.storms);
  const done = st.phase === 'STORM' ? 1 - Math.min(1, Math.max(0, (st.timer.endsAt - gameNow(st, now)) / STORM_MS)) : 0;
  return (Math.max(0, st.round - 1) + done) / st.storms;
}

// The reels are still turning, so new stations are a surprise. Not after a reload later on.
export const REEL_FOR = 2_500;
export const justDealt = (st, now) => st.phase === 'CALM' && !st.timer.paused && now - st.dealtAt < REEL_FOR;

// ---------- stations ----------
export const jobOf = (key) => key.replace(/\d$/, '');
// With two of a kind, each has a side.
export function sideOf(key, stations) {
  const two = (job) => stations.some((s) => s.key === `${job}2`);
  if (jobOf(key) === 'lookout' && two('lookout')) return key === 'lookout' ? 'Left side' : 'Right side';
  if (jobOf(key) === 'patcher' && two('patcher')) return key === 'patcher' ? 'Bow and middle' : 'Middle and stern';
  return null;
}
// Where each sailor stands: at their (first) station, or on deck as a spare
// pair of hands. `gone`: nobody is minding their station.
export function placesOf(st) {
  const out = {};
  let spare = 0;
  for (const p of st.players) {
    const s = st.stations.find((x) => x.by === p.id && x.owner === p.id) ?? st.stations.find((x) => x.owner === p.id) ?? st.stations.find((x) => x.by === p.id);
    if (s) out[p.id] = { key: s.key, spare: null, gone: !p.connected };
    else if (p.connected && Object.keys(out).length < st.maxPlayers) out[p.id] = { key: null, spare: spare++, gone: false };
  }
  return out;
}
export const unmanned = (st) => (['CALM', 'STORM'].includes(st.phase) ? st.stations.filter((s) => !s.by) : []);

// ---------- the Patcher's fingers ----------
// taps: { key, code }. A new code, or another leak, starts from nothing.
export const NO_TAPS = { key: null, code: [] };
export const leakKey = (leak) => `${leak.n}.${leak.v}`;
export const tapsFor = (taps, leak) => (leak && taps.key === leakKey(leak) ? taps.code : []);
export function tapColor(taps, leak, color) {
  const code = tapsFor(taps, leak);
  if (code.length >= leak.length) return { taps, send: null }; // already sent, waiting to hear
  const next = [...code, color];
  return { taps: { key: leakKey(leak), code: next }, send: next.length === leak.length ? { n: leak.n, v: leak.v, code: next } : null };
}
export const undoTap = (taps, leak) => ({ key: leakKey(leak), code: tapsFor(taps, leak).slice(0, -1) });

// ---------- alerts ----------
// Every new thing on this phone, each once, even if a knockdown hid it in between.
export function alertsIn(priv) {
  return [
    ...(priv.seas ?? []).map((p) => ['sea', `sea${p.n}`]),
    ...(priv.rocks ?? []).map((p) => ['rock', `rock${p.n}`]),
    ...(priv.codes ?? []).map((p) => ['code', `code${p.n}.${p.v}`]),
    ...(priv.leaks ?? []).map((p) => ['leak', `leak${p.n}`]),
    ...(priv.fire ? [['fire', `fire${priv.fire.n}`]] : []),
    ...(priv.burning ? [['burning', `burning${priv.burning.n}`]] : []),
  ];
}

// ---------- things that move ----------
// Flames wander, each in its own sixth of the box, so two never sit on top of
// each other. 0 to 1 both ways.
export function flameAt(n, i, t) {
  const cell = (i * 5 + n) % 6;
  const x = (cell % 2) + 0.5 + 0.38 * Math.sin(t / 620 + i * 2.1 + n);
  const y = Math.floor(cell / 2) + 0.5 + 0.38 * Math.cos(t / 800 + i * 1.7 + n);
  return { x: x / 2, y: y / 3 };
}
// Degrees the ship leans, bow down, once it's more than half full.
export const listOf = (water) => Math.max(0, water - 50) * 0.18;

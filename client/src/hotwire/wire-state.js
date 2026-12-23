// Hot Wire: who holds the wire right now, on any screen. Passes don't come with
// a room state, so this merges three feeds (snapshots, wire:* events and the
// phone's private snapshot) into one object. Pure functions, no React: the
// store calls them and test/wire-state.test.mjs checks them.
//
// `n` is the server's hold tag. It only grows during a game, so anything that
// carries an older n than the one on screen is stale and gets dropped.

export const NO_WIRE = {
  key: null, // room + round this state belongs to; null outside the LIVE phase
  n: 0,
  holderId: null,
  fromId: null,
  stage: 0, // 0, 1 or 2: how fast sparks and crackle run
  jammed: [], // playerIds with static on their line this round
  pass: null, // the last pass { from, to, n }, for the flight on the TV
  hold: null, // this phone's own hold, if it has the wire
};

const union = (a, b) => [...new Set([...a, ...b])];

export function onSnapshot(w, st) {
  if (st?.mode !== 'hot-wire' || st.phase !== 'LIVE' || !st.wire) {
    return { ...NO_WIRE, jammed: st?.wire?.jammed ?? [] };
  }
  const s = st.wire;
  const key = `${st.roomCode}|${st.round}`;
  if (w.key !== key) {
    // The first wire:hold of a round is sent just before its LIVE snapshot.
    return { ...NO_WIRE, key, n: s.n, holderId: s.holderId, fromId: s.fromId, stage: s.stage, jammed: s.jammed, hold: w.hold?.n === s.n ? w.hold : null };
  }
  const stage = Math.max(w.stage, s.stage);
  const jammed = union(w.jammed, s.jammed);
  if (s.n < w.n) return { ...w, stage, jammed };
  return { ...w, n: s.n, holderId: s.holderId, fromId: s.fromId, stage, jammed };
}

export function onPass(w, p, myId = null) {
  if (p.n <= w.n) return w;
  return { ...w, n: p.n, holderId: p.to, fromId: p.from, pass: p, hold: p.to === myId ? w.hold : null };
}

export function onHold(w, h) {
  if (h.n < w.n || h.n < (w.hold?.n ?? 0)) return w;
  return { ...w, n: h.n, hold: h };
}

// The private snapshot repeats the hold on every broadcast (a speed-up, someone
// joining…). Same n = same hold: keep `why`, so nothing restarts on screen.
export function onPrivate(w, priv) {
  const h = priv?.hold ?? null;
  if (!h) return w.hold ? { ...w, hold: null } : w;
  if (h.n < w.n || h.n < (w.hold?.n ?? 0)) return w;
  return { ...w, hold: { ...h, why: w.hold?.n === h.n ? w.hold.why : 'resume' } };
}

export function onJam(w, { targetId }) {
  return w.jammed.includes(targetId) ? w : { ...w, jammed: [...w.jammed, targetId] };
}

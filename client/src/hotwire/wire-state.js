// Hot Wire: who holds the wires right now, on any screen. Passes don't come with
// a room state, so this merges three feeds (snapshots, wire:* events and the
// phone's private snapshot) into one object. Pure functions, no React: the
// store calls them and test/wire-state.test.mjs checks them.
//
// `n` is the server's hold tag. It only grows during a game, so anything that
// carries an older n than what's on screen for that wire is stale and dropped.
// A bigger table has two wires; each has an `id`, and a blown one leaves the list.

export const NO_WIRE = {
  key: null, // room + round this state belongs to; null outside the LIVE phase
  wires: [], // { id, holderId, fromId, n, stage }: stage 0, 1 or 2 is how fast sparks and crackle run
  jammed: [], // playerIds with static on their line this round
  pass: null, // the last pass { w, from, to, n }, for the flight on the TV
  hold: null, // this phone's own hold, if it has a wire (the first one, if both)
};

const union = (a, b) => [...new Set([...a, ...b])];
const wireOf = (w, id) => w.wires.find((x) => x.id === id);
const put = (wires, wire) => (wires.some((x) => x.id === wire.id) ? wires.map((x) => (x.id === wire.id ? wire : x)) : [...wires, wire]);
// Is this hold older than what's known about it or its wire?
const stale = (w, h) => h.n < (wireOf(w, h.w)?.n ?? 0) || h.n < (w.hold?.n ?? 0);

export function onSnapshot(w, st) {
  if (st?.mode !== 'hot-wire' || st.phase !== 'LIVE' || !st.wire) {
    return { ...NO_WIRE, jammed: st?.wire?.jammed ?? [] };
  }
  const s = st.wire;
  const key = `${st.roomCode}|${st.round}`;
  if (w.key !== key) {
    // The first wire:hold of a round is sent just before its LIVE snapshot.
    const hold = s.list.some((x) => x.id === w.hold?.w && x.n === w.hold.n) ? w.hold : null;
    return { ...NO_WIRE, key, wires: s.list, jammed: s.jammed, hold };
  }
  const wires = s.list.map((x) => {
    const had = wireOf(w, x.id);
    if (!had) return x;
    return { ...(x.n < had.n ? had : x), stage: Math.max(had.stage, x.stage) };
  });
  const hold = w.hold && wires.some((x) => x.id === w.hold.w && x.n <= w.hold.n) ? w.hold : null;
  return { ...w, wires, jammed: union(w.jammed, s.jammed), hold };
}

export function onPass(w, p) {
  const had = wireOf(w, p.w);
  if (had && p.n <= had.n) return w;
  const wires = put(w.wires, { id: p.w, holderId: p.to, fromId: p.from, n: p.n, stage: had?.stage ?? 0 });
  const hold = w.hold?.w === p.w && w.hold.n < p.n ? null : w.hold;
  return { ...w, wires, pass: p, hold };
}

export function onHold(w, h) {
  if (stale(w, h)) return w;
  const had = wireOf(w, h.w);
  return { ...w, wires: had ? put(w.wires, { ...had, n: h.n }) : w.wires, hold: h };
}

// The private snapshot repeats the hold on every broadcast (a speed-up, someone
// joining…). Same n = same hold: keep `why`, so nothing restarts on screen.
export function onPrivate(w, priv) {
  const h = priv?.hold ?? null;
  if (!h) return w.hold ? { ...w, hold: null } : w;
  if (stale(w, h)) return w;
  return { ...w, hold: { ...h, why: w.hold?.n === h.n ? w.hold.why : 'resume' } };
}

export function onJam(w, { targetId }) {
  return w.jammed.includes(targetId) ? w : { ...w, jammed: [...w.jammed, targetId] };
}

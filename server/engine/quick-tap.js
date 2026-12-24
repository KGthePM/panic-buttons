// "Wait for it... now!": a hidden wait, now and then a fake, then a signal that
// every screen shows at the same moment, and the quickest tap wins. For Last
// Rocket Out and High Moon.
//
// - The signal and the fakes are announced LEAD ms ahead with a server time. What
//   is still planned is a secret: never put `next` or `extra` in a view.
// - A phone measures its own reaction, `r` ms from showing the signal to the tap,
//   so slow wifi costs nobody anything.
// - The first tap to ARRIVE isn't always the first tap MADE. Wait WIFI ms for a
//   quicker one still on its way, then ask firstTap.
//
// All of it runs on room.after, so pausing or changing phase drops it: start a
// new wait in the phase's onResume.
export const LEAD = 500;
export const WIFI = 400; // on the first game night taps arrived up to 0.32 s late
export const SETTLE_IN = 1_000; // people still tapping from the last round aren't early
export const SLIP = 700; // what an early tap costs, in games where it isn't out
export const FAKE_MS = 1_200; // how long a fake looks real
export const CHURN = 1_500; // at least this much waiting after a fake
export const FORCED_WITHIN = 2_000; // a player's own fake comes this soon
const CLOCK_SLACK = 150; // a tap "from the future" by more than this is a bad message
const STALE = 1_000;

// ---------- the wait ----------
// odds: how often a fake comes first. Never two of those in a row.
// onSignal(at) and onFake({ at, until, by }) are called LEAD ms ahead. `by` is
// the player who forced it, or null.
export function startWait(room, { min, max, odds = 0, onSignal, onFake }) {
  const w = {
    from: Date.now(), min, max, odds, onSignal, onFake,
    next: null, // { at, fake }, planned
    extra: null, // a player's own fake, planned
    forced: false, // one per wait, for all players together
    faked: false,
    fakes: [], // announced
    signal: null, // announced: its time
  };
  plan(room, w, w.from);
  return w;
}
function plan(room, w, from) {
  const fake = !w.faked && room.rng.next() < w.odds;
  const ms = room.scaleMs(Math.round(w.min + (w.max - w.min) * room.rng.next()));
  setNext(room, w, { at: from + ms, fake });
}
function setNext(room, w, next) {
  w.next = next;
  room.after(next.at - LEAD - Date.now(), () => {
    if (w.next !== next) return; // moved in the meantime
    w.next = null;
    if (next.fake) {
      w.faked = true;
      const f = announceFake(w, next.at, null);
      plan(room, w, f.until);
    } else {
      w.signal = next.at;
      w.onSignal(next.at);
    }
  });
}
function announceFake(w, at, by) {
  const f = { at, until: at + FAKE_MS, by };
  w.fakes.push(f);
  w.onFake(f);
  return f;
}

// Could a player still force a fake? Not once the signal is on its way.
export const canForce = (w) => !!w?.next && !w.forced;
// False when it's too late: then their tap isn't used up.
export function forceFake(room, w, by) {
  if (!canForce(w)) return false;
  const now = Date.now();
  const lo = Math.max(now + LEAD, w.from + SETTLE_IN, (w.fakes.at(-1)?.until ?? 0) + CHURN);
  const hi = now + FORCED_WITHIN;
  if (lo > hi) return false;
  const extra = { at: Math.round(lo + (hi - lo) * room.rng.next()) };
  w.forced = true;
  w.extra = extra;
  room.after(extra.at - LEAD - now, () => {
    if (w.extra !== extra) return;
    w.extra = null;
    announceFake(w, extra.at, by);
  });
  // Whatever was planned makes room, by a random bit, or the signal would always
  // follow a forced fake after the same time.
  const clear = extra.at + FAKE_MS + CHURN;
  if (w.next.at < clear) setNext(room, w, { ...w.next, at: Math.round(clear + 2 * CHURN * room.rng.next()) });
  return true;
}
// The host's Skip: no more waiting.
export function signalNow(room, w) {
  if (!w?.next) return;
  w.extra = null;
  setNext(room, w, { at: Math.max(Date.now(), w.fakes.at(-1)?.until ?? 0) + LEAD, fake: false });
}
// The round is over before the signal: nothing that was planned comes any more.
// Early taps made before now can still be judged.
export function stopWait(w) {
  w.next = null;
  w.extra = null;
}

// ---------- taps ----------
// A tap while the phone still showed "wait". at: server time of the tap, as the
// phone saw it. Returns { at, fake } (the fake they fell for, if any), or null
// when it doesn't count.
export function earlyTap(w, at) {
  if (!w) return null;
  const now = Date.now();
  const when = Number.isFinite(at) && at <= now + CLOCK_SLACK && at >= now - STALE ? at : now;
  if (when < w.from + SETTLE_IN) return null;
  return { at: when, fake: w.fakes.find((f) => when >= f.at && when < f.until) ?? null };
}
// ms from the signal at `at` to a tap, or null for a message that makes no sense.
// late: how much later than the others this phone got its buttons. Slow wifi is
// forgiven up to WIFI ms, so a phone that reloads halfway can't claim to be quick.
export function reaction(at, r, late = 0) {
  if (!Number.isFinite(r) || r < 0) return null;
  const now = Date.now();
  if (at + late + r > now + CLOCK_SLACK) return null;
  return Math.max(late + r, now - at - WIFI);
}
// claims: [{ id, t }]. Within `tie` ms of the quickest it's a tie: then the
// lowest rank(id) wins, and still level, the quicker one.
export function firstTap(claims, tie, rank) {
  const best = Math.min(...claims.map((c) => c.t));
  return claims.filter((c) => c.t <= best + tie).sort((a, b) => rank(a.id) - rank(b.id) || a.t - b.t)[0];
}

// ---------- playtest log ----------
export function noteTap(timing, id, t, delay) {
  const l = timing.get(id) ?? { n: 0, t: 0, delay: 0, max: -Infinity };
  timing.set(id, { n: l.n + 1, t: l.t + t, delay: l.delay + delay, max: Math.max(l.max, delay) });
}
export const timingText = (room, timing) => [...timing].map(([id, l]) =>
  `${room.players.get(id)?.name ?? id} reacts ${Math.round(l.t / l.n)}ms, delay ${Math.round(l.delay / l.n)}ms (max ${Math.round(l.max)}ms)`);

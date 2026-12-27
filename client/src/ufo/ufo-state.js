// What the TV and the phones work out for themselves in This UFO Will Blow. No DOM in
// here, so it can be tested.
export const BEAT = 200; // how often a holding phone says it's still there
const MOST_FX = 10;

// ---------- how hard it is ----------
// The server uses these too. clock: at the start, what a new round adds, and
// what the flight adds: that one takes 45 seconds however good you are. green: the oven. lid: how long it can be held up. gap: how wide. lights: how often one changes.
export const LEVELS = {
  cadet: { clock: { start: 120_000, added: 60_000, flight: 75_000 }, green: 1_200, lid: 11_000, gap: 1.3, lights: 1 },
  captain: { clock: { start: 90_000, added: 40_000, flight: 55_000 }, green: 900, lid: 8_000, gap: 1, lights: 1 },
  commander: { clock: { start: 80_000, added: 35_000, flight: 50_000 }, green: 600, lid: 6_000, gap: 0.85, lights: 3 },
};
export const levelOf = (settings) => LEVELS[settings?.difficulty] ?? LEVELS.captain;

// ---------- the opening ----------
// Somebody presses the button. From the start of the phase: a hand comes creeping, and
// then it's down. The server uses ms too.
export const PRESS = { ms: 8_000, reach: 1_500, down: 3_900 };
// Which part of it is on: 0 everybody looks, 1 the hand, 2 it's pressed.
export function pressStage(st, now) {
  const t = PRESS.ms - (st.timer.paused ? st.timer.remainingMs ?? 0 : (st.timer.endsAt ?? now) - now);
  return t >= PRESS.down ? 2 : t >= PRESS.reach ? 1 : 0;
}

// ---------- how bad it is ----------
// The less time is left, the more the ship falls apart: 0 is fine, 3 is the last seconds.
export const dangerOf = (ms) => (ms <= HOT_MS ? 3 : ms <= 30_000 ? 2 : ms <= 50_000 ? 1 : 0);

// ---------- the store's part ----------
export const NO_UFO = { fx: [], seq: 0 };
export function onSnapshot(s, st) {
  if (st.mode !== 'ufo') return NO_UFO;
  // A new game: yesterday's bangs are gone.
  return ['LOBBY', 'COUNTDOWN'].includes(st.phase) && s.fx.length ? { ...s, fx: [] } : s;
}
// Things that just happened: { id, what, at (server time), ...the event }.
export const onDid = (s, e, at) => ({ seq: s.seq + 1, fx: [...s.fx.slice(1 - MOST_FX), { ...e, id: s.seq + 1, at }] });

// ---------- the clock ----------
export const HOT_MS = 15_000;
export const ROUND_PHASES = ['REPAIR', 'HANDS', 'START', 'FLY']; // in this order
// What's on the ship's clock, in ms. It only runs during a round.
export function clockOf(st, now) {
  if (!ROUND_PHASES.includes(st.phase)) return st.left ?? 0;
  return Math.max(0, st.timer.paused ? st.timer.remainingMs ?? 0 : (st.timer.endsAt ?? now) - now);
}
export const clockText = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------- machines and parts ----------
export const WORKS = ['hammer', 'oven', 'drill', 'paint'];
export const KINDS = [...WORKS, 'engine', 'airlock']; // always in this order, so they're easy to find again
export const OVEN = { from: 1_300, green: LEVELS.captain.green }; // as on the server
export const ovenOf = (st) => ({ ...OVEN, green: levelOf(st.settings).green });
export const machinesOf = (st, id) => st.units.filter((u) => u.by === id).flatMap((u) => u.kinds);
export const holdersOf = (st, kind, not = null) => [...new Set(st.units.filter((u) => u.by && u.by !== not && u.kinds.includes(kind)).map((u) => u.by))];
export const isDone = (p) => !p.bomb && !p.todo.length;
export const fits = (st, p) => isDone(p) && st.wants.some((w) => w.join() === p.recipe.join());
// Where this phone can flick to: every machine somebody else has.
export const targetsFor = (st, id) => KINDS.filter((k) => holdersOf(st, k, id).length);
// Which of my machines is this part for? The one to show under it.
export function machineFor(mine, p) {
  if (!mine.length) return null;
  if (!p) return mine[0];
  if (p.bomb) return mine.includes('airlock') ? 'airlock' : mine[0];
  if (isDone(p)) return mine.includes('engine') ? 'engine' : mine[0];
  return p.todo.find((k) => mine.includes(k)) ?? mine.find((k) => WORKS.includes(k)) ?? mine[0];
}
// Does this machine have something to do for this part?
export const works = (kind, p) => !!p && (kind === 'airlock' ? !!p.bomb : kind === 'engine' ? isDone(p) : p.todo.includes(kind));
// Where it has to go next, among the places I can flick to.
export const nextFor = (p, targets) => (!p ? [] : targets.filter((k) => (p.bomb ? k === 'airlock' : isDone(p) ? k === 'engine' : p.todo.includes(k))));

// ---------- the phone, in units of 390 wide and `h` high ----------
export const R = 42;
export function layout(h, n) {
  const top = 100;
  // Four across the top. The fifth and sixth hang lower at the sides, so every one of
  // them is in a direction of its own.
  const row = Math.min(4, n);
  const xs = { 1: [195], 2: [115, 275], 3: [70, 195, 320], 4: [50, 147, 243, 340] }[row] ?? [];
  const spots = xs.map((x) => ({ x, y: top }));
  if (n > 4) spots.push({ x: 44, y: top + 128 });
  if (n > 5) spots.push({ x: 346, y: top + 128 });
  const from = top + (n > 4 ? 100 : 76);
  const to = h - 142;
  // k: how big the machine is. The airlock's lever has to fit next to it, and so does the
  // fifth target.
  const k = Math.min(n > 4 ? 0.9 : 1.17, (to - from) / 230);
  return { spots, cx: 195, cy: Math.round((from + to) / 2) + 12, k, tray: h - 92, line: h - 24 };
}
export const trayX = (i) => 132 + i * 64;
// Which of the spots is this flick for? from: where the part was, to: where the finger let
// go. Right on top of one always counts. -1: none, the part stays.
export function aim(from, to, spots) {
  const on = spots.findIndex((s) => Math.hypot(s.x - to.x, s.y - to.y) < R + 14);
  if (on >= 0) return on;
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  if (Math.hypot(dx, dy) < 40) return -1;
  const angle = (x, y) => Math.atan2(x, -y); // 0 is straight up
  const a = angle(dx, dy);
  let best = -1;
  let off = 0.5; // more than this many radians next to it is a miss
  spots.forEach((s, i) => { const d = Math.abs(angle(s.x - from.x, s.y - from.y) - a); if (d < off) { off = d; best = i; } });
  return best;
}
// How far a finger has gone around the middle, in turns. Back and forth gets you nowhere.
export function turn(was, x, y) {
  if (Math.hypot(x, y) < 16) return { ...was, a: null }; // too close to the middle to tell
  const a = Math.atan2(y, x);
  if (was.a === null) return { ...was, a };
  let d = a - was.a;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return { a, sum: was.sum + d };
}
export const turnsOf = (t) => Math.abs(t.sum) / (2 * Math.PI);
// The dabs of paint it takes, around the middle of a part.
export const DABS = [-48, -16, 16, 48].flatMap((x) => [-22, 6].map((y) => ({ x, y: y + 8 })));
export const DAB_R = 34;

// ---------- the TV's stage, in pixels of 1920 x 968 ----------
export const W = 1920;
export const H = 968;
export function stations(ids) {
  const step = Math.min(400, (W - 40) / Math.max(1, ids.length));
  const size = Math.min(1, step / 268);
  return Object.fromEntries(ids.map((id, i) => [id, { x: Math.round(W / 2 + (i - (ids.length - 1) / 2) * step), size, step }]));
}
// A part in the air, from here to there. 0 to 1.
export const flight = ({ at, land }, now) => Math.min(1, Math.max(0, (now - at) / (land - at)));

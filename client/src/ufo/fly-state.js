// Round 4 of This UFO Will Blow, fly it home: where everything is on the TV, in its pixels
// of 1920 x 968. The server works with the same numbers, so what you see is what you hit.
// No DOM in here.

export const SPEED = 300; // the rocks come this fast, a second
export const SHIP = { x: 540, half: 190, top: 215, low: 830, mid: 520 }; // its middle, and how far a rocket is from it
export const ROCK = 74; // about how big the grey ones are
export const GLOW = 46; // and the ones to shoot
export const EDGE = 38; // the rocks begin this far outside of what counts as a hit
export const sideX = { l: SHIP.x - SHIP.half, r: SHIP.x + SHIP.half };

// The ship as a line from rocket to rocket. l and r: how high they are.
export const shipAt = ({ l, r }, dx) => (l + r) / 2 + ((r - l) / (2 * SHIP.half)) * dx;
export const tilt = ({ l, r }) => (Math.atan2(r - l, 2 * SHIP.half) * 180) / Math.PI;
export const colX = (at, far) => SHIP.x + at - far;

// ---------- the cannons ----------
// They sit around the front of the ship, and swing by the round's own clock.
const GUNS = [[214, -4], [112, -48], [112, 62], [-6, -112], [6, 70], [-112, -46], [-112, 64], [60, 66]];
export const SWING = { wide: 38, ms: 3_400 }; // degrees up and down, and there and back
export const swing = (t, i) => SWING.wide * Math.sin(2 * Math.PI * (t / SWING.ms + i * 0.37));
export const gunAt = (ship, i) => { const [dx, dy] = GUNS[i % GUNS.length]; return { x: SHIP.x + dx, y: shipAt(ship, dx) + dy }; };

// ---------- holes ----------
export const HOLES = [-120, 60, -40, 140]; // where they are on the hull
export const HOLD_HOLE = 3_000; // a thumb on it for this long, and it's shut

// ---------- the red button ----------
export const BEAT_MS = 800; // 3, 2, 1
export const WINDOW = 400; // this close to the 1 is together
// What the TV counts. one: when the 1 is, both in the same clock. 0: it's over, null: not yet.
export function countAt(one, now) {
  const left = one - now;
  if (left > 2 * BEAT_MS) return null;
  if (left > BEAT_MS) return 3;
  if (left > 0) return 2;
  return left > -WINDOW ? 1 : 0;
}

// ---------- the TV ----------
// How far the ship is: it goes on by itself between two words from the server, and a bit
// towards what the server says. Never far ahead, so it stops when they stop.
export function glide(far, to, dt) {
  if (far === null || Math.abs(to - far) > 200) return to;
  const next = far + SPEED * dt;
  return Math.min(to + SPEED * 0.12, next + (to - next) * Math.min(1, dt * 5));
}

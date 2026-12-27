// Round 2 of This UFO Will Blow, all hands: where everything is on the TV, in its pixels
// of 1920 x 968. The server works with the same numbers, so what you see is what you grab.
// No DOM in here.
import { H, W } from './ufo-state.js';

// ---------- the machines ----------
export const LID = { shut: 410, open: 240 }; // its height, from shut (0) to open (1)
export const HANDLE_UP = 22; // a handle sits this far above the lid
export const lidY = (lid) => LID.shut + (LID.open - LID.shut) * lid;
export const BOX = { x: 310, top: 420, bottom: 790 }; // around the middle of its bay
export const SLOT = { x: 0, y: 625 }; // where a battery sits
export const BIN = { x: 397, y: 690 };
export const CRATE = { x: -392, y: 690 };
export const inside = (p, cx) => Math.abs(p.x - cx) < 280 && p.y > 430 && p.y < BOX.bottom;

export const middles = (two) => (two ? [W / 4, (3 * W) / 4] : [W / 2]);
// How far a hand can go: its own half, or everywhere.
export const reach = (two, bay, free) => (two && !free ? [middles(true)[bay] - 455, middles(true)[bay] + 455] : [50, W - 50]);
export const HAND_Y = [175, 880];
const row = (n, step) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
// Where an arm comes up from below, and where its hand waits at first.
export const homes = (n, two, bay) => row(n, Math.min(two ? 175 : 260, 860 / Math.max(1, n))).map((x) => ({ x: middles(two)[bay] + x, y: 860 }));

export const handlesX = (n) => [[], [0], [-215, 215], [-230, 0, 230], [-250, -84, 84, 250]][n];
export const MAGNET = { from: { x: -335, y: 720 }, to: { x: 335, y: 560 }, wall: 190, top: 400, floor: 720 }; // wall: this close to the middle it has to be above `top`
export const gripsX = (n) => row(n, Math.min(80, 250 / Math.max(1, n - 1)));
export const GRIP_UP = 58;
export const wiresX = (n) => row(n, Math.min(150, 560 / Math.max(1, n - 1)));
export const WIRE = { top: 300, socket: 575, rest: 800 };
export const PULL = 420; // this far, and the snake is out
export const SNAKE_Y = 625;
// The snake lies across the TV. With two machines it goes through both, and half of them
// pull in between. The boxes: [left, width].
export const snakeBoxes = (two) => (two ? [[40, 380], [905, 300]] : [[330, 560]]);
export function tailsX(n, two) {
  const line = (count, from, to) => Array.from({ length: count }, (_, i) => Math.round(count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1)));
  if (!two) return line(n, 1000, 1000 + Math.min(500, (n - 1) * 130));
  const first = Math.floor(n / 2);
  return [...line(first, 475, 850), ...line(n - first, 1260, 1690)];
}

// ---------- the things to grab ----------
// Kinds: h a lid's handle, bat a battery, plug a wire's end, mag a magnet's grip, tail.
const count = (job, k) => job.slots.filter((s) => s.k === k).length;
export function slotAt(job, s) {
  const { cx } = job;
  if (s.k === 'h') return { x: cx + handlesX(count(job, 'h'))[s.i], y: lidY(job.lid) - HANDLE_UP };
  if (s.k === 'bat') return { x: job.thing.x, y: job.thing.y };
  if (s.k === 'mag') return { x: job.mag.x + gripsX(count(job, 'mag'))[s.i], y: job.mag.y - GRIP_UP };
  if (s.k === 'tail') return { x: tailsX(count(job, 'tail'), job.two)[s.i], y: SNAKE_Y };
  return s.done ? socketAt(job, s) : { x: cx + wiresX(count(job, 'plug'))[s.i], y: WIRE.rest };
}
export const socketAt = (job, s) => ({ x: job.cx + wiresX(count(job, 'plug'))[s.to], y: WIRE.socket });
// Two wires cross if they're the other way around at the sockets.
export const crosses = (a, b) => (a.i - b.i) * (a.to - b.to) < 0;
// The wires that have to go first: they lie under this one.
export const under = (slots, s) => slots.filter((q) => q !== s && q.k === 'plug' && !q.done && q.rank < s.rank && crosses(q, s));

// ---------- the TV ----------
// Everything that moves goes a bit further to where the server says it is, every frame.
export const EASE = 28;
export const ease = (from, to, dt) => from + (to - from) * (1 - Math.exp(-EASE * dt));
// An arm: up from the bottom of the screen, bent a little. The shoulder comes along for a
// part of the way, so arms rarely cross in front of what somebody is looking for.
export const armPath = (home, p) => { const from = home + (p.x - home) * 0.6; return `M${from.toFixed(1)} ${H + 40}Q${((from * 2 + p.x) / 3).toFixed(1)} ${Math.max(p.y + 130, 790).toFixed(1)} ${p.x.toFixed(1)} ${(p.y + 34).toFixed(1)}`; };

// ---------- the phone: a touchpad ----------
export const SEND_MS = 50; // at most 20 moves a second
export const TAP = { far: 14, ms: 350 }; // a touch that's shorter and stays put is a tap
// Collects a thumb's way in units of 390 to a phone's width, and sends it in bits.
// The first bit goes at once, so a hand starts moving without a delay.
export function makePad({ send, now, later }) {
  let [dx, dy] = [0, 0];
  let sentAt = -Infinity;
  let waiting = false;
  let touch = null;
  const flush = () => {
    if (!dx && !dy) return;
    sentAt = now();
    send('move', { dx: Math.round(dx * 10) / 10, dy: Math.round(dy * 10) / 10 });
    [dx, dy] = [0, 0];
  };
  const soon = () => {
    const wait = sentAt + SEND_MS - now();
    if (wait <= 0) flush();
    else if (!waiting) { waiting = true; later(() => { waiting = false; flush(); }, wait); }
  };
  return {
    down(id, x, y) { if (!touch) touch = { id, x, y, far: 0, at: now(), held: [0, 0] }; },
    move(id, x, y) {
      if (touch?.id !== id) return;
      const [ax, ay] = [x - touch.x, y - touch.y];
      Object.assign(touch, { x, y, far: touch.far + Math.hypot(ax, ay) });
      // Until it's surely not a tap, nothing moves: a tap mustn't nudge your hand.
      touch.held = [touch.held[0] + ax, touch.held[1] + ay];
      if (touch.far < TAP.far) return;
      dx += touch.held[0];
      dy += touch.held[1];
      touch.held = [0, 0];
      soon();
    },
    // True if it was a tap.
    up(id) {
      if (touch?.id !== id) return false;
      const tap = touch.far < TAP.far && now() - touch.at < TAP.ms;
      touch = null;
      flush(); // where the hand is comes before what it does there
      if (tap) send('tap', {});
      return tap;
    },
    drop() { touch = null; flush(); },
  };
}

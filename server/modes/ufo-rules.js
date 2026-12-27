// This UFO Will Blow, round 3: every rule somebody can read out to somebody else.
//
// A board is what's on the TV: { lights: [3x DARK, ON or BLINK], signs: [3 of SIGNS], code }.
// A rule has make(rng, part): the choices in it, and then
// - text: what the reader sees. 12 words at most, one breath, nothing to remember.
// - right: the one answer for this board. Wires: which one from the top, 0 to 3. Dial: 0 to 9.
//   Signs: three of them in order. Lever: 'up' or 'down'.
// Only "dark" and "blinking" are used for lights: a blinking light is "on" to some people.
// The test tries every rule on every board there can be.
export const [DARK, ON, BLINK] = [0, 1, 2];
export const COLORS = ['RED', 'BLUE', 'YELLOW', 'GREEN', 'PINK'];
export const SIGNS = [0, 1, 2, 3, 4];
export const CODES = [1, 2, 3, 4, 5, 6];
export const SHIPS = ['UFO', 'MOO', 'ZX', 'QB'];
export const KINDS = ['wires', 'dial', 'signs', 'lever'];
const SIDES = ['Left', 'Middle', 'Right'];

const count = (b, what) => b.lights.filter((l) => l === what).length;
const even = (b) => b.code % 2 === 0;
const back = (b) => [...b.signs].reverse();
const other = (way) => (way === 'up' ? 'down' : 'up');
const side = (rng) => rng.int(0, 2);
const way = (rng) => rng.pick(['up', 'down']);
const LAST = 3; // the bottom wire
// Two different wires, or one that isn't at that place.
const two = (rng) => rng.shuffle([0, 1, 2, 3]).slice(0, 2);
const notAt = (rng, i) => rng.pick([0, 1, 2, 3].filter((k) => k !== i));

export const RULES = {
  wires: [
    { id: 'blink', make: (rng) => ({ s: side(rng), a: notAt(rng, LAST) }), text: (p, { s, a }) => `${SIDES[s]} light blinking? Cut ${p.wires[a]}. If not, cut the bottom one.`, right: (b, p, { s, a }) => (b.lights[s] === BLINK ? a : LAST) },
    { id: 'dark', make: (rng) => { const [a, z] = two(rng); return { a, z }; }, text: (p, { a, z }) => `Any light dark? Cut ${p.wires[a]}. None dark? Cut ${p.wires[z]}.`, right: (b, p, { a, z }) => (count(b, DARK) ? a : z) },
    { id: 'two-dark', make: (rng) => { const [a, z] = two(rng); return { a, z }; }, text: (p, { a, z }) => `Two lights dark? Cut ${p.wires[a]}. If not, cut ${p.wires[z]}.`, right: (b, p, { a, z }) => (count(b, DARK) === 2 ? a : z) },
    { id: 'even', make: (rng) => ({ a: notAt(rng, LAST) }), text: (p, { a }) => `Ship’s number even? Cut ${p.wires[a]}. Odd? Cut the bottom one.`, right: (b, p, { a }) => (even(b) ? a : LAST) },
    { id: 'over-three', make: (rng) => ({ a: notAt(rng, 0) }), text: (p, { a }) => `Ship’s number over three? Cut ${p.wires[a]}. If not, the top one.`, right: (b, p, { a }) => (b.code > 3 ? a : 0) },
  ],
  dial: [
    { id: 'number', text: () => "Set it to the ship’s number.", right: (b) => b.code },
    { id: 'plus-dark', text: () => "Ship’s number, plus one for every dark light.", right: (b) => b.code + count(b, DARK) },
    { id: 'plus-blink', text: () => "Ship’s number, plus one for every blinking light.", right: (b) => b.code + count(b, BLINK) },
    { id: 'ten-minus', text: () => "Ten minus the ship’s number.", right: (b) => 10 - b.code },
    { id: 'side', make: (rng) => { const [x, y] = rng.shuffle([2, 3, 4, 5, 6, 7, 8]); return { s: side(rng), x, y }; }, text: (p, { s, x, y }) => `${SIDES[s]} light dark? Set it to ${x}. Not dark? ${y}.`, right: (b, p, { s, x, y }) => (b.lights[s] === DARK ? x : y) },
  ],
  signs: [
    { id: 'forth', text: () => 'Tap the signs from the TV, LEFT to RIGHT.', right: (b) => [...b.signs] },
    { id: 'back', text: () => 'Tap the signs from the TV, RIGHT to LEFT.', right: back },
    { id: 'middle-left', text: () => 'Middle sign first. Then the left one, then the right one.', right: (b) => [b.signs[1], b.signs[0], b.signs[2]] },
    { id: 'middle-right', text: () => 'Middle sign first. Then the right one, then the left one.', right: (b) => [b.signs[1], b.signs[2], b.signs[0]] },
    { id: 'blink', text: () => 'Any light blinking? Signs LEFT to RIGHT. If not, RIGHT to LEFT.', right: (b) => (count(b, BLINK) ? [...b.signs] : back(b)) },
  ],
  lever: [
    { id: 'side', make: (rng) => ({ s: side(rng), w: way(rng) }), text: (p, { s, w }) => `${SIDES[s]} light dark? Lever ${w.toUpperCase()}. Not dark? ${other(w).toUpperCase()}.`, right: (b, p, { s, w }) => (b.lights[s] === DARK ? w : other(w)) },
    { id: 'blink', make: (rng) => ({ w: way(rng) }), text: (p, { w }) => `Any light blinking? Lever ${w.toUpperCase()}. None? ${other(w).toUpperCase()}.`, right: (b, p, { w }) => (count(b, BLINK) ? w : other(w)) },
    { id: 'two-dark', make: (rng) => ({ w: way(rng) }), text: (p, { w }) => `Two lights dark? Lever ${w.toUpperCase()}. If not, ${other(w).toUpperCase()}.`, right: (b, p, { w }) => (count(b, DARK) === 2 ? w : other(w)) },
    { id: 'even', make: (rng) => ({ w: way(rng) }), text: (p, { w }) => `Ship’s number even? Lever ${w.toUpperCase()}. Odd? ${other(w).toUpperCase()}.`, right: (b, p, { w }) => (even(b) ? w : other(w)) },
  ],
};

// ---------- boards ----------
const mixed = (lights) => new Set(lights).size > 1; // never all three the same
const ALL = [DARK, ON, BLINK];
export const LIGHTS = ALL.flatMap((a) => ALL.flatMap((b) => ALL.map((c) => [a, b, c]))).filter(mixed);
export const newBoard = (rng) => ({ lights: rng.pick(LIGHTS), signs: rng.shuffle(SIGNS).slice(0, 3), code: rng.pick(CODES), name: rng.pick(SHIPS) });
// Every way one light can change.
export const nextLights = (lights) => LIGHTS.filter((q) => q.filter((l, i) => l !== lights[i]).length === 1);

// ---------- parts ----------
// What the owner sees of it (wires or keys), and the rule that only its reader gets.
export function makePart(rng, kind, rule, board) {
  const part = { kind, rule };
  if (kind === 'wires') part.wires = rng.shuffle(COLORS).slice(0, 4);
  // The three from the TV and one that isn't there.
  if (kind === 'signs') part.keys = rng.shuffle([...board.signs, rng.pick(SIGNS.filter((s) => !board.signs.includes(s)))]);
  part.with = rule.make?.(rng, part) ?? {};
  return part;
}
export const pageOf = (part) => part.rule.text(part, part.with);
export const answer = (part, board) => part.rule.right(board, part, part.with);
export const same = (a, b) => String(a) === String(b);
// Is this something you can do with that part at all?
export function possible(part, v) {
  if (part.kind === 'wires') return Number.isInteger(v) && v >= 0 && v < part.wires.length;
  if (part.kind === 'dial') return Number.isInteger(v) && v >= 0 && v <= 9;
  if (part.kind === 'signs') return Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every((s) => part.keys.includes(s));
  return v === 'up' || v === 'down';
}

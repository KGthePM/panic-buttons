// This UFO Will Blow, round 3: start the ship. Everybody has a broken part, and the page
// for somebody else's. See docs/SPEC-ufo.md, section 5. The rules are in ufo-rules.js.
//
// How it runs:
// - rd.parts: whose part it is -> the part. rd.reader: whose part -> who has the page.
//   Everybody has one of each, so whoever's page is done is free for the next one.
// - match() hands out readers. Never your own page, and not two people who read to each
//   other. When several are free at once they change partners.
// - The one secret: a page only ever goes to its reader (startPrivate). Not to the TV, and
//   not to the player it's for.
// - Everything goes by the round's own time (rd.t), so a pause stops it all by itself.
import { SILENT, isHere, pay, tell, count } from './ufo-shared.js';
import { KINDS, RULES, answer, makePart, newBoard, nextLights, pageOf, possible, same } from './ufo-rules.js';
import { LEVELS, levelOf } from '../../client/src/ufo/ufo-state.js';

export const START_TICK = 100;
export const WRONG = { cost: 5_000, shut: 700 }; // after a mistake nothing works for a moment, so a double tap costs once
export const MERCY = 700; // the old answer still counts for this long after a light changed
export const NEXT = 1_100; // a new part comes this long after the last one
export const MIX = 900; // with a big crew it may wait a bit longer, so people change partners
export const STUCK = 2_500; // the only page left is their own: after this somebody swaps
export const CHANGES = LEVELS.captain.lights; // how often a light changes. More on Commander
export const startsFor = (n) => Math.max(8, 2 * n);

// ---------- the start ----------
export function newStart(room, crew) {
  const { rng } = room;
  const circle = rng.shuffle(crew);
  const rd = {
    crew: circle, // on the TV they stand in this order: everybody reads to the next one
    t: 0, last: 0, seq: 0,
    board: newBoard(rng),
    was: null, // the lights before the change, and until when they count
    changed: 0, changes: levelOf(room.settings).lights,
    parts: new Map(), // id -> { n, kind, rule, with, wires, keys, from, shut: until, v: how it was fixed }
    reader: new Map(), // id -> who has the page
    before: new Map(), // id -> who had it last time
    nextAt: new Map(), // id -> when they may get a new part
    kinds: new Map(), // id -> what they had last
    done: 0, need: startsFor(crew.length),
    bots: new Map(),
    sig: '',
    log: { wrong: 0, by: {}, times: [] },
  };
  circle.forEach((id, i) => { rd.parts.set(id, newPart(room, rd, id)); rd.reader.set(id, circle.at(i - 1)); });
  return rd;
}
export function startStart(room) {
  const rd = room.roundData;
  rd.last = Date.now();
  settle(room);
}

// ---------- parts ----------
const live = (rd, id) => { const p = rd.parts.get(id); return p && p.v === undefined ? p : null; };
const open = (rd) => [...rd.parts.values()].filter((p) => p.v === undefined);
function newPart(room, rd, id) {
  const { rng } = room;
  // Something else than last time, and rather what few others have now.
  const kinds = KINDS.filter((k) => k !== rd.kinds.get(id));
  const many = (k) => open(rd).filter((p) => p.kind === k).length;
  const low = Math.min(...kinds.map(many));
  const kind = rng.pick(kinds.filter((k) => many(k) === low));
  const fresh = RULES[kind].filter((r) => !open(rd).some((p) => p.rule === r));
  rd.kinds.set(id, kind);
  return { n: ++rd.seq, from: rd.t, shut: 0, ...makePart(rng, kind, rng.pick(fresh.length ? fresh : RULES[kind]), rd.board) };
}

// ---------- who reads to whom ----------
// How bad is it? Your own page is worst, then two who read to each other, then the same
// person as last time.
function badness(rd, reader, ids) {
  let bad = 0;
  for (const id of ids) {
    const by = reader.get(id);
    if (by === id) bad += 100;
    else if (reader.get(by) === id) bad += 10;
    if (by === rd.before.get(id)) bad += 1;
  }
  return bad;
}
// Readers for everybody who has none, as good as it gets.
function match(room, without, free) {
  const rd = room.roundData;
  let best = null;
  for (let i = 0; i < 80 && best?.bad !== 0; i++) {
    const by = room.rng.shuffle(free);
    const reader = new Map(rd.reader);
    without.forEach((id, k) => reader.set(id, by[k]));
    const bad = badness(rd, reader, without);
    if (!best || bad < best.bad) best = { bad, reader };
  }
  return best;
}
// They'd have to read to themselves: they take somebody's page, and that reader takes theirs.
function trade(room, id, here) {
  const rd = room.roundData;
  let best = null;
  for (const q of room.rng.shuffle(here.filter((x) => x !== id && rd.reader.has(x)))) {
    const reader = new Map(rd.reader);
    reader.set(id, rd.reader.get(q)).set(q, id);
    const bad = badness(rd, reader, [id, q]);
    if (!best || bad < best.bad) best = { bad, reader };
  }
  return best?.reader ?? null;
}
// Parts and pages for whoever is here. Somebody who drops out or comes back needs no code
// of their own: the circle closes without them, and opens again.
function settle(room) {
  const rd = room.roundData;
  const now = Date.now();
  const here = rd.crew.filter((id) => isHere(room, id, now));
  for (const id of rd.crew) if (!here.includes(id)) { rd.parts.delete(id); rd.reader.delete(id); rd.nextAt.delete(id); }
  // Gone, or they were alone and read their own, and now somebody is back.
  for (const [id, by] of rd.reader) if (!here.includes(by) || (by === id && here.length > 1)) rd.reader.delete(id);
  for (const id of here) if (!live(rd, id) && !rd.nextAt.has(id)) rd.nextAt.set(id, rd.t);
  const without = here.filter((id) => !rd.reader.has(id));
  if (!without.length) return;
  const orphans = without.filter((id) => live(rd, id)); // whoever read to them is gone
  const ready = without.filter((id) => !live(rd, id) && rd.t >= rd.nextAt.get(id));
  if (!orphans.length && !ready.length) return;
  if (here.length >= 6 && !orphans.length && without.length === 1 && rd.t < rd.nextAt.get(ready[0]) + MIX) return;
  const free = here.filter((id) => ![...rd.reader.values()].includes(id));
  // For everybody without a page, also those who have to wait a moment. So nobody ends up
  // with only their own page left.
  const { reader } = match(room, without, free);
  for (const id of [...orphans, ...ready]) {
    if (reader.get(id) !== id) rd.reader.set(id, reader.get(id));
    else if (here.length === 1) rd.reader.set(id, id); // nobody left to read it
    else if (live(rd, id) || rd.t >= rd.nextAt.get(id) + STUCK) { const swapped = trade(room, id, here); if (swapped) rd.reader = swapped; }
    if (rd.reader.has(id) && !live(rd, id)) { rd.parts.set(id, newPart(room, rd, id)); rd.nextAt.delete(id); }
  }
}

// ---------- the lights ----------
function changeLights(room) {
  const rd = room.roundData;
  const can = nextLights(rd.board.lights);
  // Rather one that matters to somebody.
  const matters = can.filter((lights) => open(rd).some((p) => !same(answer(p, rd.board), answer(p, { ...rd.board, lights }))));
  rd.was = { board: rd.board, until: rd.t + MERCY };
  rd.board = { ...rd.board, lights: room.rng.pick(matters.length ? matters : can) };
  rd.changed += 1;
  tell(room, 'lights');
}

// ---------- what phones do ----------
// v: which wire, what the dial says, three signs, or up or down.
export function tryIt(room, id, { n, v }) {
  const rd = room.roundData;
  const p = live(rd, id);
  if (!p || p.n !== n || room.timer.paused || rd.t < p.shut || !possible(p, v)) return SILENT;
  const ok = same(v, answer(p, rd.board)) || (rd.was && rd.t < rd.was.until && same(v, answer(p, rd.was.board)));
  if (!ok) {
    p.shut = rd.t + WRONG.shut;
    rd.log.wrong += 1;
    const key = `${p.kind} ${p.rule.id}`;
    rd.log.by[key] = (rd.log.by[key] ?? 0) + 1;
    pay(room, WRONG.cost);
    tell(room, 'wrong', { by: id, cost: WRONG.cost });
    return {};
  }
  p.v = v;
  rd.log.times.push(rd.t - p.from);
  if (rd.reader.get(id) !== id) count(room, rd.reader.get(id), 'pages'); // well read
  rd.before.set(id, rd.reader.get(id));
  rd.reader.delete(id);
  rd.nextAt.set(id, rd.t + NEXT);
  rd.done += 1;
  tell(room, 'fixed', { by: id, done: rd.done });
  if (rd.done >= rd.need) return { over: true };
  if (rd.changed < rd.changes && rd.done >= (rd.need * (rd.changed + 1)) / (rd.changes + 1)) changeLights(room);
  return {};
}

// ---------- the loop ----------
export function tickStart(room) {
  const rd = room.roundData;
  const now = Date.now();
  rd.t += Math.min(500, Math.max(0, now - rd.last)); // a busy PC makes no jumps
  rd.last = now;
  settle(room);
  const sig = JSON.stringify([[...rd.parts].map(([id, p]) => [id, p.n]), [...rd.reader]]);
  if (sig !== rd.sig) { rd.sig = sig; room.broadcast(); }
  botsWork(room);
}
export function startLog(rd) {
  const { times, wrong, by } = rd.log;
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length / 1000 : 0;
  const what = Object.entries(by).map(([k, n]) => `${k} ${n}x`).join(', ');
  return `${rd.done} of ${rd.need} parts, ${avg.toFixed(1)}s each, ${wrong} wrong${what ? ` (${what})` : ''}`;
}

// ---------- for the screens ----------
// For everybody: the clues, who has what kind of part, and who reads to whom. Not a word
// of any page, and nothing of it during the rest.
export function startView(room) {
  const rd = room.roundData;
  const out = { reader: Object.fromEntries(rd.reader), board: null, parts: {} };
  if (room.phase === 'REST') return out;
  out.board = rd.board;
  for (const [id, p] of rd.parts) out.parts[id] = { kind: p.kind, ok: p.v !== undefined };
  return out;
}
export function startPrivate(room, id) {
  const rd = room.roundData;
  if (room.phase !== 'START') return {};
  const p = rd.parts.get(id);
  const [to] = [...rd.reader].find(([, by]) => by === id) ?? [];
  const q = to ? live(rd, to) : null;
  return {
    part: p ? { n: p.n, kind: p.kind, wires: p.wires, keys: p.keys, v: p.v } : null,
    page: q ? { n: q.n, to, kind: q.kind, text: pageOf(q) } : null,
  };
}

// ---------- dev bots ----------
// All guesses. They always know what's on their page, also if nobody reads it to them.
// read: hearing it and looking at the TV. t: slower above 1. wrong: how often they mishear.
export const startSkill = { t: 1, read: [5_000, 10_000], wrong: 0.1 };
const mistake = (rng, p, right) => {
  if (p.kind === 'wires') return rng.pick([0, 1, 2, 3].filter((i) => i !== right));
  if (p.kind === 'dial') return (right + rng.pick([1, 9])) % 10;
  if (p.kind === 'signs') return [...right].reverse();
  return right === 'up' ? 'down' : 'up';
};
function botsWork(room) {
  const rd = room.roundData;
  const { rng } = room;
  for (const id of rd.crew) {
    if (room.phase !== 'START') return;
    const p = live(rd, id);
    if (!p || !rd.reader.has(id) || !room.botPlays(id)) continue;
    const busy = rd.bots.get(id);
    if (busy?.n !== p.n) { rd.bots.set(id, { n: p.n, at: rd.t + rng.int(...startSkill.read) * startSkill.t }); continue; }
    if (rd.t < busy.at) continue;
    busy.at = rd.t + 2_500 * startSkill.t;
    const right = answer(p, rd.board);
    room.act(id, 'player:try', { n: p.n, v: rng.next() < startSkill.wrong ? mistake(rng, p, right) : right });
  }
}

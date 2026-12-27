// Space Customs' words and small sums, shared by the TV and the phones.
import { nameIn, listNames } from '../words.js';
import { ITEMS, classOf, itemOf } from './items.js';

// The same numbers as MS in server/modes/space-customs.js. A test compares them.
export const CRATE_MS = 5_000;
export const REVEAL = { all: 3_000, line: 1_200 };

export const howToSmuggle = (st) => [
  { b: 'Pack your crates in secret.', t: 'Contraband pays best.' },
  { b: 'At the gate, say what’s in it.', t: 'Lying is fine.' },
  { b: 'Caught? You pay.', t: 'Innocent? They pay.' },
  { b: st.players.filter((p) => p.connected).length <= 3 ? 'Everybody inspects twice.' : 'Everybody inspects once.', t: 'Most coins wins.' },
];
export const customsTitle = (st) => (st.rounds ? `${st.round} of ${st.rounds}` : 'the end');
export const coinWord = (n) => `${n} ${Math.abs(n) === 1 ? 'coin' : 'coins'}`;
// For crates and name tags: a long name in small type is no use from the couch.
// W and M are wide, so they count for more.
export const cutName = (name, most = 10) => {
  const size = (text) => text.length + 0.5 * (text.match(/[mw@]/gi)?.length ?? 0);
  if (size(name) <= most) return name;
  let end = name.length;
  while (end > 1 && size(name.slice(0, end)) > most - 1) end -= 1;
  return `${name.slice(0, end).trimEnd()}…`;
};
export const shortName = (st, id) => cutName(nameIn(st, id));
export const namesOf = (st, ids) => listNames(ids.map((id) => nameIn(st, id)));
export const isAre = (ids) => (ids.length === 1 ? 'is' : 'are');

// How far the belt is into this crate's 5 seconds, 0 to 1. The timer always runs to
// the next crate, also after a search. A search or a pause holds it.
export function beltAt(st, now) {
  const { timer, gate, stopped } = st;
  const p = stopped ? (gate?.search ? (gate.search.at - gate.at) / CRATE_MS : 0) : 1 - (timer.paused ? timer.remainingMs ?? 0 : (timer.endsAt ?? now) - now) / CRATE_MS;
  return Math.min(1, Math.max(0, p));
}
// Places on the belt, counted from the gate: 0 is in it, 1 comes next, -1 has been.
export function onBelt(st) {
  const past = st.past.slice(-2);
  return [...past.map((c, i) => ({ c, i: i - past.length })), ...(st.gate ? [{ c: st.gate, i: 0 }] : []), ...st.coming.map((c, i) => ({ c, i: i + 1 }))];
}

// Who a tip can be about: somebody else with a crate that isn't at the gate yet.
export const tippable = (st, id) => st.smugglers.filter((q) => q !== id && st.players.some((p) => p.id === q)
  && [...st.past, ...(st.gate ? [st.gate] : [])].filter((c) => c.owner === q).length < st.each);

// What weighs about this much. Contraband last.
export const couldBe = (kg) => ITEMS.filter((i) => i.weight === classOf(kg)).sort((a, b) => b.legal - a.legal);

// The reveal: one line after another. How many are on screen by now.
export function linesShown(st, now) {
  const n = st.lines?.length ?? 0;
  if (st.timer.paused || !st.timer.endsAt) return n;
  const began = st.timer.endsAt - REVEAL.all - REVEAL.line * n;
  return Math.max(0, Math.min(n, Math.floor((now - began) / REVEAL.line)));
}
export const lineTimes = (st) => (st.lines ?? []).map((_, i) => (st.timer.endsAt ?? 0) - REVEAL.all - REVEAL.line * (st.lines.length - i - 1));
const gotIn = (line) => line.crates.filter((c) => c.fate === 'passed').reduce((sum, c) => sum + itemOf(c.item).coins, 0);
// Coins on screen. A line that isn't shown yet isn't counted yet, or the score would say it first.
export function coinsShown(st, p, shown) {
  const i = st.phase === 'REVEAL' ? st.lines.findIndex((l) => l.id === p.id) : -1;
  return i < shown ? p.score : p.score - gotIn(st.lines[i]);
}
// What to say about somebody's round, the best story first.
export function lineText(line) {
  const best = (fate, legal) => line.crates.filter((c) => c.fate === fate && itemOf(c.item).legal === legal).map((c) => itemOf(c.item)).sort((a, b) => b.coins - a.coins)[0]?.name.toLowerCase();
  const through = best('passed', false);
  const caught = best('caught', false);
  if (through) return { text: `got away with ${THE[through] ?? through}!`, pose: 'away' };
  if (caught) return { text: `lost ${THE[caught] ?? caught}`, pose: 'busted' };
  if (line.crates.some((c) => c.fate === 'wasted')) return { text: 'was searched for nothing', pose: 'away' };
  return { text: 'was perfectly honest', pose: 'innocent' };
}
const THE = { 'space cow': 'a space cow', 'black hole in a jar': 'a black hole' };
export const FATES = { passed: 'Through', caught: 'Caught', wasted: 'Searched' };

const AWARDS = {
  smuggler: ['Biggest smuggler', (n) => `${n} got through`],
  inspector: ['Best inspector', (n) => `${coinWord(n)} from catches`],
  liar: ['Best liar', (n) => `${n} ${n === 1 ? 'lie' : 'lies'} got through`],
  wasted: ['Most wasted searches', (n) => `${n}, all for nothing`],
};
export const awardsOf = (st) => (st.end?.awards ?? []).map(({ award, n, ids }) => ({ label: AWARDS[award][0], value: AWARDS[award][1](n), ids: ids.filter((id) => st.players.some((p) => p.id === id)) }))
  .filter((a) => a.ids.length).map((a) => ({ ...a, who: a.ids.length > 2 ? `${a.ids.length} of you` : namesOf(st, a.ids) }));
export const placeOf = (st, id) => { let above = 0; for (const ids of st.end?.order ?? []) { if (ids.includes(id)) return above + 1; above += ids.length; } return null; };
export function winTitle(st) {
  const winners = st.end?.winners ?? [];
  return winners.length ? `${namesOf(st, winners)} ${winners.length > 1 ? 'share it' : 'wins'}!` : 'Checkpoint closed';
}

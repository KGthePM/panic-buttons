// This UFO Will Blow: words shared by the TV and the phones.
export const NAMES = { hammer: 'Hammer', oven: 'Oven', drill: 'Drill', paint: 'Paint', engine: 'Engine', airlock: 'Airlock' };
// In the rest: what your first machine wants from you.
export const JOBS = {
  hammer: 'Tap it flat, three times.',
  oven: 'Hold. Let go on green!',
  drill: 'Turn circles with your thumb.',
  paint: 'Wipe it all over.',
  engine: 'Swipe down if the part fits.',
  airlock: 'Pull the lever. Bombs out!',
};
// While you work, under the part.
export const DO = { hammer: 'Tap, tap, tap!', oven: 'Hold. Let go on green', drill: 'Turn, turn!', paint: 'Wipe it all over', engine: 'It fits! Swipe down', airlock: 'Pull the lever!' };

export const howToFix = () => [
  { b: 'Your phone is a machine.', t: 'Do your bit on every part.' },
  { b: 'Flick it to the next one.', t: 'The small icons say what it still needs.' },
  { b: 'All done? Into the engine!', t: 'The TV shows which parts it wants.' },
  { b: 'A bomb? To the airlock, quick!', t: '' },
];
export const ufoTitle = (st) => (st.phase === 'GAME_END' ? 'the end' : 'the repair line');

const cost = (ms) => (ms ? `  ${ms > 0 ? '−' : '+'}${Math.abs(ms) / 1000}` : '');
// The banner on the TV. What happened, never who did it.
export function banner(e) {
  const text = { fixed: 'Fixed!', swap: 'Swap machines!', bomb: 'Bomb!', out: 'Bomb out!', boom: 'Boom!', burnt: 'Burnt!', floor: 'On the floor!', lost: 'That was a good one!', vent: 'Hold the vent!', vented: 'Phew!', steam: 'Steam everywhere!' }[e.what];
  return text ? { text: text + cost(e.cost), bad: e.cost > 0 || e.what === 'bomb', big: e.what === 'swap' } : null;
}
// What somebody's machine says about a part.
export const bubble = (e) => ({ notme: 'NOT ME!', nofit: "IT DOESN'T FIT!", out: 'BYE BYE!', burnt: 'OOPS!' }[e.what] ?? null);

export function endTitle(st) {
  if (st.outcome === 'fixed') return { title: 'The engine runs!', sub: 'Next: something is loose in the machine. That round is still being built.' };
  if (st.outcome === 'boom') return { title: 'Boom!', sub: "Everybody’s fine. They’re floating around in their pajamas." };
  return { title: 'Everybody stop', sub: 'The game was ended early.' };
}
export function tallyOf(st) {
  const t = st.tally;
  if (!t) return [];
  return [[t.fixed, 'fixed'], [t.burnt, 'burnt'], [t.out, t.out === 1 ? 'bomb thrown out' : 'bombs thrown out'], [t.floor, 'on the floor'], [t.boom, 'went boom']].filter(([n], i) => !i || n > 0);
}

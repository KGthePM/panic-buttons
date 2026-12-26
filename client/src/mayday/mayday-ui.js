// Mayday words shared by the TV and the phones.
import { listNames, nameIn } from '../words.js';

export const JOBS = {
  lookout: { name: 'Lookout', job: 'You see waves and monsters. Yell them to the Helm.' },
  helm: { name: 'Helm', job: 'You steer. The others yell where to.' },
  radio: { name: 'Radio', job: 'You see the codes. Read them to the Patcher.' },
  patcher: { name: 'Patcher', job: 'Pick a leak and tap the code the Radio reads out.' },
  firefighter: { name: 'Firefighter', job: 'Listen for who’s on fire. Find it and tap it out.' },
  navigator: { name: 'Navigator', job: 'You see rocks. Yell the side to the Helm.' },
};
export const SPOTS = { bow: 'Bow', middle: 'Middle', stern: 'Stern' };

// For name tags. The color says who it is, so the first part is enough.
export function shortName(name) {
  const first = name.length > 10 ? name.split(' ')[0] : name;
  return first.length > 10 ? `${first.slice(0, 9)}…` : first;
}

export const howToSail = () => [
  { b: 'Everyone gets a station.', t: 'See something? Yell it!' },
  { b: 'Hands free? Hold to pump.', t: 'At 100% water you sink.' },
  { b: 'Survive 3 storms.', t: 'You win or sink together.' },
];
export const stormTitle = (st) => (st.phase === 'INTRO' ? 'all aboard' : ['STORM', 'CALM'].includes(st.phase) ? `storm ${st.round} of ${st.storms}` : st.outcome === 'rescued' ? 'rescued' : st.outcome === 'sunk' ? 'sunk' : 'the end');

// What just happened, in a few words for the TV.
export function fxText(e) {
  if (e.what === 'cannon') return e.hit ? null : { title: 'Missed!', sub: 'Center the rudder first' };
  if (e.what !== 'landed') return null;
  if (e.kind === 'monster') return e.ok ? { title: 'Direct hit!', good: true } : { title: 'Monster!', sub: 'It hit us head on' };
  if (e.kind === 'wave') return e.ok ? { title: 'Rode it!', good: true } : { title: 'Wave!', sub: `It came from the ${e.side}` };
  return e.ok ? { title: 'Dodged it!', good: true } : { title: 'Crunch!', sub: `Rock on the ${e.side}` };
}

export function endTitle(st) {
  if (st.outcome === 'rescued') return { title: 'Rescued!', sub: ['', 'Soaked, but afloat.', 'A fine crew.', 'Barely got wet!'][st.stars] };
  if (st.outcome === 'sunk') return { title: 'Sunk!', sub: `In storm ${st.round} of ${st.storms}.` };
  return { title: 'Back to port', sub: 'The game was ended early.' };
}
export function awardsOf(st) {
  const e = st.end ?? {};
  const names = (ids) => (ids.length > 2 ? `${ids.length} sailors` : listNames(ids.map((id) => nameIn(st, id))));
  const top = (label, best, value) => best && { label, who: names(best.ids), ids: best.ids, value: value(best.n) };
  const times = (n) => (n === 1 ? 'once' : `${n} times`);
  const fast = e.fastest && [...new Set([e.fastest.radio, e.fastest.patcher].filter(Boolean))];
  return [
    fast && { label: 'Fastest patch', who: names(fast), ids: fast, value: `${(e.fastest.ms / 1000).toFixed(1)} s` },
    top('Pumped the most', e.pumped, (n) => `${n}% of the ship`),
    top('Best at waves', e.seas, (n) => `${n} handled`),
    top('Knocked down most', e.down, times),
    e.monsters > 0 && { label: 'Monsters hit', who: `${e.monsters}`, ids: [], value: '' },
  ].filter(Boolean);
}

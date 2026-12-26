// Ugga Ugga words shared by the TV and the phones.
import { nameIn } from '../words.js';

export const PICS = { branch: 'Low branch', hole: 'Big hole', log: 'Rolling log', mud: 'Deep mud', swamp: 'Swamp', rock: 'Falling rock' };
export const LEG_NAMES = { day: 'Day', dusk: 'Dusk', night: 'Night' };
export const ROLES = {
  boss: { name: 'Boulder Boss', job: 'At a boulder, only you know how many hands it needs. Yell it!' },
  hunter: { name: 'Hunter', job: 'You have one extra word. Listen for it!' },
};
export const legOf = (st) => LEG_NAMES[st.legs?.[st.round - 1]] ?? 'Day';

export const howToUgga = () => [
  { b: 'See a danger? Yell its word!', t: 'Somebody else has the button.' },
  { b: 'Hear your word? Tap it.', t: 'A wrong word brings the T. rex closer.' },
  { b: 'Boulder? Hold to push.', t: 'It needs exactly the right number of hands. Only the Boss knows how many.' },
];
export const uggaTitle = (st) => (['REST', 'LEG'].includes(st.phase) ? `${legOf(st)}, ${st.round} of ${st.legs.length}` : st.outcome === 'home' ? 'home' : st.outcome === 'extinct' ? 'extinct' : 'the end');

// What just happened, in a few words for the TV.
export function fxText(st, e) {
  const name = (id) => nameIn(st, id);
  if (e.what === 'hit') return { title: `${name(e.by)} got it!`, sub: PICS[e.pic], good: true };
  if (e.what === 'missed') return { title: 'Ouch!', sub: `${PICS[e.pic]}. Nobody hit the word` };
  if (e.what === 'wrong') return { title: 'Wrong word!', sub: name(e.by) };
  if (e.what === 'grabbed') return { title: `It got ${name(e.who)}!`, sub: 'A boulder on its nose sets them free' };
  if (e.what === 'freed') return { title: `${name(e.ids[0])} is free!`, sub: 'The T. rex sneezed', good: true };
  if (e.what !== 'boulder') return null;
  if (e.why === 'rolled') return { title: 'It rolls!', sub: e.freed.length ? `${e.freed.map(name).join(' and ')} got out` : 'Right into the T. rex', good: true };
  return e.why === 'gone' ? { title: 'The boulder rolled away', good: true } : null; // stamped: "It got…" says it
}

export function endTitle(st) {
  const all = st.home.length + st.missing.length;
  if (st.outcome === 'home') return { title: st.missing.length ? `${st.home.length} of ${all} made it home` : 'Everybody made it home!', sub: st.missing.length ? 'The others are fine. It only wanted company.' : 'The T. rex sits outside and sulks.' };
  if (st.outcome === 'extinct') return { title: 'Extinct!', sub: `The ${legOf(st).toLowerCase()} was too much for this tribe.` };
  return { title: 'Everybody stop', sub: 'The game was ended early.' };
}

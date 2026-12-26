// Ugga Ugga words shared by the TV and the phones.
import { listNames, nameIn } from '../words.js';

export const PICS = { branch: 'Low branch', hole: 'Big hole', log: 'Rolling log', mud: 'Deep mud', swamp: 'Swamp', rock: 'Falling rock' };
// What you can yell when you see one.
export const CREATURES = { eyes: 'Three eyes', jetpack: 'Jetpack', dish: 'Dish hat', neck: 'Long neck', horn: 'One horn', wings: 'Wings', heads: 'Two heads', spikes: 'Spikes' };
export const LEG_NAMES = { day: 'Day', dusk: 'Dusk', night: 'Night' };
export const ROLES = {
  boss: { name: 'Boulder Boss', short: 'Knows how many hands', job: 'At a boulder, only you know how many hands it needs. Yell it!' },
  shaman: { name: 'Shaman', short: 'Knows the creatures', job: 'Only you know the creatures. Listen for “What’s three eyes?” and yell its word.' },
  torch: { name: 'Torchbearer', short: 'Shines left or right', job: 'A growl? Listen for left or right, and shine there.' },
  hunter: { name: 'Hunter', short: 'One extra word', job: 'You have one extra word. Listen for it!' },
};
export const SIDES = { left: 'Left', right: 'Right' };
export const legOf = (st) => LEG_NAMES[st.legs?.[st.round - 1]] ?? 'Day';

export const howToUgga = () => [
  { b: 'See a danger? Yell its word!', t: 'Somebody else has the button.' },
  { b: 'A creature? Describe it!', t: 'The Shaman knows its word.' },
  { b: 'Boulder? Hold to push.', t: 'Only the Boss knows how many hands, no more, no less.' },
  { b: 'One throw each:', t: 'a rock to free a friend, or meat to buy time.' },
];
export const uggaTitle = (st) => (['REST', 'LEG'].includes(st.phase) ? `${legOf(st)}, ${st.round} of ${st.legs.length}` : st.outcome === 'home' ? 'home' : st.outcome === 'extinct' ? 'extinct' : 'the end');

// What just happened, in a few words for the TV.
export function fxText(st, e) {
  const name = (id) => nameIn(st, id);
  const what = e.kind === 'growl' ? 'The growl in the dark' : e.kind === 'creature' ? CREATURES[e.pic] : PICS[e.pic];
  if (e.what === 'hit') return { title: `${name(e.by)} got it!`, sub: what, good: true };
  if (e.what === 'missed') return { title: 'Ouch!', sub: `${what}. ${e.kind === 'growl' ? 'Nobody shone there' : 'Nobody hit the word'}` };
  if (e.what === 'wrong') return { title: e.torch ? 'Nothing there!' : 'Wrong word!', sub: name(e.by) };
  if (e.what === 'grabbed') return { title: `It got ${name(e.who)}!`, sub: 'A rock or a boulder sets them free' };
  if (e.what === 'rock') return e.freed ? { title: `${name(e.freed)} is free!`, sub: `What a throw, ${name(e.by)}`, good: true } : { title: 'Bonk!', sub: `${name(e.by)}’s rock hit its nose. The mouth was shut` };
  if (e.what === 'meat') return { title: 'Dinner!', sub: `${name(e.by)} threw some meat`, good: true };
  if (e.what === 'freed') return { title: `${name(e.ids[0])} is free!`, sub: 'The T. rex sneezed', good: true };
  if (e.what !== 'boulder') return null;
  if (e.why === 'rolled') return { title: 'It rolls!', sub: e.freed.length ? `${e.freed.map(name).join(' and ')} got out` : 'Right into the T. rex', good: true };
  return e.why === 'gone' ? { title: 'The boulder rolled away', good: true } : null; // stamped: "It got…" says it
}

export function endTitle(st) {
  const all = st.home.length + st.missing.length;
  if (st.outcome === 'home') return { title: st.missing.length ? `${st.home.length} of ${all} made it home` : 'Everybody made it home!', sub: st.missing.length ? `${st.missing.length > 1 ? 'The others are' : `${nameIn(st, st.missing[0])} is`} fine. It only wanted company.` : 'The T. rex sits outside and sulks.' };
  if (st.outcome === 'extinct') return { title: 'Extinct!', sub: 'A museum in space, much later.' };
  return { title: 'Everybody stop', sub: 'The game was ended early.' };
}

// For the whole tribe, and nobody wins. Only what really happened.
export function awardsOf(st) {
  const all = Object.entries(st.end?.stats ?? {}).filter(([id]) => st.players.some((p) => p.id === id));
  const top = (label, key, value, { low = false, least = 1 } = {}) => {
    const has = all.filter(([, s]) => s[key] !== null && s[key] !== undefined && (low || s[key] >= least));
    if (!has.length) return null;
    const best = (low ? Math.min : Math.max)(...has.map(([, s]) => s[key]));
    const ids = has.filter(([, s]) => s[key] === best).map(([id]) => id);
    return { label, ids, who: ids.length > 2 ? `${ids.length} of you` : listNames(ids.map((id) => nameIn(st, id))), value: value(best) };
  };
  const times = (n) => (n === 1 ? 'once' : `${n} times`);
  const brave = all.filter(([, s]) => s.rescue).sort(([, a], [, b]) => b.rescue.near - a.rescue.near)[0];
  return [
    top('Best yeller', 'calls', (n) => `${n} heard`),
    top('Quickest finger', 'fastest', (ms) => `${(ms / 1000).toFixed(1)} s`, { low: true }),
    brave && { label: 'Bravest rescue', ids: [brave[0]], who: nameIn(st, brave[0]), value: `saved ${nameIn(st, brave[1].rescue.who)}` },
    top('Best seat in the mouth', 'inside', (ms) => `${Math.round(ms / 1000)} s`, { least: 1_000 }),
    top('“TOO MANY!”', 'tooMany', times, { least: 2 }),
    top('Rocks on the nose', 'bonks', (n) => `${n}`),
  ].filter(Boolean).slice(0, 5);
}

// The museum explains it all wrong. The same sign on every screen of one game.
const SIGNS = [
  { title: 'The Fishbowl People', text: 'They wore their fish tanks to dinner. The fish were never found.' },
  { title: 'Early Joggers', text: 'The large animal behind them is believed to be their coach.' },
  { title: 'A Village Choir', text: 'They knew one song. Experts think it was called “Gronk”.' },
  { title: 'The Bone Collectors', text: 'The bone on the head picked up two channels. Both were weather.' },
  { title: 'Moving Day', text: 'A family carries a boulder to its new home. Nobody agreed on how many it takes.' },
];
export const signFor = (st) => SIGNS[[...(st.roomCode ?? 'A')].reduce((sum, c) => sum + c.charCodeAt(0), (st.end?.boulders ?? 0) * 3 + st.round) % SIGNS.length];

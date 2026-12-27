// This UFO Will Blow: words shared by the TV and the phones.
import { listNames, nameIn } from '../words.js';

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
export const ROUNDS = ['The repair line', 'All hands', 'Start the ship', 'Fly it home'];
export const ufoTitle = (st) => (st.phase === 'GAME_END' ? 'the end' : ['INTRO', 'PRESS'].includes(st.phase) ? 'do not press' : (ROUNDS[st.round - 1] ?? ROUNDS[0]).toLowerCase());

// ---------- all hands ----------
// On the machine: what has to happen.
export const JOB = { dead: 'Old battery out', fresh: 'New battery in', wires: 'Bottom wires first', magnet: 'Over the top', snake: 'Pull!' };
// On the phone: what you have to do now. who: a name.
export const GOAL = {
  wait: 'Get ready…', cheer: 'You’re done. Cheer!', help: 'Reach over and help!',
  handle: 'Grab your handle', waitlift: 'Slide up! Wait for the others', lift: 'Keep it up! Don’t let go!', tired: 'It’s getting heavy! Hold on!',
  dead: 'Grab the old battery', bin: 'Drop it in the bin', fresh: 'Grab the new battery', putin: 'Drop it in the machine', waitlid: 'Wait for the lid', out: 'Get your hand out!',
  plug: 'Grab your plug', socket: 'Plug it in', under: (who) => `${who} goes first`,
  magnet: 'Grab the magnet', waitmag: 'Wait for the others', carry: 'All together, up and over',
  tail: 'Grab the tail', pull: 'Pull to the right!',
};
export const goalText = ({ code, who }, name) => { const g = GOAL[code] ?? ''; return typeof g === 'function' ? g(who ? name(who) : 'The one below') : g; };

// ---------- start the ship ----------
export const PARTS = { wires: 'Wires', dial: 'Dial', signs: 'Signs', lever: 'Lever' };

const cost = (ms) => (ms ? `  ${ms > 0 ? '−' : '+'}${Math.abs(ms) / 1000}` : '');
// The banner on the TV. What happened, never who did it.
export function banner(e) {
  const text = { fixed: 'Fixed!', swap: 'Swap machines!', bomb: 'Bomb!', out: 'Bomb out!', boom: 'Boom!', burnt: 'Burnt!', floor: 'On the floor!', lost: 'That was a good one!', vent: 'Hold the vent!', vented: 'Phew!', steam: 'Steam everywhere!', ouch: 'Ouch!', slam: 'Slam!', thud: 'Clunk!', snake: 'A snake! Everybody pull!', over: 'Help on the way!', wrong: 'Wrong!', lights: 'A light changed!', crash: 'Crunch!', bump: 'Shoot those!', seats: 'Go!', shut: 'Hole closed!', missed: e.early ? 'Too early!' : 'Not together!' }[e.what];
  if (e.what === 'job' && e.kind !== 'snake') return { text: { dead: 'Good riddance!', fresh: 'It has power!', wires: 'Plugged in!', magnet: 'Nice lift!' }[e.kind], bad: false, big: false };
  return text ? { text: text + cost(e.cost), bad: e.cost > 0 || e.what === 'bomb', big: e.what === 'swap' || e.what === 'lights' } : null;
}
// What somebody's machine says about a part.
export const bubble = (e) => ({ notme: 'NOT ME!', nofit: "IT DOESN'T FIT!", out: 'BYE BYE!', burnt: 'OOPS!' }[e.what] ?? null);

export function endTitle(st) {
  if (st.outcome === 'home') return { title: 'Home!', sub: st.landed === 'sideways' ? 'Sideways, but home.' : 'In somebody’s driveway.' };
  if (st.outcome === 'fixed' && st.round > 2) return { title: 'She’s running!', sub: 'Next: fly it home.' };
  if (st.outcome === 'fixed' && st.round > 1) return { title: 'No more snakes!', sub: 'Next: start the ship.' };
  if (st.outcome === 'fixed') return { title: 'The engine runs!', sub: 'Next: something is loose in the machine.' };
  if (st.outcome === 'boom') return { title: 'Boom!', sub: "Everybody’s fine. They’re floating around in their pajamas." };
  return { title: 'Everybody stop', sub: 'The game was ended early.' };
}
// For the whole crew, and nobody wins. At most five, and only what really happened. The
// last one is always whoever pressed the button.
export function awardsOf(st) {
  const all = Object.entries(st.stats ?? {}).filter(([id]) => st.players.some((p) => p.id === id));
  const top = (label, key, value, least = 1) => {
    const best = Math.max(0, ...all.map(([, s]) => s[key] ?? 0));
    if (best < least) return null;
    const ids = all.filter(([, s]) => s[key] === best).map(([id]) => id);
    return { label, ids, who: ids.length > 2 ? `${ids.length} of you` : listNames(ids.map((id) => nameIn(st, id))), value: value(best) };
  };
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const list = [
    top('Best hands', 'works', (n) => `${n} ${n === 1 ? 'part' : 'parts'} worked on`, 3),
    top('Likes it well done', 'burnt', (n) => `${n} burnt`),
    top('Squashed fingers', 'ouch', times),
    top('Never lets go', 'hold', (ms) => `held the lid for ${Math.round(ms / 1000)} s`, 3_000),
    top('Best reader', 'pages', (n) => `${n} ${n === 1 ? 'page' : 'pages'} read out`, 2),
    top('Best shot', 'shots', (n) => `${n} ${n === 1 ? 'rock' : 'rocks'}`, 2),
    top('Plugged a hole with a thumb', 'holes', times, 2),
    top('Couldn’t wait', 'early', (n) => `too early, ${times(n)}`),
  ].filter(Boolean);
  // Too many: first the ones for somebody who has none yet, and not half the room at once.
  const has = new Set();
  const picked = new Set();
  const take = (ok) => { for (const a of list) if (picked.size < 4 && !picked.has(a) && ok(a)) { picked.add(a); for (const id of a.ids) has.add(id); } };
  take((a) => a.ids.length < 3 && a.ids.some((id) => !has.has(id)));
  take((a) => a.ids.length < 3);
  take(() => true);
  const presser = st.players.some((p) => p.id === st.presser) ? [{ label: 'It said DO NOT PRESS', ids: [st.presser], who: nameIn(st, st.presser), value: 'pressed it' }] : [];
  return [...list.filter((a) => picked.has(a)), ...presser];
}

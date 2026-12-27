// Officer Beep, Dot from the sock stall and Slippery Pete in his cell host Space Customs.
// Tank and Ruby drop in. This decides what a moment is worth: pure functions, the names
// are the ones in scripts/dj_script.json.
//
// At the gate the players do the talking, so nobody else does. They talk in the intro, at
// the start of packing, after the reveal and at the end, about what everybody has seen.
import { itemOf } from './items.js';

const EVENING = 6 * 3_600_000; // this long without a game: another evening
const FULL = 9; // things in jail
const PLENTY = 3; // contraband that got through in one round
const DUCHESS = 3; // steps, and then the ending
// Who drops in, one a game, in this order. Some lines only make sense after another one.
export const GUESTS = ['tank-cow', 'pete', 'ruby-parcel', 'pete', 'tank-sandwich', 'ruby-jar', 'ruby-cards'];

// What the TV remembers between games. duchess: how far that story is, it goes on another
// evening. guest: whose turn it is. freed: Pete knows about the toasters. heard: tonight.
const NEW = { at: 0, duchess: 0, guest: 0, freed: false, heard: [] };
export function nextGame(was, now) {
  const s = { ...NEW, ...was };
  if (now - s.at > EVENING) Object.assign(s, { heard: [], freed: false, duchess: s.duchess > DUCHESS ? 0 : s.duchess });
  return { ...s, at: now };
}
export function afterLine(story, { moment, only = null }) {
  if (moment === 'duchess') return { ...story, duchess: only + 1 };
  if (moment === 'x-ray-eyes') return { ...story, duchess: DUCHESS + 1 };
  if (GUESTS.includes(moment)) return { ...story, guest: story.guest + 1, freed: story.freed || (moment === 'pete' && only === 1) };
  return { ...story, heard: [...story.heard, moment] };
}
function guestOf(story) {
  const i = story.guest % GUESTS.length;
  const moment = GUESTS[i];
  return moment === 'pete' ? (story.freed ? null : { moment, only: i === 1 ? 0 : 1 }) : { moment };
}

// Everything that's true about a round, now that all the crates are open.
export function whatHappened({ past, tips }, freed = false) {
  const all = past.map((c) => ({ ...c, ...itemOf(c.item), id: c.item }));
  const hot = all.filter((c) => !c.legal);
  const some = (fate, id) => all.some((c) => c.fate === fate && c.id === id);
  const caught = all.filter((c) => c.fate === 'caught');
  const wasted = all.filter((c) => c.fate === 'wasted');
  const free = hot.filter((c) => c.fate === 'passed');
  const things = ['cow', 'hole', 'eggs', 'ducks'];
  return [
    [all.length && !hot.length, 'honest'],
    [wasted.length > 1 && !caught.length, 'all-wrong'],
    [caught.length > 1 && !wasted.length, 'all-right'],
    ...things.flatMap((id) => [[some('caught', id), `${id}-caught`], [some('passed', id), `${id}-through`]]),
    [!freed && some('wasted', 'toaster'), 'toaster-searched'],
    [!freed && some('passed', 'toaster'), 'toaster-through'],
    [some('wasted', 'socks'), 'wasted-socks'],
    [some('wasted', 'anvil'), 'wasted-anvil'],
    [wasted.length, 'wasted'],
    [!caught.length && free.length >= PLENTY, 'nobody-caught'],
    [free.some((c) => c.claim === c.id), 'truth'],
    [all.some((c) => c.legal && c.claim && c.claim !== c.id), 'lie'],
    [free.some((c) => c.xrayed), 'xray'],
    [tips > 0, 'tip'],
    [caught.some((c) => c.claim === 'socks'), 'said-socks'],
  ].filter(([is]) => is).map(([, moment]) => moment);
}
const RARE = ['honest', 'all-wrong', 'all-right', 'truth', 'hole-caught', 'hole-through', 'toaster-searched'];

// After a reveal: { moment, only }, or null for a quiet one. game: { said, story, guest },
// what there has been in this game. The Duchess comes once a game and so does a guest,
// never after the last round: the winner is next.
export function revealMoment(st, game, story, rnd = Math.random) {
  if (!st.past.length) return null;
  const more = st.rounds - st.round;
  if (more > 0) {
    if (!game.story && story.duchess < DUCHESS && st.round > 1 && (more === 1 || rnd() < 0.5)) return { moment: 'duchess', only: story.duchess };
    const guest = game.guest ? null : guestOf(story);
    if (guest && rnd() < 0.35) return guest;
  }
  const now = whatHappened(st, story.freed).filter((m) => !game.said.includes(m));
  const fresh = now.filter((m) => !story.heard.includes(m));
  const pick = fresh.length ? fresh : now;
  const bag = pick.flatMap((m) => (RARE.includes(m) ? [m, m, m] : [m]));
  if (!bag.length || (game.said.length && rnd() < 0.15)) return null;
  return { moment: bag[Math.floor(rnd() * bag.length)] };
}

const ABOUT = ['smuggler', 'inspector', 'wasted', 'liar']; // the lines in 'about', in this order
// Over the ranking.
export function endMoment({ end, jail }, story, rnd = Math.random) {
  if (!end?.winners.length) return null;
  if (story.duchess === DUCHESS && rnd() < 0.6) return { moment: 'x-ray-eyes' };
  if (end.winners.length > 1) return { moment: 'end-tie' };
  if (!jail.length) return { moment: 'end-empty' };
  if (jail.length >= FULL && rnd() < 0.4) return { moment: 'end-full' };
  // "One of you": only if nobody else did as much. One wasted search isn't shopping.
  const about = (end.awards ?? []).filter((a) => a.ids.length === 1 && (a.award !== 'wasted' || a.n > 1)).map((a) => ABOUT.indexOf(a.award));
  return about.length && rnd() < 0.7 ? { moment: 'about', only: about } : { moment: 'end' };
}

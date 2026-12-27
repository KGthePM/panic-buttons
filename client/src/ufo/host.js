// Pamela, the ship's computer, hosts This UFO Will Blow, with Dante still in his jar,
// Brisket the cow, and Nigel's dad on the phone. This decides what a moment is worth:
// pure functions, the names are the ones in scripts/dj_script.json.
//
// A round is for yelling, so nobody talks then. They talk before the button, in the four
// rests and at the end.
import { levelOf } from './ufo-state.js';

const ROUND = ['repair', 'hands', 'start', 'fly'];
const LOW = 12_000; // on the clock
const BARELY = 8_000;
const EVENING = 6 * 3_600_000; // this long without a game: another evening
const GAMES = 3; // in one evening, before somebody asks Pamela how she is

// The rest before a round. left: what's on the clock. tally: what went wrong so far.
// Each special one comes once a game, and the story gets at least half of the rests.
export function restMoment({ round, left = 0, tally = null, settings = null }, said = [], rnd = Math.random) {
  if (round < 2) return ROUND[0];
  const t = { burnt: 0, boom: 0, floor: 0, steam: 0, ouch: 0, wrong: 0, ...tally };
  const special = [
    [left <= LOW, 'low'],
    [round === 2 && t.boom, 'bomb'],
    [round === 2 && t.burnt > 2, 'burnt'],
    [round === 3 && t.ouch, 'squashed'],
    [round > 2 && !(t.burnt + t.boom + t.floor + t.steam + t.ouch + t.wrong), 'clean'],
    [left >= levelOf(settings).clock.start * 0.8, 'early'],
  ].find(([is, moment]) => is && !said.includes(moment))?.[1];
  return special && rnd() < (special === 'low' ? 0.8 : 0.5) ? special : ROUND[round - 1];
}

// Down in the driveway, or in pieces. Not after a round that went well: on to the next.
export function overMoment({ outcome, round, left = 0, stars = 0 }, rnd = Math.random) {
  if (outcome === 'boom') return round === 1 && rnd() < 0.8 ? 'boom-first' : round === 4 && rnd() < 0.5 ? 'boom-flight' : 'boom';
  if (outcome !== 'home') return null;
  if (left < BARELY && rnd() < 0.8) return 'home-barely';
  return stars === 3 && rnd() < 0.3 ? 'home-stars' : 'home';
}

// Pamela and Dante's own story goes on over a whole evening: { games, at, step }. Somebody
// asks her how she is (1), they find out what the button is for (2), and he tries the lid.
export const nextGame = (was, now) => ({ step: was?.step ?? 0, games: was && now - was.at < EVENING ? was.games + 1 : 1, at: now });
export const nextStep = (story, moment) => ({ how: { ...story, step: 1 }, button: { ...story, step: 2 }, lid: { ...story, step: 0, games: 0 } }[moment] ?? story);

// Over the awards. only: which of the lines about the crew are true.
export function endMoment({ outcome, stats, presser = null, story = null }, rnd = Math.random) {
  const home = outcome === 'home';
  if (!home && outcome !== 'boom') return null;
  if (story?.step === 2 && home) return { moment: 'lid', only: null };
  if (story?.step === 1 && home && rnd() < 0.6) return { moment: 'button', only: null };
  if (story?.step === 0 && story.games >= GAMES && rnd() < 0.5) return { moment: 'how', only: null };
  const all = Object.values(stats ?? {});
  // "One of you": the most of all, and nobody else did as much.
  const one = (key, least) => { const [a = 0, b = 0] = all.map((s) => s[key] ?? 0).sort((x, y) => y - x); return a >= least && a > b; };
  const about = [presser, one('burnt', 4), one('works', 6), one('pages', 3), one('shots', 3)].flatMap((is, i) => (is ? [i] : []));
  if (about.length && rnd() < 0.75) return { moment: 'crew', only: about };
  return home ? { moment: 'quiet', only: null } : null;
}

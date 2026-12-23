// Don't Move words shared by the TV and the phones.
import { listNames, nameIn, seconds } from '../words.js';

export const raceTitle = (st) => (st.roundType === 'sudden' ? 'Sudden Death' : `race ${st.round} of ${st.races}`);

// The rules in three lines, same on every phone.
export function howToRun({ difficulty, items } = {}) {
  return [
    { b: 'Hold your screen to run.', t: items ? 'Long runs win you an item.' : 'Hold longer, go faster.' },
    { b: 'Red? Let go!', t: 'Caught? Back to the start, but you get a whistle.' },
    difficulty === 'gentle' ? { b: 'First to the Watchman wins.', t: 'Tap it out!' }
      : { b: 'A yellow “?” is a fake.', t: 'Keep running, if you dare.' },
  ];
}

// How the round ended, in one line.
export function outcome(st) {
  const { why, order = [] } = st.result ?? {};
  const first = order.filter((o) => o.place === 1 && o.points > 0);
  const names = listNames(first.map((o) => nameIn(st, o.id)));
  const many = first.length > 1;
  if (!first.length) return { title: 'Time’s up', sub: 'Nobody left the start line.' };
  if (why === 'finish') return { title: `${names} made it!`, sub: 'The Watchman is out cold.' };
  if (why === 'time') return { title: 'Time’s up', sub: `${names} got farthest.` };
  if (st.runners[first[0].id]?.out) return { title: 'All caught!', sub: `${names} got farthest.` };
  return { title: `${names} ${many ? 'survive' : 'survives'}!`, sub: 'Everybody else got caught.' };
}

export const ITEMS = { tire: 'Tire', mirror: 'Mirror', rocket: 'Rocket' };

// Between rounds: last place picks who is locked out at the next start.
export function lockLine(st) {
  const { by, target } = st.handicap;
  return target ? `${nameIn(st, by)} locked out ${nameIn(st, target)}!` : `${nameIn(st, by)} is last and picks who gets locked out…`;
}

// margin: ms between letting go and the look. Below 0 the grace saved them.
export const closeCall = (margin) => (margin >= 0 ? `${seconds(margin)} to spare` : `${seconds(-margin)} late, and got away with it`);

export const ranked = (st) => {
  const won = (p) => (st.end?.winners.includes(p.id) ? 1 : 0);
  return [...st.players].filter((p) => !p.pending || p.score > 0).sort((a, b) => b.score - a.score || won(b) - won(a));
};
export function placeOf(st, p) {
  const won = (q) => (st.end?.winners.includes(q.id) ? 1 : 0);
  return st.players.filter((q) => q.score > p.score || (q.score === p.score && won(q) > won(p))).length + 1;
}

// Crater Crashers' words and small sums, shared by the TV and the phones.
import { nameIn, listNames } from '../words.js';
import { WARM } from './drive.js';
import { TRACKS } from './tracks.js';

export const howToRace = () => [
  { b: 'Left thumb: hold GAS.', t: 'Hot is fast. Too hot and you stall.' },
  { b: 'Right thumb: tap to jump,', t: 'swipe up or down to steer.' },
  { b: 'Grab the boxes.', t: 'Turbo, bubble, cow or meteor.' },
  { b: 'Three tracks.', t: 'Most points wins.' },
];
export const trackOf = (st) => TRACKS.find((t) => t.id === st.track) ?? null;
export const craterTitle = (st) => (trackOf(st) ? `track ${st.round} of ${st.tracks}` : 'the finish');
export const namesOf = (st, ids) => listNames(ids.map((id) => nameIn(st, id)));

const TH = { 1: 'st', 2: 'nd', 3: 'rd' };
export const nth = (n) => `${n}${TH[n] ?? 'th'}`;
export const clock = (ms) => (ms === null ? 'Not home' : `${(ms / 1000).toFixed(1)} s`);
export const pointWord = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

// 3, 2, 1 and then 0 for GO. Null: nothing to count.
export const GO_MS = 800;
export function countTo(goAt, now) {
  if (goAt === null || goAt === undefined || now >= goAt + GO_MS) return null;
  return now >= goAt ? 0 : Math.min(3, Math.ceil((goAt - now) / 1000));
}
export const countTimes = (goAt) => (goAt ? [goAt - 2_000, goAt - 1_000, goAt, goAt + GO_MS] : []);

// On the gas pad. Never by color alone.
export function heatWord({ look, heat }, holding) {
  if (look === 'done') return 'Finished!';
  if (look === 'stall') return 'Stalled!';
  if (look === 'spin') return 'Ouch!';
  if (look === 'turbo') return 'Turbo!';
  if (heat >= WARM.red) return 'Too hot, let go!';
  if (heat >= WARM.yellow) return 'Hot and fast';
  return holding ? 'Go, go!' : 'Hold';
}
export const heatColor = (heat) => (heat >= WARM.red ? '#FF3B4E' : heat >= WARM.yellow ? '#FFB020' : '#23B583');
// On the jump pad: what's coming, or what a tap does.
const WARNINGS = { meteor: 'METEOR! JUMP!', crater: 'CRATER!', cow: 'COW!', box: 'Item box!' };
export const padWord = ({ warn, air }) => (warn === 'meteor' ? WARNINGS.meteor : air ? 'Whee!' : WARNINGS[warn] ?? 'JUMP');

// ---------- after a track ----------
export const placeOf = (st, id) => { const at = st.end?.order.findIndex((g) => g.includes(id)) ?? -1; return at < 0 ? null : 1 + st.end.order.slice(0, at).flat().length; };
export const standings = (st) => {
  const seats = st.players.filter((p) => !p.pending).sort((a, b) => b.score - a.score);
  return seats.map((p) => ({ id: p.id, score: p.score, place: 1 + seats.filter((q) => q.score > p.score).length }));
};
export function winTitle(st) {
  const ids = (st.end?.winners ?? []).filter((id) => st.players.some((p) => p.id === id));
  if (!ids.length) return 'No winner this time';
  return ids.length > 3 ? 'They all share it!' : `${namesOf(st, ids)} ${ids.length === 1 ? 'wins!' : 'share it!'}`;
}
const AWARDS = {
  stalls: ['Hottest engine', (n) => `${n} ${n === 1 ? 'stall' : 'stalls'}`],
  cows: ['Cow magnet', (n) => `hit ${n} ${n === 1 ? 'cow' : 'cows'}`],
  landed: ['Best aim', (n) => `${n} ${n === 1 ? 'meteor' : 'meteors'} on target`],
  streak: ['Best jumper', (n) => `cleared ${n} in a row`],
};
export const awardsOf = (st) => (st.end?.awards ?? []).map(({ award, n, ids }) => {
  const here = ids.filter((id) => st.players.some((p) => p.id === id));
  return { award, label: AWARDS[award][0], value: AWARDS[award][1](n), ids: here, who: here.length > 2 ? `${here.length} people` : namesOf(st, here) };
}).filter((a) => a.ids.length);

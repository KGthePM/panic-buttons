// Last Rocket Out words shared by the TV and the phones.
import { sharedTeam } from '../teams/teams.jsx';
import { listNames, nameIn } from '../words.js';

export const runTitle = (st) => `run ${st.round} of ${st.runs}`;

// The rules in three lines, same on every phone.
export const howToJump = (st) => [
  { b: 'Wait until the lava goes calm.', t: 'Tap too early and you slip.' },
  { b: 'Then tap a rock!', t: 'There’s always one too few.' },
  st.settings?.gentle ? { b: 'Last one in gets the rocket.', t: 'It only has one seat.' }
    : { b: 'A yellow “?” is a burp.', t: 'Don’t fall for it. The last one in gets the rocket.' },
];

export const winnersOf = (st) => (st.order ?? []).filter((o) => o.place === 1).map((o) => o.id);
export function launchTitle(st) {
  const ids = winnersOf(st);
  if (!ids.length) return 'Nobody left';
  if (sharedTeam(st, ids)) return `${sharedTeam(st, ids)} made it out!`;
  return `${listNames(ids.map((id) => nameIn(st, id)))} ${ids.length > 1 ? 'share the rocket' : 'made it out'}!`;
}

// For name tags. The color says who it is, so the first part is enough.
export const tagName = (name, most = 9) => (name.length > most ? `${name.slice(0, most - 1).trim()}…` : name);

const won = (st, p) => (st.end?.winners.includes(p.id) ? 1 : 0);
export const ranked = (st) => [...st.players].filter((p) => !p.pending || p.score > 0).sort((a, b) => b.score - a.score || won(st, b) - won(st, a));
export const placeOf = (st, p) => st.players.filter((q) => q.score > p.score || (q.score === p.score && won(st, q) > won(st, p))).length + 1;

// High Moon words shared by the TV and the phones.
import { listNames, nameIn } from '../words.js';
import { sharedTeam } from '../teams/teams.jsx';

export const bountyTitle = (st) => `bounty ${st.round} of ${st.bounties}`;

// The rules in three lines, same on every phone.
export const howToDraw = (st) => [
  { b: 'Hands off until the bell.', t: st.settings?.gentle ? 'Fire early and you lose a turn.' : 'Fire early and the sheriff zaps you.' },
  { b: 'Then tap who to zap.', t: 'The quickest shot lands first.' },
  { b: 'Or tap yourself: a shield.', t: 'It works once per bounty.' },
];

export const winnersOf = (st) => (st.order ?? []).filter((o) => o.place === 1).map((o) => o.id);
export function rideTitle(st) {
  const ids = winnersOf(st);
  if (!ids.length) return 'Nobody left';
  if (sharedTeam(st, ids)) return `${sharedTeam(st, ids)} gets the cow!`;
  return `${listNames(ids.map((id) => nameIn(st, id)))} ${ids.length > 1 ? 'share the cow' : 'gets the cow'}!`;
}

// For name tags. The color says who it is, so the first part is enough.
export const tagName = (name, most = 9) => (name.length > most ? `${name.slice(0, most - 1).trim()}…` : name);

const won = (st, p) => (st.end?.winners.includes(p.id) ? 1 : 0);
export const ranked = (st) => [...st.players].filter((p) => !p.pending || p.score > 0).sort((a, b) => b.score - a.score || won(st, b) - won(st, a));
export const placeOf = (st, p) => st.players.filter((q) => q.score > p.score || (q.score === p.score && won(st, q) > won(st, p))).length + 1;

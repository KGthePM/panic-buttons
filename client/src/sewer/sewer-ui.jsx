// Sewer Slap words and helpers shared by the TV and the phones.
export const nameIn = (st, id) => st.players.find((p) => p.id === id)?.name ?? 'Someone who left';
export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
export const seconds = (ms) => `${(ms / 1000).toFixed(2)}\u00a0s`;
export const listNames = (names) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
// The largest type that fits this text in `width`. W and M are wide.
export const fit = (text, max, width) => {
  const letters = text.length + 0.5 * (text.match(/[mw@]/gi)?.length ?? 0);
  return Math.min(max, width / (Math.max(3, letters) * 0.6));
};

export function roundTitle(st) {
  if (st.phase === 'RING') return 'setting up';
  if (st.roundType === 'mayhem') return 'Manhole Mayhem';
  if (st.roundType === 'sudden') return 'sudden death';
  return `round ${st.round} of ${st.rounds}`;
}

// The rules in three lines, same on every phone.
export function howToSlap(gentle) {
  return [
    { b: 'Your phone is a manhole.', t: 'Lay it face up. Everyone in a ring.' },
    { b: 'Slap what pops out.', t: gentle ? 'Wait for it. Not while the lid rattles.' : 'Never the cop, and not while the lid rattles.' },
    { b: 'An arrow lights up? Yank!', t: 'Be quicker than your neighbor and it’s yours.' },
  ];
}

// The end's winner may have won on gold with the same score as someone else.
const won = (st, p) => (st.end?.winners.includes(p.id) ? 1 : 0);
export function ranked(st) {
  return st.players.filter((p) => st.ring.includes(p.id)).sort((a, b) => b.score - a.score || won(st, b) - won(st, a));
}
export const placeOf = (st, p) => st.players.filter((q) => q.score > p.score || (q.score === p.score && won(st, q) > won(st, p))).length + 1;

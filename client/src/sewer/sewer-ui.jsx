// Sewer Slap words shared by the TV and the phones.
export function roundTitle(st) {
  if (st.phase === 'RING') return 'setting up';
  if (st.roundType === 'mayhem') return 'Manhole Mayhem';
  if (st.roundType === 'sudden') return 'sudden death';
  return `round ${st.round} of ${st.rounds}`;
}

// The rules in three lines, same on every phone.
export function howToSlap(difficulty) {
  if (difficulty === 'hard' || difficulty === 'extra') {
    return [
      { b: 'Slap what pops out of your phone.', t: 'Never the cop, and not while the lid rattles.' },
      difficulty === 'hard' ? { b: 'Gators take 3 slaps.', t: 'Stop at 2 and you get nothing.' }
        : { b: 'Only eyes? Hands off!', t: 'And Gators take 3 slaps.' },
      { b: '5 in a row: +2 and a hot lid.', t: 'Hot lids bring more trouble, until you miss.' },
    ];
  }
  return [
    { b: 'Your phone is a manhole.', t: 'Lay it face up. Everyone in a ring.' },
    { b: 'Slap what pops out.', t: difficulty === 'gentle' ? 'Wait for it. Not while the lid rattles.' : 'Never the cop, and not while the lid rattles.' },
    { b: 'Gold is worth 3.', t: 'But it ducks back down fast.' },
  ];
}

// The end's winner may have won on gold with the same score as someone else.
const won = (st, p) => (st.end?.winners.includes(p.id) ? 1 : 0);
export function ranked(st) {
  return st.players.filter((p) => st.ring.includes(p.id)).sort((a, b) => b.score - a.score || won(st, b) - won(st, a));
}
export const placeOf = (st, p) => st.players.filter((q) => q.score > p.score || (q.score === p.score && won(st, q) > won(st, p))).length + 1;

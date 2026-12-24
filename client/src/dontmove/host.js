// Nell hosts Don't Move, with Tank and Sebastian Smooth. This decides what a
// moment is worth: pure functions, the names are the ones in scripts/dj_script.json.
//
// Two rules. Nobody talks while people decide whether to run: quips come during a
// look, when everybody is frozen anyway. And no line may give away what the guard
// does next: it only ever stops when the siren itself starts (useHost.js).
const NEAR = 60; // of 100: this far, getting caught as the leader hurts

// The longest line (seconds) that is over before the next siren, usually.
export const LONGEST = { gentle: 3.4, normal: 3.3, hard: 1.9, extra: 1.6 };
// How often a moment gets a line. The big ones always do.
const CHANCE = { mirror: 1, 'caught-many': 1, 'caught-leader': 1, rocket: 1, whistle: 0.75, out: 0.8, 'caught-again': 0.75, color: 0.4, caught: 0.4, nobody: 0.2 };
const QUIET = { big: 3_000, small: 9_000 }; // ms of silence before another one

// hits: who the laser hit in this look, { id, d, saved, out }. runners: everybody
// now. places: id -> how far they are.
export function lookMoment({ hits, runners, places = {}, whistled = false, sudden = false }, rnd = Math.random) {
  if (!hits.length) return 'nobody';
  const caught = hits.filter((h) => !h.saved);
  if (!caught.length) return 'mirror';
  if (caught.length >= 3) return 'caught-many';
  const others = Object.entries(places).filter(([id]) => !caught.some((h) => h.id === id)).map(([, d]) => d);
  if (caught.some((h) => h.d >= NEAR && h.d >= Math.max(0, ...others))) return 'caught-leader';
  if (caught.some((h) => runners[h.id]?.k > 2)) return 'rocket';
  if (whistled) return 'whistle';
  if (sudden) return 'out';
  if (caught.some((h) => runners[h.id]?.caught >= 2)) return 'caught-again';
  return caught.length === 1 && rnd() < 0.5 ? 'color' : 'caught';
}
// quietFor: ms since the last line ended. first: the first catch of the game.
export function worthSaying(moment, { quietFor = Infinity, first = false }, rnd = Math.random) {
  const chance = CHANCE[moment];
  if (quietFor < (chance === 1 ? QUIET.big : QUIET.small)) return false;
  return (first && moment !== 'nobody') || rnd() < chance;
}

// Between races: something about this race if there's something to say, each kind
// once a game, or else a bit. said: the moments used so far. before: who won last.
const soleWinner = (order = []) => {
  const first = order.filter((o) => o.place === 1 && o.points > 0);
  return first.length === 1 ? first[0].id : null;
};
export function breakMoment({ result, runners = {}, said = [], before = null }, rnd = Math.random) {
  const { why, order, closest } = result ?? {};
  const winner = soleWinner(order);
  const caught = runners[winner]?.caught;
  const about = [];
  if (why === 'time') about.push('time-up');
  if (why === 'finish' && winner) {
    if (caught >= 2) about.push('comeback');
    if (winner === before) about.push('same-winner');
    if (caught === 0) about.push('clean');
  }
  if (closest && closest.margin < 0) about.push('grace');
  else if (closest && closest.margin < 150 && rnd() < 0.5) about.push('close-call');
  return { moment: about.find((m) => !said.includes(m)) ?? 'between', winner };
}

export function endMoment({ winners = [], stats = {} } = {}) {
  if (!winners.length) return null; // the host stopped the game
  if (winners.length > 1) return 'tie';
  const caught = (id) => stats[id]?.caught ?? 0;
  const mine = caught(winners[0]);
  return mine >= 2 && Object.keys(stats).every((id) => id === winners[0] || caught(id) < mine) ? 'winner-worst' : 'winner';
}

// Kiki Pop, Tank and Nell host Sewer Slap. This decides what a moment is worth: pure
// functions, the names are the ones in scripts/dj_script.json.
//
// People are staring at their own phone during a round, so then it's a few words now
// and then, always about something that already happened. The stories are for the breaks.
// What only happens now and then goes before the ordinary, and after two breaks with
// talking comes a quiet one.
const FULL = 2;
export const hasCops = (difficulty) => difficulty !== 'gentle';

// ---------- during a round ----------
export const QUIPS = { first: 1, normal: 2, mayhem: 2, sudden: 0 }; // at most, in one round
export const GAP = 7_000; // from one to the next
export const TAIL = 4_500; // nothing new this close to the bell
// After the event, so the sound that goes with it is heard first.
export const DELAY = { cop: 900, golden: 350, gator: 350, 'gator-away': 650, fooled: 650, escaped: 650, streak: 350, 'king-hit': 300, knockout: 900 };
const CHANCE = { cop: 0.8, golden: 0.5, gator: 0.5, 'gator-away': 0.4, fooled: 0.7, escaped: 0.4, streak: 0.8, 'king-hit': 0.3 };

export const quipsIn = ({ roundType, round }) => QUIPS[roundType === 'normal' && round === 1 ? 'first' : roundType] ?? 0;

// pop: one that just ended. misses: how many that player let go in a row, this one included.
export function popMoment(pop, { misses = 0, king = null } = {}, rnd = Math.random) {
  const { kind, done } = pop;
  let moment = null;
  if (done.why === 'fooled') moment = 'fooled';
  else if (done.why === 'hit') {
    if (kind === 'cop') moment = 'cop';
    else if (done.bonus) moment = 'streak';
    else if (kind === 'golden') moment = 'golden';
    else if (kind === 'gator') moment = 'gator';
    else if (king?.health > 0) moment = 'king-hit';
  } else if (done.why === 'escaped') {
    if (kind === 'gator') moment = 'gator-away';
    else if (isMiss(pop) && misses >= 2) moment = 'escaped';
  }
  return moment && rnd() < CHANCE[moment] ? moment : null;
}
// Letting go of a cop or a pair of eyes is right.
export const isMiss = ({ kind, done }) => done.why === 'escaped' && !['cop', 'fake'].includes(kind);

// ---------- before a round ----------
export function introMoment({ intro, settings }) {
  if (intro?.again) return 'intro-again';
  return hasCops(settings?.difficulty) ? 'intro' : 'intro-gentle'; // the others are about the cop
}
export function readyMoment({ roundType, round, settings }, rnd = Math.random) {
  if (roundType === 'mayhem') return 'mayhem';
  if (roundType === 'sudden') return 'sudden';
  if (round !== 1) return null;
  if (settings?.difficulty === 'extra') return rnd() < 0.6 ? 'fake-tip' : 'gator-tip';
  return settings?.difficulty === 'hard' ? 'gator-tip' : null;
}

// ---------- the break ----------
// What was special about this round, the best first. Each comes once a game.
function specials({ round, players, result, cops = {}, lastBest = null }) {
  const { deltas = {}, best } = result;
  const now = players.map((p) => ({ id: p.id, score: p.score, was: p.score - (deltas[p.id] ?? 0) }));
  const by = (key) => [...now].sort((a, b) => b[key] - a[key]);
  const [first, second] = by('score');
  const was = by('was');
  const out = [];
  if (round > 1 && first.score > second.score && first.id === was.at(-1).id && was.at(-1).was < was.at(-2).was) out.push('comeback');
  if (now.some((p) => deltas[p.id] < 0)) out.push('minus');
  if (Object.values(cops).some((n) => n > 1)) out.push('cop-many');
  if (best && best.by === lastBest) out.push('same-hand');
  if (round > 1 && first.score - second.score >= Math.max(6, first.score * 0.35)) out.push('runaway');
  if (round > 2 && first.score - second.score <= 1) out.push('close');
  if (best?.r < 260) out.push('fastest');
  return out;
}
// One line, or null for a quiet break. players: only those in the ring. cops: how often
// each slapped one this round. lastBest: who had the quickest slap the round before.
export function breakMoment(b, { said = [], streak = 0 } = {}, rnd = Math.random) {
  if (!b.result || b.players.length < 2) return null;
  const { deltas = {}, best } = b.result;
  if (!best && !Object.values(deltas).some((d) => d > 0)) return 'nobody';
  if (streak >= FULL) return null;
  const special = specials(b).find((m) => !said.includes(m));
  if (special && rnd() < 0.55) return special;
  if (b.round === 1 && rnd() < 0.5) return 'first-break';
  if (!said.includes('tank-bonked') && rnd() < 0.5) return 'tank-bonked';
  if (best && rnd() < 0.25) return 'color';
  return hasCops(b.difficulty) && rnd() < 0.25 ? 'kevin' : 'between';
}
export const nextStreak = (streak, spoke) => (spoke ? streak + 1 : 0);

// ---------- the end ----------
// king: as he was when Manhole Mayhem ended, or null after sudden death.
export function endMoment({ winners = [], stats = {}, players = [], king = null, difficulty }, rnd = Math.random) {
  if (!winners.length) return null; // the host stopped the game
  if (winners.length > 1) return 'tie';
  const [w] = winners;
  const of = (id, key) => stats[id]?.[key] ?? 0;
  const others = players.filter((p) => p.id !== w);
  const mostOf = (key) => of(w, key) > 1 && others.every((p) => of(p.id, key) < of(w, key));
  const about = [];
  if (mostOf('cops')) about.push('winner-cops');
  if (hasCops(difficulty) && !of(w, 'cops') && others.some((p) => of(p.id, 'cops'))) about.push('winner-clean');
  if (mostOf('golden')) about.push('winner-golden');
  if (others.some((p) => p.score <= 0)) about.push('last-minus');
  if (king) about.push(king.health > 0 ? 'king-lives' : 'king-down');
  return about.length && rnd() < 0.55 ? about[Math.floor(rnd() * about.length)] : 'winner';
}

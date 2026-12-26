// Miles Overdue, the Speaking Clock and Lily host Mayday. Miles is the little rescue
// boat on the horizon, and the clock is on board. This decides what a moment is worth:
// pure functions, the names are the ones in scripts/dj_script.json.
//
// Mayday is all about hearing each other, so during a storm nobody says a word. They
// talk before the first one, in the calms and at the end. There are only two calms with
// something to look back on, so each gets a line.
const DRY = 5; // % of water, or less
const FULL = 75;
const RESCUED_DRY = 10;
const BARELY = 80;
const OFTEN_DOWN = 2; // times, the same sailor

// What the storm left behind, the best first. Each comes once a game.
// from: the water before the calm drained it. monsters: hit in the last storm.
// down: how often each sailor was knocked down, so far.
export function calmMoment({ round, from = 0, monsters = 0, down = {} }, said = [], rnd = Math.random) {
  if (round < 2) return null; // no storm yet: the intro was just now
  const about = [];
  if (from >= FULL) about.push('calm-full');
  if (monsters > 0) about.push('calm-monster');
  if (from <= DRY) about.push('calm-dry');
  if (Object.values(down).some((n) => n >= OFTEN_DOWN)) about.push('calm-knocked');
  const special = about.find((m) => !said.includes(m));
  if (special && rnd() < 0.6) return special;
  return round === 2 ? 'calm-one' : 'calm-last';
}

// The boat is there, or the ship isn't. Always a line, and maybe only some of them fit:
// { moment, only }, only as in sayHost.
export function finaleMoment({ outcome, round, storms, water = 0, difficulty }, rnd = Math.random) {
  if (outcome === 'sunk') {
    if (round === 1) return { moment: 'sunk-early', only: null };
    return { moment: 'sunk', only: round === storms ? null : [0, 2, 3] }; // "It was four minutes"
  }
  if (outcome !== 'rescued') return null;
  if (water >= BARELY) return { moment: 'rescued-barely', only: null };
  if (difficulty === 'hurricane' && rnd() < 0.7) return { moment: 'rescued-hurricane', only: null };
  if (water < RESCUED_DRY && rnd() < 0.75) return { moment: 'rescued-dry', only: water < 1 ? null : [0, 1] }; // "Not a drop"
  return { moment: 'rescued', only: null };
}

// Over the crew's stats. Now and then, after a rescue, Miles finally asks her.
export function endMoment({ outcome, pumped, down } = {}, rnd = Math.random) {
  if (!outcome) return null; // the host stopped the game
  if (outcome === 'rescued' && rnd() < 0.12) return { moment: 'dinner', only: null };
  const about = [];
  if (pumped?.ids.length === 1 && pumped.n >= 10) about.push(0);
  if (down?.ids.length === 1 && down.n >= OFTEN_DOWN) about.push(1);
  return about.length && rnd() < 0.6 ? { moment: 'crew', only: about } : null;
}

// Miles turns up where the ship went down, unless he hadn't left yet.
export const comesLate = ({ outcome, round }) => outcome === 'sunk' && round > 1;

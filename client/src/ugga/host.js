// Professor Nigel Fossil and Brenda, the T. rex, host Ugga Ugga. He films her from a bush
// and only hears roaring; she wants to give a bag back. It's his. This decides what a
// moment is worth: pure functions, the names are the ones in scripts/dj_script.json.
//
// Yelling is the whole game, so nobody says a word while the tribe runs. They talk before
// it, in the two rests with something to look back on, and at the end.
const MANY_WRONG = 4; // in one leg
const MANY_OVER = 2;
const RARE = 0.12;

// What happened in the last leg, the best first. Each comes once a game.
// seen: { freed, nose, meat, rolled, stamped }, how often in that leg. grabbed: everybody
// it ever got, once for each time. last: { wrong, over } of that leg.
// Whoever is in her mouth is in the way: then she only has lines with her mouth full.
export function restMoment({ round, mouth = 0, grabbed = [], seen = {}, last = null }, said = [], rnd = Math.random) {
  if (round < 2) return null; // the intro was just now
  const twice = new Set(grabbed).size < grabbed.length;
  const special = [
    [twice, 'twice', 1],
    [seen.freed, 'freed'],
    [seen.stamped, 'stamped'],
    [seen.nose, 'nose'],
    [seen.meat, 'meat'],
    [last?.over >= MANY_OVER, 'too-many', 0],
    [last?.wrong >= MANY_WRONG, 'wrong-words', 0],
    [!grabbed.length, 'nobody-yet'],
    [seen.rolled, 'rolled'],
  ].filter(([is, moment]) => is && !said.includes(moment));
  if (mouth) {
    const [, moment, only] = special.find(([, , nigels]) => nigels !== undefined) ?? [];
    if (moment && rnd() < 0.3) return { moment, only };
    return { moment: mouth > 1 && !said.includes('mouth-two') && rnd() < 0.5 ? 'mouth-two' : 'mouth', only: null };
  }
  if (special.length && rnd() < 0.65) return { moment: special[0][1], only: null };
  return { moment: round === 2 ? 'dusk' : 'night', only: null };
}

// The headcount, or nobody left to count. In the ones that end in "nigel" he's in there too.
export function homeMoment({ outcome, round, missing = 0, grabbed = [] }, rnd = Math.random) {
  if (outcome === 'extinct') return round === 1 ? 'extinct-early' : rnd() < 0.25 ? 'extinct-nigel' : 'extinct';
  if (outcome !== 'home') return null;
  if (missing) return rnd() < 0.25 ? 'missing-nigel' : missing === 1 && rnd() < 0.4 ? 'missing-one' : 'missing';
  return !grabbed.length && rnd() < 0.6 ? 'home-untouched' : 'home';
}

// Over the stars and the awards. With everybody home she sometimes finds out whose bag it
// is, and the time after that his phone rings. told: he has had it back.
export function endMoment({ outcome, missing = 0, stats = {}, told = false }, rnd = Math.random) {
  if (outcome === 'extinct') return { moment: 'museum', only: null };
  if (outcome !== 'home' || missing) return null; // her mouth is full
  if (rnd() < RARE) return { moment: told ? 'bag-phone' : 'bag', only: null };
  const all = Object.values(stats);
  const one = (key, least) => { const top = Math.max(0, ...all.map((s) => s[key] ?? 0)); return top >= least && all.filter((s) => s[key] === top).length === 1; };
  const about = [];
  if (one('calls', 5)) about.push(0);
  if (one('inside', 8_000)) about.push(1);
  if (one('tooMany', 2)) about.push(2);
  if (all.reduce((sum, s) => sum + (s.bonks ?? 0), 0) > 1) about.push(3);
  return about.length && rnd() < 0.7 ? { moment: 'tribe', only: about } : null;
}

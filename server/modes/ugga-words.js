// The cave words of Ugga Ugga. One line is one family: words that sound alike.
// By day and at dusk a game takes at most one word from a line, at night whole
// lines. Edit freely, with these rules (a test checks the first three):
// - No word twice, 9 letters at most, at least 2 words in a line.
// - At least 29 lines: ten players need that many words that sound nothing alike.
// - At least 15 lines of 3 or more, or the night runs out of fresh ones.
// - Two syllables at most. No real words, and nothing rude in any language we know.
export const FAMILIES = [
  ['GRONK', 'GLONK', 'BRONK', 'BONK'],
  ['FLEEP', 'GLEEP', 'SNEEP', 'ZEEP'],
  ['SLERP', 'BLERP', 'GLERP', 'NERP'],
  ['KWISK', 'FLISK', 'PLISK', 'GRISK'],
  ['SNARF', 'SMARF', 'GNARF'],
  ['ZUBBA', 'WUBBA', 'VUBBA'],
  ['SKOGGO', 'BLOGGO', 'ZOGGO'],
  ['SNOOF', 'GLOOF', 'VLOOF'],
  ['ZIBBIT', 'FLIBBIT', 'GRIBBIT'],
  ['BOYNG', 'SPROYNG', 'GLOYNG'],
  ['SKIPPO', 'FLIPPO', 'KLIPPO'],
  ['ZELCH', 'VELCH', 'KWELCH'],
  ['ZAGGLE', 'KWAGGLE', 'BLAGGLE'],
  ['GRUTCH', 'SKUTCH', 'FLUTCH'],
  ['ZOFFLE', 'KROFFLE', 'SNOFFLE'],
  ['GLOSH', 'FLOSH', 'TROSH'],
  ['KRAXO', 'ZAXO', 'FLAXO'],
  ['WUMPUS', 'GLUMPUS', 'ZUMPUS'],
  ['KRENGO', 'FLENGO', 'ZENGO'],
  ['SNURGLE', 'FLURGLE', 'ZURGLE'],
  ['VIZZLE', 'ZIZZLE', 'BRIZZLE'],
  ['ZEEKO', 'PLEEKO'],
  ['BAHOO', 'GAHOO'],
  ['KROWZA', 'ZOWZA'],
  ['ZAYBO', 'KLAYBO'],
  ['GLIMP', 'FRIMP'],
  ['ZOLLOP', 'GLOLLOP'],
  ['ZAVVA', 'FRAVVA'],
  ['ZUFFO', 'SKUFFO'],
  ['KLYMO', 'BRYMO'],
  ['KRANZO', 'BLANZO'],
];

// n words for one leg. alike: whole families, so they're easy to mix up.
// before: the words of every leg so far, last one last. Nothing from the leg just
// played comes back, and older words only once the fresh ones run out.
export function drawWords(rng, n, { alike = false, before = [] } = {}) {
  const last = new Set(before.at(-1) ?? []);
  const old = new Set(before.flat());
  const used = (family) => family.filter((w) => old.has(w)).length;
  const lines = rng.shuffle(FAMILIES)
    .map((family) => ({ words: rng.shuffle(family.filter((w) => !last.has(w))), used: used(family), size: family.length }))
    .filter((f) => f.words.length);
  if (!alike) return lines.map((f) => f.words.find((w) => !old.has(w)) ?? f.words[0]).slice(0, n);
  // Big fresh families first. The last one may be cut short.
  lines.sort((a, b) => a.used - b.used || b.size - a.size);
  return lines.filter((f) => f.words.length > 1).flatMap((f) => f.words).slice(0, n);
}

// The front of a word that its family doesn't share: 2 for GRONK, because GLONK, BRONK
// and BONK all end in ONK too. At night the phones make those letters stand out.
export function oddPart(word) {
  const family = FAMILIES.find((f) => f.includes(word));
  let same = 0;
  while (same < Math.min(...family.map((w) => w.length)) && family.every((w) => w.at(-1 - same) === word.at(-1 - same))) same += 1;
  return word.length - same;
}

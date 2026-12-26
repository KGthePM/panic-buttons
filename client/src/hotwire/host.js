// The two Leftys host Hot Wire, with Roxy Fuse. This decides what a moment is
// worth: pure functions, the names are the ones in scripts/dj_script.json.
//
// The fuse is a secret. Whether and when somebody talks while the wire is live is
// settled when the round begins, from the round and from what was said before.
// Never from wire.stage or anything else about the fuse, or silence is a warning.
//
// And people should want the next line: one reaction a round at most, and after
// one or two rounds with talking (`streak`) comes a round with none.
const FULL = 2;
const REST = 0.35; // sometimes one round with talking is enough
const TALK = 0.6; // of the rounds that may have talking while the wire is live
// ms into the round. Late, so the boom often cuts them off, and sometimes comes
// before they open their mouth.
const FROM = 12_500;
const SPREAD = 15_500;
// Every round's fuse is a bit shorter than the last: shrink() in server/modes/hot-wire.js.
const shrink = (round) => Math.max(0.6, 1 - 0.05 * (round - 1));
// Longer patterns come with a longer fuse, for everybody to know: the same levels
// as roundLevel and FUSE_MS in server/modes/hot-wire.js.
const STRETCH = [1, 1.2, 1.35];
const LEVEL = { easy: -9, normal: 0, hard: 1, extra: 2 };
const stretch = (difficulty, round) => STRETCH[Math.max(0, Math.min(2, (LEVEL[difficulty] ?? 0) + (round >= 3) + (round >= 5)))];

export const nextStreak = ({ streak, spoke }, rnd = Math.random) => (!spoke ? 0 : rnd() < REST ? FULL : streak + 1);

export function liveTalk({ round, difficulty = 'normal', streak = 0, talked = false }, rnd = Math.random) {
  if (round < 2 || streak >= FULL || rnd() >= TALK) return null;
  const at = (FROM + rnd() * SPREAD) * stretch(difficulty, round) * shrink(round);
  if (!talked) return { moment: 'speech', at }; // the first one sets up the joke
  const r = rnd();
  return { moment: r < 0.5 ? 'speech' : r < 0.85 ? 'bicker' : 'live', at };
}
export const worthStatic = ({ streak = 0, spoke = false, planned = false }, rnd = Math.random) => streak < FULL && !spoke && !planned && rnd() < 0.15;

// What was special about this boom, the best first. Each comes once a game.
// passes: every { from, to } of the round, or null if this TV missed the start.
// left: how many are still in. before: who blew up last round.
export function specials({ round, boom, left, maxLives, clutch = [], jammed = [], passes = null, before = null }) {
  const out = [];
  const wereIn = left + (boom.out ? 1 : 0);
  if (boom.out && left === 2) out.push('two-left');
  if (round === 1) out.push('first-boom');
  if (clutch.length) out.push('clutch');
  if (boom.out) out.push('first-spark');
  if (passes) {
    const [a, b] = passes.slice(-2);
    if (wereIn > 2 && b && a.from === boom.id && b.to === boom.id && a.to === b.from) out.push('boomerang');
    if (!passes.length) out.push('never-moved');
    if (passes.length >= 10 && new Set(passes.flatMap((p) => [p.from, p.to])).size >= wereIn) out.push('marathon');
  }
  if (jammed.includes(boom.id)) out.push('haunted');
  if (before === boom.id) out.push('same-victim');
  if (boom.livesLeft === 1 && maxLives > 1) out.push('last-life');
  return out;
}

// One reaction to a boom: { when: 'BOOM' | 'BREAK', moment }, or null.
// cut: the boom interrupted somebody. ownTeam: a teammate had passed it to them. spoke: somebody talked this round.
export function afterBoom({ cut = false, spoke = false, streak = 0, said = [], ownTeam = false, ...what }, rnd = Math.random) {
  if (what.left <= 1) return null; // the winner's line is next
  const about = specials(what).filter((m) => !said.includes(m));
  if (about[0] === 'two-left') return { when: 'BREAK', moment: 'two-left' };
  if (cut) return { when: 'BREAK', moment: 'interrupted' };
  if (ownTeam && !said.includes('own-team')) return { when: 'BREAK', moment: 'own-team' };
  if (streak >= FULL) return null;
  if (about.length) return { when: 'BREAK', moment: about[0] };
  if (spoke) return null;
  const r = rnd();
  if (r < 0.35) return { when: 'BOOM', moment: what.boom.out ? 'out' : rnd() < 0.5 ? 'color' : 'boom' };
  return r < 0.65 ? { when: 'BREAK', moment: 'between' } : null;
}

// Whoever was cut off is the one who complains: which of the "interrupted" lines
// fit. The rest of them are about The Other Lefty.
const CUT_OFF = { Lefty: [4, 5, 9], 'Roxy Fuse': [4, 9] };
export const complaint = (who) => CUT_OFF[who] ?? [0, 1, 2, 3, 4, 6, 7, 8, 9];

export function endMoment({ winner, booms = [] } = {}, { lives = {}, maxLives = 0 } = {}) {
  if (!winner) return null; // the host stopped the game
  if (!booms.some((b) => b.id === winner)) return 'winner-clean';
  return lives[winner] === 1 && maxLives > 1 ? 'winner-last-life' : 'winner';
}

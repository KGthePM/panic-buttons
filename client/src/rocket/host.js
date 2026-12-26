// Sunny Burns, Miles Overdue and Sebastian Smooth host Last Rocket Out. This decides
// what a moment is worth: pure functions, the names are the ones in scripts/dj_script.json.
//
// The calm is a secret and the sudden quiet is the signal, so nobody talks during a
// jump, with one exception: a word right after Gary (the volcano) burps, inside the
// burp's own quiet. It says nothing people can't see, and it's over before the next calm.
//
// People should want the next line: after two splashes with talking comes a quiet one,
// and what only happens now and then goes before the ordinary.
const FULL = 2;

// After the burp. Whoever falls for it has tapped by then.
export const BURP_AT = 550;
export const burpMoment = (burp, rnd = Math.random) => (rnd() < 0.6 ? (burp.sent ? 'burp-sent' : 'burp') : null);

// What was special about this jump, the best first. Each comes once a game.
function specials({ result: r, alive, jumps, slipped = [], bounced = [], last }) {
  const fell = (list) => r.fallen.some((id) => list.includes(id));
  const out = [];
  if (jumps === 1 && r.fallen.length === 1 && last?.first === r.fallen[0]) out.push('same-first');
  if (fell(r.fooled ?? [])) out.push('burped-in');
  else if (fell(slipped)) out.push('slipped-in');
  if (r.fallen.length > 1) out.push('splash-many');
  if (jumps > 1 && alive.length > 3) out.push('first-spectator'); // still time to poke Gary
  if (r.landed.some((id) => slipped.includes(id))) out.push('slipped-safe');
  if (r.closest?.ms <= 60) out.push('photo-finish');
  if (fell(bounced)) out.push('bounced');
  if (r.fastest.ms < 320) out.push('fastest');
  if (r.fastest.ms > 900) out.push('slowpokes');
  return out;
}

// One reaction to a splash, or null for a quiet one. bounced: who bounced off a rock.
// last: { winner, first } of the run before, first: who fell in first. streak:
// splashes in a row with talking.
export function splashMoment(jump, { streak = 0, said = [] } = {}, rnd = Math.random) {
  const { result: r, alive } = jump;
  if (!r?.fallen.length) return null; // or somebody left
  if (alive.length === 2 && (!said.includes('two-left') || rnd() < 0.5)) return 'two-left';
  if (!said.includes('first-splash') && jump.round === 1 && jump.jumps === 1) return 'first-splash';
  if (streak >= FULL) return null;
  const special = specials(jump).find((m) => !said.includes(m));
  if (special && rnd() < 0.6) return special;
  if (r.fallen.length > 1 || rnd() >= 0.45) return null;
  return rnd() < 0.5 ? 'color' : 'splash';
}
export const nextStreak = (streak, spoke) => (spoke ? streak + 1 : 0);

// On the shore, before a run.
export function shoreMoment({ round, runs }, rnd = Math.random) {
  if (round < 2) return null;
  if (round === runs) return rnd() < 0.5 ? 'last-run' : 'between';
  return rnd() < 0.55 ? 'between' : null;
}

// The rocket is away.
export function launchMoment({ order, result, slipped = [], last = null }, { said = [] } = {}, rnd = Math.random) {
  const winners = (order ?? []).filter((o) => o.place === 1).map((o) => o.id);
  if (!winners.length) return null;
  if (winners.length > 1) return result ? null : 'launch-shared'; // with a result it's a team that made it, and they did jump
  const [w] = winners;
  const about = [];
  if (result && !result.final) about.push('launch-free');
  if (result?.final && result.fallen.some((id) => slipped.includes(id))) about.push('launch-gift');
  if (last?.winner === w) about.push('launch-again');
  if (last?.first === w) about.push('launch-comeback');
  return about.find((m) => !said.includes(m)) ?? (rnd() < 0.75 ? 'launch' : null);
}

export function endMoment({ winners = [], stats = {} } = {}, { runs = 1, runsWon = {} } = {}, rnd = Math.random) {
  if (!winners.length) return null; // the host stopped the game
  if (winners.length > 1) return 'tie';
  const won = runsWon[winners[0]] ?? 0;
  if (!won) return 'winner-no-rocket';
  if (runs > 1 && won === runs) return 'winner-all';
  return Object.values(stats).some((s) => s.burped > 1) && rnd() < 0.5 ? 'winner-burper' : 'winner';
}

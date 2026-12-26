// Tank, Ruby Nightcap and Dante Sparks host High Moon. This decides what a moment
// is worth: pure functions, the names are the ones in scripts/dj_script.json.
//
// The bell is a secret, and nobody talks during a stare down, with one exception:
// they ARE the fake out (the server decides when, kind 'host'). When it's Dante,
// the sheriff zaps him too, and he spends the rest of the bounty in a jar.
//
// People should want the next line: after two draws with talking comes a quiet one,
// and what only happens now and then goes before the ordinary.
const FULL = 2;
const DANTE = 'Dante Sparks';
const JARRED = 'Dante Sparks, in a jar';

// Dante can't be in two places: his jar lines only while he's in there.
export const fitsDante = (inJar) => (clip) => clip.turns.every((t) => t.who !== (inJar ? DANTE : JARRED));

// Whoever did it says sorry: which of the "fell-for-it" lines fit. After Ruby's
// last orders nobody is sorry.
const SORRY = { Tank: [0, 1, 2, 3, 4], [DANTE]: [3] };

// What was special about this draw, the best first. Each comes once a game.
function specials({ steps, sheriff, fastest, gone }, payback) {
  const has = (what) => steps.some((s) => s.what === what);
  const shots = steps.filter((s) => s.target !== 'shield');
  const at = {};
  for (const s of shots) at[s.target] = (at[s.target] ?? 0) + 1;
  const out = [];
  if (sheriff.length > 1) out.push('early-many');
  if (steps.filter((s) => s.what === 'zap').length > 2) out.push('zap-many');
  if (Object.values(at).some((n) => n > 2)) out.push('ganged-up');
  if (payback) out.push('payback');
  if (fastest?.ms < 320) out.push('fastest');
  if (fastest?.ms > 900) out.push('slowpokes');
  if (steps.some((s) => s.what === 'shield' && !at[s.id])) out.push('wasted-shield');
  if (has('blocked')) out.push('blocked');
  if (has('gone')) out.push('already-gone');
  if (has('slow')) out.push('too-slow');
  if (!gone.length) out.push('nobody');
  return out;
}

// One reaction to a draw: { moment, only }, or null for a quiet one.
// next: 'draw', 'duel' or 'ride'. faker: who was the fake out. dante: he was zapped
// in this draw. ownTeam: somebody zapped a teammate. streak: draws in a row with talking.
export function afterDraw({ result: r, next, payback = false, faker = null, dante = false, ownTeam = false, streak = 0, said = [] }, rnd = Math.random) {
  if (!r || next === 'ride') return null; // the cow is next, and that has its own line
  if (r.back.length) return { moment: 'early-all' };
  if (r.fooled === 'host' && SORRY[faker]) return { moment: 'fell-for-it', only: SORRY[faker] };
  if (dante) return { moment: 'dante-jarred' };
  if (ownTeam && (!said.includes('own-team') || rnd() < 0.3)) return { moment: 'own-team' };
  if (r.sundown) return { moment: 'sundown' };
  if (r.steps.some((s) => s.what === 'miss')) return { moment: 'duel-tie' };
  if (next === 'duel' && !r.duel && (!said.includes('duel') || rnd() < 0.5)) return { moment: 'duel' };
  if (streak >= FULL) return null;
  if (r.fooled === 'rattle' && rnd() < 0.7) return { moment: 'rattle' };
  const special = specials(r, payback).find((m) => !said.includes(m));
  if (special && rnd() < 0.6) return { moment: special };
  if (r.sheriff.length) return rnd() < 0.6 ? { moment: 'early' } : null;
  if (!r.gone.length || rnd() >= 0.4) return null;
  return { moment: r.gone.length === 1 && rnd() < 0.5 ? 'color' : 'zap' };
}
export const nextStreak = (streak, spoke) => (spoke ? streak + 1 : 0);

export const worthBetween = (round, rnd = Math.random) => round > 1 && rnd() < 0.55;

// Off on the cow. last: { winner, first } of the bounty before, first: jarred first.
export function rideMoment({ order, out = [], result, last = null, said = [] }, rnd = Math.random) {
  const winners = (order ?? []).filter((o) => o.place === 1).map((o) => o.id);
  if (!winners.length) return null;
  if (winners.length > 1) return 'ride-shared';
  const [w] = winners;
  const about = [];
  if (result?.duel && result.sheriff.length) about.push('ride-gift');
  if (last?.winner === w) about.push('ride-again');
  if (last?.first === w) about.push('ride-comeback');
  if (!out.some((o) => o.by === w)) about.push('ride-no-zaps');
  return about.find((m) => !said.includes(m)) ?? (rnd() < 0.7 ? 'ride' : null);
}

export function endMoment({ winners = [], grudge = null } = {}, { bounties = 0, bountiesWon = {} } = {}, rnd = Math.random) {
  if (!winners.length) return null; // the host stopped the game
  if (winners.length > 1) return 'tie';
  const won = bountiesWon[winners[0]] ?? 0;
  if (!won) return 'winner-no-cow';
  if (bounties > 1 && won === bounties) return 'winner-all';
  return grudge && rnd() < 0.5 ? 'winner-grudge' : 'winner';
}

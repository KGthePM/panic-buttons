// Team Panic: what the teams are called and look like, on the TV and the phones.
// Who is on which team comes from the server (server/engine/teams.js).
//
// Everybody keeps their own color. A team is a cape and a badge on top of that, and
// the badge has its own shape and picture, so nobody needs to see the color.
import { listNames } from '../words.js';

const INK = '#161310';
const WHITE = '#FFFDF5';
const circle = <circle r="19" />;
// Paths, not rects: the games style the rects in their name tags.
const block = <path d="M-10 -18 H10 Q18 -18 18 -10 V10 Q18 18 10 18 H-10 Q-18 18 -18 10 V-10 Q-18 -18 -10 -18 Z" />;
const LOOKS = {
  mixed: [
    { name: 'Team Scream', color: '#C9187E', shape: circle, icon: <><circle cx="-6.5" cy="-7" r="3.2" /><circle cx="6.5" cy="-7" r="3.2" /><ellipse cy="6.5" rx="6.5" ry="8" /></> },
    { name: 'Team Sweat', color: '#1D5BFF', shape: block, icon: <path d="M0 -14 Q11 0 10 5 A10 10 0 0 1 -10 5 Q-11 0 0 -14 Z" /> },
  ],
  bots: [
    { name: 'Team Human', color: '#C9187E', shape: circle, icon: <path d="M0 13 Q-14 2 -12 -5 Q-9 -12 0 -5 Q9 -12 12 -5 Q14 2 0 13 Z" /> },
    { name: 'Team Bot', color: '#1D5BFF', shape: block, icon: <><path d="M-2 -10 V-14 H2 V-10 H12 V11 H-12 V-10 Z" /><g fill="#1D5BFF"><circle cx="-5" cy="-2" r="3" /><circle cx="5" cy="-2" r="3" /><path d="M-6 4 H6 V7 H-6 Z" /></g></> },
  ],
};

const on = (st) => !!st?.teams && !st.teams.off;
export const looksOf = (st) => LOOKS[st.teams.how === 'bots' ? 'bots' : 'mixed'];
// Null without teams, and during a truce.
export const teamOf = (st, id) => (on(st) ? st.teams.of[id] ?? null : null);
export const lookOf = (st, id) => { const n = teamOf(st, id); return n === null ? null : looksOf(st)[n]; };
export const isMate = (st, a, b) => a !== b && teamOf(st, a) !== null && teamOf(st, a) === teamOf(st, b);
export const playersOf = (st, team) => st.players.filter((p) => st.teams.of[p.id] === team);
// The team's name, if several people won something and they're all on one team.
export function sharedTeam(st, ids) {
  return ids.length > 1 && teamOf(st, ids[0]) !== null && ids.every((id) => teamOf(st, id) === teamOf(st, ids[0])) ? lookOf(st, ids[0]).name : null;
}
// Teammates last: where you pick somebody to hurt, they shouldn't be the first you see.
export const foesFirst = (st, me, ids) => [...ids.filter((id) => !isMate(st, me, id)), ...ids.filter((id) => isMate(st, me, id))];

// Inside a drawing. r: half its size.
export const TeamMark = ({ look, x = 0, y = 0, r = 20 }) => look && (
  <g transform={`translate(${x} ${y}) scale(${r / 22})`}>
    <g fill={look.color} stroke={INK} strokeWidth="9">{look.shape}</g>
    <g fill={look.color} stroke={WHITE} strokeWidth="3.5">{look.shape}</g>
    <g fill={WHITE} stroke="none">{look.icon}</g>
  </g>
);
export const Badge = ({ look, className = '' }) => look && <svg className={`tm-badge ${className}`} viewBox="-24 -24 48 48" role="img" aria-label={look.name}><TeamMark look={look} /></svg>;
// Next to somebody's name. Nothing at all without teams.
export const TeamBadge = ({ st, id, className }) => <Badge look={lookOf(st, id)} className={className} />;

// ---------- the score ----------
export const num = (n) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
const WORDS = { points: ['point', 'points'], lives: ['life left', 'lives left'] };
export const scoreWord = (st, n) => `${WORDS[st.teams.counts][n === 1 ? 0 : 1]}${st.teams.score === 'average' ? ' each' : ''}`;
// Is there a result to show? Not when the host stopped before anybody scored.
export const isDecided = (st) => on(st) && !!st.teams.scores && st.teams.scores.some((n) => n !== 0);

// The end of a game, for the TV or for one player. Null: nothing about teams to say.
export function endTitle(st, me = null) {
  if (!isDecided(st)) return null;
  const { won } = st.teams;
  if (won === null) return 'Both teams are level!';
  const mine = me === null ? null : teamOf(st, me);
  if (mine === null) return `${looksOf(st)[won].name} wins!`;
  return mine === won ? 'Your team wins!' : `${looksOf(st)[won].name} wins`;
}
export const teamWon = (st, me) => isDecided(st) && st.teams.won !== null && teamOf(st, me) === st.teams.won;

// In the top bar, during a game.
export function TeamScore({ st }) {
  if (!on(st) || !st.teams.scores) return null;
  const looks = looksOf(st);
  return (
    <span className="tm-score" aria-label={looks.map((l, i) => `${l.name} ${st.teams.scores[i]}`).join(', ')}>
      {looks.map((look, i) => <span key={look.name} style={{ '--tc': look.color }}><Badge look={look} /><b>{num(st.teams.scores[i])}</b></span>)}
      {st.teams.counts === 'lives' && <small>lives</small>}
    </span>
  );
}
export const matesLine = (st, me) => {
  const mates = playersOf(st, teamOf(st, me)).filter((p) => p.id !== me).map((p) => p.name);
  return mates.length ? `with ${listNames(mates)}` : 'all by yourself';
};

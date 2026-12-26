// Lily and Ruby host Total Panic and Team Panic, each with her own team, and Tank is the
// referee. This decides what a moment is worth: pure functions, the names are the ones in
// scripts/dj_script.json. useShowHost.js talks.
//
// What only happens now and then goes before the ordinary, and after two standings with
// talking come quiet ones. While they faint nobody says a word.
const SECOND = 1000;
const FULL = 2;

// ---------- while people set it up ----------
const IDLE = 50 * SECOND; // the DJs own the rest of the waiting
const SETTLE = 1200; // the host may still be tapping around
const FRESH = 15 * SECOND; // old news is no news
const MOST = 3; // lines per visit to a screen
const REDRAWS = 3;

// said: moments that had their line. of: who was on which team when we last looked.
export const newTalk = () => ({ said: [], lines: 0, news: null, spokeAt: -Infinity, how: null, of: null, redraws: 0 });

const teamsTopic = (teams) => (teams.how === 'bots' ? 'humans-bots' : teams.turn !== null ? 'captains' : 'making');
const setupTopic = (st, said) => (st.teams && !said.includes('total') ? 'total' : 'setup');
const topic = (st, said) => (st.phase === 'TEAMS' ? teamsTopic(st.teams) : setupTopic(st, said));

// Something changed on the screen where teams are made.
export function noticeTeams(talk, teams, now) {
  const tell = (moment) => { if (!talk.said.includes(moment)) talk.news = { moment, at: now + SETTLE }; };
  if (talk.of && talk.how !== teams.how) {
    talk.redraws = 0;
    talk.news = null; // whatever it was, it's about the old way
    tell(teamsTopic(teams));
  } else if (talk.of && teams.how === 'random') {
    // The host moving somebody changes one. A new draw changes more.
    const moved = Object.keys(teams.of).filter((id) => id in talk.of && talk.of[id] !== teams.of[id]).length;
    if (moved > 1) talk.redraws += 1;
    if (moved > 1 && talk.redraws >= REDRAWS) tell('reshuffled');
  }
  Object.assign(talk, { how: teams.how, of: teams.of });
}
// The moment to talk about now, or null.
export function whatNow(talk, st, now) {
  if (talk.news && now > talk.news.at + FRESH) talk.news = null;
  if (talk.lines >= MOST && talk.news?.moment !== 'reshuffled') return null;
  if (talk.news) return now >= talk.news.at && now - talk.spokeAt >= 3 * SECOND ? talk.news.moment : null;
  return now - talk.spokeAt >= IDLE ? topic(st, talk.said) : null;
}
export function said(talk, moment, endsAt) {
  talk.said.push(moment);
  talk.lines += 1;
  talk.news = null;
  talk.spokeAt = endsAt;
}

// Lines about teams are in "teams", the rest in "total".
export const gameOf = (phase, moment) => (phase === 'TEAMS' || moment === 'total' ? 'teams' : 'total');

// ---------- between two games ----------
const FAR = 8; // points ahead: a first place and then some
const NEAR = 1;

// What was special, the best first. Each comes once a tournament.
function specials({ at, table, teams }) {
  if (at < 2) return []; // after one game everybody is new
  const rows = [...(teams ?? table)].sort((a, b) => b.points - a.points);
  if (rows.length < 2) return [];
  const [first, second] = rows;
  const before = rows.map((r) => r.before);
  const least = Math.min(...before);
  const most = Math.max(...before);
  const out = [];
  if (!teams) {
    const won = rows.filter((r) => r.place === 1);
    if (won.length === 1 && won[0].before === least && least < most) out.push('last-won');
  }
  if (first.rank === 1 && second.rank > 1 && first.before < most) out.push('new-leader');
  if (!teams && first.points - second.points >= FAR) out.push('runaway');
  if (first.points - second.points <= NEAR) out.push('close');
  return out;
}

// One line over the standings, or null for quiet ones. told: they already talked about
// the last game, over which team won it.
export function standingsMoment(tour, { said: before = [], streak = 0, told = false } = {}, rnd = Math.random) {
  if (tour.last) return 'final';
  const { done } = tour;
  if (!done || done.early) return null;
  // Lily's line about losing is about a boat. The other two have none yet.
  if (done.crew) return tour.table.some((r) => r.gained > 0) ? 'rescued' : ['ugga-ugga', 'ufo'].includes(done.mode) ? null : 'sunk';
  if (told || streak >= FULL) return null;
  const special = specials(tour).find((m) => !before.includes(m));
  if (special) return special;
  return rnd() < 0.65 ? 'standings' : null;
}
export const nextStreak = (streak, spoke) => (spoke ? streak + 1 : 0);

// ---------- a team won a game ----------
const COACH = { mixed: ['scream', 'sweat'], bots: ['human', 'bot'] };
const side = (how, team) => COACH[how === 'bots' ? 'bots' : 'mixed'][team];

// tour: null for a single game. In the last game of a tournament the big moment is next.
export function teamMoment({ how, won, scores }, tour = null, rnd = Math.random) {
  if (!scores || scores.every((n) => n === 0) || tour?.last) return null;
  if (tour && rnd() >= 0.6) return null; // the standings get to talk
  if (won === null) return 'level';
  const high = scores[won];
  const low = scores[1 - won];
  if (high > 0 && low <= high * 0.4 && rnd() < 0.5) return 'thrashing';
  if (high > 0 && high - low <= high * 0.08 && rnd() < 0.7) return 'close';
  return `${side(how, won)}-wins`;
}

// ---------- the winner ----------
// The line before they faint. The phones faint along with the TV, so they have to know
// how long it takes: the points decide which one it is.
export const FAINT_LINE_AT = 500;
export const FAINT_LINES = [4200, 5100, 6100]; // ms, as recorded: "before-faint"
export function faintLine(table) {
  const sum = table.reduce((all, r) => all + r.points, 0);
  // The first one says "one of you", and with teams it's more than one.
  return table.some((r) => (r.team ?? null) !== null) ? 1 + (sum % 2) : sum % 3;
}

// { game, moment, only }: only is which of its lines. The hats are in the order of
// PLAYER_COLORS, like the characters (figures.jsx).
export function winnerLine({ table, teams }, how, rnd = Math.random) {
  if (teams) {
    const best = teams.map((t, i) => (t.rank === 1 ? i : -1)).filter((i) => i >= 0);
    if (best.length !== 1) return { game: 'total', moment: 'shared', only: null };
    return { game: 'teams', moment: `proof-${side(how, best[0])}`, only: null };
  }
  const won = table.filter((r) => r.proof);
  if (!won.length) return null;
  if (won.length > 1) return { game: 'total', moment: 'shared', only: null };
  const next = Math.max(-Infinity, ...table.filter((r) => !r.proof).map((r) => r.points));
  if (won[0].points - next <= NEAR && rnd() < 0.5) return { game: 'total', moment: 'whisker', only: null };
  return { game: 'total', moment: 'hat', only: [won[0].color % 10] };
}
// Tank finds out who Ruby bets on. For those who played them all.
export const slipFalls = (tour, rnd = Math.random) => tour.length === 'full' && tour.count > 3 && rnd() < 0.75;

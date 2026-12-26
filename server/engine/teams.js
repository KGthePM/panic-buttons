// Team Panic: two teams, for one game or for a whole Total Panic. The room says
// when (Room.js); this knows who is on which team, and which team is ahead.
//
// room.teams is null when everybody plays for themselves. Teams are 0 and 1; what
// they're called and look like is up to the screens (client/src/teams/).
//
// Everybody still scores for themselves, and a team's score is the average or the
// sum of its players. A game can say two things in its mode:
//   crew             everybody is in it together: a truce, no teams in that game
//   teamCounts(room, id)   what a player adds to the team score, instead of points
// In the games themselves: room.teamOf(id), room.oneTeam(ids) and room.foes(id, ids).
export const HOWS = ['random', 'bots', 'captains'];
export const SCORES = ['average', 'sum'];
export const BONUS = 5; // Total Panic: for everybody on the team that wins a game

const other = (team) => 1 - team;
const isIn = (room, id) => room.players.has(id) && !room.players.get(id).kicked;
export const membersOf = (room, team) => room.seats().filter((p) => room.teams.of.get(p.id) === team);
const unpicked = (room) => room.seats().filter((p) => !room.teams.of.has(p.id));
const people = (room) => room.seats().filter((p) => !p.bot);

export function newTeams(room, { how, score = 'average' } = {}) {
  room.teams = { how: how ?? (room.seats().some((p) => p.bot) ? 'bots' : 'random'), score, of: new Map(), captains: [null, null], turn: null, gone: [] };
  split(room);
}

// ---------- who is on which team ----------
export function split(room) {
  const t = room.teams;
  Object.assign(t, { of: new Map(), captains: [null, null], turn: null });
  if (t.how === 'bots') for (const p of room.seats()) t.of.set(p.id, p.bot ? 1 : 0);
  if (t.how === 'random') {
    // People first and then the bots, so both are spread evenly.
    const seats = [...room.rng.shuffle(people(room)), ...room.rng.shuffle(room.seats().filter((p) => p.bot))];
    const first = room.rng.int(0, 1);
    seats.forEach((p, i) => t.of.set(p.id, (i + first) % 2));
  }
  if (t.how === 'captains') {
    const here = people(room).filter((p) => p.connected);
    t.captains = [...room.rng.shuffle(here.map((p) => p.id)).slice(0, 2), null, null].slice(0, 2);
    t.captains.forEach((id, team) => id && t.of.set(id, team));
    t.turn = room.rng.int(0, 1);
    keepPicking(room);
  }
}
// The captains are at it until nobody is left. The last one has nothing to pick from.
function keepPicking(room) {
  const t = room.teams;
  if (t.turn === null) return;
  if (t.captains.some((id) => !id)) return; // see whyNotTeams
  const left = unpicked(room);
  if (left.length === 1) t.of.set(left[0].id, t.turn);
  if (left.length <= 1) t.turn = null;
}
function take(room, id) {
  const t = room.teams;
  t.of.set(id, t.turn);
  t.turn = other(t.turn);
  keepPicking(room);
}
// A captain takes somebody. Taps that cross on the way are normal: no error.
export function captainPicks(room, captain, id) {
  const t = room.teams;
  if (t?.turn == null || t.captains[t.turn] !== captain || !isIn(room, id) || t.of.has(id)) return false;
  take(room, id);
  return true;
}
// The host puts somebody on the other team. While the captains pick, tapping
// somebody who is still waiting picks them for whoever's turn it is.
export function move(room, id) {
  const t = room.teams;
  if (!t || !isIn(room, id)) return false;
  if (!t.of.has(id)) {
    if (t.turn === null || t.captains.some((c) => !c)) return false;
    take(room, id);
    return true;
  }
  if (t.turn !== null && t.captains.includes(id)) return false; // they're busy picking
  t.of.set(id, other(t.of.get(id)));
  return true;
}

// Somebody sat down. Back after losing their seat: their old team again. New: the
// smaller one, or with their own kind in Humans vs Bots.
export function joinTeam(room, p, oldToken) {
  const t = room.teams;
  const back = p.bot ? null : t.gone.find((g) => (oldToken && g.token === oldToken) || g.name.toLowerCase() === p.name.toLowerCase());
  t.gone = t.gone.filter((g) => g !== back);
  if (t.turn !== null) { // the captains will get to them, or this is the captain they lacked
    const empty = t.captains.findIndex((c) => !c);
    if (empty >= 0 && !p.bot) { t.captains[empty] = p.id; t.of.set(p.id, empty); }
    return;
  }
  const [a, b] = [0, 1].map((n) => membersOf(room, n).length);
  t.of.set(p.id, back ? back.team : t.how === 'bots' ? (p.bot ? 1 : 0) : a === b ? room.rng.int(0, 1) : a < b ? 0 : 1);
}
export function leaveTeam(room, p) {
  const t = room.teams;
  const team = t.of.get(p.id);
  if (team !== undefined && !p.bot) t.gone.push({ token: p.token, name: p.name, team });
  t.of.delete(p.id);
  const was = t.captains.indexOf(p.id);
  if (was >= 0) {
    // Mid-pick somebody else takes over: from their own team, or else still waiting.
    const next = t.turn === null ? null : [...membersOf(room, was), ...unpicked(room)].find((q) => !q.bot && q.id !== p.id && !t.captains.includes(q.id));
    t.captains[was] = next?.id ?? null;
    if (next) t.of.set(next.id, was);
  }
  keepPicking(room);
}

// ---------- can it start? ----------
export function whyNotTeams(room) {
  const t = room.teams;
  if (!t) return null;
  if (t.turn !== null) return t.captains.some((id) => !id) ? 'Captains needs 2 people with a phone.' : 'The captains are still picking.';
  const here = [0, 1].map((n) => membersOf(room, n).filter((p) => p.connected).length);
  if (here[0] && here[1]) return null;
  return t.how === 'bots' && !here[1] ? 'Add a bot for the other team.' : 'Both teams need somebody.';
}

// ---------- the score ----------
// One decimal, so what's on screen is what counts.
const round = (n) => Math.round(n * 10) / 10;
export function scoreOf(room, values) {
  const all = values.reduce((sum, n) => sum + n, 0);
  return room.teams.score === 'sum' ? round(all) : round(all / Math.max(1, values.length));
}
export function gameScores(room) {
  const counts = room.mode.teamCounts ?? ((_, id) => room.players.get(id).score);
  return [0, 1].map((team) => scoreOf(room, membersOf(room, team).filter((p) => !p.pending).map((p) => counts(room, p.id))));
}
// The team that won the game that just ended, or null when they're level.
export function wonBy(room) {
  const [a, b] = gameScores(room);
  return a === b ? null : a > b ? 0 : 1;
}

// What everyone may see. off: a truce, for as long as this game is up.
export function teamsView(room) {
  const t = room.teams;
  if (!t) return null;
  const off = !!room.mode?.crew;
  const playing = !off && (room.inGame() || room.phase === 'GAME_END') && !!room.mode;
  return {
    how: t.how, score: t.score, off,
    of: Object.fromEntries(room.seats().filter((p) => t.of.has(p.id)).map((p) => [p.id, t.of.get(p.id)])),
    captains: t.how === 'captains' ? [...t.captains] : [], turn: t.turn,
    blocked: whyNotTeams(room),
    out: Object.values(room.modes).filter((m) => whyNoTeams(room, m)).map((m) => m.id),
    scores: playing ? gameScores(room) : null,
    counts: playing ? room.mode.teamCountsWhat ?? 'points' : null,
    won: playing && room.phase === 'GAME_END' ? wonBy(room) : null,
  };
}
// A game that makes no sense with these teams. Two teams of people can call a truce
// for it, but Humans vs Bots has nobody to call one with.
export const whyNoTeams = (room, mode) => (room.teams?.how === 'bots' && mode.crew ? 'Not with Humans vs Bots' : null);

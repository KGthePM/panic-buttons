// Total Panic, the tournament: several games, one winner, who is Panic
// Proof. The room moves from game to game (Room.js); this knows the lineup,
// the points and who is where.
//
// room.total is null outside a tournament. Its points live here and not on the
// players, because every game starts their scores at 0 and a phone that is gone
// for long loses its seat, but not its points.
//
// A game can say two things in its mode:
//   places(room)    who finished where: [[ids], [ids], ...], best first, or null if
//                   it ended before anything happened. Without it: gameData.winners
//                   first, then by score.
//   crew(room)      everybody wins or loses together: the points for each of them,
//                   or null. Such a game is never the last one.
import { BONUS, membersOf, scoreOf, whyNotTeams, wonBy } from './teams.js';

export const POINTS = [10, 7, 5, 4, 3, 2]; // by place; everybody after that gets LEAST
export const LEAST = 1;
export const QUICK = 3; // games; Full is all that fit
export const FINAL = 2; // the last game counts this many times
export const STANDINGS_MS = 14_000;

export const pointsFor = (place) => POINTS[place - 1] ?? LEAST;

export function newTotal(room, { length = 'quick', how = 'shuffle' } = {}) {
  const total = { length, how, picked: [], lineup: [], at: -1, skipped: new Set(), entries: [], last: null, teamWins: [0, 0], champion: null, championTeams: null };
  for (const p of room.seats()) total.entries.push(newEntry(p, 0));
  return total;
}

// ---------- who is in it ----------
const newEntry = (p, points) => ({ id: p.id, token: p.token, name: p.name, bot: p.bot, points, wins: 0, place: null, gained: 0, before: points });

// Someone sat down. Back after losing their seat: they get their points back.
// New: level with whoever is last, like late players in Hot Wire. In a team they
// neither help nor hurt it.
export function enter(room, p, oldToken) {
  const { entries } = room.total;
  const seated = new Set(room.seats().map((q) => q.id));
  const gone = p.bot ? [] : entries.filter((e) => !e.bot && !seated.has(e.id));
  const back = gone.find((e) => oldToken && e.token === oldToken) ?? gone.find((e) => e.name.toLowerCase() === p.name.toLowerCase());
  if (back) { Object.assign(back, { id: p.id, token: p.token, name: p.name }); return; }
  const here = entries.filter((e) => seated.has(e.id));
  let points = here.length ? Math.min(...here.map((e) => e.points)) : 0;
  if (room.teams) {
    const mates = here.filter((e) => room.teams.of.get(e.id) === room.teams.of.get(p.id));
    points = room.teams.score === 'sum' || !mates.length ? 0 : Math.round(mates.reduce((sum, e) => sum + e.points, 0) / mates.length);
  }
  entries.push(newEntry(p, points));
}

// ---------- the lineup ----------
// Why this game can't be in it right now, or null.
export function whyNot(room, id) {
  const mode = room.modes[id];
  const seats = room.seats();
  if (mode.bots === false && !room.dev && seats.some((p) => p.bot)) return 'People only, no bots';
  if (room.teams && mode.crew) return 'Everybody together, so no teams';
  if (seats.length > mode.maxPlayers) return `Up to ${mode.maxPlayers} players`;
  return null;
}
// A game that isn't finished (devOnly) is only in it in a dev room.
const inPack = (room) => Object.keys(room.modes).filter((id) => room.dev || !room.modes[id].devOnly);
const fitting = (room) => inPack(room).filter((id) => !whyNot(room, id));
const sizes = (room) => { const full = fitting(room).length; return { quick: Math.min(QUICK, full), full }; };
export const size = (room) => sizes(room)[room.total.length];
// The host's own picks, without the ones that no longer fit.
const picked = (room) => room.total.picked.filter((id) => !whyNot(room, id)).slice(0, size(room));

// A crew game never comes last: it trades places with another one.
function crewNotLast(room, lineup) {
  const end = lineup.length - 1;
  if (end < 1 || !room.modes[lineup[end]].crew) return lineup;
  const solo = lineup.map((_, i) => i).filter((i) => !room.modes[lineup[i]].crew);
  if (!solo.length) return lineup;
  const i = room.total.how === 'pick' ? solo.at(-1) : room.rng.pick(solo);
  const out = [...lineup];
  [out[i], out[end]] = [out[end], out[i]];
  return out;
}

// A Quick tournament draws at most one crew game, unless there's nothing else left.
function draw(room) {
  const all = room.rng.shuffle(fitting(room));
  if (room.total.length !== 'quick') return all;
  const extra = all.filter((id) => room.modes[id].crew).slice(1);
  return [...all.filter((id) => !extra.includes(id)), ...extra].slice(0, size(room));
}

export function setUp(room, { length, how, toggle }) {
  const t = room.total;
  if (length === 'quick' || length === 'full') t.length = length;
  if (how === 'shuffle' || how === 'pick') t.how = how;
  t.picked = picked(room);
  if (inPack(room).includes(toggle)) {
    if (t.picked.includes(toggle)) t.picked = t.picked.filter((id) => id !== toggle);
    else if (!whyNot(room, toggle) && t.picked.length < size(room)) t.picked.push(toggle);
  }
  if (t.picked.length === size(room)) t.picked = crewNotLast(room, t.picked);
}
export function whyNotGo(room) {
  const here = room.seats().filter((p) => p.connected).length;
  if (here < 3) return `Total Panic needs 3 players. You have ${here}.`;
  if (whyNotTeams(room)) return whyNotTeams(room);
  const more = size(room) - picked(room).length;
  if (room.total.how === 'pick' && more > 0) return `Pick ${more} more ${more === 1 ? 'game' : 'games'}.`;
  return null;
}
export function drawLineup(room) {
  const t = room.total;
  t.lineup = crewNotLast(room, t.how === 'pick' ? picked(room) : draw(room));
  t.at = 0;
}
export const isLast = (t) => t.at === t.lineup.length - 1;

// Another game instead of the one that's up. With none left the tournament gets
// shorter, but never without its last game: then one comes back.
export function swap(room) {
  const t = room.total;
  const now = t.lineup[t.at];
  t.skipped.add(now);
  const fits = fitting(room).filter((id) => id !== now && !(isLast(t) && room.modes[id].crew));
  const fresh = fits.filter((id) => !t.lineup.includes(id) && !t.skipped.has(id));
  // In a Quick one not a second crew game, as when it was drawn.
  const others = t.lineup.filter((_, i) => i !== t.at);
  const solo = t.length === 'quick' && others.some((id) => room.modes[id].crew) ? fresh.filter((id) => !room.modes[id].crew) : fresh;
  if (fresh.length) t.lineup[t.at] = room.rng.pick(solo.length ? solo : fresh);
  else if (!isLast(t)) t.lineup.splice(t.at, 1);
  else {
    const notJustNow = fits.filter((id) => id !== t.lineup[t.at - 1]);
    t.lineup[t.at] = room.rng.pick(notJustNow.length ? notJustNow : fits);
  }
}
// People and bots come and go: does the game that's up still fit?
export function makeItFit(room) {
  const t = room.total;
  for (let i = 0; i < 20 && whyNot(room, t.lineup[t.at]); i += 1) swap(room);
}

// ---------- the points ----------
// Who finished where in the game that just ended, without anyone who came too
// late to play. Null if there's nothing to go by.
export function places(room) {
  const played = new Set(room.activePlayers().map((p) => p.id));
  const only = (groups) => groups.map((ids) => ids.filter((id) => played.has(id))).filter((ids) => ids.length);
  if (room.mode.places) { const own = room.mode.places(room); return own && only(own); }
  const winners = room.gameData.winners ?? [];
  const score = (id) => room.players.get(id).score;
  const rest = [...played].filter((id) => !winners.includes(id));
  if (!winners.length && rest.every((id) => score(id) <= 0)) return null;
  const steps = [...new Set(rest.map(score))].sort((a, b) => b - a);
  return only([winners, ...steps.map((n) => rest.filter((id) => score(id) === n))]);
}
export const endedEarly = (room) => (room.mode.crew ? room.mode.crew(room) === null : places(room) === null);

export function book(room) {
  const t = room.total;
  const times = isLast(t) ? FINAL : 1;
  for (const e of t.entries) Object.assign(e, { before: e.points, gained: 0, place: null });
  const give = (id, points, place) => {
    const e = t.entries.find((q) => q.id === id);
    if (e) Object.assign(e, { gained: points * times, points: e.points + points * times, place, wins: e.wins + (place === 1 ? 1 : 0) });
  };
  const crew = room.mode.crew ? room.mode.crew(room) : undefined;
  if (crew !== undefined) for (const p of room.activePlayers()) give(p.id, crew ?? 0, null);
  else {
    let place = 1;
    for (const ids of places(room) ?? []) {
      for (const id of ids) give(id, pointsFor(place), place); // a tie: both get the points of that place
      place += ids.length;
    }
  }
  const early = endedEarly(room);
  // By place alone a team could win the game and still earn less for it.
  const team = room.teams && !early && crew === undefined ? wonBy(room) : null;
  if (team !== null) {
    t.teamWins[team] += 1;
    for (const p of membersOf(room, team)) {
      const e = t.entries.find((q) => q.id === p.id);
      if (e && !p.pending) Object.assign(e, { gained: e.gained + BONUS * times, points: e.points + BONUS * times });
    }
  }
  t.last = { mode: room.mode.id, crew: crew !== undefined, early, double: times > 1, team, bonus: team === null ? 0 : BONUS * times };
}

// Most points, then most games won, then the better place in the last game.
const better = (a, b) => b.points - a.points || b.wins - a.wins || (a.place ?? 99) - (b.place ?? 99);
// Everyone who has a seat now, best first. was: their rank before the last game.
export function table(room) {
  const t = room.total;
  const rows = t.entries.map((e) => ({ e, p: room.players.get(e.id) })).filter(({ p }) => p && !p.kicked).sort((a, b) => better(a.e, b.e));
  const rank = (row) => rows.findIndex((r) => better(r.e, row.e) === 0) + 1;
  const ahead = room.teams ? teamTable(room) : null;
  const old = [...rows].sort((a, b) => b.e.before - a.e.before).map((r) => r.e.id);
  return rows.map((row) => {
    const { e, p } = row;
    const team = room.teams?.of.get(p.id) ?? null;
    const first = ahead ? ahead[team]?.rank === 1 : rank(row) === 1;
    return { id: e.id, name: p.name, color: p.color, team, proof: first, rank: rank(row), was: old.indexOf(e.id), points: e.points, before: e.before, gained: e.gained, place: e.place, wins: e.wins };
  });
}

// Both teams: the average or the sum of everyone who has a seat now. Level: most games
// won, then the last game, then they share it.
export function teamTable(room) {
  const t = room.total;
  if (!room.teams) return null;
  const of = (team, key) => scoreOf(room, membersOf(room, team).map((p) => t.entries.find((e) => e.id === p.id)?.[key] ?? 0));
  const rows = [0, 1].map((team) => ({ points: of(team, 'points'), before: of(team, 'before'), wins: t.teamWins[team] }));
  const lead = rows[0].points - rows[1].points || rows[0].wins - rows[1].wins || (t.last?.team === 0 ? 1 : t.last?.team === 1 ? -1 : 0);
  return rows.map((r, team) => ({ ...r, rank: lead === 0 || (lead > 0) === (team === 0) ? 1 : 2 }));
}

// What everyone may see. A shuffled lineup stays a surprise.
export function totalView(room) {
  const t = room.total;
  if (!t) return null;
  const setup = room.phase === 'TOTAL';
  const open = t.how === 'pick' || room.phase === 'CHAMPION' ? t.lineup.length : t.at + 1;
  return {
    length: t.length, how: t.how,
    at: t.at, count: setup ? size(room) : t.lineup.length, last: !setup && isLast(t),
    games: t.lineup.map((id, i) => (i < open ? id : null)),
    setup: setup ? { sizes: sizes(room), picked: picked(room), out: Object.fromEntries(inPack(room).map((id) => [id, whyNot(room, id)]).filter(([, why]) => why)), blocked: whyNotGo(room), points: POINTS, least: LEAST, bonus: room.teams ? BONUS : 0 } : null,
    early: room.phase === 'GAME_END' && endedEarly(room),
    done: t.last,
    table: t.champion ?? table(room),
    teams: t.championTeams ?? teamTable(room),
  };
}

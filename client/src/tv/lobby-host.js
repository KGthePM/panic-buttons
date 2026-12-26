// What Lily has to say in the lobby, and when. Pure functions; useLobbyHost.js talks.
// She runs the door: she reacts to people, and is quiet otherwise. The DJs own the
// radio and most of the waiting. Every moment comes at most once per visit, the time
// between two games.
const SECOND = 1000;
export const NIGHT = 12 * 3600 * SECOND; // the long welcome comes once per this
const APART = 14 * SECOND; // between two of her lines, when something happens
const IDLE_APART = 70 * SECOND; // and when nothing does
const GONE = 8 * SECOND; // a phone that only blinks off has not left the building
const STARE = 7 * SECOND; // the last button

// People who are just waiting: { moment: how long nothing happened }, first come first.
const WAITS = [
  ['just-two', 35, (s) => s.people === 2 && s.players === 2],
  ['need-more', 60, (s) => s.players < s.min],
  ['bots', 110, (s) => s.players < s.min && s.botsAllowed],
  ['picking', 60, (s) => s.phase === 'PICK' && s.players >= s.min && s.hostHere],
  ['radio', 100, (s) => s.onAir],
  ['feud', 150, (s) => s.onAir && s.tune === 'last-call'], // Ruby's own station
];

export const isLobby = (phase) => phase === 'PICK' || phase === 'LOBBY';

// The room as Lily sees it. onAir: is there music coming out?
export function lookAround(st, onAir) {
  const people = st.players.filter((p) => !p.bot);
  const here = st.players.filter((p) => p.connected);
  return {
    room: st.roomCode, phase: st.phase, people: people.length, players: st.players.length, bots: st.players.length - people.length,
    botsAllowed: st.botsAllowed !== false, min: st.minPlayers ?? 3, max: st.maxPlayers,
    hostHere: people.some((p) => p.id === st.hostId && p.connected),
    hostGone: people.some((p) => p.id === st.hostId && !p.connected) && people.some((p) => p.connected),
    // Everybody but one person has pressed.
    lastButton: st.phase === 'LOBBY' && !st.blocked && here.length >= 3 && here.filter((p) => !p.ready).length === 1,
    onAir, tune: st.radio.tune, tour: !!st.tour,
  };
}

const newVisit = (now) => ({ said: {}, since: now, spokeAt: -Infinity });
export const newDoor = () => ({ seen: null, welcomed: false, news: null, goneAt: null, stareAt: null, ...newVisit(0) });

// Something changed. The newest news wins, and old news is no news: `until`.
export function notice(door, s, now, rnd = Math.random) {
  const was = door.seen;
  door.seen = s;
  if (!was || was.room !== s.room) {
    Object.assign(door, newVisit(now), { news: null, goneAt: null, stareAt: null, welcomed: false });
    return;
  }
  const tell = (moment, secs) => {
    if (door.said[moment] || door.news?.moment === 'first-phone') return;
    door.news = { moment, until: now + secs * SECOND };
  };
  // Total Panic is one long visit: no "one more game?" between two of its games.
  if (was.phase === 'CHAMPION' && s.tour) Object.assign(door, newVisit(now), { news: null });
  if (['GAME_END', 'STANDINGS', 'CHAMPION'].includes(was.phase) && isLobby(s.phase) && !s.tour) {
    Object.assign(door, newVisit(now), { news: null });
    tell('back', 15);
  }
  if (isLobby(s.phase)) {
    if (s.people > was.people && isLobby(was.phase)) {
      if (was.people === 0) tell('first-phone', 40); // it may have to wait for the long welcome
      else if (s.people >= s.max) tell('full', 25);
      else if (rnd() < 0.6) tell('joining', 12);
    } else if (s.bots > 0 && was.bots === 0 && s.players > was.players) tell('bot-added', 12);
  }
  if (s.phase !== was.phase || s.players !== was.players) door.since = now;
  door.goneAt = s.hostGone ? door.goneAt ?? now : null;
  door.stareAt = s.lastButton ? door.stareAt ?? now : null;
}

// What to say now: { moment, only }, or null. longAt: when the long welcome was last
// heard. opened: this room had its welcome before the page was refreshed.
export function whatNow(door, now, { longAt = 0, opened = false } = {}) {
  const s = door.seen;
  if (!s || !isLobby(s.phase)) return null;
  if (door.news && now > door.news.until) door.news = null;
  // The first click for sound may come after the first phones.
  if (!door.welcomed) {
    door.welcomed = true;
    if (!opened && s.phase === 'PICK' && s.people < 3 && !s.bots) return { moment: 'open', only: now - longAt >= NIGHT ? [0] : [1, 2] };
  }
  const quiet = now - door.spokeAt;
  const fresh = (m) => !door.said[m];
  if (door.news?.moment === 'first-phone' && quiet >= SECOND) return { moment: 'first-phone', only: null };
  if (quiet < APART) return null;
  if (door.goneAt !== null && now - door.goneAt >= GONE && fresh('crown-gone')) return { moment: 'crown-gone', only: null };
  if (door.stareAt !== null && now - door.stareAt >= STARE && fresh('last-button')) return { moment: 'last-button', only: null };
  if (door.news) return { moment: door.news.moment, only: door.news.moment === 'joining' && s.people < 4 ? [1, 2] : null }; // two people don't pour
  if (quiet < IDLE_APART || s.people === 0 || door.stareAt !== null) return null;
  const wait = WAITS.find(([m, secs, when]) => fresh(m) && now - door.since >= secs * SECOND && when(s));
  return wait ? { moment: wait[0], only: null } : null;
}

// She said it (ms: how long it takes), or had nothing to say (0).
export function said(door, moment, now, ms) {
  door.said[moment] = true;
  if (door.news?.moment === moment) door.news = null;
  if (ms) door.spokeAt = now + ms;
}

// The others talk from inside the radio, so it has to be on.
export const canBeHeard = (clip, s) => s.onAir || clip.turns.every((t) => t.who === 'Lily');

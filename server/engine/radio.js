// The radio: which station is on, and how loud. The host tunes it from their
// phone, the TV plays it.
//
// A game says what it wants in two lines of its mode:
//   music: 'cold-sweat'     the station it starts on; leave it out for silence
//   quietIn: ['LIVE']       phases with no music at all, because you listen
// A station the host picks sticks to that game (or to the picker) for as long
// as the room is open. On shuffle none of that counts: one song after another,
// straight through every game, except in the quiet phases.
import { STATIONS, stationOf } from '../../client/src/audio/stations.js';

const PICKER = 'last-call'; // between games

export const newRadio = () => ({ on: true, djs: true, shuffle: false, song: null, heard: [], picks: {} });

const placeOf = (room) => room.mode?.id ?? 'picker';
const stationHere = (room) => room.radio.picks[placeOf(room)] ?? (room.mode ? room.mode.music : PICKER) ?? null;
const tunedIn = (room) => (room.radio.shuffle ? room.radio.song : stationHere(room));
// Is a song on that nobody talks over?
const soloOn = (room) => room.radio.on && !!stationOf(tunedIn(room))?.solo;
// May the DJs and hosts talk? The host's switch, unless a solo station is on.
export const mayTalk = (room) => room.radio.djs && !soloOn(room);

// Shuffle: random, but every station gets its turn before one comes back, and
// never the same one twice in a row.
function play(room, id) {
  const r = room.radio;
  r.song = id;
  r.heard = [...r.heard.filter((h) => h !== id), id];
}
function drawSong(room) {
  const r = room.radio;
  if (r.heard.length >= STATIONS.length) r.heard = r.heard.slice(-1);
  play(room, room.rng.pick(STATIONS.filter((s) => !r.heard.includes(s.id))).id);
}
// A TV that had shuffle on last time opens a new room: any song will do.
export function startShuffled(room) {
  room.radio.shuffle = true;
  drawSong(room);
}
// The TV says its song is over. It names the song, so a second TV or a late
// message can't skip the next one.
export function songOver(room, { tune }) {
  const r = room.radio;
  if (!r.on || !r.shuffle || tune !== r.song) return {};
  drawSong(room);
  room.broadcast();
  return {};
}

export function tuneRadio(room, { on, tune, djs, shuffle }) {
  if (tune !== undefined) {
    if (typeof tune !== 'string' || !stationOf(tune)) return { error: { code: 'BAD_INPUT', message: "That station isn't on the dial." } };
    room.radio.picks[placeOf(room)] = tune;
    room.radio.shuffle = false;
    room.radio.on = true; // tuning a radio that's off means you want to hear it
  }
  // Switching shuffle on or off never cuts the song: it plays on, and either
  // another one follows or it stays.
  if (shuffle === true) {
    if (!room.radio.shuffle) {
      const now = stationHere(room);
      room.radio.shuffle = true;
      if (now) play(room, now); else drawSong(room);
    }
    room.radio.on = true;
  } else if (shuffle === false && room.radio.shuffle) {
    room.radio.shuffle = false;
    room.radio.picks[placeOf(room)] = room.radio.song;
  }
  if (typeof on === 'boolean') room.radio.on = on;
  if (typeof djs === 'boolean') room.radio.djs = djs;
  room.broadcast();
  return {};
}

// tune: the station's id, or null for none. Not called `station`, because in
// Mayday that word is a secret the tests look for.
// level: full between games, low while playing so the game's own sounds come
// first, off where the game wants silence.
// djs: may the DJs talk? They only do between games (TvApp.jsx).
export function radioView(room) {
  const { on, shuffle } = room.radio;
  let level = room.inGame() ? 'low' : 'full';
  if (room.mode?.quietIn?.includes(room.phase)) level = 'off';
  // solo: djs is only off because of the song, so the TV mustn't remember that.
  return { on, djs: mayTalk(room), shuffle, tune: tunedIn(room), level, ...(soloOn(room) && { solo: true }) };
}

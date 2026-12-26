// The radio: which station is on, and how loud. The host tunes it from their
// phone or the PC, the TV plays it.
//
// A game says what it wants in two lines of its mode:
//   music: 'cold-sweat'     the station it starts on; leave it out for silence
//   quietIn: ['LIVE']       phases with no music at all, because you listen
// FM: a station the host picks sticks to that game (or to the picker) for as long
// as the room is open. On shuffle none of that counts: one song after another,
// straight through every game, except in the quiet phases.
// AM: songs with words, one after another. Nobody talks over them, so a game
// always starts on FM, for its hosts. Between games AM stays on.
import { VOLUME, isVolume, nextTo, onBand, stationOf } from '../../client/src/audio/stations.js';

const PICKER = 'last-call'; // between games

export const newRadio = () => ({
  on: true, djs: true, volume: { ...VOLUME }, heard: [],
  shuffle: false, song: null, picks: {}, // FM
  am: { picker: null, game: null }, amShuffle: false, amLast: null, // am: the song that's on, null for FM
});

const placeOf = (room) => room.mode?.id ?? 'picker';
const amPlace = (room) => (room.mode ? 'game' : 'picker');
const amSong = (room) => room.radio.am[amPlace(room)];
const stationHere = (room) => room.radio.picks[placeOf(room)] ?? (room.mode ? room.mode.music : PICKER) ?? null;
const tunedIn = (room) => amSong(room) ?? (room.radio.shuffle ? room.radio.song : stationHere(room));
// May the DJs and hosts talk? The host's switch, unless a song with words is on.
export const mayTalk = (room) => room.radio.djs && !(room.radio.on && amSong(room));

// Room calls this when a game is picked, starts, or is left.
export function gameOnFm(room) { room.radio.am.game = null; }

function playAm(room, id) {
  room.radio.am[amPlace(room)] = id;
  room.radio.amLast = id;
}
// Shuffle: random, but every station on the band gets its turn before one comes
// back, and never the same one twice in a row.
function heard(room, id) {
  const r = room.radio;
  r.heard = [...r.heard.filter((h) => h !== id), id];
  return id;
}
function draw(room, band, now) {
  const r = room.radio;
  const all = onBand(band);
  if (all.every((s) => r.heard.includes(s.id))) r.heard = r.heard.filter((h) => h === now || stationOf(h).band !== band);
  return heard(room, room.rng.pick(all.filter((s) => !r.heard.includes(s.id))).id);
}
// A TV that had shuffle on last time opens a new room: any song will do.
export function startShuffled(room) {
  room.radio.shuffle = true;
  room.radio.song = draw(room, 'fm');
}
// A new room is as loud as the last one on this TV.
export function setVolume(room, volume) {
  for (const key of Object.keys(VOLUME)) if (isVolume(volume?.[key])) room.radio.volume[key] = volume[key];
}
// The TV says its song is over. It names the song, so a second TV or a late
// message can't skip the next one.
export function songOver(room, { tune }) {
  const r = room.radio;
  if (!r.on || !tune || tune !== tunedIn(room)) return {};
  if (amSong(room)) playAm(room, r.amShuffle ? draw(room, 'am', tune) : nextTo('am', tune).id);
  else if (r.shuffle) r.song = draw(room, 'fm', tune);
  else return {};
  room.broadcast();
  return {};
}

export function tuneRadio(room, { on, tune, djs, shuffle, band, volume }) {
  const r = room.radio;
  if (tune !== undefined) {
    const station = typeof tune === 'string' ? stationOf(tune) : null;
    if (!station) return { error: { code: 'BAD_INPUT', message: "That station isn't on the dial." } };
    if (station.band === 'am') { playAm(room, tune); r.amShuffle = false; } else {
      r.am[amPlace(room)] = null;
      r.picks[placeOf(room)] = tune;
      r.shuffle = false;
    }
    r.on = true; // tuning a radio that's off means you want to hear it
  }
  // Each band goes on where it was.
  if (band === 'am' || band === 'fm') {
    if (band === 'fm') r.am[amPlace(room)] = null;
    else if (!amSong(room)) playAm(room, r.amLast ?? onBand('am')[0].id);
    r.on = true;
  }
  // Switching shuffle on or off never cuts the song: it plays on, and either
  // another one follows or it stays. It's for the band that's on.
  if (typeof shuffle === 'boolean') {
    if (amSong(room)) {
      if (shuffle && !r.amShuffle) heard(room, amSong(room));
      r.amShuffle = shuffle;
    } else if (shuffle && !r.shuffle) {
      const now = stationHere(room);
      r.shuffle = true;
      r.song = now ? heard(room, now) : draw(room, 'fm');
    } else if (!shuffle && r.shuffle) {
      r.shuffle = false;
      r.picks[placeOf(room)] = r.song;
    }
    if (shuffle) r.on = true;
  }
  if (typeof on === 'boolean') r.on = on;
  if (typeof djs === 'boolean') r.djs = djs;
  setVolume(room, volume);
  room.broadcast();
  return {};
}

// tune: the station's id, or null for none. Not called `station`, because in
// Mayday that word is a secret the tests look for.
// level: full between games, low while playing so the game's own sounds come
// first, off where the game wants silence.
// djs: may the DJs talk? They only do between games (TvApp.jsx). On AM it's off
// because of the song, so the TV mustn't remember that.
export function radioView(room) {
  const r = room.radio;
  const am = !!amSong(room);
  let level = room.inGame() ? 'low' : 'full';
  if (room.mode?.quietIn?.includes(room.phase)) level = 'off';
  return { on: r.on, djs: mayTalk(room), band: am ? 'am' : 'fm', shuffle: am ? r.amShuffle : r.shuffle, tune: tunedIn(room), level, volume: { ...r.volume } };
}

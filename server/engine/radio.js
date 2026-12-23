// The radio: which station is on, and how loud. The host tunes it from their
// phone, the TV plays it.
//
// A game says what it wants in two lines of its mode:
//   music: 'cold-sweat'     the station it starts on; leave it out for silence
//   quietIn: ['LIVE']       phases with no music at all, because you listen
// A station the host picks sticks to that game (or to the picker) for as long
// as the room is open.
import { stationOf } from '../../client/src/audio/stations.js';

const PICKER = 'last-call'; // between games

export const newRadio = () => ({ on: true, djs: true, picks: {} });

const placeOf = (room) => room.mode?.id ?? 'picker';

export function tuneRadio(room, { on, tune, djs }) {
  if (tune !== undefined) {
    if (typeof tune !== 'string' || !stationOf(tune)) return { error: { code: 'BAD_INPUT', message: "That station isn't on the dial." } };
    room.radio.picks[placeOf(room)] = tune;
    room.radio.on = true; // tuning a radio that's off means you want to hear it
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
  const tune = room.radio.picks[placeOf(room)] ?? (room.mode ? room.mode.music : PICKER) ?? null;
  let level = room.inGame() ? 'low' : 'full';
  if (room.mode?.quietIn?.includes(room.phase)) level = 'off';
  return { on: room.radio.on, djs: room.radio.djs, tune, level };
}

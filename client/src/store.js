import { create } from 'zustand';
import { NO_WIRE, onSnapshot, onPrivate } from './hotwire/wire-state.js';
import * as sewer from './sewer/sewer-state.js';
import * as move from './dontmove/move-state.js';
import * as mayday from './mayday/mayday-state.js';
import * as rocket from './rocket/rocket-state.js';
import * as moon from './highmoon/moon-state.js';
import * as ugga from './ugga/ugga-state.js';
import * as ufo from './ufo/ufo-state.js';

export const useGame = create((set) => ({
  connected: false,
  st: null, // room:state, what everyone may see
  priv: null, // player:private, this phone only
  me: null, // { playerId, name, roomCode } once seated
  tv: null, // { roomCode, tvToken, lanOrigin, publicOrigin, bar, camp } on the TV
  armed: false, // this page load has had the tap that turns sound on
  devSeats: null, // the PC of a dev room: { playerId: token } of the bots
  toasts: [],
  wire: NO_WIRE, // Hot Wire: who holds the wire (see hotwire/wire-state.js)
  sewer: sewer.NO_SEWER, // Sewer Slap: every pop on its way (see sewer/sewer-state.js)
  move: move.NO_MOVE, // Don't Move: runners and guard (see dontmove/move-state.js)
  mayday: mayday.NO_MAYDAY, // Mayday: water and what just happened (see mayday/mayday-state.js)
  rocket: rocket.NO_ROCKET, // Last Rocket Out: the lava and every jump (see rocket/rocket-state.js)
  moon: moon.NO_MOON, // High Moon: the bell, and who has fired (see highmoon/moon-state.js)
  ugga: ugga.NO_UGGA, // Ugga Ugga: how close the T. rex is, and what just happened (see ugga/ugga-state.js)
  ufo: ufo.NO_UFO, // This UFO Will Blow: what just happened (see ufo/ufo-state.js)

  setSt: (st) => set((s) => ({ st, wire: onSnapshot(s.wire, st), sewer: sewer.onSnapshot(s.sewer, st), move: move.onSnapshot(s.move, st), mayday: mayday.onSnapshot(s.mayday, st), rocket: rocket.onSnapshot(s.rocket, st), moon: moon.onSnapshot(s.moon, st), ugga: ugga.onSnapshot(s.ugga, st), ufo: ufo.onSnapshot(s.ufo, st) })),
  setPriv: (priv) => set((s) => ({ priv, wire: onPrivate(s.wire, priv), sewer: sewer.onPrivate(s.sewer, priv), rocket: rocket.onPrivate(s.rocket, priv), moon: moon.onPrivate(s.moon, priv) })),
  updateWire: (fn) => set((s) => ({ wire: fn(s.wire) })),
  updateSewer: (fn) => set((s) => ({ sewer: fn(s.sewer) })),
  updateMove: (fn) => set((s) => ({ move: fn(s.move) })),
  updateMayday: (fn) => set((s) => ({ mayday: fn(s.mayday) })),
  updateRocket: (fn) => set((s) => ({ rocket: fn(s.rocket) })),
  updateMoon: (fn) => set((s) => ({ moon: fn(s.moon) })),
  updateUgga: (fn) => set((s) => ({ ugga: fn(s.ugga) })),
  updateUfo: (fn) => set((s) => ({ ufo: fn(s.ufo) })),
  toast: (text, kind) => set((s) => ({ toasts: [...s.toasts.slice(-2), { id: Date.now() + Math.random(), text, kind }] })),
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

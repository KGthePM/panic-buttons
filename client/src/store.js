import { create } from 'zustand';
import { NO_WIRE, onSnapshot, onPrivate } from './hotwire/wire-state.js';

export const useGame = create((set) => ({
  connected: false,
  st: null, // room:state, what everyone may see
  priv: null, // player:private, this phone only
  me: null, // { playerId, name, roomCode } once seated
  tv: null, // { roomCode, tvToken, lanOrigin } on the TV
  armed: false, // this page load has had the tap that turns sound on
  toasts: [],
  wire: NO_WIRE, // Hot Wire: who holds the wire (see hotwire/wire-state.js)

  setSt: (st) => set((s) => ({ st, wire: onSnapshot(s.wire, st) })),
  setPriv: (priv) => set((s) => ({ priv, wire: onPrivate(s.wire, priv) })),
  updateWire: (fn) => set((s) => ({ wire: fn(s.wire) })),
  toast: (text, kind) => set((s) => ({ toasts: [...s.toasts.slice(-2), { id: Date.now() + Math.random(), text, kind }] })),
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Hot Wire's small events. Passes and jams don't come with a room state.
import { useGame } from '../store.js';
import { onPass, onHold, onJam } from './wire-state.js';

export function listenHotWire(socket) {
  const { updateWire } = useGame.getState();
  socket.on('wire:pass', (p) => updateWire((w) => onPass(w, p, useGame.getState().me?.playerId)));
  socket.on('wire:hold', (h) => updateWire((w) => onHold(w, h)));
  socket.on('wire:jam', (j) => updateWire((w) => onJam(w, j)));
  socket.on('wire:jammed', ({ targetId }) => useGame.setState((s) => (s.priv?.jam ? { priv: { ...s.priv, jam: { ...s.priv.jam, targetId, ready: false } } } : {})));
}

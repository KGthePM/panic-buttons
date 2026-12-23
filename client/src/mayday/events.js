// Mayday's small events: the water, and everything that just happened.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onFx, onWater } from './mayday-state.js';

export function listenMayday(socket) {
  const { updateMayday } = useGame.getState();
  socket.on('mayday:water', (e) => updateMayday((s) => onWater(s, e)));
  for (const what of ['landed', 'cannon', 'patched', 'wrong', 'doused', 'nothing']) {
    const add = onFx(what);
    socket.on(`mayday:${what}`, (e) => updateMayday((s) => add(s, e, serverNow())));
  }
}

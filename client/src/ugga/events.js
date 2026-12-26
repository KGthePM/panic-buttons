// Ugga Ugga's small events: how close the T. rex is, and everything that just happened.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onFx, onNear } from './ugga-state.js';

export function listenUgga(socket) {
  const { updateUgga } = useGame.getState();
  socket.on('ugga:near', (e) => updateUgga((s) => onNear(s, e)));
  for (const what of ['hit', 'missed', 'wrong', 'grabbed', 'freed', 'boulder', 'rock', 'meat']) {
    const add = onFx(what);
    socket.on(`ugga:${what}`, (e) => updateUgga((s) => add(s, e, serverNow())));
  }
}

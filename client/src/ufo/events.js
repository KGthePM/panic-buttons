// This UFO Will Blow's small events: everything that just happened.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onDid } from './ufo-state.js';

export function listenUfo(socket) {
  const { updateUfo } = useGame.getState();
  socket.on('ufo:did', (e) => updateUfo((s) => onDid(s, e, serverNow())));
}

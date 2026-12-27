// This UFO Will Blow's small events: everything that just happened.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onDid } from './ufo-state.js';

// Where every hand and lid is, 20 times a second. Not in the store: that would draw the
// whole TV again every time. The round's own drawing looks here on every frame.
export const live = { now: null };

export function listenUfo(socket) {
  const { updateUfo } = useGame.getState();
  socket.on('ufo:did', (e) => updateUfo((s) => onDid(s, e, serverNow())));
  socket.on('ufo:live', (now) => { live.now = now; });
}

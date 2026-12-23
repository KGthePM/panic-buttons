// Don't Move's small events: the guard's moves and every start and stop.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onBack, onCaught, onGuard, onItem, onRun, onSaved, onStop, onTire, onWhistle } from './move-state.js';

export function listenDontMove(socket) {
  const { updateMove } = useGame.getState();
  const on = (event, fn) => socket.on(event, (e) => updateMove((s) => fn(s, e)));
  on('move:guard', onGuard);
  on('move:back', onBack);
  on('move:run', onRun);
  on('move:caught', (s, e) => onCaught(s, e, serverNow()));
  on('move:saved', (s, e) => onSaved(s, e, serverNow()));
  on('move:item', onItem);
  on('move:tire', (s, e) => onTire(s, e, serverNow()));
  on('move:whistle', (s) => onWhistle(s, serverNow()));
  on('move:stop', onStop);
}

// Sewer Slap's small events. Pops, hits and freezes don't come with a room state.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onPop, onChomp, onCool, onHit, onGone, onFreeze } from './sewer-state.js';

export function listenSewerSlap(socket) {
  const { updateSewer } = useGame.getState();
  const on = (event, fn) => socket.on(event, (e) => updateSewer((s) => fn(s, e, serverNow())));
  on('sewer:pop', onPop);
  on('sewer:chomp', onChomp);
  on('sewer:hit', onHit);
  on('sewer:gone', onGone);
  on('sewer:cool', onCool);
  on('sewer:freeze', onFreeze);
}

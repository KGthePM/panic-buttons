// High Moon's small events: the bell, the fake outs, and who fired too early.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onBell, onDrawn, onEarly, onFake, onRattleUsed, onRefused } from './moon-state.js';

const me = () => useGame.getState().me?.playerId;

export function listenHighMoon(socket) {
  const { updateMoon } = useGame.getState();
  const on = (event, fn) => socket.on(event, (e) => updateMoon((s) => fn(s, e)));
  on('moon:bell', onBell);
  on('moon:fake', onFake);
  on('moon:early', (s, e) => onEarly(s, e, serverNow(), me()));
  on('moon:drawn', onDrawn);
  on('moon:refused', (s, e) => onRefused(s, e, serverNow()));
  on('moon:rattleUsed', onRattleUsed);
}

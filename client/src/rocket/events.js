// Last Rocket Out's small events: the lava, and every jump.
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { onBounce, onBurp, onBurpUsed, onCalm, onLand, onLeap, onSlip, onSpots } from './rocket-state.js';

const me = () => useGame.getState().me?.playerId;

export function listenLastRocketOut(socket) {
  const { updateRocket } = useGame.getState();
  const on = (event, fn) => socket.on(event, (e) => updateRocket((s) => fn(s, e)));
  on('lava:burp', onBurp);
  on('lava:calm', onCalm);
  on('lava:spots', (s, e) => onSpots(s, e, me()));
  on('lava:slip', onSlip);
  on('lava:leap', (s, e) => onLeap(s, e, serverNow()));
  on('lava:land', (s, e) => onLand(s, e, serverNow()));
  on('lava:bounce', (s, e) => onBounce(s, e, me(), serverNow()));
  on('lava:burpUsed', onBurpUsed);
}

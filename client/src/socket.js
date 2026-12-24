import { io } from 'socket.io-client';
import { reconnectOnWake } from './wake.js';

// Socket URL always comes from window.location — never a hardcoded host.
export const socket = io(window.location.origin, {
  reconnectionDelayMax: 3000,
  transports: ['websocket', 'polling'],
});
reconnectOnWake(socket);

// Crater Crashers' own messages. Positions come 20 times a second, so they stay out of the
// store: that would draw the whole TV again every time.
import { create } from 'zustand';

const listeners = new Set(); // fn('live' | 'did', payload)
export const listenRace = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = (kind) => (payload) => { for (const fn of [...listeners]) fn(kind, payload); };

// Only on a phone: its own engine. The newest word wins, whichever message it came with.
export const useMine = create(() => ({ me: null }));

export function listenCrater(socket) {
  socket.on('crater:live', tell('live'));
  socket.on('crater:did', tell('did'));
  socket.on('crater:me', (me) => useMine.setState({ me }));
  socket.on('player:private', (p) => useMine.setState({ me: p.me ?? null }));
}

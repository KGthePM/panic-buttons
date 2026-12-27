// What every round of This UFO Will Blow needs: who is here, the ship's clock, and
// telling everybody what just happened.
export const AWAY = 3_000; // a phone gone for this long: somebody else takes over its work

export const seatOf = (room, id) => { const p = room.players.get(id); return p && !p.kicked ? p : null; };
export const isOn = (room, id) => !!seatOf(room, id)?.connected;
// A short wifi blip doesn't count as being away.
export const isHere = (room, id, now = Date.now()) => { const p = seatOf(room, id); return !!p && (p.connected || now - p.goneAt < AWAY); };
export const crewHere = (room, now) => room.roundData.crew.filter((id) => isHere(room, id, now));

// ---------- for the awards ----------
// What everybody did, over all rounds: { works, burnt, ouch, hold, pages, shots, holes, early }.
const statsOf = (room, id) => { const all = room.gameData.stats; return all && id ? (all[id] ??= {}) : null; };
export const count = (room, id, key) => { const s = statsOf(room, id); if (s) s[key] = (s[key] ?? 0) + 1; };
export const longest = (room, id, key, ms) => { const s = statsOf(room, id); if (s) s[key] = Math.max(s[key] ?? 0, Math.round(ms)); };
const COUNTS = { worked: 'works', burnt: 'burnt', smash: 'shots', shut: 'holes' };

// Something just happened. That's also where most of the counting is done.
export function tell(room, what, more = {}) {
  if (COUNTS[what]) count(room, more.by, COUNTS[what]);
  if (what === 'ouch') for (const id of more.who) count(room, id, 'ouch');
  room.emitRoom('ufo:did', { what, ...more });
}

// The phone timer is the ship's clock. A mistake makes it shorter.
export const clockLeft = (room) => Math.max(0, room.timer.paused ? room.timer.remainingMs : room.timer.endsAt - Date.now());
export const pay = (room, ms) => room.startTimer(Math.max(0, clockLeft(room) - ms), { raw: true });

// Fingers are still busy when a phase ends. That's not worth an error message.
export const SILENT = { silent: true };

// The show host: a radio DJ who introduces a game and comments on it. The TV
// picks the lines and plays them (client/src/audio/host.js). All the server does
// is give them time to finish.
//
// A game joins in with two lines in its mode:
//   phases: { INTRO, ... }           the intro, skipped when nobody could hear it
//   hostWaits: ['INTRO', 'BREAK']    phases that wait for the end of a sentence
//   onHostTalks(room, ms)            optional: a phase just got this much longer
import { mayTalk } from './radio.js';

const NO_WORD = 3_000; // the TV says nothing: on with the game
const LONGEST = 30_000; // a story after a reveal with eight smugglers

export const INTRO = {
  onEnter(room) { room.startTimer(NO_WORD, { raw: true }); },
  onTimeout(room) { return { to: room.mode.firstPhase }; },
  actions: {},
};
export const hasHost = (room) => mayTalk(room) && room.tvSockets.size > 0;
export const wantsIntro = (room) => !!room.mode.phases.INTRO && hasHost(room);

// The TV: "I'll be talking for ms". An intro lasts as long as that, any other
// phase only gets longer. It names the phase, so a late message changes nothing.
export function hostTalks(room, { phase, round, ms } = {}) {
  if (phase !== room.phase || round !== room.round || !room.mode?.hostWaits?.includes(phase)) return {};
  if (!Number.isFinite(ms) || ms <= 0 || !room.timerHandle || room.timer.paused || !mayTalk(room)) return {};
  const need = Math.min(ms, LONGEST);
  const longer = need - (room.timer.endsAt - Date.now());
  if (phase !== 'INTRO' && longer <= 0) return {};
  room.startTimer(need, { raw: true });
  room.mode.onHostTalks?.(room, longer);
  room.broadcast();
  return {};
}

// When Nell talks (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { playerIn } from '../ui.jsx';
import { placeAt } from './move-state.js';
import { LONGEST, breakMoment, endMoment, lookMoment, worthSaying } from './host.js';

const GAME = 'dont-move';
const JUDGED = 700; // ms into a look: by now the TV knows who was caught
const AFTER = 400; // a breath between the last word and what comes next

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const paused = st.timer.paused;
  const guard = useGame((s) => s.move.guard);
  const latest = useRef(st);
  latest.current = st;
  // This game: what was said between races, who won the last one, when it was last talking.
  const mem = useRef({ said: [], before: null, last: -Infinity, caught: false, colors: [] });
  const say = (moment, opts) => {
    const ms = sayHost(GAME, moment, opts);
    if (ms) mem.current.last = Date.now() + ms;
    return ms;
  };

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  const was = useRef(phase);
  useEffect(() => {
    // Every phase but the race waits for the last word, so this one was skipped.
    if (was.current !== phase && was.current !== 'LIVE') hushHost();
    was.current = phase;
    if (!on) return;
    const m = mem.current;
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'READY' && st.roundType === 'sudden') say('sudden-death', { delay: 1_500 }); // after the doom
    if (phase === 'FINISH' && st.result?.why === 'finish' && Math.random() < 0.5) say('finish', { delay: 1_100 });
    if (phase === 'BREAK') {
      const { moment, winner } = breakMoment({ result: st.result, runners: st.runners, said: m.said, before: m.before });
      m.said.push(moment);
      m.before = winner;
      say(moment, { delay: 900 });
    }
    if (phase === 'GAME_END') {
      // With teams it's the team that wins: Lily and Ruby have that one (total/show-host.js).
      const moment = st.teams ? null : endMoment(st.end ?? {});
      if (moment) say(moment, { delay: 1_800 });
    }
  }, [phase, round]);

  // Last place has picked who is locked out. Never over somebody else's joke.
  const target = st.handicap?.target;
  useEffect(() => { if (on && target && !hostBusy() && Math.random() < 0.6) say('lock', { delay: 500 }); }, [target]);

  // The game waits for the punchline, also when something made the wait shorter.
  // The server ignores this in the other phases, and when there is time enough.
  useEffect(() => {
    const ms = hostBusy();
    if (!on || paused || !ms || !['INTRO', 'READY', 'FINISH', 'BREAK'].includes(phase)) return;
    if (phase === 'INTRO' || serverNow() + ms + AFTER > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: ms + AFTER });
  }, [phase, round, target, phase === 'INTRO' ? null : st.timer.endsAt]);

  useEffect(() => {
    if (!guard || phase !== 'LIVE' || paused) return undefined;
    const wait = (at) => Math.max(0, at - serverNow());
    // The TV hears of a turn before the players may. So a line stops with the
    // siren, never sooner: going quiet early would be a warning.
    const timers = [setTimeout(hushHost, wait(guard.at))];
    if (on && guard.kind === 'turn') timers.push(setTimeout(() => react(guard), wait(guard.face + JUDGED)));
    return () => timers.forEach(clearTimeout);
  }, [guard?.n, phase, paused, on]);

  function react({ n, at }) {
    const now = latest.current;
    const { runners, caughts, guard: g, whistleAt } = useGame.getState().move;
    if (now.phase !== 'LIVE' || now.timer.paused || hostBusy()) return;
    const m = mem.current;
    const hits = Object.values(caughts).filter((h) => h.n === n);
    const t = serverNow();
    const places = Object.fromEntries(Object.entries(runners).map(([id, r]) => [id, r.out ? 0 : placeAt(r, g, t)]));
    const moment = lookMoment({ hits, runners, places, whistled: whistleAt > at, sudden: now.roundType === 'sudden' });
    const first = !m.caught && hits.length > 0;
    if (first) m.caught = true;
    if (!worthSaying(moment, { quietFor: Date.now() - m.last, first })) return;
    const max = LONGEST[now.settings.difficulty] ?? LONGEST.normal;
    // One line per color, in the order of PLAYER_COLORS. Once a game each.
    const color = playerIn(now, hits[0]?.id)?.color;
    if (moment === 'color') {
      if (!m.colors.includes(color) && say(moment, { max, only: color })) { m.colors.push(color); return; }
      say('caught', { max });
    } else say(moment, { max });
  }
}

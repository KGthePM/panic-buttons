// When Sunny, Miles and Sebastian talk (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { playerIn } from '../ui.jsx';
import { BURP_AT, burpMoment, endMoment, launchMoment, nextStreak, shoreMoment, splashMoment } from './host.js';

const GAME = 'last-rocket-out';
const AFTER = 500; // a breath between the last word and what comes next
const CAPTION = 60; // characters on one line
const newGame = () => ({ said: [], colors: [], streak: 0, last: null, burped: null });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const paused = st.timer.paused;
  const burp = useGame((g) => g.rocket.burp);
  const calmAt = useGame((g) => g.rocket.calm?.at);
  const latest = useRef(st);
  latest.current = st;
  const mem = useRef(newGame());
  const say = (moment, opts) => sayHost(GAME, moment, { split: CAPTION, ...opts });

  // The game waits for the punchline, never during a jump.
  const wait = () => {
    const now = latest.current;
    const ms = hostBusy();
    if (!ms || !['INTRO', 'READY', 'SPLASH', 'LAUNCH'].includes(now.phase)) return;
    if (now.phase === 'INTRO' || serverNow() + ms + AFTER > now.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase: now.phase, round: now.round, ms: ms + AFTER });
  };

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);
  // Never over the calm. And not sooner either: going quiet early would be a warning.
  useEffect(() => {
    if (!calmAt || phase !== 'JUMP') return undefined;
    const t = setTimeout(hushHost, Math.max(0, calmAt - serverNow()));
    return () => clearTimeout(t);
  }, [calmAt]);

  useEffect(() => {
    hushHost(); // skipped
    if (phase === 'INTRO' || (phase === 'READY' && round === 1)) mem.current = newGame();
    const m = mem.current;
    if (phase === 'READY') m.streak = 0;
    const { backs } = useGame.getState().rocket;
    const jump = { ...st, last: m.last, bounced: Object.keys(backs) };
    if (phase === 'LAUNCH') m.last = { winner: st.order?.find((o) => o.place === 1)?.id, first: st.out[0]?.id };
    if (!on || paused) return;
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'READY') {
      const moment = shoreMoment(st);
      if (moment) say(moment, { delay: 500 });
    }
    if (phase === 'SPLASH') {
      const moment = splashMoment(jump, m);
      m.streak = nextStreak(m.streak, !!moment);
      if (moment) {
        m.said.push(moment);
        // One line per color, in the order of PLAYER_COLORS. Once a game each.
        const color = playerIn(st, st.result.fallen[0])?.color;
        const delay = 900; // after the splash
        if (moment === 'color' && !m.colors.includes(color) && say('color', { delay, only: [color] })) m.colors.push(color);
        else say(moment === 'color' ? 'splash' : moment, { delay });
      }
    }
    if (phase === 'LAUNCH') {
      const moment = launchMoment(jump, m);
      if (moment) {
        m.said.push(moment);
        say(moment, { delay: 4_300 }); // the planet, then the fanfare
      }
    }
    if (phase === 'GAME_END') {
      // With teams it's the team that wins: Lily and Ruby have that one (total/show-host.js).
      const moment = st.teams ? null : endMoment(st.end ?? {}, st);
      if (moment) say(moment, { delay: 1_900 });
    }
    wait();
  }, [phase, round]);

  // A word about a burp, at most one per jump.
  useEffect(() => {
    if (!burp || phase !== 'JUMP' || paused || !on) return;
    const m = mem.current;
    const key = `${round}/${st.jumps}`;
    const delay = burp.at + BURP_AT - serverNow();
    if (m.burped === key || delay < 0) return;
    const moment = burpMoment(burp);
    if (!moment) return;
    m.burped = key;
    say(moment, { delay });
  }, [burp?.at]);
}

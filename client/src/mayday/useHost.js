// When Miles, the clock and Lily talk (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { calmMoment, endMoment, finaleMoment } from './host.js';

const GAME = 'mayday';
const CAPTION = 60; // characters on one line
const AFTER = { INTRO: 500, CALM: 2_000, FINALE: 900 }; // a breath after the last word: a calm still counts down
const newGame = () => ({ said: [], down: {}, monsters: 0 });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const { paused } = st.timer;
  const fx = useGame((g) => g.mayday.fx);
  const mem = useRef(newGame());
  const seen = useRef(fx.at(-1)?.id ?? 0);
  const say = (moment, opts) => sayHost(GAME, moment, { split: CAPTION, ...opts });

  // The game waits for the punchline, never during a storm.
  const wait = () => {
    const ms = hostBusy();
    if (!ms || !(phase in AFTER)) return;
    const need = ms + AFTER[phase];
    if (phase === 'INTRO' || serverNow() + need > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: need });
  };

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  // What there is to talk about later. Before the phase below, which looks back on it.
  useEffect(() => {
    for (const e of fx) {
      if (e.id <= seen.current) continue;
      seen.current = e.id;
      if (e.what === 'cannon' && e.hit) mem.current.monsters += 1;
      if (e.what === 'landed' && e.down) mem.current.down[e.down] = (mem.current.down[e.down] ?? 0) + 1;
    }
  }, [fx]);

  useEffect(() => {
    hushHost(); // skipped, or the storm is here
    if (phase === 'INTRO' || (phase === 'CALM' && round === 1)) mem.current = newGame();
    const m = mem.current;
    const { monsters } = m;
    if (phase === 'CALM') m.monsters = 0;
    if (!on || paused) return;
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'CALM') {
      const moment = calmMoment({ round, from: st.drained?.from, monsters, down: m.down }, m.said);
      if (moment) {
        m.said.push(moment);
        say(moment, { delay: 2_600 }); // the reels first
      }
    }
    if (phase === 'FINALE') {
      const line = finaleMoment({ ...st, difficulty: st.settings.difficulty });
      if (line) say(line.moment, { only: line.only, delay: st.outcome === 'rescued' ? 3_300 : 3_900 }); // after the horn, or the bubbles
    }
    if (phase === 'GAME_END') {
      const line = endMoment(st.end ?? {});
      if (line) say(line.moment, { only: line.only, delay: 1_500 });
    }
    wait();
  }, [phase, round]);
}

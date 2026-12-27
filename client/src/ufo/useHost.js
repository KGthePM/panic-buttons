// When Pamela, Dante, Brisket and Nigel's dad talk (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { endMoment, nextGame, nextStep, overMoment, restMoment } from './host.js';

const GAME = 'ufo';
const CAPTION = 60; // characters on one line
const AFTER = { INTRO: 500, REST: 3_200, OVER: 900 }; // after the last word: a rest still counts down
const STORY = 'pb_ufo_story';
const load = () => { try { return JSON.parse(localStorage.getItem(STORY)); } catch { return null; } };
const save = (story) => { try { localStorage.setItem(STORY, JSON.stringify(story)); } catch { /* then she never gets asked */ } };

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const { paused } = st.timer;
  const said = useRef([]);

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  useEffect(() => {
    hushHost(); // skipped, or to work
    if (phase === 'INTRO' || phase === 'PRESS') said.current = [];
    if (!on || paused) return;
    const say = (moment, opts) => moment && sayHost(GAME, moment, { split: CAPTION, ...opts });
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'REST') {
      const moment = restMoment(st, said.current);
      said.current.push(moment);
      say(moment, { delay: 1_000 });
    }
    if (phase === 'OVER') say(overMoment(st), { delay: st.outcome === 'home' ? 3_900 : 4_000 }); // after the tune, or the bang and the cow
    if (phase === 'GAME_END' && ['home', 'boom'].includes(st.outcome)) {
      const story = nextGame(load(), Date.now());
      const line = endMoment({ ...st, story });
      if (line) say(line.moment, { only: line.only, delay: 3_800 }); // the stars and the awards first
      save(nextStep(story, line?.moment));
    }
    // The game waits for the punchline, never while they work.
    const ms = hostBusy();
    if (!ms || !(phase in AFTER)) return;
    const need = ms + AFTER[phase];
    if (phase === 'INTRO' || serverNow() + need > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: need });
  }, [phase, round]);
}

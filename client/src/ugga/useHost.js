// When Nigel, Brenda and whoever calls them talk (host.js says about what). The TV only.
// Returns where Nigel is: { eaten, bag }, in her mouth, or in his bush with his bag back.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hostLine, hushHost, sayHost } from '../audio/host.js';
import { endMoment, homeMoment, restMoment } from './host.js';
import { homeSteps } from './ugga-state.js';

const GAME = 'ugga-ugga';
const CAPTION = 60; // characters on one line
const AFTER = { INTRO: 500, REST: 3_200, HOME: 900 }; // after the last word: a rest still counts down
const TOLD = 'pb_ugga_bag';
const newGame = () => ({ said: [], grabbed: [], seen: {} });
const wasTold = () => { try { return localStorage.getItem(TOLD) === '1'; } catch { return false; } };
const setTold = (on) => { try { localStorage.setItem(TOLD, on ? '1' : '0'); } catch { /* then she finds out again */ } };

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const { paused } = st.timer;
  const fx = useGame((g) => g.ugga.fx);
  const mem = useRef(newGame());
  const seen = useRef(fx.at(-1)?.id ?? 0);
  const [nigel, setNigel] = useState({ eaten: false, bag: false });
  const say = (moment, opts) => sayHost(GAME, moment, { split: CAPTION, ...opts });

  // The game waits for the punchline, never while they run.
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
      const what = e.what === 'rock' ? (e.freed ? 'freed' : 'nose') : e.what === 'boulder' ? e.why : e.what;
      mem.current.seen[what] = (mem.current.seen[what] ?? 0) + 1;
      if (what === 'grabbed') mem.current.grabbed.push(e.who);
    }
  }, [fx]);

  useEffect(() => {
    hushHost(); // skipped, or off they go
    if (phase === 'INTRO' || (phase === 'REST' && round === 1)) mem.current = newGame();
    if (phase !== 'GAME_END') setNigel({ eaten: false, bag: false });
    const m = mem.current;
    const about = { ...st, mouth: st.mouth.length, missing: st.missing.length, grabbed: m.grabbed, seen: m.seen };
    if (phase === 'REST') m.seen = {};
    if (!on || paused) return undefined;
    let timer;
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'REST') {
      const line = restMoment(about, m.said);
      if (line) {
        m.said.push(line.moment);
        say(line.moment, { only: line.only, delay: 1_500 }); // the drums first
      }
    }
    if (phase === 'HOME') {
      const moment = homeMoment(about);
      if (moment) say(moment, { delay: st.outcome === 'home' ? (homeSteps(st.home.length).at(-1) ?? 0) + 900 : 3_000 }); // after the headcount, or the drums
      if (moment?.endsWith('nigel')) setNigel({ eaten: true, bag: false });
    }
    if (phase === 'GAME_END') {
      const line = endMoment({ ...about, stats: st.end?.stats, told: wasTold() });
      if (line) say(line.moment, { only: line.only, delay: 2_600 });
      if (line?.moment.startsWith('bag')) {
        setTold(line.moment === 'bag');
        // He puts his glasses on after "Go on, then."
        const at = line.moment === 'bag' ? 2_600 + (hostLine()?.turns[3]?.at ?? 0) * 1_000 : 0;
        timer = setTimeout(() => setNigel({ eaten: false, bag: true }), at);
      }
    }
    wait();
    return () => clearTimeout(timer);
  }, [phase, round]);

  return nigel;
}

// When the Nueve talks (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { listenRace } from './events.js';
import { trackOf } from './crater-ui.js';
import { afterLine, endMoment, isStep, resultsMoment, storyOf, watchRace } from './host.js';

const GAME = 'crater-crashers';
const CAPTION = 60; // characters on one line
const AFTER = { INTRO: 500, RESULTS: 900 }; // after the last word
const STORY = 'pb_crater_story';
const load = () => { try { return storyOf(JSON.parse(localStorage.getItem(STORY))); } catch { return storyOf(null); } };
const save = (story) => { try { localStorage.setItem(STORY, JSON.stringify(story)); } catch { /* then it starts over */ } };
const newGame = () => ({ said: [], step: false, facts: null, called: [] });
// One line each, so once a game: heard twice in four minutes it isn't funny anymore.
const ONCE = ['sky-cow', 'saved', 'bump', 'pile-up', 'herd', 'shower-over', 'flag'];

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const { paused } = st.timer;
  const game = useRef(newGame());
  const watch = useRef(null);
  const may = useRef(false);
  may.current = on && !paused && phase === 'RACE';

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  // The race. It keeps watching when nobody talks: afterwards they know what happened.
  useEffect(() => listenRace((kind, e) => {
    const w = watch.current;
    const now = Date.now();
    const what = w?.push(kind, e, now);
    if (!what || !may.current) return;
    if (what.hush) { hushHost(); return; }
    if (hostBusy()) return;
    const ms = sayHost(GAME, what.say, { delay: what.delay });
    if (!ms) return;
    w.said(what.say, now, ms);
    if (ONCE.includes(what.say)) game.current.called.push(what.say);
  }), []);

  useEffect(() => {
    hushHost(); // skipped, or the last one is home
    if (phase === 'INTRO' || (phase === 'GRID' && round === 1)) game.current = newGame();
    const g = game.current;
    if (phase === 'GRID' || (phase === 'RACE' && !watch.current)) watch.current = watchRace({ track: trackOf(st), once: g.called });
    if (phase === 'RESULTS') { g.facts = watch.current?.facts() ?? null; watch.current = null; }
    if (!on || paused) return;
    const say = (line, delay, split = CAPTION) => {
      if (!line || !sayHost(GAME, line.moment, { only: line.only ?? null, delay, split })) return;
      if (phase === 'INTRO') return;
      if (isStep(line)) g.step = true; else g.said.push(line.moment);
      save(afterLine(load(), line));
    };
    if (phase === 'INTRO') say({ moment: st.intro?.again ? 'intro-again' : 'intro' }, 900);
    if (phase === 'RESULTS') say(resultsMoment(st, g, load()), 1_800);
    if (phase === 'GAME_END' && !st.teams?.scores) say(endMoment(st, load()), 3_000, 46); // with teams the coaches talk
    // The game waits for the punchline.
    const ms = hostBusy();
    if (!ms || !(phase in AFTER)) return;
    const need = ms + AFTER[phase];
    if (phase === 'INTRO' || serverNow() + need > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: need });
  }, [phase, round]);
}

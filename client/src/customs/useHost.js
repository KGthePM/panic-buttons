// When Beep, Dot, Pete and their visitors talk (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { REVEAL } from './customs-ui.js';
import { GUESTS, afterLine, endMoment, nextGame, revealMoment } from './host.js';

const GAME = 'space-customs';
const CAPTION = 60; // characters on one line
const AFTER = { INTRO: 500, REVEAL: 900 }; // after the last word
const STORY = 'pb_customs_story';
const load = () => { try { return JSON.parse(localStorage.getItem(STORY)); } catch { return null; } };
const save = (story) => { try { localStorage.setItem(STORY, JSON.stringify(story)); } catch { /* then it starts over */ } };
const newGame = () => ({ said: [], story: false, guest: false, packed: false });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const { paused } = st.timer;
  const game = useRef(newGame());

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  useEffect(() => {
    hushHost(); // skipped, or everybody has sealed: the gate is for the players
    if (phase === 'INTRO' || (phase === 'DEAL' && round === 1)) game.current = newGame();
    if (!on || paused) return;
    const g = game.current;
    const say = (line, delay) => {
      if (!line || !sayHost(GAME, line.moment, { only: line.only ?? null, delay, split: CAPTION })) return;
      if (phase === 'INTRO' || phase === 'PACK') return;
      if (line.moment === 'duchess') g.story = true;
      else if (GUESTS.includes(line.moment)) g.guest = true;
      else g.said.push(line.moment);
      save(afterLine(nextGame(load(), Date.now()), line));
    };
    if (phase === 'INTRO') say({ moment: st.intro?.again ? 'intro-again' : 'intro' }, 900);
    // Not every time, and never twice in a row.
    if (phase === 'PACK') { g.packed = !g.packed && Math.random() < 0.75; if (g.packed) say({ moment: 'pack' }, 1_500); }
    if (phase === 'REVEAL') say(revealMoment(st, g, nextGame(load(), Date.now())), Math.max(0, st.revealAt - serverNow()) + REVEAL.line * st.lines.length + 900);
    if (phase === 'GAME_END' && !st.teams?.scores) say(endMoment(st, nextGame(load(), Date.now())), 3_000); // with teams the coaches talk
    // The game waits for the punchline.
    const ms = hostBusy();
    if (!ms || !(phase in AFTER)) return;
    const need = ms + AFTER[phase];
    if (phase === 'INTRO' || serverNow() + need > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: need });
  }, [phase, round]);
}

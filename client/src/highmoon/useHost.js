// When Tank, Ruby and Dante talk (host.js says about what). The TV only.
// Returns when Dante was put in a jar this bounty (server time), or null.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hostLine, hushHost, sayHost } from '../audio/host.js';
import { playerIn } from '../ui.jsx';
import { isMate } from '../teams/teams.jsx';
import { TAIL, replayAt, tailFrom } from './moon-state.js';
import { playJar, playSheriff } from './moonSounds.js';
import { afterDraw, endMoment, fitsDante, nextStreak, rideMoment, worthBetween } from './host.js';

const GAME = 'high-moon';
const AFTER = 500; // a breath between the last word and what comes next
const CAPTION = 60; // characters on one line
const newGame = () => ({ said: [], colors: [], streak: 0, last: null, faker: null, danteNews: false, told: null });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const paused = st.timer.paused;
  const fake = useGame((g) => g.moon.fake);
  const bellAt = useGame((g) => g.moon.bell?.at);
  const [dante, setDante] = useState(null);
  const jarred = useRef(false);
  jarred.current = !!dante;
  const latest = useRef(st);
  latest.current = st;
  const mem = useRef(newGame());
  const zap = useRef(null); // the sheriff is about to get Dante
  const say = (moment, opts) => sayHost(GAME, moment, { split: CAPTION, fits: fitsDante(jarred.current), ...opts });

  // The game waits for the punchline, never during a draw.
  const wait = () => {
    const now = latest.current;
    const ms = hostBusy();
    if (!ms || !['INTRO', 'READY', 'REPLAY', 'RIDE'].includes(now.phase)) return;
    if (now.phase === 'INTRO' || serverNow() + ms + AFTER > now.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase: now.phase, round: now.round, ms: ms + AFTER });
  };

  useEffect(() => () => { hushHost(); clearTimeout(zap.current); }, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);
  // Never over the bell. And not sooner either: going quiet early would be a warning.
  useEffect(() => {
    if (!bellAt || phase !== 'DRAW') return undefined;
    const t = setTimeout(hushHost, Math.max(0, bellAt - serverNow()));
    return () => clearTimeout(t);
  }, [bellAt]);

  useEffect(() => {
    if (phase !== 'REPLAY') hushHost(); // skipped. A fake out may finish its sentence.
    if (phase === 'INTRO' || (phase === 'READY' && round === 1)) { mem.current = newGame(); setDante(null); }
    const m = mem.current;
    if (phase === 'DRAW') {
      m.faker = null;
      if (st.draws === 1) { setDante(null); jarred.current = false; m.streak = 0; } // everybody is out of their jar, him too
    }
    if (!on) return;
    if (phase === 'INTRO') say(st.intro?.again ? 'intro-again' : 'intro', { delay: 900 });
    if (phase === 'READY' && worthBetween(round)) say('between', { delay: 900 }); // after the moo
    if (phase === 'RIDE') {
      const moment = rideMoment({ ...st, last: m.last, said: m.said });
      m.last = { winner: st.order?.find((o) => o.place === 1)?.id, first: st.out[0]?.id };
      if (moment) {
        if (moment !== 'ride') m.said.push(moment);
        say(moment, { delay: 1_900 }); // after the fanfare
      }
    }
    if (phase === 'GAME_END') {
      // With teams it's the team that wins: Lily and Ruby have that one (total/show-host.js).
      const moment = st.teams ? null : endMoment(st.end ?? {}, st);
      if (moment) say(moment, { delay: 1_900, fits: fitsDante(false) });
    }
    wait();
  }, [phase, round]);

  // Somebody can't keep quiet. It starts with the "?" on every screen.
  useEffect(() => {
    if (!fake || fake.kind !== 'host' || phase !== 'DRAW' || paused || !on) return;
    const delay = fake.at - serverNow();
    if (delay < -300 || !say('fake-out', { delay: Math.max(0, delay), split: 0 })) return;
    const m = mem.current;
    m.faker = hostLine().turns[0].who;
    if (m.faker !== 'Dante Sparks') return;
    zap.current = setTimeout(() => {
      m.danteNews = true;
      setDante(serverNow());
      const now = latest.current;
      if (now.phase !== 'DRAW' || now.timer.paused || useGame.getState().moon.bell) return;
      playSheriff(0.9);
      setTimeout(() => playJar(0.7), 900);
    }, hostBusy() + 50);
  }, [fake?.at]);

  // After the last shot of the replay, once per draw. Also when a pause came between.
  useEffect(() => {
    if (phase !== 'REPLAY' || paused || !on || !st.result) return undefined;
    const r = st.result;
    const from = r.sundown ? r.ms - TAIL.sundown + 900 : tailFrom(r) + 500;
    const t = setTimeout(() => {
      const now = latest.current;
      const m = mem.current;
      const key = `${now.round}/${now.draws}`;
      if (now.phase !== 'REPLAY' || !now.result || m.told === key) return;
      m.told = key;
      const pick = afterDraw({ result: now.result, next: now.next, payback: useGame.getState().moon.payback.length > 0, faker: m.faker, dante: m.danteNews, ownTeam: now.result.steps.some((s) => s.what === 'zap' && isMate(now, s.id, s.target)), streak: m.streak, said: m.said });
      m.streak = nextStreak(m.streak, !!pick);
      if (pick?.moment === 'dante-jarred' || now.next === 'ride') m.danteNews = false;
      if (!pick) return;
      m.said.push(pick.moment);
      // One line per color, in the order of PLAYER_COLORS. Once a game each.
      const color = playerIn(now, now.result.gone[0])?.color;
      if (pick.moment === 'color' && !m.colors.includes(color) && say('color', { only: [color] })) m.colors.push(color);
      else say(pick.moment === 'color' ? 'zap' : pick.moment, { only: pick.only ?? null });
      wait();
    }, Math.max(0, from - replayAt(st, serverNow())));
    return () => clearTimeout(t);
  }, [phase, paused, on, st.draws]);

  return dante;
}

// When Lily, Ruby and Tank talk in Total Panic and Team Panic (show-host.js says about
// what). The TV only. Every screen between games has its own hook, and a game's own
// hosts do the talking in between.
import { useEffect, useRef, useState } from 'react';
import { djBusy } from '../audio/djs.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { serverNow } from '../server-clock.js';
import { STANDINGS_STEPS } from './total-ui.jsx';
import { FAINT_LINE_AT, faintLine, gameOf, newTalk, nextStreak, noticeTeams, said, slipFalls, standingsMoment, teamMoment, whatNow, winnerLine } from './show-host.js';

const CAPTION = 60; // characters on one line
const HEARD_MS = 90_000; // back on the same screen this soon: no new hello
const say = (game, moment, opts) => sayHost(game, moment, { split: CAPTION, ...opts });

// Across screens, for one tournament.
let show = { said: [], streak: 0, told: false };
const left = {}; // screen -> what was said there, and when

function useHush(on) {
  useEffect(() => hushHost, []);
  useEffect(() => { if (!on) hushHost(); }, [on]);
}

// Setting up Total Panic, or making the teams. A DJ gets to finish.
export function useSetupHost(st) {
  const on = st.radio.djs;
  const { phase } = st;
  const latest = useRef(st);
  latest.current = st;
  const talk = useRef(null);
  if (!talk.current) {
    const was = left[phase];
    const back = was && was.room === st.roomCode && Date.now() - was.at < HEARD_MS;
    talk.current = back ? { ...was.talk, of: null } : newTalk();
  }
  useHush(on);
  useEffect(() => { if (phase === 'TEAMS') noticeTeams(talk.current, st.teams, Date.now()); }, [st.teams]);
  useEffect(() => {
    if (!on) return undefined;
    const from = Date.now() + 1500;
    const t = setInterval(() => {
      const now = Date.now();
      if (now < from || hostBusy() || djBusy()) return;
      const moment = whatNow(talk.current, latest.current, now);
      if (moment) said(talk.current, moment, now + say(gameOf(phase, moment), moment));
    }, 500);
    return () => clearInterval(t);
  }, [on]);
  useEffect(() => () => { left[phase] = { room: latest.current.roomCode, at: Date.now(), talk: talk.current }; }, []);
}

// Over the standings, once everybody has found their place.
export function useStandingsHost(st) {
  const on = st.radio.djs;
  useHush(on);
  useEffect(() => {
    const { tour } = st;
    if (tour.at === 1) show = { said: [], streak: 0, told: show.told };
    const moment = on ? standingsMoment(tour, show) : null;
    const delay = STANDINGS_STEPS.at(-1) + 900;
    const max = (st.timer.endsAt - serverNow() - delay) / 1000; // the lobby won't wait
    const spoke = !!moment && say('total', moment, { delay, max }) > 0;
    if (spoke) show.said.push(moment);
    show.streak = nextStreak(show.streak, spoke || show.told);
    show.told = false;
  }, []);
}

// Which team won a game. Returns until when (ms from now) that should stay on screen.
export function useTeamHost(st, delay) {
  const on = st.radio.djs;
  const [ms, setMs] = useState(0);
  useEffect(() => { if (!on) hushHost(); }, [on]);
  useEffect(() => {
    show.told = false;
    const moment = on && st.teams && !st.teams.off ? teamMoment(st.teams, st.tour) : null;
    if (!moment) return;
    const long = say('teams', moment, { delay });
    if (!long) return;
    show.told = true;
    setMs(long + 700);
  }, []);
  return ms;
}

// The end. First a line, then silence while they drop, the winner, and Tank with his
// blankets. Returns where Tank is: null, 'in' or 'out'.
export function useChampionHost(st, over) {
  const on = st.radio.djs;
  const [tank, setTank] = useState(null);
  const live = useRef(on);
  live.current = on;
  useHush(on);
  useEffect(() => { if (on) say('total', 'before-faint', { delay: FAINT_LINE_AT, only: [faintLine(st.tour.table)] }); }, []);
  useEffect(() => {
    if (!over || !on) return undefined;
    const timers = [];
    const after = (ms, fn) => timers.push(setTimeout(() => { if (live.current) fn(); }, ms));
    const { tour } = st;
    const line = winnerLine(tour, st.teams?.how);
    const ms = line ? say(line.game, line.moment, { delay: 1_900, only: line.only }) : 0; // after the fanfare
    if (tour.table.every((r) => r.proof)) return undefined; // nobody to tuck in
    after(ms + 1_500, () => {
      setTank('in');
      const tucking = Math.max(TUCK_MS, say('total', 'blankets', { delay: 1_300 }));
      const slip = slipFalls(tour);
      if (slip) after(tucking + 1_500, () => { after(say('total', 'betting-slip') + 1_200, () => setTank('out')); });
      else after(tucking + 1_500, () => setTank('out'));
    });
    return () => timers.forEach(clearTimeout);
  }, [over]);
  return on ? tank : null;
}
export const TUCK_MS = 5_000; // Tank's walk along everybody who fainted

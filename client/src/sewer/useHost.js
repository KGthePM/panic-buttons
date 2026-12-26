// When Kiki, Tank and Nell talk (host.js says about what). The TV only.
// Returns what Tank does: 'here' or 'bonk' on the break screen, 'out' at the end, or null.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hostLine, hushHost, sayHost } from '../audio/host.js';
import { playerIn } from '../ui.jsx';
import { DELAY, GAP, TAIL, breakMoment, endMoment, introMoment, isMiss, nextStreak, popMoment, quipsIn, readyMoment } from './host.js';
import { playBonk } from './sewerSounds.js';

const GAME = 'sewer-slap';
const AFTER = 500; // a breath between the last word and what comes next
const CAPTION = 60; // characters on one line
const REPLAY = 2_400; // the best slap in slow motion comes first
export const HAND = 600; // the hand takes this long to come down on Tank (sewer.css)
const newGame = () => ({ said: [], colors: [], streak: 0, best: null, king: null });
const newRound = () => ({ quips: 0, quietUntil: 0, misses: {}, cops: {} });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const paused = st.timer.paused;
  const last = useGame((g) => g.sewer.last);
  const knockout = useGame((g) => g.sewer.knockout);
  const king = useGame((g) => g.sewer.king);
  const [tank, setTank] = useState(null);
  const latest = useRef(st);
  latest.current = st;
  const mem = useRef(newGame());
  const live = useRef(newRound());
  const timers = useRef([]);
  const say = (moment, opts) => sayHost(GAME, moment, { split: CAPTION, ...opts });
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));
  const quiet = () => { timers.current.forEach(clearTimeout); timers.current = []; hushHost(); setTank(null); };

  // The game waits for the punchline, never during a round.
  const wait = () => {
    const now = latest.current;
    const ms = hostBusy();
    if (!ms || !['INTRO', 'READY', 'BREAK'].includes(now.phase)) return;
    if (now.phase === 'INTRO' || serverNow() + ms + AFTER > now.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase: now.phase, round: now.round, ms: ms + AFTER });
  };

  useEffect(() => quiet, []);
  useEffect(() => { if (!on || paused) quiet(); }, [on, paused]);

  useEffect(() => {
    quiet(); // skipped, or the bell
    if (phase === 'INTRO' || (phase === 'READY' && round === 1)) mem.current = newGame();
    const m = mem.current;
    const { cops } = live.current;
    if (phase === 'READY') live.current = newRound();
    if (phase === 'READY' && st.roundType === 'sudden') m.king = null;
    const ring = st.players.filter((p) => st.ring.includes(p.id));
    const { difficulty } = st.settings ?? {};
    const b = { round, players: ring, result: st.result, cops, lastBest: m.best, difficulty };
    if (phase === 'BREAK') m.best = st.result?.best?.by ?? null;
    if (!on || paused) return;

    if (phase === 'INTRO') say(introMoment(st), { delay: 900 });
    if (phase === 'READY') {
      const moment = readyMoment(st);
      if (moment) say(moment, { delay: moment === 'mayhem' ? 1_500 : 600 }); // the King roars first
    }
    if (phase === 'LIVE' && st.roundType === 'normal' && round > 1 && Math.random() < 0.6) {
      later(8_000 + Math.random() * 12_000, () => quip('live', 0));
    }
    if (phase === 'BREAK') {
      const moment = breakMoment(b, m);
      m.streak = nextStreak(m.streak, !!moment);
      if (moment) {
        m.said.push(moment);
        // One line per color, in the order of PLAYER_COLORS. Once a game each.
        const color = playerIn(st, st.result.best?.by)?.color;
        if (moment === 'color' && !m.colors.includes(color) && say('color', { delay: REPLAY, only: [color] })) m.colors.push(color);
        else if (moment === 'tank-bonked') {
          later(REPLAY, () => setTank('bonk'));
          later(REPLAY + HAND, () => playBonk(0.75));
          say(moment, { delay: REPLAY + HAND + 260 });
        } else say(moment === 'color' ? 'between' : moment, { delay: REPLAY });
        if (moment !== 'tank-bonked' && hostLine()?.turns.some((t) => t.who === 'Tank')) later(REPLAY - 100, () => setTank('here'));
      }
    }
    if (phase === 'GAME_END') {
      // With teams it's the team that wins: Lily and Ruby have that one (total/show-host.js).
      const moment = st.teams ? null : endMoment({ ...st.end, players: ring, king: m.king, difficulty });
      if (moment) say(moment, { delay: 1_900 });
      // Stuck to the very end, unless this is the line where he gets out.
      if (hostLine()?.turns.some((t) => t.text.startsWith('I\'m out!'))) later(1_900, () => setTank('out'));
    }
    wait();
  }, [phase, round]);

  // A few words during a round, if there's room for them.
  const quip = (moment, delay) => {
    const now = latest.current;
    const l = live.current;
    const t = serverNow();
    if (now.phase !== 'LIVE' || now.timer.paused || !now.radio.djs || hostBusy()) return;
    if (l.quips >= quipsIn(now) || t < l.quietUntil || t + delay + TAIL > now.timer.endsAt) return;
    if (!say(moment, { delay })) return;
    l.quips += 1;
    l.quietUntil = t + GAP;
  };
  useEffect(() => {
    if (!last || phase !== 'LIVE') return;
    const l = live.current;
    const { id, kind, done } = last;
    if (isMiss(last)) l.misses[id] = (l.misses[id] ?? 0) + 1;
    else if (done.why === 'hit' && kind !== 'cop') l.misses[id] = 0;
    if (done.why === 'hit' && kind === 'cop') l.cops[done.by] = (l.cops[done.by] ?? 0) + 1;
    const moment = popMoment(last, { misses: l.misses[id], king });
    if (moment) quip(moment, DELAY[moment]);
  }, [last]);

  useEffect(() => { if (phase === 'LIVE' && king) mem.current.king = king; }, [king, phase]);
  useEffect(() => { // whatever they were saying
    if (knockout && phase === 'LIVE' && on && !paused) say('knockout', { delay: DELAY.knockout });
  }, [knockout]);

  return tank;
}

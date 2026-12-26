// When the Leftys talk (host.js says about what). The TV only.
import { useEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { hostBusy, hostNow, hushHost, sayHost } from '../audio/host.js';
import { playerIn } from '../ui.jsx';
import { isMate } from '../teams/teams.jsx';
import { afterBoom, complaint, endMoment, liveTalk, nextStreak, worthStatic } from './host.js';

const GAME = 'hot-wire';
const AFTER = 400; // a breath between the last word and what comes next
const CAPTION = 40; // characters that fit on the wire's ring
const newGame = () => ({ said: [], colors: [], streak: 0, spoke: false, talked: false, before: null, next: null, passes: null });

export function useHost(st) {
  const { phase, round } = st;
  const on = st.radio.djs;
  const paused = st.timer.paused;
  const wire = useGame((s) => s.wire);
  const latest = useRef(st);
  latest.current = st;
  const mem = useRef(newGame());
  const say = (moment, opts) => {
    const ms = sayHost(GAME, moment, { split: CAPTION, ...opts });
    if (ms) mem.current.spoke = true;
    return ms;
  };

  useEffect(() => hushHost, []);
  useEffect(() => { if (!on || paused) hushHost(); }, [on, paused]);

  // First the passes, so the last one counts when the boom comes with it.
  const pass = wire.pass;
  useEffect(() => { if (pass) mem.current.passes?.push(pass); }, [pass?.n]);

  // Two wires, and one has blown: that cuts them off too. They complain later.
  const early = phase === 'LIVE' ? st.booms?.length ?? 0 : 0;
  useEffect(() => {
    if (!early) return;
    mem.current.cut = hostNow()?.who ?? mem.current.cut;
    hushHost();
  }, [early]);

  useEffect(() => {
    const cut = phase === 'BOOM' ? hostNow()?.who ?? mem.current.cut : null;
    hushHost(); // the boom, or the host skipped ahead: other phases wait for the last word
    if (phase === 'INTRO' || (phase === 'ARM' && round === 1)) mem.current = newGame();
    const m = mem.current;
    if (phase === 'ARM') {
      m.streak = nextStreak(m);
      Object.assign(m, { spoke: false, planned: false, next: null, passes: [], cut: null });
    }
    if (phase === 'LIVE') {
      const talk = on && liveTalk({ round, difficulty: st.settings.difficulty, streak: m.streak, talked: m.talked });
      m.planned = !!talk;
      if (!talk) return undefined;
      const t = setTimeout(() => {
        const now = latest.current;
        if (now.phase !== 'LIVE' || now.timer.paused || !now.radio.djs || hostBusy()) return;
        if (say(talk.moment)) m.talked = true;
      }, talk.at);
      return () => clearTimeout(t);
    }
    if (phase === 'BOOM' && st.boom) {
      const { boom, maxLives, clutch } = st;
      const left = Object.values(st.lives ?? {}).filter((n) => n > 0).length;
      const passes = m.passes?.filter((p) => p.w === boom.w) ?? null; // the wire that blew
      const last = passes?.at(-1);
      const ownTeam = !!last && last.to === boom.id && isMate(st, last.from, boom.id);
      m.next = afterBoom({ ownTeam, cut: !!cut, spoke: m.spoke, streak: m.streak, said: m.said, round, boom, left, maxLives, clutch, jammed: st.wire?.jammed, passes, before: m.before });
      m.before = boom.id;
      if (m.next?.moment === 'interrupted') m.next.only = complaint(cut);
      if (on && m.next?.when === 'BOOM') {
        // One line per color, in the order of PLAYER_COLORS. Once a game each.
        const color = playerIn(st, boom.id)?.color;
        const fresh = m.next.moment === 'color' && !m.colors.includes(color) && say('color', { delay: 1_100, only: [color] });
        if (fresh) m.colors.push(color);
        else say(m.next.moment === 'color' ? 'boom' : m.next.moment, { delay: 1_100 });
      }
    }
    if (phase === 'BREAK' && on && m.next?.when === 'BREAK') {
      const { moment, only } = m.next;
      if (!['between', 'interrupted'].includes(moment)) m.said.push(moment);
      say(moment, { delay: 900, only });
    }
    if (phase === 'INTRO' && on) sayHost(GAME, st.intro?.again ? 'intro-again' : 'intro', { delay: 900, split: CAPTION });
    if (phase === 'GAME_END' && on) {
      // With teams it's the team that wins: Lily and Ruby have that one (total/show-host.js).
      const moment = st.teams ? null : endMoment(st.end ?? {}, st);
      if (moment) say(moment, { delay: 1_800 });
    }
    return undefined;
  }, [phase, round]);

  // A Spark jammed somebody. That's on the screen already; nobody says who did it.
  const jams = phase === 'LIVE' ? wire.jammed.length : 0;
  useEffect(() => {
    if (jams && on && !paused && !hostBusy() && worthStatic(mem.current)) say('static', { delay: 600 });
  }, [jams]);

  // The game waits for the punchline. Never while the wire is live.
  useEffect(() => {
    const ms = hostBusy();
    if (!on || paused || !ms || !['INTRO', 'BOOM', 'BREAK'].includes(phase)) return;
    if (phase === 'INTRO' || serverNow() + ms + AFTER > st.timer.endsAt + 100) socket.emit('tv:hostTalks', { phase, round, ms: ms + AFTER });
  }, [phase, round, phase === 'INTRO' ? null : st.timer.endsAt]);
}

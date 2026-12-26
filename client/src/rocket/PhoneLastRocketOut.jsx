// Last Rocket Out on the phone: dark and WAIT, until it flips to pale with rocks
// to tap. Every tap counts, also the ones that come too early.
import { endTitle, teamWon } from '../teams/teams.jsx';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { vibrate } from '../audio/sound.js';
import { playTick } from '../audio/uiSounds.js';
import { RedButton, colorOf, playerIn } from '../ui.jsx';
import { listNames, nameIn, seconds, signed } from '../words.js';
import { inAir, isTaken, lavaStage, momentsOf, onEarly, onLeap, phoneStage, readTap, spotsFor } from './rocket-state.js';
import { launchTitle, placeOf, runTitle, winnersOf } from './rocket-ui.js';
import { Astronaut } from './figures.jsx';
import { playBounce, playBurp, playLeap, playSafe, playSlip, playSplash, playWhoomp, playWon, useRumble } from './rocketSounds.js';

export default function PhoneLastRocketOut({ st, priv }) {
  const id = priv.playerId;
  let screen;
  // The TV is talking. The host may have heard it before.
  if (st.phase === 'INTRO') screen = <Still><h1>Listen to Sunny</h1><Me st={st} id={id} pose="rk-stand" /><p>She’s on the TV, with Sebastian. Miles is on his way.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (st.phase === 'READY') screen = <Ready st={st} id={id} />;
  else if (st.phase === 'LAUNCH') screen = <Launch st={st} id={id} />;
  else if (st.phase === 'SPLASH') screen = <Splash st={st} id={id} />;
  else if (st.alive.includes(id)) screen = <Jump st={st} id={id} />;
  else if (priv.spectator) screen = <Spectator st={st} priv={priv} />;
  else screen = <Still><h1>You’re in the next run</h1><p>Watch how they do it.</p></Still>;
  return <div className="phone rk" style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}
const Still = ({ className = '', children }) => <div className={`rk-still ${className}`}>{children}</div>;
const Me = ({ st, id, pose }) => <svg className={`rk-me ${pose}`} viewBox="-70 -136 140 146" aria-hidden="true"><Astronaut color={colorOf(st, id)} /></svg>;

function Ready({ st, id }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.5); }, [secondsLeft]);
  return <Still><h1>{runTitle(st).replace(/^r/, 'R')}</h1><Me st={st} id={id} pose="rk-crouch" /><p>Wait for the calm. Then tap a rock.</p></Still>;
}

// ---------- jumping ----------
// The host's sheets and crown keep their own touches.
const NOT_GAME = '.sheet-back, .bar, .remote';

function Jump({ st, id }) {
  const s = useGame((g) => g.rocket);
  const { paused } = st.timer;
  const now = useServerTime(momentsOf(s, id));
  const stage = paused ? 'paused' : phoneStage(s, id, now);
  const lava = lavaStage(s, now);
  const grid = stage === 'rocks' || stage === 'air';

  // Reactions count from when this phone showed the rocks.
  const shown = useRef({ n: null, at: 0 });
  useLayoutEffect(() => { if (stage === 'rocks' && shown.current.n !== s.calm.n) shown.current = { n: s.calm.n, at: serverNow() }; }, [stage, s.calm?.n]);

  const live = useRef(null);
  live.current = (rock, at) => {
    const { rocket, updateRocket } = useGame.getState();
    if (paused || !socket.connected) return; // a tap that arrives later could only confuse
    const tap = readTap(rocket, id, rock, at);
    if (!tap) return;
    if (tap.what === 'jump') {
      const { n } = rocket.calm;
      if (shown.current.n !== n) return;
      socket.emit('player:jump', { n, rock, r: Math.max(0, at - shown.current.at) });
      updateRocket((x) => onLeap(x, { n, rock, id }, at));
      playLeap();
      vibrate(30);
      return;
    }
    socket.emit('player:early', tap.what === 'again' ? { n: rocket.calm.n, r: tap.r } : { at });
    updateRocket((x) => onEarly(x, id, tap));
    playSlip();
    vibrate(160);
  };
  useEffect(() => {
    // On the window: on WAIT the whole screen counts, also around the words.
    const down = (e) => {
      if (e.target.closest?.(NOT_GAME) || e.button) return;
      const ago = Math.min(200, Math.max(0, performance.now() - e.timeStamp)); // a busy phone hears of a tap late
      live.current(e.target.closest?.('[data-rock]')?.dataset.rock ?? null, serverNow() - ago);
    };
    window.addEventListener('pointerdown', down);
    return () => window.removeEventListener('pointerdown', down);
  }, []);
  const byKey = (e) => { if (e.detail === 0) live.current(e.currentTarget.dataset.rock, serverNow()); };

  useRumble(lava === 'churn' && !paused, 0.55, st.final ? 12_000 : 0);
  useEffect(() => {
    if (paused) return;
    if (lava === 'calm') { playWhoomp(); vibrate(60); }
    if (lava === 'burp') playBurp(0.8);
  }, [lava]);
  useEffect(() => { if (stage === 'safe') playSafe(); }, [stage]);
  const bounced = s.backs[id]?.at ?? 0;
  useEffect(() => { if (bounced) { playBounce(); vibrate([40, 40, 40]); } }, [bounced]);

  if (grid) {
    const hint = stage === 'air' ? 'In the air…' : bounced ? 'Too late! Jump again' : st.final ? 'One seat!' : 'Tap a rock!';
    return (
      <div className="rk-play rocks" data-stage={stage}>
        <p className="rk-hint" aria-live="polite">{hint}</p>
        {s.calm.final ? <button type="button" className="rk-seat" data-rock="A" onClick={byKey}><RedButton down={isTaken(s.calm.rocks.A)}>Rocket</RedButton></button>
          : s.spots && <Rocks s={s} id={id} byKey={byKey} />}
      </div>
    );
  }
  const word = { wait: 'Wait', burp: '?', slipped: 'Slipped!', safe: 'Safe!', over: 'Too late', paused: 'Paused' }[stage];
  const small = {
    wait: st.final ? 'The last jump. One seat.' : st.replay ? 'Nobody jumped. Once more!' : `${st.alive.length} left, ${st.alive.length - 1} ${st.alive.length === 2 ? 'rock' : 'rocks'}`,
    burp: 'Don’t tap!',
    slipped: lava === 'calm' ? 'Hands off, or it takes longer' : 'Your rocks will come late',
    safe: st.final ? 'You’re in the rocket' : `Rock ${Object.entries(s.calm?.rocks ?? {}).find(([, k]) => k.owner === id)?.[0] ?? ''}`,
  }[stage];
  return (
    <div className={`rk-play ${stage}`} data-stage={stage}>
      {['wait', 'paused'].includes(stage) && <Cracks />}
      <b key={stage} className="rk-word" style={{ '--len': Math.max(...word.split(' ').map((w) => w.length)) }}>{word}</b>
      <p className="rk-small">{small}</p>
    </div>
  );
}

function Rocks({ s, id, byKey }) {
  const mine = inAir(s, id);
  const places = spotsFor(Object.keys(s.calm.rocks).length);
  return (
    <div className={`rk-grid of${places}`}>
      {Object.entries(s.calm.rocks).map(([letter, k]) => {
        const cols = places === 6 ? 2 : 3;
        const at = s.spots[letter];
        return (
          <button
            key={letter} type="button" data-rock={letter} aria-disabled={isTaken(k)} onClick={byKey}
            className={`rk-rock ${mine === letter ? 'mine' : isTaken(k) ? 'taken' : ''}`}
            style={{ gridColumn: (at % cols) + 1, gridRow: Math.floor(at / cols) + 1 }}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 26 L26 6 L70 4 L93 20 L96 66 L80 93 L34 96 L6 78 Z" /></svg>
            <b>{letter}</b>
          </button>
        );
      })}
    </div>
  );
}
const Cracks = () => (
  <svg className="rk-cracks" viewBox="0 0 390 780" preserveAspectRatio="none" aria-hidden="true">
    <path d="M-10 90 L70 140 L120 90 L210 150 L280 100 L400 170 M70 140 L50 250 L-10 300 M280 100 L300 10 M50 250 L110 300 M400 520 L320 560 L300 650 L190 690 L150 790 M320 560 L250 530 M300 650 L400 720 M-10 560 L60 600 L70 690 L-10 740 M60 600 L130 570" />
  </svg>
);

// ---------- Spectators ----------
function Spectator({ st, priv }) {
  const s = useGame((g) => g.rocket);
  const now = useServerTime(momentsOf(s));
  const lava = lavaStage(s, now);
  const { paused } = st.timer;
  const final = st.final;
  // It doesn't go grey when a calm is announced, only when it's there: otherwise
  // Spectators would see it coming.
  const can = priv.canBurp && !s.burpUsed && lava === 'churn' && !paused;
  const burp = () => { if (can && socket.connected) { vibrate(40); socket.emit('player:burp'); } };
  useEffect(() => { if (s.burpUsed?.mine) playBurp(0.5); }, [s.burpUsed]);
  const text = final ? 'The last jump. Watch the TV!' : s.burpUsed ? (s.burpUsed.mine ? 'It’s bubbling… did anyone slip?' : 'Somebody else burped this time.') : lava !== 'churn' ? 'Wait until the lava churns again.' : 'Fake a calm. Whoever taps, slips, and you get +1.';
  return (
    <Still className="rk-spec">
      <h1>You’re a Spectator</h1>
      {!final && <button type="button" className="rk-burp" disabled={!can} onPointerDown={burp} onClick={(e) => { if (e.detail === 0) burp(); }}><Bubble /><b>{s.burpUsed ? 'Burped' : 'Burp'}</b></button>}
      <p>{text}</p>
      <MiniLake st={st} s={s} up={lava === 'calm' || lava === 'over'} />
    </Still>
  );
}
export const Bubble = () => <svg viewBox="0 0 120 90" aria-hidden="true" stroke="#161310" strokeWidth="7"><circle cx="58" cy="50" r="34" fill="#FF7A1F" /><path d="M40 44 A20 20 0 0 1 56 30" stroke="#FFFDF5" strokeLinecap="round" fill="none" /><circle cx="102" cy="26" r="12" fill="#FFB52E" /><circle cx="16" cy="18" r="9" fill="#FFB52E" /></svg>;

function MiniLake({ st, s, up }) {
  const rocks = up && s.calm ? Object.entries(s.calm.rocks) : [];
  const gone = new Set(rocks.map(([, k]) => k.owner));
  const x = (i, n) => 165 + (i - (n - 1) / 2) * Math.min(48, 300 / n);
  return (
    <svg className={`rk-mini ${up ? 'calm' : ''}`} viewBox="0 0 330 104" role="img" aria-label={`${st.alive.length} players left`}>
      {rocks.map(([l, k], i) => <g key={l}><rect x={x(i, rocks.length) - 15} y="10" width="30" height="30" rx="8" fill={k.owner ? colorOf(st, k.owner) : '#2E2629'} stroke="#161310" strokeWidth="3" /><text x={x(i, rocks.length)} y="32" fill={k.owner ? '#161310' : '#FFFDF5'}>{l}</text></g>)}
      {st.alive.map((p, i) => <circle key={p} cx={x(i, st.alive.length)} cy="74" r="14" fill={colorOf(st, p)} opacity={gone.has(p) ? 0.25 : 1} stroke="#161310" strokeWidth="3" />)}
    </svg>
  );
}

// ---------- after a jump ----------
function Splash({ st, id }) {
  const r = st.result;
  const fell = r?.fallen.includes(id);
  useEffect(() => { if (fell) { playSplash(); vibrate(300); } }, []);
  if (fell) return <Still className="grey"><h1 className="rk-big">Splash!</h1><p>You fell in. Now you can burp.</p></Still>;
  const quick = r?.fastest.id === id && <p className="rk-bonus">+1 Quickest jump: {seconds(r.fastest.ms)}</p>;
  if (r?.landed.includes(id)) return <Still className="mine"><h1 className="rk-big">Safe!</h1>{quick}</Still>;
  return <Still><h1>{r?.fallen.length ? `${listNames(r.fallen.map((f) => nameIn(st, f)))} fell in` : 'Next jump'}</h1></Still>;
}

function Launch({ st, id }) {
  const mine = st.order?.find((o) => o.id === id);
  const won = winnersOf(st).includes(id);
  useEffect(() => { if (won) playWon(0.8); else if (st.result?.fallen.includes(id)) playSplash(0.6); }, []);
  return (
    <Still className={won ? 'mine' : ''}>
      <h1>{won ? (winnersOf(st).length > 1 ? 'You share the rocket!' : 'You got the rocket!') : launchTitle(st)}</h1>
      <Me st={st} id={id} pose={won ? 'rk-leap' : 'rk-wave'} />
      {mine && <b className="rk-gain">{signed(mine.points)}</b>}
      {mine && !won && <p>Place {mine.place} of {st.order.length} this run</p>}
      <p>{playerIn(st, id)?.score ?? 0} points in all</p>
    </Still>
  );
}

function End({ st, id }) {
  const { winners = [], stats = {} } = st.end ?? {};
  const won = endTitle(st, id) ? teamWon(st, id) : winners.includes(id);
  const me = playerIn(st, id);
  const s = stats[id];
  useEffect(() => { if (won) playWon(); }, []);
  const title = endTitle(st, id) ?? (won ? (winners.length > 1 ? 'You share the win!' : 'You win!') : winners.length ? `${listNames(winners.map((w) => nameIn(st, w)))} ${winners.length > 1 ? 'win' : 'wins'}` : 'Game over');
  return (
    <Still className={`rk-end ${won ? 'mine' : ''}`}>
      <h1>{title}</h1>
      <p>Place {placeOf(st, me)}</p>
      <div className="stat-card">
        <div className="stat"><span className="stat-num">{me?.score ?? 0}</span><span className="dim">points</span></div>
        <div className="stat"><span className="stat-num">{s?.slips ?? 0}</span><span className="dim">slips</span></div>
        {s?.best != null && <div className="stat"><span className="stat-num">{seconds(s.best)}</span><span className="dim">fastest</span></div>}
      </div>
    </Still>
  );
}

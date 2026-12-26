// Sewer Slap on the phone: a manhole, seen from above at arm's length. In play
// the whole screen is the target and words are two at most.
import { endTitle, teamWon } from '../teams/teams.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { serverNow } from '../server-clock.js';
import { vibrate } from '../audio/sound.js';
import { playSmash, playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { GATOR_SLAPS, STREAK, TAP_GAP, isHot, momentsOf, onTap, phoneView, readTap } from './sewer-state.js';
import { playBonk, playChirp, playCoins, playCreak, playFanfare, playFrozen, playGiggle, playPop, playRobbed, playShimmer, playSnap, playWhistle, playYank, useRumble } from './sewerSounds.js';
import { useServerTime } from '../useServerTime.js';
import { fit, listNames, nameIn, seconds, signed } from '../words.js';
import { Folk, Hand, LidTop, Peek } from './folk.jsx';
import { placeOf } from './sewer-ui.jsx';

export default function PhoneSewerSlap({ st, priv }) {
  const id = priv.playerId;
  const seated = st.ring.includes(id);
  let screen;
  // The TV is talking. The host may have heard it before.
  if (st.phase === 'INTRO') screen = <div className="sw-still"><h1>Listen to Kiki</h1><Lid st={st} id={id} /><p>She’s on the TV. Tank is stuck in a manhole.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</div>;
  else if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (st.phase === 'RING') screen = <Ring st={st} priv={priv} />;
  else if (!seated) screen = <Late st={st} />;
  else if (st.phase === 'READY') screen = <Ready st={st} priv={priv} />;
  else if (st.phase === 'BREAK') screen = <Break st={st} id={id} />;
  else screen = <Play st={st} priv={priv} />;
  return <div className="phone sw" style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}

function Lid({ st, id, score, className = '', children }) {
  const name = nameIn(st, id);
  return (
    <svg className={`sw-lid ${className}`} viewBox="-100 -100 200 200" aria-hidden="true">
      <LidTop color={colorOf(st, id)}>
        <text className="sw-lid-name" y={score === undefined ? 9 : -14} fontSize={fit(name, 27, 142)}>{name}</text>
        {score !== undefined && <text className="sw-lid-score" y="36">{score}</text>}
        {children}
      </LidTop>
    </svg>
  );
}
// Who's beside you, so a wrong ring is spotted before it counts.
const Beside = ({ st, priv }) => (
  <div className="sw-beside">
    <span style={{ color: colorOf(st, priv.left) }}><Arrow side="left" />{nameIn(st, priv.left)}</span>
    {priv.right !== priv.left && <span style={{ color: colorOf(st, priv.right) }}>{nameIn(st, priv.right)}<Arrow side="right" /></span>}
  </div>
);
const Arrow = ({ side }) => (
  <svg className={`sw-arrow ${side}`} viewBox="0 0 100 100" aria-hidden="true"><path d="M6 50 L52 8 V32 H94 V68 H52 V92 Z" /></svg>
);

// ---------- the ring ----------
function Ring({ st, priv }) {
  const { ring } = st;
  const id = priv.playerId;
  const seated = ring.includes(id);
  const isHost = st.hostId === id;
  // People are still smashing the red button when this comes up.
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 900); return () => clearTimeout(t); }, []);
  const host = playerIn(st, st.hostId);
  const wait = !ring.length && !isHost && host?.connected;
  const tap = () => {
    if (!ready || wait || seated) return;
    playSmash();
    vibrate(40);
    socket.emit('player:ringTap');
  };
  if (seated) {
    return (
      <div className="sw-still">
        <h1>You’re number {ring.indexOf(id) + 1}</h1>
        <Lid st={st} id={id} className="you" score="You" />
        {st.ringDone ? <Beside st={st} priv={priv} /> : <p>{`Now whoever sits left of ${nameIn(st, ring.at(-1))}.`}</p>}
        {isHost && <button className="btn" onClick={() => socket.emit('player:redoRing')}>Redo ring</button>}
      </div>
    );
  }
  const last = nameIn(st, ring.at(-1));
  return (
    <button type="button" className="sw-still sw-ringtap" onPointerDown={tap} onClick={(e) => { if (e.detail === 0) tap(); }}>
      <h1>{wait ? `${host.name} taps first` : !ring.length ? 'You go first. Tap!' : `Sitting left of ${last}? Tap!`}</h1>
      <Lid st={st} id={id} />
      <p>{wait ? 'Lay your phone face up in the ring.' : 'Phones face up in a circle, a little apart.'}</p>
    </button>
  );
}

function Late({ st }) {
  const full = st.ring.length >= st.maxPlayers;
  return (
    <div className="sw-still">
      <h1>{full ? 'You’re in the next game' : 'You’re in next round'}</h1>
      <p>{full ? `The ring is full with ${st.maxPlayers} phones.` : `Put your phone between ${nameIn(st, st.ring.at(-1))} and ${nameIn(st, st.ring[0])}.`}</p>
    </div>
  );
}

function Ready({ st, priv }) {
  const { secondsLeft } = useClock(st.timer);
  const id = priv.playerId;
  const tied = st.roundType === 'sudden' && st.contenders.includes(id);
  const title = { normal: `Round ${st.round}`, mayhem: 'Double points!', sudden: tied ? 'Gold only!' : 'You’re watching' }[st.roundType];
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.5); }, [secondsLeft]);
  return (
    <div className="sw-still">
      <h1>{title}</h1>
      <Lid st={st} id={id} score={playerIn(st, id)?.score ?? 0} />
      <Beside st={st} priv={priv} />
    </div>
  );
}

// ---------- the round ----------
function Play({ st, priv }) {
  const sewer = useGame((s) => s.sewer);
  const id = priv.playerId;
  const paused = st.timer.paused;
  // No neighbors, no arrows: stealing is switched off on the server for now.
  const seat = { id, left: st.yanks ? priv.left : null, right: st.yanks ? priv.right : null, plays: st.roundType !== 'sudden' || st.contenders.includes(id) };
  const now = useServerTime([...momentsOf(sewer.pops), sewer.freeze?.until ?? 0]);
  const view = phoneView(sewer, seat, now);
  const { open, slapped, rumble, arrows, frozen } = view;

  // How far behind the plan this phone was in showing each pop. Its reactions
  // count from what the player could see. An arrow that was hidden behind an
  // open lid gets no such discount.
  const lag = useRef({});
  const shown = [open, ...arrows.map((a) => a.pop)].filter(Boolean).map((p) => p.n).join();
  useLayoutEffect(() => {
    for (const p of [open, ...arrows.map((a) => a.pop)]) {
      if (!p || p.n in lag.current) continue;
      const late = serverNow() - p.at;
      lag.current[p.n] = late > 0 && late <= 120 ? late : 0;
    }
  }, [shown]);

  const lastTap = useRef(-Infinity);
  const live = useRef(null);
  live.current = { seat, paused };
  useEffect(() => {
    // On the window, not a button: the host's corner button must not be a hole
    // in the slap target. Only sheets and bars keep their taps.
    const down = (e) => {
      if (live.current.paused || e.target.closest?.('.sheet-back, .bar')) return;
      const t = performance.now();
      const ago = Math.min(200, Math.max(0, t - e.timeStamp)); // a busy phone hears of a tap late
      if (t - ago - lastTap.current < TAP_GAP) return;
      lastTap.current = t - ago;
      const at = serverNow() - ago;
      const side = e.clientX < window.innerWidth / 2 ? 'left' : 'right';
      const { sewer: s, updateSewer } = useGame.getState();
      const tap = readTap(s, live.current.seat, side, at);
      if (!tap) return;
      const { what, pop } = tap;
      const r = what === 'early' ? at - pop.at : Math.max(0, at - pop.at - (lag.current[pop.n] ?? 0));
      socket.emit(what === 'yank' ? 'player:yank' : 'player:slap', { n: pop.n, r });
      updateSewer((x) => onTap(x, pop.n, what, at));
      // Up a step for every hit in a row, and for every slap on a Gator.
      if (what === 'slap') { playBonk(1, pop.kind === 'cop' ? 0 : (s.streaks[live.current.seat.id] ?? 0) + (s.slaps[pop.n] ?? 0)); vibrate(35); }
      if (what === 'yank') { playYank(0.8); vibrate(20); }
    };
    window.addEventListener('pointerdown', down);
    return () => window.removeEventListener('pointerdown', down);
  }, []);

  // What just happened to this player, on top for a moment.
  const [splat, setSplat] = useState(null); // { n, text, tone }
  useRumble(!!rumble && !paused);
  useEffect(() => {
    if (!open || slapped) return;
    setSplat(null);
    ({ golden: playShimmer, cop: playChirp, gator: playSnap, fake: playCreak }[open.kind] ?? playPop)();
  }, [open?.n]);

  const { last, freeze, knockout } = sewer;
  useEffect(() => {
    if (!last) return;
    const { done, n } = last;
    if (done.why === 'hit' && done.by === id) {
      setSplat({ n, text: signed(done.points + done.bonus), tone: done.bonus ? 'golden' : last.kind }); // the TV says why
      if (done.bonus) playCoins();
      if (last.kind === 'cop') { playWhistle(); vibrate([80, 50, 160]); } else if (last.kind === 'golden' && !done.bonus) playCoins();
    } else if (last.id !== id) return;
    else if (done.why === 'hit' && last.kind !== 'cop') { setSplat({ n, text: 'Stolen!', tone: 'bad' }); playRobbed(); }
    else if (done.why === 'fooled' || (done.why === 'escaped' && !['cop', 'fake'].includes(last.kind))) playGiggle();
  }, [last]);
  useEffect(() => {
    if (knockout?.by === id) { setSplat({ n: 'ko', text: 'Knockout! +3', tone: 'golden' }); playCoins(); }
  }, [knockout]);
  useEffect(() => { if (frozen) { playFrozen(); vibrate(200); } }, [freeze?.from, frozen]);

  const score = sewer.scores[id] ?? playerIn(st, id)?.score ?? 0;
  const lidUp = open && !slapped;
  const streak = sewer.streaks[id] ?? 0;
  const hot = isHot(sewer, id);
  const slaps = open ? sewer.slaps[open.n] ?? 0 : 0;
  return (
    <div className={`sw-play ${rumble && !paused ? 'rumbling' : ''} ${frozen ? 'frozen' : ''} ${hot ? 'hot' : ''}`} data-seat={seat.plays ? 'plays' : 'watches'}>
      <Lid st={st} id={id} score={score}>
        {streak > 0 && Array.from({ length: STREAK }, (_, i) => <circle key={i} className={`sw-pip ${i < streak % STREAK || (hot && streak % STREAK === 0) ? 'on' : ''}`} cx={(i - 2) * 21} cy="59" r="8" />)}
      </Lid>
      {open?.kind === 'fake' && !slapped && <svg className="sw-lid sw-peek-lid" viewBox="-100 -100 200 200" aria-hidden="true"><Peek color={colorOf(st, id)} /></svg>}
      {open && open.kind !== 'fake' && (
        <div key={open.n} className={`sw-pop ${open.kind} ${slapped ? 'slapped' : ''}`} data-n={open.n} data-kind={open.kind}>
          <svg viewBox="-116 -116 232 232" aria-hidden="true"><g key={slaps} className={slaps && !slapped ? 'sw-chomp' : ''}><Folk kind={open.kind} look={open.n} /></g></svg>
          {open.kind === 'gator' && !slapped && <b className="sw-left">{GATOR_SLAPS - slaps}</b>}
        </div>
      )}
      {arrows.length > 0 && (
        <div className="sw-yanks">
          {[...arrows].sort((a) => (a.side === 'left' ? -1 : 1)).map((a) => (
            <div key={a.pop.n} className={`sw-yank ${a.side} ${a.tapped ? 'tapped' : ''}`} data-n={a.pop.n} style={{ '--pc': colorOf(st, a.pop.id) }}>
              <Arrow side={a.side} /><b>Yank</b>
            </div>
          ))}
        </div>
      )}
      {splat && !lidUp && <div key={splat.n} className={`sw-splat ${splat.tone}`}><Blot /><b style={{ '--len': splat.text.length }}>{splat.text}</b></div>}
      {frozen && <div className="sw-frozen"><b>{{ early: 'Too soon', late: 'Too late', fooled: 'Fooled!' }[freeze.why] ?? 'Frozen'}</b></div>}
      {!seat.plays && <p className="sw-watch">Sudden death. Watch {listNames(st.contenders.map((c) => nameIn(st, c)))}!</p>}
      {paused && <div className="sw-frozen"><b>Paused</b></div>}
    </div>
  );
}
const Blot = () => (
  <svg viewBox="-100 -100 200 200" aria-hidden="true"><path d="M0 -84 C22 -88 24 -60 44 -62 C70 -72 86 -50 70 -32 C62 -14 96 -12 92 10 C86 34 58 14 56 34 C62 58 40 74 24 58 C10 50 8 92 -14 88 C-32 82 -16 58 -36 54 C-60 66 -84 50 -70 28 C-62 14 -96 16 -94 -8 C-90 -28 -62 -16 -58 -32 C-66 -58 -44 -74 -28 -60 C-14 -54 -18 -82 0 -84 Z" /></svg>
);

// ---------- between rounds and after ----------
function Break({ st, id }) {
  const me = playerIn(st, id);
  const gain = st.result?.deltas[id] ?? 0;
  return (
    <div className="sw-still">
      <h1>{signed(gain)} this round</h1>
      <Lid st={st} id={id} score={me?.score ?? 0} />
      <p>Place {placeOf(st, me)} of {st.ring.length}</p>
      {st.hostId === id && <button className="btn" onClick={() => socket.emit('player:redoRing')}>Redo ring</button>}
    </div>
  );
}

function End({ st, id }) {
  const { winners = [], stats = {} } = st.end ?? {};
  const won = endTitle(st, id) ? teamWon(st, id) : winners.includes(id);
  const me = playerIn(st, id);
  const s = stats[id];
  useEffect(() => { if (won) playFanfare(); }, []);
  const title = endTitle(st, id) ?? (won ? (winners.length > 1 ? 'You share the win!' : 'You win!') : winners.length ? `${listNames(winners.map((w) => nameIn(st, w)))} ${winners.length > 1 ? 'win' : 'wins'}` : 'Game over');
  return (
    <div className="sw-still sw-end">
      {won && <svg className="sw-end-hand" viewBox="-110 -110 220 220" aria-hidden="true"><Hand color="var(--me)" /></svg>}
      <h1>{title}</h1>
      <div className="stat-card">
        <div className="stat"><span className="stat-num">{me?.score ?? 0}</span><span className="dim">points</span></div>
        {s?.steals > 0 && <div className="stat"><span className="stat-num">{s.steals}</span><span className="dim">stolen</span></div>}
        {s?.fastest != null && <div className="stat"><span className="stat-num">{seconds(s.fastest)}</span><span className="dim">fastest</span></div>}
      </div>
    </div>
  );
}

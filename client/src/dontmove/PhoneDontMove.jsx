// Don't Move on the phone: the whole screen is one button. Its color says run or
// stop, and so does a big word, because half the time you're watching the TV.
import { TeamBadge, endTitle, foesFirst, isMate, teamWon } from '../teams/teams.jsx';
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { vibrate } from '../audio/sound.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { listNames, nameIn, signed } from '../words.js';
import { TRACK, guardStage, isDown, isGrey, isLocked, livePlace, momentsOf, placeAt, whistleStage } from './move-state.js';
import { Item } from './figures.jsx';
import { ITEMS, closeCall, lockLine, outcome, placeOf } from './move-ui.js';
import { useFinger } from './useFinger.js';
import { playAlarm, playClear, playDragged, playItem, playPing, playRocket, playThunk, playTwitch, playWon, playZap, useFootsteps } from './moveSounds.js';

export default function PhoneDontMove({ st, priv }) {
  const id = priv.playerId;
  const racing = st.phase === 'READY' || st.phase === 'LIVE';
  let screen;
  if (st.phase === 'INTRO') screen = <Intro st={st} id={id} />;
  else if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (!racing) screen = <Result st={st} id={id} />;
  else if (priv.spotter) screen = <Spotter st={st} priv={priv} />;
  else if (!st.runners[id]) screen = <Late st={st} />;
  // One screen from "get ready" to the end, so a finger that's down early counts.
  else screen = <Race st={st} id={id} has={priv.whistle} />;
  return <div className="phone dm" style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}

// The TV is talking. The host may have heard it before.
const Intro = ({ st, id }) => (
  <div className="dm-still">
    <h1>Listen to Nell</h1>
    <p>She’s on the TV. Hold your screen to run, let go before it looks.</p>
    {st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}
  </div>
);

const Late = ({ st }) => (
  <div className="dm-still">
    <h1>{st.phase === 'READY' ? 'Get ready' : 'You’re in the next race'}</h1>
    <p>{st.phase === 'READY' ? 'You’re about to run.' : 'Watch how they do it.'}</p>
  </div>
);

// ---------- running ----------
const WORDS = { warn: 'Let go!', look: 'Don’t move', fake: '?', caught: 'Caught', paused: 'Paused', locked: 'Locked out!', down: 'Ouch!', saved: 'Phew!', done: 'You made it!' };

function Race({ st, id, has }) {
  const move = useGame((s) => s.move);
  const { secondsLeft } = useClock(st.timer);
  const { guard } = move;
  const me = move.runners[id] ?? st.runners[id];
  const boosted = move.boost === id;
  const { paused } = st.timer;
  const now = useServerTime([...momentsOf(guard), st.lock?.until ?? 0, me.stun ?? 0]);
  const locked = st.phase === 'LIVE' && isLocked(st.lock, id, guard, now);
  const down = isDown(me, id, guard, now);
  const grey = isGrey(me, guard, now);
  const live = st.phase === 'LIVE' && !paused;
  const { running, spent } = useFinger({ able: live && !grey && !locked && !down && !me.out && !me.finished, paused, caughtIn: me.caughtIn, guard });

  const guardIs = guardStage(guard, now);
  const stage = st.phase === 'READY' ? 'ready' : paused ? 'paused' : me.finished ? 'done' : grey ? (me.savedIn === guard.n ? 'saved' : 'caught') : locked ? 'locked' : down ? 'down' : guardIs === 'away' ? 'go' : guardIs;

  useFootsteps(running && stage !== 'look', 0.8);
  const was = useRef(stage);
  useEffect(() => {
    if (stage === 'warn') { playAlarm(1, guard.face - serverNow()); vibrate([90, 50, 90]); }
    if (stage === 'fake') playTwitch(1);
    if (stage === 'caught') { playZap(1); playThunk(1); playDragged(0.5); vibrate(250); }
    if (stage === 'saved') { playZap(1); playPing(1); vibrate([60, 40, 60]); }
    if (stage === 'down') { playThunk(1); vibrate(200); }
    if (stage === 'locked') { playDragged(1); vibrate(200); }
    if (stage === 'go' && ['look', 'caught', 'saved', 'locked', 'down'].includes(was.current)) playClear(0.7);
    was.current = stage;
  }, [stage, guard?.n]);
  useEffect(() => { if (st.phase === 'READY' && secondsLeft > 0 && secondsLeft <= 3) playTick(0.5); }, [secondsLeft, st.phase]);

  const final = st.roundType === 'sudden';
  let small = null;
  if (stage === 'ready') small = st.lock?.id === id ? 'You’re locked out at the start' : boosted ? 'You start extra fast!' : final ? 'Caught means out' : 'Hold to run';
  else if (stage === 'caught') small = spent ? 'Lift your finger' : final ? null : 'Back to the start, with a whistle';
  else if (stage === 'saved') small = 'Your mirror bounced the laser';
  else if (stage === 'down') small = move.tire?.id === id ? `${nameIn(st, move.tire.by)} rolled a tire at you` : null;
  else if (stage === 'locked') small = now < st.lock.until ? `Thank ${nameIn(st, st.lock.by)}` : 'Wait until it looks away';
  else if (stage === 'go' && spent) small = 'Lift, then hold';
  else if (stage === 'go' && boosted) small = 'Extra fast until it looks!';
  const word = stage === 'ready' ? Math.min(3, Math.max(1, secondsLeft ?? 3))
    : stage === 'go' ? (running ? 'Run!' : 'Hold to run')
      : stage === 'warn' && !running ? 'Don’t move' : WORDS[stage];
  return (
    <div className={`dm-play ${stage} ${running ? 'running' : ''}`} data-stage={stage} data-n={guard?.n ?? 0}>
      <Progress id={id} on={stage !== 'ready'} title={final ? 'Sudden Death' : `Race ${st.round} of ${st.races}`} />
      <div className="dm-mid">
        <div className="dm-disc"><b key={stage === 'ready' ? word : stage} style={{ '--len': Math.max(...String(word).split(' ').map((w) => w.length)) }}>{word}</b></div>
      </div>
      <p className="dm-small">{small}</p>
      {(!final || st.sprint) && (
        <div className="dm-tools">
          {!final && <Peep live={live} has={has} guard={guard} now={now} />}
          {st.sprint && live && <Slot item={me.item} sprint={st.sprint} run={running && me.from ? `${me.from - (me.ramp ?? 0)}` : null} ready={guardIs !== 'look' && !locked && !down} />}
        </div>
      )}
    </div>
  );
}

// Caught in a race: one tap and the guard turns round, to trip
// up whoever is ahead. Not part of the big button, and
// it stays put while you can't use it, so a late tap never makes you run.
function Peep({ live, has, guard, now }) {
  const [blownAt, setBlownAt] = useState(null);
  useEffect(() => { if (!live) setBlownAt(null); }, [live]);
  const is = live ? whistleStage({ has, blownAt, guard, now }) : null;
  useEffect(() => { if (!is) setBlownAt(null); }, [is]);
  if (!is) return null;
  // No sound: the others shouldn't know it's coming.
  const blow = () => {
    if (is !== 'ready') return;
    setBlownAt(serverNow());
    vibrate(40);
    socket.emit('player:whistle');
  };
  return (
    <button type="button" className={`dm-peep ${is}`} aria-disabled={is !== 'ready'} onPointerDown={blow} onClick={(e) => { if (e.detail === 0) blow(); }}>
      <Pea /><b>{is === 'blown' ? 'It’s about to look!' : is === 'wait' ? 'Not yet' : 'Whistle'}</b>
    </button>
  );
}

// The item, or how close this run is to winning one.
function Slot({ item, sprint, run, ready }) {
  const had = useRef(item);
  useEffect(() => {
    if (item && !had.current) { playItem(0.9); vibrate(60); }
    if (!item && had.current === 'rocket') playRocket(0.8);
    had.current = item;
  }, [item]);
  if (!item) return <div className="dm-slot">{run && <i key={run} style={{ animationDuration: `${sprint}ms` }} />}<b>Item</b></div>;
  const tap = item !== 'mirror';
  const use = () => { if (tap && ready) socket.emit('player:item'); };
  return (
    <button type="button" className={`dm-peep item ${tap && !ready ? 'wait' : ''}`} data-item={item} aria-disabled={!tap || !ready} onPointerDown={use} onClick={(e) => { if (e.detail === 0) use(); }}>
      <svg viewBox="0 0 60 60" aria-hidden="true"><Item item={item} /></svg><b>{ITEMS[item]}{!tap && <small>saves you once</small>}</b>
    </button>
  );
}

function Progress({ id, on, title }) {
  const bar = useRef(null);
  const place = useRef(null);
  useFrame((t) => {
    const { runners, guard } = useGame.getState().move;
    if (!runners[id] || !bar.current) return;
    bar.current.style.transform = `scaleX(${placeAt(runners[id], guard, t) / TRACK})`;
    const text = on ? `Place ${livePlace(runners, id, guard, t)}` : '';
    if (place.current.textContent !== text) place.current.textContent = text;
  });
  return (
    <header className="dm-head">
      <span>{title}</span><span ref={place} />
      <div className="dm-bar"><i ref={bar} /></div>
    </header>
  );
}

// ---------- Spotters ----------
function Spotter({ st, priv }) {
  const move = useGame((s) => s.move);
  const { guard } = move;
  const now = useServerTime(momentsOf(guard));
  const stage = guardStage(guard, now);
  const busy = st.phase !== 'LIVE' || st.timer.paused || stage !== 'away';
  const mine = move.runners[priv.playerId];
  const justOut = isGrey(mine, guard, now);
  useEffect(() => { if (justOut) { playZap(1); playThunk(1); vibrate(250); } }, [justOut]);
  const blow = () => {
    if (busy || !priv.whistle) return;
    vibrate(40);
    socket.emit('player:whistle');
  };
  return (
    <div className={`dm-still dm-spot ${justOut ? 'grey' : ''}`} data-stage={justOut ? 'caught' : 'spotter'}>
      <h1>{mine ? 'You’re out!' : 'You’re a Spotter'}</h1>
      <button type="button" className="dm-whistle" disabled={!priv.whistle || !!busy} onPointerDown={blow} onClick={(e) => { if (e.detail === 0) blow(); }}>
        <Pea /><b>{priv.whistle ? 'Whistle' : 'Used'}</b>
      </button>
      <p>{!priv.whistle ? 'It’s about to look. Did you get anyone?' : busy ? 'Wait until its back is turned.' : 'One tap and it turns round. Nobody knows it was you.'}</p>
      <MiniStreet st={st} stage={stage} />
    </div>
  );
}
export const Pea = () => (
  <svg viewBox="0 0 120 80" aria-hidden="true"><path d="M8 16 H76 V34 A28 28 0 1 1 26 40 L8 40 Z" fill="#FFC61A" stroke="#161310" strokeWidth="7" strokeLinejoin="round" /><circle cx="50" cy="48" r="11" fill="#161310" /><path d="M88 12 L104 4 M90 26 H110 M88 40 L102 48" stroke="#161310" strokeWidth="7" strokeLinecap="round" /></svg>
);

function MiniStreet({ st, stage }) {
  const ids = st.players.map((p) => p.id).filter((p) => st.runners[p]);
  const dots = useRef({});
  const h = Math.min(30, 150 / Math.max(1, ids.length));
  useFrame((t) => {
    const { runners, guard } = useGame.getState().move;
    for (const id of ids) if (runners[id]) dots.current[id]?.setAttribute('cx', 16 + (placeAt(runners[id], guard, t) / TRACK) * 268);
  });
  const out = useGame((s) => s.move.runners);
  return (
    <svg className={`dm-mini ${stage}`} viewBox={`0 0 330 ${ids.length * h + 12}`} role="img" aria-label="The race">
      {ids.map((id, i) => (
        <g key={id} opacity={out[id]?.out ? 0.3 : 1}>
          <path d={`M12 ${(i + 0.5) * h + 6} H288`} stroke="#2F5A61" strokeWidth="3" />
          <circle ref={(el) => { dots.current[id] = el; }} cx="16" cy={(i + 0.5) * h + 6} r={Math.min(11, h * 0.42)} fill={colorOf(st, id)} stroke="#161310" strokeWidth="3" />
        </g>
      ))}
      <rect className="dm-mini-guard" x="298" y="4" width="26" height={ids.length * h + 4} rx="8" />
    </svg>
  );
}

// ---------- after a race ----------
// Handicap: last place picks who can't run at the start of the next round.
function LockOut({ st, id }) {
  const others = foesFirst(st, id, st.players.filter((p) => p.id !== id && !p.pending).map((p) => p.id)).map((q) => playerIn(st, q));
  return (
    <div className="dm-still dm-pick">
      <h1>Who gets locked out?</h1>
      <p>You’re last, so you pick. They can’t run for 3 seconds.</p>
      <div>
        {others.map((p) => <button key={p.id} type="button" className={isMate(st, id, p.id) ? 'tm-mate' : ''} style={{ background: colorOf(st, p.id) }} onClick={() => socket.emit('player:lockOut', { id: p.id })}><TeamBadge st={st} id={p.id} />{p.name}{isMate(st, id, p.id) && <em className="tm-yours">Your team</em>}</button>)}
      </div>
    </div>
  );
}

function Result({ st, id }) {
  const { by, target } = st.handicap ?? {};
  const hit = target === id;
  useEffect(() => { if (hit) { playThunk(1); vibrate(250); } }, [hit]);
  const mine = st.result?.order.find((o) => o.id === id);
  const me = playerIn(st, id);
  const close = st.result?.closest?.id === id ? st.result.closest : null;
  const { title } = outcome(st);
  const won = mine?.place === 1 && mine.points > 0;
  useEffect(() => { if (won) playWon(0.8); }, []);
  const heading = !mine ? title : st.runners[id]?.finished ? 'You made it!' : mine.place ? `Place ${mine.place} of ${st.result.order.filter((o) => o.place).length}` : title;
  if (by === id && !target) return <LockOut st={st} id={id} />;
  return (
    <div className={`dm-still ${won ? 'won' : ''}`}>
      <h1>{heading}</h1>
      {mine && <b className="dm-gain">{signed(mine.points)}</b>}
      {mine?.coldFeet && <p className="dm-bonus">+1 Cold Feet: never caught</p>}
      {mine?.whistle && <p className="dm-bonus">+1 Your whistle got someone</p>}
      {close && <p>Closest call: {closeCall(close.margin)}{st.roundType === 'race' && <><br />You start the next one extra fast!</>}</p>}
      <p>{me?.score ?? 0} points in all</p>
      {by && <p className="dm-bonus">{lockLine(st)}</p>}
    </div>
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
    <div className={`dm-still dm-end ${won ? 'won' : ''}`}>
      <h1>{title}</h1>
      <p>Place {placeOf(st, me)}</p>
      <div className="stat-card">
        <div className="stat"><span className="stat-num">{me?.score ?? 0}</span><span className="dim">points</span></div>
        <div className="stat"><span className="stat-num">{s?.caught ?? 0}</span><span className="dim">caught</span></div>
        <div className="stat"><span className="stat-num">{s?.fakes ?? 0}</span><span className="dim">fooled</span></div>
      </div>
    </div>
  );
}

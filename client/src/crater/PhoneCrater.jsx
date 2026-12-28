// Crater Crashers on the phone: the wheel. Left thumb holds GAS, which fills up with heat.
// The right one jumps and changes lanes anywhere on its half. Everybody looks at the TV, so
// nothing here needs reading: big words, big colors, a buzz. The heat is only on this phone.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { serverNow } from '../server-clock.js';
import { useServerTime } from '../useServerTime.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { makeFinger } from '../finger.js';
import { vibrate } from '../audio/sound.js';
import { colorOf, playerIn } from '../ui.jsx';
import { TeamBadge, endTitle, lookOf } from '../teams/teams.jsx';
import { nameIn } from '../words.js';
import { LANES, WARM } from './drive.js';
import { ITEMS } from './items.js';
import { BUGGIES } from './buggies.js';
import { makeThumb } from './thumb.js';
import { useMine } from './events.js';
import { BuggyPic, ItemPic } from './art.jsx';
import { clock, countTimes, countTo, heatColor, heatWord, nth, padWord, placeOf, pointWord, trackOf, winTitle } from './crater-ui.js';
import { playClick, playWin } from './craterSounds.js';

const BEAT = 200; // while GAS is down: still there (DRIVE.silent on the server)
const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
const Mine = ({ st, id, look = 'go' }) => <BuggyPic className="cr-mine" buggy={st.buggies[id]} color={colorOf(st, id)} seat={playerIn(st, id)?.color ?? 0} team={lookOf(st, id)} look={look} />;

export default function PhoneCrater({ st, priv }) {
  const id = priv.playerId;
  const me = useMine((s) => s.me);
  const racing = ['GRID', 'RACE'].includes(st.phase) && !!me;
  let screen;
  if (st.phase === 'INTRO') screen = <Still title="You’re on TV!"><Mine st={st} id={id} look="turbo" /><p>Moon Sports 9 is live. Four people are watching.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (st.phase === 'RESULTS') screen = <Result st={st} id={id} />;
  else if (!me) screen = <Still title="Next track!"><Mine st={st} id={id} look="stall" /><p>This race has already started. You’re on the grid for the next one.</p></Still>;
  else if (me.look === 'done') screen = <Home st={st} id={id} me={me} />;
  else screen = <Wheel key={st.round} st={st} me={me} />;
  const here = racing && me.look !== 'done';
  return (
    <div className={`phone cr ${here ? 'driving' : ''} ${st.hostId === id ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>
      <header className="cr-head"><TeamBadge st={st} id={id} /><b>{nameIn(st, id)}</b><span>{here ? `${nth(me.place)} of ${st.players.filter((p) => !p.pending).length}` : st.phase === 'GAME_END' ? '' : pointWord(playerIn(st, id)?.score ?? 0)}</span></header>
      {screen}
    </div>
  );
}
const Still = ({ title, children }) => <div className="cr-still"><h1>{title}</h1>{children}</div>;

// ---------- driving ----------
const KEYS = { ArrowUp: ['lane', -1], ArrowDown: ['lane', 1], ArrowRight: ['jump'], Enter: ['use'] };
function Wheel({ st, me }) {
  const { paused } = st.timer;
  const now = useServerTime(countTimes(st.goAt));
  const n = paused ? null : countTo(st.goAt, now);
  const live = st.phase === 'RACE' && !paused && now >= (st.goAt ?? 0);
  const [{ running }, setView] = useState({ running: false });
  const gas = useRef(null);
  gas.current ??= makeFinger({ now: serverNow, onChange: setView, send: (what) => send(what) });
  useFingerEvents(gas.current, (e) => !!e.target.closest?.('.cr-gas'), BEAT);
  // A thumb that's already down when it says GO counts from then.
  useEffect(() => { gas.current.able(live); }, [live]);

  const can = useRef(live);
  can.current = live;
  const act = useRef(null);
  act.current ??= {
    jump: () => { if (!can.current) return; send('jump'); playClick(0.6); vibrate(18); },
    lane: (by) => { if (!can.current) return; send('lane', { by }); vibrate(12); },
    use: () => { if (!can.current) return; send('use'); playClick(0.9); vibrate(25); },
  };
  const thumb = useRef(null);
  thumb.current ??= makeThumb(act.current);
  useEffect(() => () => thumb.current.clear(), []);

  // A bot's phone on the PC has no thumbs: space, the arrows and Enter.
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) gas.current.down('key'); return; }
      const key = KEYS[e.code];
      if (!key) return;
      e.preventDefault();
      if (!e.repeat) act.current[key[0]](key[1]);
    };
    const up = (e) => { if (e.code === 'Space') { e.preventDefault(); gas.current.up('key'); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  useBuzz(me);
  const { heat, item, look, warn, air, ready } = me;
  const danger = !air && ['meteor', 'crater', 'cow'].includes(warn);
  const label = n > 0 ? `${n}` : n === 0 ? 'GO!' : null;
  return (
    <div className={`cr-pads ${warn === 'meteor' ? 'meteor' : ''}`} onContextMenu={(e) => e.preventDefault()}>
      <button type="button" className={`cr-pad cr-gas ${running ? 'on' : ''} ${look}`} data-heat={heat} aria-label="Gas: hold">
        <i style={{ transform: `scaleY(${heat / 100})`, background: heatColor(heat) }} />
        <span><b>{label ?? 'GAS'}</b><em>{label && n > 0 ? 'Thumb on it!' : heatWord(me, running)}</em></span>
      </button>
      <button type="button" className={`cr-pad cr-use ${item ? 'has' : ''}`} aria-label={item ? `Use your ${ITEMS[item].name}` : 'No item'} onPointerDown={(e) => { if (!e.button && item) act.current.use(); }}>
        {item ? <><ItemPic id={item} /><span>{ITEMS[item].name}</span></> : <span>No item</span>}
      </button>
      <button
        type="button" className={`cr-pad cr-jump ${danger ? 'danger' : warn === 'box' && !air ? 'box' : ''} ${ready || !live ? '' : 'wait'}`} aria-label="Tap to jump, swipe up or down to change lanes"
        onPointerDown={(e) => { if (e.button) return; thumb.current.down(e.pointerId, e.clientY); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* already lifted */ } }}
        onPointerMove={(e) => thumb.current.move(e.pointerId, e.clientY)}
        onPointerUp={(e) => thumb.current.up(e.pointerId)}
        onPointerCancel={() => thumb.current.clear()}
      >
        <small><Arrow />Lane up</small><b>{padWord(me)}</b><small>Lane down<Arrow down /></small>
      </button>
      {paused && <div className="cr-cover"><h1>Paused</h1></div>}
    </div>
  );
}
const Arrow = ({ down }) => <svg viewBox="0 0 24 12" aria-hidden="true"><path d={down ? 'M2 2L12 10L22 2' : 'M2 10L12 2L22 10'} /></svg>;

// What a thumb should feel without looking.
function useBuzz({ look, warn, item, heat }) {
  const was = useRef({ look, warn, item, hot: false });
  const hot = heat >= WARM.red && look === 'go';
  useEffect(() => {
    const w = was.current;
    if (look !== w.look && look === 'spin') vibrate(320);
    else if (look !== w.look && look === 'stall') vibrate([90, 60, 90, 60, 90]);
    else if (warn !== w.warn && warn === 'meteor') vibrate([150, 70, 150, 70, 150]);
    else if (item && item !== w.item) vibrate(45);
    else if (hot && !w.hot) { vibrate([30, 40, 30]); if (!navigator.vibrate) playClick(1); } // iPhones can't buzz
    was.current = { look, warn, item, hot };
  }, [look, warn, item, hot]);
}

// ---------- after the flag ----------
function Home({ st, id, me }) {
  const [lane, setLane] = useState(null);
  const mine = st.home.find((h) => h.id === id);
  const place = mine?.place ?? me.place;
  useEffect(() => { vibrate(place === 1 ? [100, 60, 100, 60, 250] : 120); }, []);
  const drop = (i) => { if (lane !== null || st.timer.paused) return; setLane(i); playClick(0.9); vibrate(40); send('skyCow', { lane: i }); };
  // The server says when it's used; until then a lost tap can be tried again.
  useEffect(() => {
    if (lane === null || !me.skyCow) return undefined;
    const t = setTimeout(() => setLane(null), 1_500);
    return () => clearTimeout(t);
  }, [lane, me.skyCow]);
  if (!me.skyCow) return <Still title={`You’re ${nth(place)}!`}><Mine st={st} id={id} /><p>{mine && `${clock(mine.time)}. `}{lane !== null ? 'Cow dropped. Watch the TV!' : 'Watch the TV!'}</p></Still>;
  return (
    <div className="cr-sky">
      <h1>You’re {nth(place)}! Drop a cow</h1>
      <p>It lands in front of whoever is in the lead now.</p>
      <div>{Array.from({ length: LANES }, (_, i) => <button key={i} type="button" className={lane === i ? 'on' : ''} disabled={lane !== null || st.timer.paused} onPointerDown={() => drop(i)} onClick={(e) => { if (e.detail === 0) drop(i); }}><ItemPic id="cow" /><span>Lane {i + 1}{i === 0 ? ', top' : i === LANES - 1 ? ', bottom' : ''}</span></button>)}</div>
    </div>
  );
}

function Result({ st, id }) {
  const mine = st.results?.find((r) => r.id === id);
  if (!mine) return <Still title="Next track!"><Mine st={st} id={id} /><p>You’re on the grid for the next one.</p></Still>;
  return (
    <Still title={`${nth(mine.place)} on ${trackOf(st).name}`}>
      <Mine st={st} id={id} look={mine.place === 1 ? 'turbo' : mine.time === null ? 'stall' : 'go'} />
      <p><b>{mine.points ? `+${pointWord(mine.points)}` : 'No points'}</b></p>
      <p>{mine.time === null ? 'You didn’t make it to the flag in time.' : clock(mine.time)}</p>
    </Still>
  );
}

function End({ st, id }) {
  const place = placeOf(st, id);
  const won = !!st.end?.winners.includes(id);
  const s = st.end?.stats[id];
  useEffect(() => { if (won) { playWin(0.7); vibrate([100, 60, 100, 60, 250]); } }, []);
  const cards = s && [[s.stalls, s.stalls === 1 ? 'stall' : 'stalls'], [s.cows, s.cows === 1 ? 'cow hit' : 'cows hit'], [s.landed, 'meteors on target'], [s.streak, 'jumps in a row']];
  return (
    <Still title={endTitle(st, id) ?? (won ? (st.end.winners.length === 1 ? 'You win!' : 'You share it!') : winTitle(st))}>
      <Mine st={st} id={id} look={won ? 'turbo' : 'go'} />
      {place && <p><b>{pointWord(playerIn(st, id)?.score ?? 0)}</b>, {nth(place)} place</p>}
      {cards && <div className="stat-card">{cards.map(([n, label]) => <div key={label} className="stat"><span className="stat-num">{n}</span><span>{label}</span></div>)}</div>}
    </Still>
  );
}

// ---------- the lobby ----------
export function PickBuggy({ st, id }) {
  return (
    <div className="cr-pick" role="group" aria-label="Your buggy">
      {BUGGIES.map((b) => <button key={b.id} type="button" aria-pressed={st.buggies?.[id] === b.id} onClick={() => { playClick(0.8); vibrate(20); send('buggy', { buggy: b.id }); }}><BuggyPic buggy={b.id} color={colorOf(st, id)} seat={playerIn(st, id)?.color ?? 0} /><span>{b.name}</span></button>)}
    </div>
  );
}

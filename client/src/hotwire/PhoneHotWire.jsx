// Hot Wire on the phone. One full-screen state at a time: wait, hold the
// wire, boom, or watch as a Spark. `wire` (who holds it, and this phone's own
// hold) comes from wire-state.js, because passes don't send a room state.
import { TeamBadge, endTitle, foesFirst, isMate, teamWon } from '../teams/teams.jsx';
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { PlayerChip, colorOf } from '../ui.jsx';
import { serverNow } from '../server-clock.js';
import { vibrate } from '../audio/sound.js';
import { playZap, playBoom, playWrong, playStatic, useCrackle } from './wireSounds.js';
import WireLock from './WireLock.jsx';
import { Lives, livesLeft, nameIn, useEarlyBoom } from './hotwire-ui.jsx';

const RESEND_MS = 700; // no answer to a tap by then: let the player try again
const isEasy = (st) => st.settings?.difficulty === 'easy';

export default function PhoneHotWire({ st, priv }) {
  const wire = useGame((s) => s.wire);
  const connected = useGame((s) => s.connected);
  const myId = priv?.playerId ?? null;
  const { phase } = st;
  const paused = !!st.timer?.paused;
  const mineNow = wire.wires.filter((w) => w.holderId === myId);
  const holding = phase === 'LIVE' && !!myId && !!wire.hold && mineNow.some((w) => w.id === wire.hold.w);
  const stage = Math.max(0, ...mineNow.map((w) => w.stage));
  const early = useEarlyBoom(st);
  const hitNow = early?.boom.id === myId ? early : null;

  useCrackle(connected && holding && !paused, stage);
  useWireCues({ st, wire, myId, held: phase === 'LIVE' ? mineNow.length : 0, hitNow });

  const shell = (cls, body) => (
    <div className={`phone mode-hw ${cls} ${paused ? 'hw-paused' : ''}`} style={{ '--me': colorOf(st, myId) }}>{body}</div>
  );

  // The TV is talking. The host may have heard it before.
  if (phase === 'INTRO') {
    return shell('', (
      <Calm st={st} myId={myId} title="Listen to the Leftys" text="They're on the TV. They have no idea what they're doing.">
        {st.hostId === myId && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}
      </Calm>
    ));
  }
  if (priv?.pending) {
    return shell('', <Calm st={st} myId={myId} title="You're in next round" text="You start with as many lives as whoever has the fewest." />);
  }
  if (phase === 'GAME_END') return shell('', <End st={st} priv={priv} myId={myId} />);

  if (holding) {
    if (paused) return shell('hw-hot', <div className="hw-hold"><h1 className="hw-hold-title">Paused</h1><p className="hw-hold-sub">You still have the wire. Your pattern starts over when the game does.</p></div>);
    return shell(`hw-hot s${stage}`, (
      <>
        <Hold st={st} hold={wire.hold} lives={priv?.lives} me={myId} both={mineNow.length > 1} />
        {hitNow && <div key={hitNow.key} className="hw-white" />}
      </>
    ));
  }

  const boom = phase === 'BOOM' || phase === 'BREAK' ? st.boom : null;
  const myBoom = boom ? st.booms?.findLast((b) => b.id === myId) : null;
  if (myBoom) return shell('hw-black', <MyBoom st={st} boom={myBoom} flash={phase === 'BOOM' && boom.id === myId} />);
  if (hitNow) return shell('hw-black', <MyBoom st={st} boom={hitNow.boom} flash />);
  if (priv?.spark) return shell('hw-grey', <Spark st={st} priv={priv} wire={wire} paused={paused} />);

  if (boom) {
    const clutch = st.clutch?.includes(myId);
    return shell('', (
      <Calm st={st} myId={myId} title={phase === 'BOOM' ? `${nameIn(st, boom.id)} blew up` : 'You survived'} text={phase === 'BOOM' ? 'Not you. Breathe.' : 'Next round is coming.'}>
        {phase === 'BREAK' && <div className="hw-gain">+1 for surviving{clutch && <b>Clutch pass! +1</b>}</div>}
      </Calm>
    ));
  }
  if (phase === 'ARM' || !wire.wires.length) {
    const soon = st.two ? 'Two wires this round. Watch out.' : 'The wire is about to land on someone.';
    return shell('', <Calm st={st} myId={myId} title={paused ? 'Paused' : `Round ${st.round}`} text={paused ? 'Back in a moment.' : soon} />);
  }
  const mine = wire.jammed.includes(myId);
  return shell('', (
    <Calm st={st} myId={myId} title={paused ? 'Paused' : <WhoHas st={st} wires={wire.wires} />} text={paused ? 'Back in a moment.' : 'Be ready. You could be next.'}>
      {mine && <p className="hw-static-note">Static on your line. {isEasy(st) ? 'Your first Pass tap may fizzle.' : 'Your line may snap.'}</p>}
    </Calm>
  ));
}

function WhoHas({ st, wires }) {
  const ids = [...new Set(wires.map((w) => w.holderId))];
  const names = ids.map((id, i) => <span key={id}>{i > 0 && ' and '}<span style={{ color: colorOf(st, id) }}>{nameIn(st, id)}</span></span>);
  if (ids.length > 1) return <>{names} have the wires</>;
  return <>{names} has {wires.length > 1 ? 'both wires' : 'the wire'}</>;
}

// Sound and vibration for things that just happened to this player.
function useWireCues({ st, wire, myId, held, hitNow }) {
  const { hold, pass } = wire;
  useEffect(() => {
    if (hold?.why === 'landed') { playZap(); vibrate([90, 40, 140]); }
    else if (hold?.why === 'wrong') { playWrong(); vibrate(260); }
    else if (hold?.why === 'jammed') { playStatic(); vibrate([40, 30, 40, 30, 40]); }
  }, [hold?.n, hold?.why]);
  useEffect(() => {
    if (pass && pass.from === myId) playZap(0.6);
  }, [pass?.n]);
  // The other wire landing on top of the one in hand.
  const had = useRef(held);
  useEffect(() => {
    if (held > 1 && had.current === 1) { playZap(); vibrate([90, 40, 90, 40, 140]); }
    had.current = held;
  }, [held]);
  useEffect(() => {
    if (hitNow) { playBoom(); vibrate([500, 80, 250]); }
  }, [hitNow?.key]);
  const prev = useRef(null);
  useEffect(() => {
    const was = prev.current;
    prev.current = st.phase;
    if (st.phase === 'BOOM' && was === 'LIVE' && st.boom?.id === myId) { playBoom(); vibrate([500, 80, 250]); }
  }, [st.phase]);
}

// ---------- waiting ----------
function Calm({ st, myId, title, text, children }) {
  const lives = st.lives?.[myId];
  return (
    <div className="hw-calm">
      <div className="hw-calm-top"><PlayerChip st={st} id={myId} /><span className="p-room">{st.roomCode}</span></div>
      <div className="hw-calm-mid">
        <h1 className="hw-calm-title">{title}</h1>
        {text && <p className="dim">{text}</p>}
        {children}
      </div>
      {lives !== undefined && (
        <div className="hw-calm-lives"><Lives n={lives} max={st.maxLives} /><span className="dim">{livesLeft(lives)}</span></div>
      )}
    </div>
  );
}

// ---------- holding ----------
// The live wire runs round the edge of the holder's screen: three jagged loops,
// drawn once and shown in turn by CSS, so it costs an old phone almost nothing.
const ARCS = Array.from({ length: 3 }, () => {
  const pts = [];
  const j = () => 1.6 + Math.random() * 2.2; // distance from the edge, in %
  for (let i = 0; i < 14; i++) pts.push([3 + (i / 14) * 94, j() * 0.6]);
  for (let i = 0; i < 26; i++) pts.push([100 - j(), 1.5 + (i / 26) * 97]);
  for (let i = 0; i < 14; i++) pts.push([97 - (i / 14) * 94, 100 - j() * 0.6]);
  for (let i = 0; i < 26; i++) pts.push([j(), 98.5 - (i / 26) * 97]);
  return `M${pts.map((p) => p.map((n) => n.toFixed(2)).join(' ')).join(' L')} Z`;
});
function Arcs() {
  return (
    <svg className="hw-arcs" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {ARCS.map((d, i) => <g key={i}><path d={d} /><path d={d} /><path d={d} /></g>)}
    </svg>
  );
}

function Hold({ st, hold, lives, me, both }) {
  const burnt = useRef(null);
  return (
    <div className="hw-hold">
      <div className="hw-hold-pulse" />
      <Arcs />
      {both && <p className="hw-both">You have BOTH wires!</p>}
      {hold.step === 'pattern' && <WireLock key={hold.n} hold={hold} burnt={burnt} />}
      {hold.step === 'press' && <Press key={hold.n} hold={hold} />}
      {hold.step === 'pick' && <Pick key={hold.n} st={st} hold={hold} me={me} />}
      <Lives n={lives ?? 0} max={st.maxLives} className="hw-hold-lives" />
    </div>
  );
}

function useSendOnce() {
  const [busy, setBusy] = useState(null);
  useEffect(() => {
    if (busy === null) return undefined;
    const t = setTimeout(() => setBusy(null), RESEND_MS);
    return () => clearTimeout(t);
  }, [busy]);
  const send = (id, type, payload) => {
    if (busy !== null || !socket.connected) return;
    setBusy(id);
    vibrate(18);
    socket.emit(type, payload);
  };
  return [busy, send];
}

// Easy: one big button, no pattern.
function Press({ hold }) {
  const [busy, send] = useSendOnce();
  const press = () => send('press', 'player:wireTap', { n: hold.n, at: serverNow() });
  const fizzled = hold.why === 'jammed';
  return (
    <>
      <h1 className="hw-hold-title">{fizzled ? 'Jammed! Hit it again' : 'You have the wire!'}</h1>
      <button className={`hw-pass ${fizzled ? 'jammed' : ''}`} disabled={busy !== null} onPointerDown={press} onClick={(e) => { if (e.detail === 0) press(); }}>Pass</button>
    </>
  );
}

function Pick({ st, hold, me }) {
  const [busy, send] = useSendOnce();
  // The tiles land under a finger that was just drawing.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 180);
    return () => clearTimeout(t);
  }, []);
  const pick = (id) => ready && send(id, 'player:wirePass', { n: hold.n, targetId: id, at: serverNow() });
  const targets = foesFirst(st, me, hold.targets ?? []);
  return (
    <>
      <h1 className="hw-hold-title">Who gets it?</h1>
      <div className={`hw-tiles ${targets.length > 3 ? 'two' : ''}`}>
        {targets.map((id) => (
          <button
            key={id}
            className={`hw-tile ${busy === id ? 'picked' : ''} ${isMate(st, me, id) ? 'tm-mate' : ''}`}
            style={{ '--pc': colorOf(st, id) }}
            onPointerDown={() => pick(id)}
            onClick={(e) => { if (e.detail === 0) pick(id); }}
          >
            <TeamBadge st={st} id={id} />{nameIn(st, id)}{isMate(st, me, id) && <em className="tm-yours">Your team</em>}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------- boom ----------
function MyBoom({ st, boom, flash }) {
  return (
    <div className="hw-myboom">
      <div className="hw-myboom-text">
        <h1>{boom.out ? 'You’re out' : 'You lost a life'}</h1>
        <Lives n={boom.livesLeft} max={st.maxLives} popped={flash} />
        <p>{boom.out ? 'You’re a Spark now. Go jam someone.' : `${livesLeft(boom.livesLeft)}.`}</p>
      </div>
      {flash && <div className="hw-white" />}
    </div>
  );
}

// ---------- Sparks ----------
function Spark({ st, priv, wire, paused }) {
  const jam = priv.jam ?? {};
  const live = st.phase === 'LIVE';
  const canJam = live && !paused && !jam.targetId;
  const alive = foesFirst(st, priv.playerId, st.players.filter((p) => (st.lives?.[p.id] ?? 0) > 0).map((p) => p.id)).map((q) => st.players.find((p) => p.id === q));
  const target = jam.targetId ? nameIn(st, jam.targetId) : null;
  let line;
  if (paused) line = 'Paused.';
  else if (jam.hit === true) line = `${target} blew up on your jam. +1 at the end. Don't tell.`;
  else if (jam.hit === false) line = `${target} got away this time.`;
  else if (target) line = `You jammed ${target}. If they blow up this round, you get +1.`;
  else if (live) line = isEasy(st) ? 'Jam one player. Their first Pass tap will fizzle.' : 'Jam one player. If they get the wire, their line snaps.';
  else line = 'You get one Jam each round. It opens when the wire lands.';
  return (
    <div className="hw-spark">
      <div className="hw-calm-top"><PlayerChip st={st} id={priv.playerId} /><span className="p-room">{st.roomCode}</span></div>
      <h1 className="p-title">You’re a Spark</h1>
      <p>{line}</p>
      <ul className="hw-jamlist">
        {alive.map((p) => {
          const has = live && wire.wires.some((w) => w.holderId === p.id);
          return (
            <li key={p.id} className={jam.targetId === p.id ? 'mine' : ''} style={{ '--pc': colorOf(st, p.id) }}>
              <TeamBadge st={st} id={p.id} /><span className="hw-jamname">{p.name}{isMate(st, priv.playerId, p.id) && <em className="tm-yours">Your team</em>}{has && <small>has the wire</small>}</span>
              <Lives n={st.lives[p.id]} max={st.maxLives} />
              {jam.targetId === p.id
                ? <span className="hw-jamdone">Jammed</span>
                : <button className="btn" disabled={!canJam} aria-label={`Jam ${p.name}`} onClick={() => socket.connected && socket.emit('player:jam', { targetId: p.id })}>Jam</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- end ----------
function End({ st, priv, myId }) {
  const end = st.end ?? {};
  const me = st.players.find((p) => p.id === myId);
  const place = st.players.filter((p) => p.score > (me?.score ?? 0)).length + 1;
  const jams = end.jamPoints?.[myId] ?? 0;
  const byTeam = endTitle(st, myId);
  const won = byTeam ? teamWon(st, myId) : end.winner && end.winner === myId;
  return (
    <div className={`hw-end ${won ? 'won' : ''}`}>
      <div className="hw-calm-top"><PlayerChip st={st} id={myId} /><span className="p-room">{st.roomCode}</span></div>
      <h1 className="hw-calm-title">
        {byTeam ?? (won ? 'Last one standing. You win!' : end.winner ? <><span style={{ color: colorOf(st, end.winner) }}>{nameIn(st, end.winner)}</span> wins</> : 'Game over')}
      </h1>
      <div className="stat-card">
        <div className="stat"><span className="stat-num">{me?.score ?? 0}</span><span className="dim">points</span></div>
        <div className="stat"><span className="stat-num">#{place}</span><span className="dim">on points</span></div>
        {jams > 0 && <div className="stat"><span className="stat-num good">+{jams}</span><span className="dim">from jams</span></div>}
      </div>
      <p className="dim">Look at the TV to see every boom.</p>
    </div>
  );
}

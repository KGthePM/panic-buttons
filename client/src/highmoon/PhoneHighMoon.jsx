// High Moon on the phone: the same circle as on the TV, dark until the bell. You
// pick your victim while you wait. Only pressing a button counts as firing early.
import { TeamBadge, TeamMark, endTitle, isMate, lookOf, teamWon } from '../teams/teams.jsx';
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
import { momentsOf, onAim, phoneStage, readTap, replayAt, replayMoments, shownAt, storyOf, streetStage, tilesOf } from './moon-state.js';
import { bountyTitle, placeOf, rideTitle, winnersOf } from './moon-ui.js';
import { Face, Jar, Outlaw, Riders } from './figures.jsx';
import { playBell, playBlocked, playFake, playGun, playHit, playJar, playRattle, playSheriff, playShield, playSlow, playWon, useClockTicks } from './moonSounds.js';

export default function PhoneHighMoon({ st, priv }) {
  const id = priv.playerId;
  const shot = useGame((g) => g.moon.early[id]?.out); // by the sheriff, just now
  let screen;
  // The TV is talking. The host may have heard it before.
  if (st.phase === 'INTRO') screen = <Still><h1>Listen to Tank and Ruby</h1><Me st={st} id={id} pose="still" /><p>They’re on the TV. The one yelling is Dante.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (!st.circle.includes(id)) screen = <Still><h1>You’re in the next bounty</h1><p>Watch how they do it.</p></Still>;
  else if (st.phase === 'READY') screen = <Ready st={st} id={id} />;
  else if (st.phase === 'RIDE') screen = <Ride st={st} id={id} />;
  else if (st.phase === 'REPLAY') screen = <Replay st={st} id={id} />;
  else if (st.alive.includes(id) && !shot) screen = <Draw st={st} id={id} />;
  else screen = <InJar st={st} id={id} />;
  return <div className="phone hm" style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}
const Still = ({ className = '', style, children }) => <div className={`hm-still ${className}`} style={style}>{children}</div>;
const Big = ({ children }) => <h1 className="hm-big" style={{ '--len': Math.max(5, ...String(children).split(' ').map((w) => w.length)) }}>{children}</h1>;
// Somebody's name, as large as fits.
const Name = ({ st, id }) => <b className="hm-name" style={{ '--len': Math.max(5, nameIn(st, id).length) }}>{nameIn(st, id)}</b>;
const Me = ({ st, id, pose, jar }) => (
  <svg className="hm-me" viewBox="-80 -150 160 156" aria-hidden="true">
    {jar ? <Jar color={colorOf(st, id)} /> : <Outlaw color={colorOf(st, id)} pose={pose} aim={-8} />}
    <TeamMark look={lookOf(st, id)} x={-58} y={-20} r={18} />
  </svg>
);

function Ready({ st, id }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.5); }, [secondsLeft]);
  return <Still><h1>{bountyTitle(st).replace(/^b/, 'B')}</h1><Me st={st} id={id} pose="still" /><p>Hands off until the bell. Then tap who to zap.</p></Still>;
}

// ---------- the draw ----------
// The host's sheets and crown keep their own touches.
const NOT_GAME = '.sheet-back, .bar, .remote';

function Draw({ st, id }) {
  const s = useGame((g) => g.moon);
  const { paused } = st.timer;
  const now = useServerTime(momentsOf(s, id));
  const stage = paused ? 'paused' : phoneStage(s, id, now);
  const street = streetStage(s, now);

  // Reactions count from when this phone lit its buttons.
  const shown = useRef({ n: null, at: 0 });
  useLayoutEffect(() => { if (stage === 'draw' && shown.current.n !== s.bell.n) shown.current = { n: s.bell.n, at: serverNow() }; }, [stage, s.bell?.n]);

  const live = useRef(null);
  live.current = (target, at) => {
    const { moon, updateMoon } = useGame.getState();
    if (paused || !target || !socket.connected) return; // a tap that arrives later could only confuse
    const tap = readTap(moon, id, target, at);
    if (!tap) return;
    if (tap.what !== 'draw') { // the server says what it costs
      socket.emit('player:early', tap.what === 'again' ? { n: moon.bell.n, r: tap.r } : { at });
      vibrate(160);
      return;
    }
    const { n } = moon.bell;
    if (shown.current.n !== n) return;
    const r = Math.max(0, at - shown.current.at);
    socket.emit('player:draw', target === 'zap' ? { n, r } : { n, target, r });
    updateMoon((x) => onAim(x, target));
    if (target === 'shield') playShield(0.8); else playGun();
    vibrate(30);
  };
  useEffect(() => {
    const down = (e) => {
      if (e.target.closest?.(NOT_GAME) || e.button) return;
      const ago = Math.min(200, Math.max(0, performance.now() - e.timeStamp)); // a busy phone hears of a tap late
      live.current(e.target.closest?.('[data-target]')?.dataset.target, serverNow() - ago);
    };
    window.addEventListener('pointerdown', down);
    return () => window.removeEventListener('pointerdown', down);
  }, []);
  const byKey = (e) => { if (e.detail === 0) live.current(e.currentTarget.dataset.target, serverNow()); };

  useClockTicks(street === 'wait' && !paused, 0.35);
  useEffect(() => {
    if (paused) return;
    if (street === 'bell') { playBell(0.9); vibrate(60); }
    if (street === 'fake') playFake(s.fake.kind, 0.7);
  }, [street]);
  const late = s.early[id]?.at ?? 0;
  useEffect(() => { if (late) { playSlow(); vibrate([60, 40, 60]); } }, [late]);

  if (stage === 'aimed') return <Fired st={st} id={id} target={s.aimed} />;
  const word = {
    wait: 'Hands off', fake: 'Hands off', over: 'Time’s up', jammed: 'Too early!', late: 'Too early!', paused: 'Paused',
    draw: s.refused ? 'Tap again!' : 'Draw!',
  }[stage];
  const small = {
    wait: st.duel ? `You against ${nameIn(st, st.alive.find((q) => q !== id))}` : s.shields ? 'Pick who to zap. You are the shield.' : 'Pick who to zap. No shield left.',
    fake: 'That’s not the bell',
    draw: s.refused ? 'That one didn’t count' : st.duel ? 'First one wins' : s.shields ? 'Zap, or shield yourself' : 'Zap somebody',
    jammed: 'You lose this turn',
    late: street === 'bell' ? 'Hands off, or it takes longer' : 'Your button will come late',
    over: s.over ? 'The sheriff ended this one' : 'You didn’t shoot',
  }[stage] ?? '';
  return (
    <div className={`hm-draw ${stage}`} data-stage={stage}>
      <header><b aria-live="polite">{word}</b><p>{small}</p></header>
      {st.duel ? (
        <button type="button" className="hm-zap" data-target="zap" onClick={byKey} aria-label="Zap">
          {stage === 'draw' ? <RedButton>Zap</RedButton> : <span className="hm-off">{stage === 'late' ? 'Wait' : 'Hands off'}</span>}
        </button>
      ) : <Circle st={st} s={s} id={id} byKey={byKey} />}
      {stage === 'fake' && <span className="hm-ask" aria-hidden="true">?</span>}
    </div>
  );
}

function Circle({ st, s, id, byKey }) {
  return (
    <div className={`hm-circle ${st.circle.length > 6 ? 'many' : ''}`} style={{ '--rows': Math.ceil(st.circle.length / 2) }}>
      {tilesOf(st.circle).map(({ id: q, col, row, wide }) => {
        const place = { gridColumn: wide ? '1 / -1' : col, gridRow: row, '--pc': colorOf(st, q), '--len': q === id ? 6 : Math.max(5, nameIn(st, q).length) };
        if (q === id) return <button key={q} type="button" className="hm-tile shield" style={place} data-target="shield" onClick={byKey} aria-disabled={!s.shields}><ShieldIcon /><b>{s.shields ? 'Shield' : 'You'}</b></button>;
        if (!s.alive.includes(q)) return <span key={q} className="hm-tile gone" style={place}><TeamBadge st={st} id={q} className="tm-corner" /><b>{nameIn(st, q)}</b></span>;
        return <button key={q} type="button" className={`hm-tile ${isMate(st, id, q) ? 'tm-mate' : ''}`} style={place} data-target={q} onClick={byKey}><TeamBadge st={st} id={q} className="tm-corner" /><Face color={colorOf(st, q)} /><b>{nameIn(st, q)}</b>{isMate(st, id, q) && <em className="tm-yours">Your team</em>}{s.got[id] === q && <i>Got you last time</i>}</button>;
      })}
    </div>
  );
}
const ShieldIcon = () => <svg viewBox="0 0 60 66" aria-hidden="true"><path d="M30 4 Q42 12 55 12 Q58 46 30 62 Q2 46 5 12 Q18 12 30 4 Z" fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" /></svg>;

// They've acted. Whether it hit anybody is for the replay to tell.
function Fired({ st, id, target }) {
  if (target === 'shield') return <Still className="mine"><Me st={st} id={id} pose="still" /><Big>Shield up!</Big><p>Now watch the TV.</p></Still>;
  if (target === 'zap') return <Still className="mine"><Me st={st} id={id} pose="aim" /><Big>Zap!</Big><p>Were you first? Watch the TV.</p></Still>;
  return <Still className="theirs" style={{ '--pc': colorOf(st, target) }}><p>You fired at</p><Face color={colorOf(st, target)} /><Name st={st} id={target} /><p>Now watch the TV.</p></Still>;
}

// ---------- the replay ----------
// This phone tells each shot when the TV shows it, never before.
function Replay({ st, id }) {
  const aimed = useGame((g) => g.moon.aimed);
  const now = useServerTime(replayMoments(st));
  const r = st.result;
  const at = replayAt(st, now);
  const story = r ? storyOf(r, id, at) : null;
  const { mine, by, stopped } = story ?? {};
  useEffect(() => { if (by) { playHit(); setTimeout(() => playJar(0.8), 600); vibrate(300); } }, [by]);
  useEffect(() => { if (stopped?.length) { playBlocked(0.8); vibrate(60); } }, [stopped?.length]);
  useEffect(() => { if (mine && mine.what !== 'shield' && mine.what !== 'zap' && !by) playSlow(0.6); }, [mine?.what]);
  if (!r) return <Still><h1>Somebody left</h1><p>On to the next draw.</p></Still>;
  const { tail } = shownAt(r, at);
  if (r.back.length) return <Still><h1>The sheriff got everybody</h1><p>So it doesn’t count. Once more!</p></Still>;
  if (r.sheriff.includes(id)) return <Sheriffed st={st} id={id} />;
  if (!r.before.includes(id)) {
    const won = tail && r.deltas[id];
    return <Still className={won ? 'mine' : ''}>{won ? <><Big>{signed(won)}</Big><p>Somebody fell for your rattle!</p></> : <><h1>Who got whom?</h1><p>Watch the TV.</p></>}<Me st={st} id={id} jar /></Still>;
  }
  const them = mine && nameIn(st, mine.target);
  if (by) {
    return (
      <Still className="theirs" style={{ '--pc': colorOf(st, by) }}>
        <p>You got zapped by</p><Face color={colorOf(st, by)} /><Name st={st} id={by} />
        <p>{mine?.what === 'slow' ? r.duel ? 'You were just too slow.' : `Your shot at ${them} came too late.` : mine?.what === 'zap' ? `But you got ${them}!` : 'Into the jar you go.'}</p>
      </Still>
    );
  }
  if (tail && st.next === 'duel') return <Still className="mine"><p>The final duel</p><Big>Get ready!</Big><p>It’s you against {nameIn(st, st.alive.find((q) => q !== id))}. No shields.</p></Still>;
  if (stopped.length) return <Still className="mine"><Me st={st} id={id} pose="still" /><Big>Blocked!</Big><p>Your shield stopped {listNames(stopped.map((q) => nameIn(st, q)))}.</p></Still>;
  if (!mine) return aimed ? <Fired st={st} id={id} target={aimed} /> : <Still><h1>You didn’t shoot</h1><p>Watch the TV.</p></Still>;
  if (mine.what === 'shield') return <Fired st={st} id={id} target="shield" />;
  if (mine.what === 'zap') return <Still className="mine"><p>You got</p><Name st={st} id={mine.target} /><Me st={st} id={mine.target} jar /><p>{r.fastest?.id === id ? `Fastest draw: ${seconds(mine.t)}` : `In ${seconds(mine.t)}`}</p></Still>;
  const [title, text] = {
    blocked: ['Blocked!', `${them} had a shield up.`],
    gone: ['Too late!', `${them} was already in a jar.`],
    stopped: ['Phew!', st.next === 'duel' ? 'Two are left, so the last shots don’t count.' : 'Only one team is left, so the last shots don’t count.'],
    miss: ['Missed!', 'Same moment, so you both missed. Once more!'],
    slow: ['Too slow!', 'Somebody was quicker.'],
  }[mine.what];
  return <Still className="grey"><Big>{title}</Big><p>{text}</p></Still>;
}
const Sheriffed = ({ st, id }) => <Still className="grey"><Big>Too early!</Big><Me st={st} id={id} jar /><p>The sheriff got you.</p></Still>;

// ---------- in a jar ----------
function InJar({ st, id }) {
  const s = useGame((g) => g.moon);
  const { paused } = st.timer;
  const shotAt = s.early[id]?.out ? s.early[id].at : 0;
  const now = useServerTime([...momentsOf(s), shotAt + 2_200]);
  const street = streetStage(s, now);
  useEffect(() => { if (shotAt) { playSheriff(); vibrate(300); } }, [shotAt]);
  useEffect(() => { if (s.rattled?.mine) playRattle(); }, [s.rattled]);
  if (shotAt && now < shotAt + 2_200) return <Sheriffed st={st} id={id} />;
  const by = st.out.find((o) => o.id === id)?.by;
  // It doesn't go grey when the bell is announced, only when it rings: otherwise
  // the jars would see it coming.
  const can = s.canRattle && !s.rattled && street === 'wait' && !paused;
  const rattle = () => { if (can && socket.connected) { vibrate(40); socket.emit('player:rattle'); } };
  const text = st.duel ? 'The final duel. Watch the TV!' : s.rattled ? (s.rattled.mine ? 'Rattled! Did anyone fall for it?' : 'Somebody else rattled this time.') : street !== 'wait' ? 'Wait for the next draw.' : 'Fake them out. If somebody fires, you get +1.';
  return (
    <Still className="hm-injar">
      <h1>{by ? `${nameIn(st, by)} put you in a jar` : 'The sheriff put you in a jar'}</h1>
      {st.duel ? <Me st={st} id={id} jar /> : (
        <button type="button" className={`hm-rattle ${s.rattled?.mine ? 'shaking' : ''}`} disabled={!can} onPointerDown={rattle} onClick={(e) => { if (e.detail === 0) rattle(); }}><Me st={st} id={id} jar /><b>{s.rattled?.mine ? 'Rattled' : 'Rattle'}</b></button>
      )}
      <p>{text}</p>
      <ul className="hm-mini" aria-label={`${s.alive.length} left`}>{s.alive.map((q) => <li key={q} className={s.drawn.includes(q) ? 'drawn' : ''}><Face color={colorOf(st, q)} /></li>)}</ul>
    </Still>
  );
}

// ---------- after a bounty ----------
function Ride({ st, id }) {
  const mine = st.order?.find((o) => o.id === id);
  const won = winnersOf(st).includes(id);
  useEffect(() => { if (won) playWon(0.8); }, []);
  return (
    <Still className={won ? 'mine' : ''}>
      <h1>{won ? (winnersOf(st).length > 1 ? 'You share the cow!' : 'The cow is yours!') : rideTitle(st)}</h1>
      {won ? <svg className="hm-me" viewBox="-115 -215 245 220" aria-hidden="true"><Riders colors={[id, ...winnersOf(st).filter((w) => w !== id)].map((w) => colorOf(st, w))} /></svg> : <Me st={st} id={id} jar />}
      {mine && <b className="hm-gain">{signed(mine.points)}</b>}
      {mine && !won && <p>Place {mine.place} of {st.order.length} in this bounty</p>}
      <p>In all, with zaps: {playerIn(st, id)?.score ?? 0}</p>
    </Still>
  );
}

function End({ st, id }) {
  const { winners = [], stats = {}, grudge } = st.end ?? {};
  const won = endTitle(st, id) ? teamWon(st, id) : winners.includes(id);
  const me = playerIn(st, id);
  const s = stats[id];
  useEffect(() => { if (won) playWon(); }, []);
  const title = endTitle(st, id) ?? (won ? (winners.length > 1 ? 'You share the win!' : 'You win!') : winners.length ? `${listNames(winners.map((w) => nameIn(st, w)))} ${winners.length > 1 ? 'win' : 'wins'}` : 'Game over');
  return (
    <Still className={`hm-end ${won ? 'mine' : ''}`}>
      <h1>{title}</h1>
      <p>Place {placeOf(st, me)}</p>
      <div className="stat-card">
        <div className="stat"><span className="stat-num">{me?.score ?? 0}</span><span className="dim">points</span></div>
        <div className="stat"><span className="stat-num">{s?.zaps ?? 0}</span><span className="dim">zaps</span></div>
        {s?.best != null && <div className="stat"><span className="stat-num">{seconds(s.best)}</span><span className="dim">fastest</span></div>}
      </div>
      {grudge?.over === id && <p>{nameIn(st, grudge.by)} shot at you {grudge.n} times.</p>}
      {grudge?.by === id && <p>You shot at {nameIn(st, grudge.over)} {grudge.n} times.</p>}
    </Still>
  );
}

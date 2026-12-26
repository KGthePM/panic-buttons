// Mayday on the phone: your station on top, the pump below. While you pump,
// your station is hidden: pumping or watching, never both.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { makeFinger } from '../finger.js';
import { vibrate } from '../audio/sound.js';
import { RedButton, colorOf, playerIn } from '../ui.jsx';
import { listNames, nameIn } from '../words.js';
import { BEAT, NO_TAPS, alertsIn, beatsTo, countTo, flameAt, jobOf, justDealt, leakKey, sideOf, tapColor, tapsFor, undoTap, unmanned } from './mayday-state.js';
import { JOBS, SPOTS, endTitle } from './mayday-ui.js';
import { BigArrow, CODES, CodeTile, Drop, Flame, Monster, RockArt, Star, StationIcon } from './art.jsx';
import { Reel, useLanded } from './Reel.jsx';
import { ALERTS, playBuzz, playCannon, playClunk, playKey, playLanded, playPlop, playRatchet, playReel, playRescue, playSink, playSizzle, playSplash, usePumping } from './maydaySounds.js';

const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
// Buttons that work the moment they're touched, and with a keyboard.
const onTap = (fn) => ({ type: 'button', onPointerDown: (e) => { if (!e.button) fn(); }, onClick: (e) => { if (e.detail === 0) fn(); } });

export default function PhoneMayday({ st, priv }) {
  const id = priv.playerId;
  const isHost = st.hostId === id;
  let screen;
  if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  // The TV is talking. The host may have heard it before.
  else if (st.phase === 'INTRO') screen = <Still title="Listen to Miles"><p>He’s on the TV. He’s also your rescue boat.</p>{isHost && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'FINALE') screen = <Finale st={st} />;
  else if (!priv.aboard) screen = <Still title="The ship is full"><p>You’re in the next game. Help them yell!</p></Still>;
  // One screen for calm and storm, so a finger that's on the pump early counts.
  else screen = <Aboard st={st} priv={priv} />;
  return (
    <div className={`phone md ${isHost ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>
      {isHost && unmanned(st).length > 0 && !st.timer.paused && <Reassign st={st} />}
      {screen}
    </div>
  );
}

const Still = ({ title, children, className = '' }) => <div className={`md-still ${className}`}><h1>{title}</h1>{children}</div>;

function Reassign({ st }) {
  const empty = [...new Set(unmanned(st).map((s) => JOBS[jobOf(s.key)].name))];
  return <div className="md-reassign"><p>Nobody at the {listNames(empty)}.</p><button className="btn" onClick={() => send('reassign')}>Reassign</button></div>;
}

// ---------- on board ----------
function usePump(able) {
  const [view, setView] = useState({ running: false });
  const ref = useRef(null);
  ref.current ??= makeFinger({ now: serverNow, onChange: setView, send: (what) => send(what) });
  useFingerEvents(ref.current, (e) => !!e.target.closest?.('.md-pump'), BEAT);
  useEffect(() => ref.current.able(able), [able]);
  return able && view.running;
}

function Aboard({ st, priv }) {
  const storm = st.phase === 'STORM';
  const { paused } = st.timer;
  const now = useServerTime([priv.downUntil ?? 0]);
  const down = storm && !paused && priv.downUntil > now;
  const smoke = storm && !paused && priv.smoke;
  const able = storm && !paused && !down && !smoke;
  const pumping = usePump(able);
  usePumping(pumping);
  const flash = useAlerts(priv);
  useOwnFx(priv);
  useEffect(() => { if (down) { playSplash(0.9); vibrate(300); } }, [down]);

  let over = null;
  if (paused) over = <Still title="Paused" />;
  else if (down) over = <Still title="Knocked down!" className="grey"><p>Getting up…</p></Still>;
  else if (smoke) over = <Still title="Smoke!" className="smoke"><Flame className="md-bigflame" /><p>Yell for the Firefighter!</p></Still>;
  else if (pumping) over = <Pumping />;
  const state = paused ? 'paused' : down ? 'down' : smoke ? 'smoke' : pumping ? 'pumping' : storm ? 'work' : 'calm';
  return (
    <div className={`md-board ${state}`} data-state={state} data-stations={priv.stations.join(' ')}>
      <Header st={st} priv={priv} />
      <div className="md-mid">
        {/* Hidden, not gone: half a code must still be there after a pump. */}
        <div className="md-work" style={{ visibility: over ? 'hidden' : undefined }}>
          {storm ? <Work st={st} priv={priv} /> : <Reveal key={st.round} st={st} priv={priv} />}
        </div>
        {over && <div className="md-over">{over}</div>}
      </div>
      <div className="md-foot"><button type="button" className={`md-pump ${pumping ? 'on' : ''}`} aria-disabled={!able}>{pumping ? 'Pumping' : 'Hold to pump'}</button></div>
      {flash > 0 && <div key={flash} className="md-flash" />}
    </div>
  );
}

// New on this phone: sound and flash, also while pumping. What it is, you only
// see when you let go.
function useAlerts(priv) {
  const seen = useRef(new Set());
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    const fresh = alertsIn(priv).filter(([, key]) => !seen.current.has(key));
    if (!fresh.length) return;
    for (const [, key] of fresh) seen.current.add(key);
    for (const kind of new Set(fresh.map(([k]) => k))) ALERTS[kind](0.9);
    vibrate([120, 60, 120]);
    setFlash((n) => n + 1);
  }, [priv]);
  return flash;
}

// Did what I just did work?
function useOwnFx(priv) {
  const last = useGame((s) => s.mayday.fx.at(-1));
  const first = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === first.current) return;
    const mine = last.by === priv.playerId;
    const radio = priv.stations.includes('radio');
    if (last.what === 'patched' && (mine || radio)) { playClunk(0.9); vibrate(60); }
    if (last.what === 'wrong' && mine) { playBuzz(0.9); vibrate([60, 40, 60]); }
    if (last.what === 'nothing') { playBuzz(0.6); vibrate(80); }
    if (last.what === 'cannon' && mine && !last.hit) playPlop(1);
    if (last.what === 'doused' && mine) playClunk(0.8);
  }, [last?.id]);
}

function Header({ st, priv }) {
  const keys = st.phase === 'STORM' ? priv.stations : []; // the reels say it first
  const sides = keys.map((k) => sideOf(k, st.stations)).filter(Boolean);
  return (
    <header className="md-head">
      {keys.map((k) => <span key={k}><StationIcon job={jobOf(k)} />{keys.length < 3 && JOBS[jobOf(k)].name}</span>)}
      {!keys.length && <span>{nameIn(st, priv.playerId)}</span>}
      {sides.length > 0 && keys.length === 1 && <small>{sides[0]}</small>}
    </header>
  );
}

function Pumping() {
  const water = useGame((s) => Math.round(s.mayday.water));
  return (
    <div className="md-pumping">
      <div className="md-tank"><i style={{ transform: `scaleY(${water / 100})` }} /><b>{water}%</b></div>
      <p>Let go to see your station</p>
    </div>
  );
}

// ---------- the calm: which station? ----------
function Reveal({ st, priv }) {
  const fresh = justDealt(st, serverNow());
  const landed = useLanded(fresh ? 1_900 : 0);
  useEffect(() => {
    if (landed) { if (fresh) { playLanded(); vibrate(80); } return undefined; }
    const t = setInterval(() => playReel(0.6), 110);
    return () => clearInterval(t);
  }, [landed]);
  const keys = priv.stations;
  if (!keys.length) return <Still title="All hands on the pump"><p>You get a station after this storm.</p></Still>;
  return (
    <div className="md-reveal" data-landed={landed}>
      <p className="md-new">{!landed ? 'Your station…' : `${st.round > 1 ? 'New' : 'Your'} station${keys.length > 1 ? 's' : ''}${st.round > 1 ? '!' : ''}`}</p>
      <Reel keys={keys} landed={landed} />
      {landed && keys.map((k) => <div key={k}><h1>{JOBS[jobOf(k)].name}</h1><p>{[sideOf(k, st.stations) && `${sideOf(k, st.stations)}.`, JOBS[jobOf(k)].job].filter(Boolean).join(' ')}</p></div>)}
    </div>
  );
}

// ---------- the stations ----------
const PANELS = { lookout: Lookout, helm: Helm, radio: Radio, patcher: Patcher, firefighter: Firefighter, navigator: Navigator };
function Work({ st, priv }) {
  const jobs = [...new Set(priv.stations.map(jobOf))];
  if (!jobs.length) return <Still title="All hands on the pump"><Drop /><p>You get a station after this storm.</p></Still>;
  return (
    <>
      {priv.burning && <Burning fire={priv.burning} />}
      <div className={`md-panels n${jobs.length}`}>
        {jobs.map((job) => { const Panel = PANELS[job]; return <section key={job} className={`md-panel ${job}`}><Panel st={st} priv={priv} /></section>; })}
      </div>
    </>
  );
}
const Quiet = ({ job, children }) => <div className="md-quiet"><StationIcon job={job} /><p>{children}</p></div>;

function Burning({ fire }) {
  const now = useServerTime(beatsTo(fire.end));
  return <div className="md-burning"><Flame /><b>You’re on fire!<small>Yell for the Firefighter</small></b><i>{countTo(fire.end, now)}</i></div>;
}

function Side({ kind, p }) {
  const now = useServerTime(beatsTo(p.end));
  return (
    <div className={`md-side ${kind}`} data-side={p.side}>
      <h1>{kind === 'rock' ? 'Rock' : 'Wave'} {p.side}!</h1>
      <div className={`md-point ${p.side}`}>
        {kind === 'rock' ? <svg viewBox="-150 -190 300 210" aria-hidden="true"><RockArt /></svg> : <BigArrow side={p.side} />}
        <b>{countTo(p.end, now)}</b>
      </div>
      <p>{kind === 'rock' ? 'Helm steers away' : 'Helm steers into it'}</p>
    </div>
  );
}

function Lookout({ priv }) {
  const p = priv.seas?.[0];
  if (!p) return <Quiet job="lookout">Watching the sea…</Quiet>;
  return p.kind === 'wave' ? <Side key={p.n} kind="wave" p={p} /> : <Cannon key={p.n} p={p} reloadAt={priv.reloadAt ?? 0} />;
}
function Cannon({ p, reloadAt }) {
  const now = useServerTime([...beatsTo(p.end), reloadAt]);
  const loading = now < reloadAt;
  const fire = () => { if (loading) return; playCannon(0.9); vibrate(80); send('cannon'); };
  return (
    <div className="md-cannon">
      <h1>Monster! <i>{countTo(p.end, now)}</i></h1>
      <Monster className="md-monster" />
      <p>Helm to Center, then:</p>
      <RedButton onPress={fire} down={loading} label="Fire the cannon">{loading ? 'Loading' : 'Fire!'}</RedButton>
    </div>
  );
}

function Navigator({ priv }) {
  const p = priv.rocks?.[0];
  return p ? <Side key={p.n} kind="rock" p={p} /> : <Quiet job="navigator">Looking for rocks…</Quiet>;
}

const WAYS = [['left', 'Left', 'M40 6 L10 32 L40 58 Z'], ['center', 'Center', 'M32 6 L56 40 H42 V58 H22 V40 H8 Z'], ['right', 'Right', 'M24 6 L54 32 L24 58 Z']];
function Helm({ st, priv }) {
  const [want, setWant] = useState(null); // lit at once, without waiting for the server
  useEffect(() => {
    if (!want) return undefined;
    const t = setTimeout(() => setWant(null), 700);
    return () => clearTimeout(t);
  }, [want]);
  const now = want?.to ?? st.rudder;
  const steer = (to) => { setWant({ to }); playRatchet(0.9); vibrate(25); send('rudder', { to }); };
  const alone = priv.stations.length === 1;
  const rocks = st.stations.some((s) => jobOf(s.key) === 'navigator');
  return (
    <>
      <div className="md-rudder">
        {WAYS.map(([to, text, d]) => (
          <button key={to} className={now === to ? 'on' : ''} aria-pressed={now === to} {...onTap(() => steer(to))}><svg viewBox="0 0 64 64" aria-hidden="true"><path d={d} /></svg>{text}</button>
        ))}
      </div>
      {alone && <ul className="md-hints"><li><b>Wave?</b> Steer into it</li><li><b>Monster?</b> Center</li>{rocks && <li><b>Rock?</b> Steer away</li>}</ul>}
    </>
  );
}

function Radio({ priv }) {
  const codes = priv.codes ?? [];
  if (!codes.length) return <Quiet job="radio">All quiet on the radio…</Quiet>;
  return (
    <ul className="md-codes">
      {codes.map((c) => (
        <li key={`${c.n}.${c.v}`} data-code={`${c.n}.${c.v}:${c.code.join('')}`}><b>{SPOTS[c.spot]}</b><div>{c.code.map((x, i) => <CodeTile key={i} c={x} />)}</div></li>
      ))}
    </ul>
  );
}

function Patcher({ priv }) {
  const [picked, setPicked] = useState(null); // the leak's n
  const [taps, setTaps] = useState(NO_TAPS);
  const leaks = priv.leaks ?? [];
  const leak = leaks.find((p) => p.n === picked) ?? null;
  const code = tapsFor(taps, leak);
  const waiting = !!leak && code.length >= leak.length;
  // A code that got lost on the way (or landed during a knockdown): start over.
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => setTaps(NO_TAPS), 1_200);
    return () => clearTimeout(t);
  }, [waiting, taps]);
  const pick = (p) => { if (p.n !== picked) { setPicked(p.n); setTaps(NO_TAPS); } playKey(0, 0.7); };
  const tap = (c) => {
    const next = tapColor(taps, leak, c);
    if (next.taps === taps) return;
    setTaps(next.taps);
    playKey(c);
    vibrate(20);
    if (next.send) send('patch', next.send);
  };
  return (
    <div className={`md-patch ${leak ? 'picked' : ''}`}>
      {!leak && <p className="md-ask">{leaks.length ? 'Pick a leak' : 'No leaks. Nice and dry.'}</p>}
      <div className="md-spots">
        {(priv.spots ?? []).map((spot) => {
          const p = leaks.find((x) => x.spot === spot);
          return <button key={spot} disabled={!p} className={`${p ? 'leaking' : ''} ${p && p === leak ? 'on' : ''}`} {...onTap(() => p && pick(p))}>{p && <Drop />}{SPOTS[spot]}</button>;
        })}
      </div>
      {leak && (
        <>
          <div key={leakKey(leak)} className={`md-slots ${leak.v > 1 ? 'again' : ''}`}>
            {Array.from({ length: leak.length }, (_, i) => (code[i] == null ? <i key={i} /> : <CodeTile key={i} c={code[i]} />))}
            <button className="md-undo" aria-label="Undo" disabled={!code.length || waiting} {...onTap(() => setTaps(undoTap(taps, leak)))}><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 10 L6 28 L24 46 V34 H40 Q50 34 50 44 V54 H60 V42 Q60 22 40 22 H24 Z" /></svg></button>
          </div>
          <div className="md-pad">{CODES.map((c, i) => <button key={c.name} disabled={waiting} aria-label={c.name} {...onTap(() => tap(i))}><CodeTile c={i} /></button>)}</div>
        </>
      )}
    </div>
  );
}

function Firefighter({ st, priv }) {
  const { fire } = priv;
  if (!fire) return <Quiet job="firefighter">Listening for fire…</Quiet>;
  return fire.found ? <Flames key={fire.n} fire={fire} /> : <Search key={fire.n} st={st} priv={priv} fire={fire} />;
}
function Search({ st, priv, fire }) {
  const nothing = useGame((s) => s.mayday.fx);
  const [since] = useState(serverNow);
  const wrong = nothing.filter((e) => e.what === 'nothing' && e.at >= since).map((e) => e.station);
  const lost = useServerTime([fire.searchAt]) < fire.searchAt;
  const list = st.stations.filter((s) => jobOf(s.key) !== 'firefighter' && !priv.stations.includes(s.key));
  return (
    <div className="md-search">
      <h1>{lost ? 'Not there!' : 'Fire! Where?'}</h1>
      <div>
        {list.map((s) => (
          <button key={s.key} disabled={lost} className={wrong.includes(s.key) ? 'no' : ''} data-station={s.key} {...onTap(() => { if (!lost) send('search', { station: s.key }); })}>
            <StationIcon job={jobOf(s.key)} /><span>{JOBS[jobOf(s.key)].name}<small>{nameIn(st, s.by ?? s.owner)}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}
function Flames({ fire }) {
  const els = useRef({});
  const [out, setOut] = useState({}); // tapped, waiting for the server
  useFrame((t) => {
    for (const f of fire.flames) {
      const el = els.current[f];
      if (!el) continue;
      const { x, y } = flameAt(fire.n, f, t);
      el.style.left = `calc((100% - var(--f)) * ${x.toFixed(4)})`;
      el.style.top = `calc((100% - var(--f)) * ${y.toFixed(4)})`;
    }
  });
  const hit = (f) => {
    playSizzle(0.9);
    vibrate(25);
    send('douse', { n: fire.n, flame: f });
    setOut((o) => ({ ...o, [f]: true }));
    setTimeout(() => setOut((o) => ({ ...o, [f]: false })), 900); // still burning? Then it wasn't heard.
  };
  return <div className="md-flames" aria-label="Tap the flames">{fire.flames.map((f) => <button key={f} ref={(el) => { els.current[f] = el; }} hidden={out[f]} aria-label="Flame" {...onTap(() => hit(f))}><Flame /></button>)}</div>;
}

// ---------- the ending ----------
function Finale({ st }) {
  const saved = st.outcome === 'rescued';
  useEffect(() => { (saved ? playRescue : playSink)(0.7); vibrate(saved ? [100, 60, 100, 60, 250] : 600); }, []);
  return saved ? <Still title="Rescued!" className="saved"><p>Here comes the boat!</p></Still> : <Still title="Going down!" className="sunk"><p>Wave goodbye to the ship.</p></Still>;
}

function End({ st, id }) {
  const s = st.end?.stats?.[id];
  const { title, sub } = endTitle(st);
  const cards = [[`${Math.round(s?.pumped ?? 0)}%`, 'pumped'], [s?.seas ?? 0, 'wave', 'waves'], [s?.patches ?? 0, 'patch', 'patches'], [s?.fires ?? 0, 'fire', 'fires'], [s?.down ?? 0, 'knockdown', 'knockdowns']];
  // Only what they did, but always at least the pumping.
  const shown = cards.filter(([n], i) => i === 0 || n > 0);
  return (
    <Still title={title} className={`md-end ${st.outcome ?? ''}`}>
      {st.outcome === 'rescued' && <div className="md-stars" role="img" aria-label={`${st.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} on={n <= st.stars} />)}</div>}
      <p>{sub}</p>
      {s && playerIn(st, id) && <div className="stat-card">{shown.map(([n, one, many]) => <div key={one} className="stat"><span className="stat-num">{n}</span><span className="dim">{n === 1 ? one : many ?? one}</span></div>)}</div>}
    </Still>
  );
}

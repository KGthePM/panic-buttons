// This UFO Will Blow on the phone, round 4: one big button, and what it is depends on who
// you are. A rocket (hold), a cannon (tap), a hole (hold), and in the end the red button.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { useServerTime } from '../useServerTime.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { makeFinger } from '../finger.js';
import { vibrate } from '../audio/sound.js';
import { nameIn } from '../words.js';
import { BEAT } from './ufo-state.js';
import { BEAT_MS, WINDOW, countAt } from './fly-state.js';
import { INK, LINE } from './art.jsx';
import { playNope, playPlop, playReady, playTink, playZap } from './ufoSounds.js';

const RELOAD = 650; // as on the server
const NOTE_MS = 1_400;
const SIDE = { l: 'left', r: 'right' };

export const RocketArt = ({ on = false }) => <svg viewBox="-60 -100 120 190" aria-hidden="true"><g {...LINE}>{on && <g className="uf-flame"><path d="M-22 14Q-28 58 0 84Q28 58 22 14Z" fill="#FF6A2B" /><path d="M-10 14Q-12 38 0 52Q12 38 10 14Z" fill="#FFC61A" stroke="none" /></g>}<path d="M-34 -6L-52 22H-30M34 -6L52 22H30" fill="#9AA3B5" /><path d="M-34 14V-30Q-30 -72 0 -90Q30 -72 34 -30V14Z" fill="#FFFDF5" /><circle cy="-34" r="14" fill="#6FB6FF" /></g></svg>;
export const CannonArt = () => <svg viewBox="-70 -60 140 120" aria-hidden="true"><g {...LINE}><g transform="rotate(-24)"><rect x="-26" y="-22" width="84" height="38" rx="12" fill="#FFFDF5" /><rect x="48" y="-28" width="18" height="50" rx="7" fill="#C5C9DA" /></g><path d="M-44 44Q-44 0 -6 0Q32 0 32 44Z" fill="#5A6076" /></g></svg>;
const HoleArt = () => <svg viewBox="-70 -60 140 120" aria-hidden="true"><g {...LINE}><path d="M-46 6L-32 -26L-6 -36L20 -28L44 -6L34 26L4 36L-28 28Z" fill={INK} /><path d="M-46 6l-18 -8M44 -6l18 -10M4 36l6 18M-6 -36l-4 -16" /></g></svg>;

// The rest: your first seat.
export function FirstSeat({ st, id }) {
  const seat = st.fly.seats.find((s) => s.by === id);
  const other = seat && st.fly.seats.find((s) => s.side === seat.side && s.by && s.by !== id);
  return (
    <>
      <div className="uf-first">{seat ? <RocketArt on /> : <CannonArt />}<p>{seat ? <><b>{SIDE[seat.side]} rocket</b>Hold it and your side goes up.</> : <><b>Cannon</b>Tap when it points at a glowing rock.</>}</p></div>
      {other && <p>{nameIn(st, other.by)} is on your side too. It takes both of you!</p>}
      <p className="dim">You swap seats on the way. Look at the TV!</p>
    </>
  );
}

// A thumb that stays down. kind says what for, so a new job needs no new thumb.
function Hold({ kind, live, send, children, className = '' }) {
  const [view, setView] = useState({ running: false });
  const ref = useRef(null);
  ref.current ??= makeFinger({ now: serverNow, onChange: setView, send: (what, at) => send(what, { at }) });
  useFingerEvents(ref.current, (e) => !!e.target.closest?.('.uf-one'), BEAT);
  useEffect(() => { ref.current.able(live); }, [live]);
  useEffect(() => { if (view.running) vibrate(20); }, [view.running]);
  return <button type="button" className={`uf-one ${className} ${view.running ? 'on' : ''}`} data-kind={kind}>{children(view.running)}</button>;
}

function Cannon({ live, send }) {
  const [at, setAt] = useState(-RELOAD);
  const now = useServerTime([at + RELOAD]);
  const loading = now - at < RELOAD;
  const fire = (e) => {
    if (!live || e.button || serverNow() - at < RELOAD) return;
    const when = serverNow();
    setAt(when);
    send('fire', { at: when });
    playZap(0.6);
    vibrate(35);
  };
  return <button type="button" className={`uf-one ${loading ? 'on' : ''}`} data-kind="cannon" onPointerDown={fire} onContextMenu={(e) => e.preventDefault()}><CannonArt /><b>{loading ? '…' : 'Fire!'}</b><span>Hit the glowing rocks</span></button>;
}

// Everybody has it at the end. It counts on the phone too, by the clock everybody shares.
function Red({ st, id, send }) {
  const { land } = st.fly;
  const { one } = land;
  const { paused } = st.timer;
  const [mine, setMine] = useState(null); // { one, off }: my press in this try
  const fx = useGame((s) => s.ufo.fx);
  const missed = fx.filter((e) => e.what === 'missed').at(-1);
  const now = useServerTime([one - 2 * BEAT_MS, one - BEAT_MS, one, one + WINDOW, ...(missed ? [missed.at + NOTE_MS] : [])]);
  const n = paused ? null : countAt(one, now);
  const last = useRef(null);
  const pressed = mine?.one === one || land.pressed.includes(id);
  const press = (e) => {
    if (paused || pressed || e.button) return;
    const at = serverNow();
    if (at < one - 2 * BEAT_MS) return; // it isn't counting yet
    setMine({ one, off: at - one });
    last.current = at - one;
    send('press', { at });
    playTink(1);
    vibrate(60);
  };
  const told = useRef(missed?.id ?? 0);
  const [verdict, setVerdict] = useState('');
  useEffect(() => {
    if (!missed || missed.id === told.current) return;
    told.current = missed.id;
    const off = last.current;
    last.current = null;
    setVerdict(off === null ? 'You have to press!' : off < -WINDOW ? 'You were too early!' : off > WINDOW ? 'You were too late!' : 'You were right on time!');
    playNope(0.8);
    vibrate([120, 60, 120]);
  }, [missed?.id]);
  const note = missed && now - missed.at < NOTE_MS ? verdict : '';
  return (
    <>
      <h1 aria-live="polite">{note || (pressed ? 'Pressed!' : 'Press on the 1!')}</h1>
      <button type="button" className={`uf-one ${pressed ? 'on' : ''}`} data-kind="red" onPointerDown={press} onContextMenu={(e) => e.preventDefault()}><b className="n">{pressed ? '✓' : n || (n === 0 ? '…' : 'Wait')}</b></button>
    </>
  );
}

export default function PhoneFly({ st, id, send }) {
  const { seats, guns, holes, next, land, auto } = st.fly;
  const live = !st.timer.paused;
  const seat = seats.find((s) => s.by === id);
  const hole = holes.find((h) => h.by === id);
  const role = land ? 'red' : seat ? 'rocket' : hole ? 'hole' : guns.includes(id) ? 'cannon' : 'none';
  const fx = useGame((s) => s.ufo.fx);
  const last = fx.at(-1);
  const seen = useRef(last?.id ?? 0);
  useEffect(() => {
    for (const e of fx) {
      if (e.id <= seen.current) continue;
      if (e.what === 'crash' || e.what === 'bump') vibrate(200);
      if (e.what === 'shut' && e.by === id) { playReady(0.8); vibrate(60); }
    }
    seen.current = last?.id ?? 0;
  }, [last?.id]);
  const was = useRef(role);
  const side = seat?.side;
  useEffect(() => {
    if (was.current !== role || role === 'rocket') vibrate(role === 'hole' ? [120, 60, 120] : [80, 60, 160]);
    if (was.current !== role) playPlop(0.8);
    was.current = role;
  }, [role, side]);
  const mine = next?.find((s) => s.by === id);
  const partner = seat && seats.find((s) => s.side === side && s.by && s.by !== id);
  const title = next ? `Next: ${mine ? `${SIDE[mine.side]} rocket` : 'cannon'}` : role === 'rocket' ? `${SIDE[side]} rocket` : role === 'hole' ? 'A hole!' : role === 'cannon' ? 'Your cannon' : 'Hang on…';
  return (
    <div className="uf-seat" data-role={role}>
      {role !== 'red' && <h1 aria-live="polite">{title}</h1>}
      {role === 'red' && <Red st={st} id={id} send={send} />}
      {role === 'cannon' && <Cannon live={live} send={send} />}
      {role === 'rocket' && <Hold key="rocket" kind="rocket" live={live} send={send}>{(on) => <><RocketArt on={on} /><b>{on ? 'Up!' : 'Hold'}</b><span>{auto ? 'It flies itself for a moment' : partner ? `Your side goes up, together with ${nameIn(st, partner.by)}` : `The ${SIDE[side]} side goes up`}</span></>}</Hold>}
      {role === 'hole' && <Hold key="hole" kind="hole" live={live} send={send}>{(on) => <><HoleArt /><b>{on ? 'Keep it shut!' : 'Hold it shut!'}</b><i key={hole.since ?? hole.n} className={hole.since ? 'run' : ''} /><span>Three seconds</span></>}</Hold>}
      {st.timer.paused && <div className="uf-cover"><h1>Paused</h1></div>}
    </div>
  );
}

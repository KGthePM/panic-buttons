// The holder's pattern, drawn like a phone's lock screen: a spark runs along a
// path on a 3x3 grid of dots, then the holder drags (or taps) the same path.
// The line sends itself at the last dot or at the first wrong one, so lifting a
// finger halfway costs nothing.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { serverNow } from '../server-clock.js';
import { vibrate } from '../audio/sound.js';
import { playDot } from './wireSounds.js';
import { reducedMotion } from './hotwire-ui.jsx';

const RESEND_MS = 700; // no answer to a line by then: let the player try again
const NUMB_MS = 350; // after a snap, no touch counts
// Someone tapping the dots can still be finishing the old line (up to 4 taps on
// an 8-dot pattern). For this long after a snap, only the first dot starts a line.
const STRAY_MS = 1200;
const SIZE = 300; // the grid's own units, 100 per cell
const TOUCH = 46; // how close a new touch must be to a dot
const DRAG = 36; // tighter while dragging, so a diagonal can't clip the dots beside it
const SAMPLE = 8; // a fast finger skips far between two events: check the way there
const DOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const WHERE = ['top left', 'top middle', 'top right', 'middle left', 'center', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
const at = (dot) => ({ x: 50 + (dot % 3) * 100, y: 50 + Math.floor(dot / 3) * 100 });

function dotNear(p, reach) {
  return DOTS.find((d) => Math.hypot(at(d).x - p.x, at(d).y - p.y) <= reach) ?? null;
}
// A jagged run from a to b, as path points after a.
function jag(a, b, wobble) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.round(len / 16));
  let out = '';
  for (let i = 1; i <= steps; i++) {
    const off = i === steps ? 0 : (Math.random() * 2 - 1) * wobble;
    const x = a.x + ((b.x - a.x) * i) / steps - ((b.y - a.y) / (len || 1)) * off;
    const y = a.y + ((b.y - a.y) * i) / steps + ((b.x - a.x) / (len || 1)) * off;
    out += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return out;
}
const start = (p) => `M${p.x} ${p.y}`;

// Three versions of one stretch of wire, shown in turn by CSS (see .hw-arcs).
function Stretch({ from, to }) {
  const [ds] = useState(() => [0, 1, 2].map(() => start(at(from)) + jag(at(from), at(to), 5)));
  return <g className="hw-stretch">{ds.map((d, i) => <g key={i}><path d={d} pathLength="1" /><path d={d} pathLength="1" /><path d={d} pathLength="1" /></g>)}</g>;
}
function Line({ path, className = '' }) {
  return <g className={`hw-line ${className}`}>{path.slice(1).map((dot, i) => <Stretch key={`${path[i]}-${dot}`} from={path[i]} to={dot} />)}</g>;
}

// `burnt` outlives this component: the last line that failed, so it can fizzle
// out under the next pattern.
export default function WireLock({ hold, burnt }) {
  const { pattern, leadMs, stepMs, restMs, snapAt, tries } = hold;
  const [shown, setShown] = useState(0); // dots the spark has reached
  const [open, setOpen] = useState(false);
  const [path, setPath] = useState([]);
  const [locked, setLocked] = useState(false); // line sent, waiting for the server
  const [ghost, setGhost] = useState(hold.why === 'wrong' ? burnt.current : null);
  const line = useRef([]); // same as `path`, but current inside one burst of moves
  const finger = useRef(null); // { id, x, y } of the finger that is drawing
  const snappedAt = useRef(-Infinity);
  const tail = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    const timers = pattern.map((_, i) => setTimeout(() => { setShown(i + 1); playDot(i, 0.8); }, leadMs + i * stepMs));
    timers.push(setTimeout(() => setOpen(true), leadMs + pattern.length * stepMs + restMs));
    return () => timers.forEach(clearTimeout);
  }, []); // one WireLock per hold.n (see the key), so this runs once per pattern

  const drawTail = () => {
    const f = finger.current;
    const last = line.current.at(-1);
    const live = f && last !== undefined && line.current.length < pattern.length;
    tail.current?.setAttribute('d', live ? start(at(last)) + jag(at(last), f, reducedMotion() ? 0 : 5) : '');
  };
  const wipe = () => { line.current = []; finger.current = null; setPath([]); setLocked(false); drawTail(); };

  // A Jam: the line falls apart and the same pattern is drawn again.
  const lastTry = useRef(tries);
  useEffect(() => {
    if (tries === lastTry.current) return;
    lastTry.current = tries;
    snappedAt.current = performance.now();
    setGhost(line.current);
    wipe();
  }, [tries]);
  useEffect(() => {
    if (!locked) return undefined;
    const t = setTimeout(wipe, RESEND_MS);
    return () => clearTimeout(t);
  }, [locked]);

  const send = () => {
    finger.current = null; // the next line needs a new touch
    if (!socket.connected) { wipe(); return; }
    burnt.current = line.current;
    setLocked(true);
    socket.emit('player:wireDraw', { n: hold.n, i: tries, path: line.current, at: serverNow() });
  };
  const add = (dot) => {
    if (!open || locked || dot === null || line.current.includes(dot)) return true;
    const i = line.current.length;
    if (i === 0 && dot !== pattern[0] && performance.now() - snappedAt.current < STRAY_MS) return true;
    line.current = [...line.current, dot];
    setPath(line.current);
    vibrate(14);
    if (dot !== pattern[i]) { send(); return false; }
    playDot(i);
    if (i + 1 === pattern.length || i + 1 === snapAt) { send(); return false; }
    return true;
  };

  const point = (e) => {
    const r = box.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  };
  const down = (e) => {
    if (!open || locked || finger.current || performance.now() - snappedAt.current < NUMB_MS) return;
    const p = point(e);
    finger.current = { id: e.pointerId, ...p };
    box.current.setPointerCapture?.(e.pointerId);
    add(dotNear(p, TOUCH));
    drawTail();
  };
  const move = (e) => {
    const from = finger.current;
    if (from?.id !== e.pointerId) return;
    const to = point(e);
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SAMPLE));
    finger.current = { id: from.id, ...to };
    for (let i = 1; i <= steps; i++) {
      const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
      if (!add(dotNear(p, DRAG))) break;
    }
    drawTail();
  };
  const up = (e) => {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = null;
    drawTail();
  };

  const again = hold.why === 'wrong';
  const snapped = tries > 0;
  const on = open ? path : pattern.slice(0, shown);
  const title = !open ? (again ? 'Wrong! Watch again' : 'You have the wire! Watch') : snapped ? 'Snapped! Draw it again' : 'Now draw it';
  return (
    <>
      <h1 className="hw-hold-title">{title}</h1>
      <div
        ref={box}
        className={`hw-lock ${open ? 'draw' : 'show'} ${again && !open ? 'again' : ''} ${snapped ? 'jammed' : ''}`}
        data-mode={open ? 'draw' : 'show'}
        data-lit={on.join()}
        style={{ '--step': `${stepMs}ms` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <svg className="hw-lines" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          {ghost?.length > 1 && <Line key={`ghost${tries}`} path={ghost} className="burnt" />}
          <Line key={open ? `draw${tries}` : 'show'} path={on} className={open ? '' : 'trace'} />
          <path ref={tail} className="hw-tail" />
        </svg>
        {DOTS.map((dot) => (
          <button
            key={dot}
            className={`hw-dot ${on.includes(dot) ? 'on' : ''} ${on.at(-1) === dot ? 'tip' : ''} ${!open && on[0] === dot ? 'first' : ''}`}
            data-dot={dot}
            aria-label={`Dot, ${WHERE[dot]}`}
            aria-pressed={on.includes(dot)}
            onClick={(e) => { if (e.detail === 0) add(dot); }} // keyboard
          />
        ))}
        {snapped && <div className="hw-jam-word">Jammed!</div>}
      </div>
    </>
  );
}

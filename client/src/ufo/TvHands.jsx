// This UFO Will Blow on the TV, round 2: all hands. Everybody's arm comes up from below,
// in their color. The jobs are drawn once, and only what moves is moved on every frame:
// the server says where it is 20 times a second (events.js), and this eases towards it.
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { BIN, BOX, CRATE, HANDLE_UP, LID, MAGNET, PULL, SLOT, SNAKE_Y, WIRE, armPath, ease, gripsX, handlesX, lidY, middles, slotAt, snakeBoxes, socketAt, tailsX, under, wiresX } from './hands-state.js';
import { H, W, clockText, stations } from './ufo-state.js';
import { JOB } from './ufo-ui.js';
import { Cow, Hand, INK, LINE, Person, T } from './art.jsx';
import { Banner, Clock, Lamps, useBangs } from './TvHud.jsx';
import { Ship } from './Ship.jsx';
import { Alert, Room, useDanger } from './Room.jsx';
import { live } from './events.js';

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;
const SAY_MS = 1_300;

// ---------- everything that moves ----------
// Where it's drawn now. One step a frame, whoever asks first.
function useMotion(st) {
  const ref = useRef(null);
  if (!ref.current) { live.now = st.hands.live; ref.current = { h: {}, j: {}, at: 0 }; }
  const m = ref.current;
  m.step = () => {
    const t = performance.now();
    if (t - m.at < 2) return m;
    const dt = Math.min(0.1, (t - m.at) / 1000);
    m.at = t;
    const { h, j } = live.now ?? { h: {}, j: {} };
    const to = (was, now) => (was === undefined ? now : ease(was, now, dt));
    m.h = Object.fromEntries(Object.entries(h).map(([id, [x, y, how]]) => [id, { x: to(m.h[id]?.x, x), y: to(m.h[id]?.y, y), how }]));
    m.j = Object.fromEntries(Object.entries(j).map(([id, n]) => { const o = m.j[id] ?? {}; const pair = (k) => (n[k] ? { [k]: { x: to(o[k]?.x, n[k][0]), y: to(o[k]?.y, n[k][1]) } } : {}); return [id, { ...(n.lid !== undefined ? { lid: to(o.lid, n.lid), tired: n.tired } : {}), ...(n.pull !== undefined ? { pull: to(o.pull, n.pull) } : {}), ...pair('thing'), ...pair('mag') }]; }));
    return m;
  };
  return m;
}
const START = { lid: 0, tired: 0, pull: 0 }; // before the first word from the server
const useJob = (m, job, fn) => useFrame(() => { const at = m.step().j[job.id]; if (at) fn(at, m); });
const put = (ref, { x, y }) => ref.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);

// ---------- what there is to grab ----------
// Yours glows in your color, with your name on it, until somebody has it.
function Mark({ st, s, r = 50, y = -r - 12 }) {
  if (s.by || s.done || !s.for) return null;
  const c = colorOf(st, s.for);
  return <g><g className="uf-mine"><circle r={r} fill={c} fillOpacity=".25" stroke={INK} strokeWidth="17" /><circle r={r} fill="none" stroke={c} strokeWidth="9" /></g><T y={y} size={34} width={150} edge={10} fill={c}>{nameIn(st, s.for)}</T></g>;
}
const Sign = ({ x, y, children, width = 330 }) => <g transform={`translate(${x} ${y})`}><rect x={-width / 2} y="-31" width={width} height="46" rx="14" fill="#FFC61A" {...LINE} /><T y={3} size={33} width={width - 24} fill={INK}>{children}</T></g>;

const Battery = ({ fresh }) => <g {...LINE}><rect x="-22" y="-80" width="44" height="24" rx="5" fill="#C5C9DA" /><rect x="-46" y="-60" width="92" height="120" rx="14" fill={fresh ? '#6CF5B0' : '#8C8CA6'} />{fresh ? <path d="M6 -38L-20 8H-2L-8 40L20 -8H2Z" fill="#FFC61A" /> : <path d="M-16 -16L16 18M16 -16L-16 18" strokeWidth="9" />}</g>;

function BatteryJob({ st, job, m }) {
  const { cx } = job;
  const fresh = job.kind === 'fresh';
  const handles = job.slots.filter((s) => s.k === 'h');
  const bat = job.slots.find((s) => s.k === 'bat');
  const lid = useRef(null);
  const thing = useRef(null);
  useJob(m, job, (at) => { put(lid, { x: cx, y: lidY(at.lid) }); put(thing, at.thing); });
  const dropping = Object.values(st.hands.goals).some((g) => g.code === (fresh ? 'putin' : 'bin'));
  const target = (x, y, on) => on && <circle cx={x} cy={y} r="84" fill="none" stroke="#FFC61A" strokeWidth="11" strokeDasharray="22 14" className="uf-mine" />;
  return (
    <g>
      <rect x={cx - BOX.x} y={BOX.top} width={2 * BOX.x} height={BOX.bottom - BOX.top} rx="30" fill="#FF8A6B" stroke={INK} strokeWidth="12" />
      <rect x={cx - 262} y="446" width="524" height="288" rx="22" fill="#2B2B45" {...LINE} />
      <path d={`M${cx - 80} 690H${cx + 80}`} stroke="#5A6076" strokeWidth="16" strokeLinecap="round" />
      <Sign x={cx} y={772}>{JOB[job.kind]}</Sign>
      {fresh
        ? <g {...LINE}><path d={`M${cx + CRATE.x - 62} 742H${cx + CRATE.x + 62}V792H${cx + CRATE.x - 62}Z`} fill="#C98A4B" /></g>
        : <g><g {...LINE}><path d={`M${cx + BIN.x - 66} 640H${cx + BIN.x + 66}L${cx + BIN.x + 52} 800H${cx + BIN.x - 52}Z`} fill="#6FB6FF" /><path d={`M${cx + BIN.x - 76} 640H${cx + BIN.x + 76}`} strokeWidth="18" /></g><T x={cx + BIN.x} y={738} size={46} fill={INK}>BIN</T></g>}
      {fresh ? target(cx + SLOT.x, SLOT.y, dropping) : target(cx + BIN.x, BIN.y, dropping)}
      <g ref={thing} transform={`translate(${cx + (fresh ? CRATE.x : SLOT.x)} ${fresh ? CRATE.y : SLOT.y})`}><Battery fresh={fresh} />{!job.placed && <Mark st={st} s={bat} r={78} />}</g>
      <g ref={lid} transform={`translate(${cx} ${LID.shut})`}>
        <g className={job.tired ? 'uf-tired' : ''}>
          <g {...LINE}><rect x="-330" y="-10" width="660" height="46" rx="16" fill="#E3201B" /></g>
          {handles.map((s) => { const x = handlesX(handles.length)[s.i]; const c = s.by ?? s.for; return <g key={s.i} transform={`translate(${x} 0)`}><path d="M-38 -10v-24h76v24" fill="none" stroke={INK} strokeWidth="26" strokeLinejoin="round" /><path d="M-38 -10v-24h76v24" fill="none" stroke={c ? colorOf(st, c) : '#C5C9DA'} strokeWidth="13" strokeLinejoin="round" /><g transform={`translate(0 ${-HANDLE_UP})`}><Mark st={st} s={s} r={46} /></g></g>; })}
        </g>
      </g>
    </g>
  );
}

function WiresJob({ st, job, m }) {
  const { cx } = job;
  const n = job.slots.length;
  const loose = useRef({});
  const color = (s) => colorOf(st, s.by ?? s.for);
  useFrame(() => {
    const { h } = m.step();
    for (const s of job.slots) {
      const r = loose.current[s.i];
      if (!r || s.done) continue;
      const at = (s.by && h[s.by]) || slotAt(job, s);
      const x = cx + wiresX(n)[s.i];
      const d = `M${x} ${WIRE.top}C${x} ${WIRE.top + 160} ${at.x} ${at.y - 190} ${at.x} ${at.y - 40}`;
      for (const p of r.querySelectorAll('.w')) p.setAttribute('d', d);
      r.querySelector('.p').setAttribute('transform', `translate(${at.x} ${at.y})`);
    }
  });
  const order = [...job.slots].sort((a, b) => a.rank - b.rank);
  const line = (s) => { const x = cx + wiresX(n)[s.i]; const to = socketAt(job, s); return `M${x} ${WIRE.top}C${x} ${WIRE.top + 120} ${to.x} ${to.y - 130} ${to.x} ${to.y}`; };
  return (
    <g>
      <rect x={cx - BOX.x - 40} y={WIRE.top - 36} width={2 * BOX.x + 80} height={WIRE.socket - WIRE.top + 160} rx="30" fill="#FF8A6B" stroke={INK} strokeWidth="12" />
      <rect x={cx - BOX.x - 14} y={WIRE.top - 10} width={2 * BOX.x + 28} height={WIRE.socket - WIRE.top + 58} rx="20" fill="#2B2B45" {...LINE} />
      {/* The way each wire has to go. The lowest is drawn first, so it lies under the others. */}
      {order.map((s) => <g key={s.i} fill="none" strokeLinecap="round"><path d={line(s)} stroke={INK} strokeWidth="38" /><path d={line(s)} stroke={s.done ? color(s) : '#4A4A6E'} strokeWidth="24" />{!s.done && <path d={line(s)} stroke={color(s)} strokeWidth="7" strokeDasharray="4 18" />}</g>)}
      {job.slots.map((s) => {
        const at = socketAt(job, s);
        const shut = under(job.slots, s).length > 0;
        return (
          <g key={s.i} transform={`translate(${at.x} ${at.y})`}>
            <circle r="36" fill={s.done ? color(s) : INK} stroke={INK} strokeWidth="16" /><circle r="36" fill="none" stroke={s.done || shut ? '#6A6A86' : '#6CF5B0'} strokeWidth="8" className={!s.done && !shut ? 'uf-mine' : ''} />
            {s.done ? <path d="M-15 1L-4 13L17 -13" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" /> : shut ? <path d="M-15 -15L15 15M15 -15L-15 15" stroke="#FF5A45" strokeWidth="10" strokeLinecap="round" /> : <g fill="#fff"><circle cx="-10" r="5" /><circle cx="10" r="5" /></g>}
          </g>
        );
      })}
      <Sign x={cx} y={WIRE.socket + 100} width={360}>{JOB.wires}</Sign>
      {job.slots.filter((s) => !s.done).map((s) => (
        <g key={s.i} ref={(el) => { loose.current[s.i] = el; }}>
          <path className="w" fill="none" stroke={INK} strokeWidth="32" strokeLinecap="round" /><path className="w" fill="none" stroke={color(s)} strokeWidth="19" strokeLinecap="round" />
          <g className="p"><g {...LINE}><path d="M-11 20V38M11 20V38" strokeWidth="13" /><path d="M-11 20V38M11 20V38" stroke="#DDE2EC" strokeWidth="5" /><path d="M-26 -42H26V6Q26 24 0 24Q-26 24 -26 6Z" fill={color(s)} /></g><Mark st={st} s={s} r={48} y={-58} /></g>
        </g>
      ))}
    </g>
  );
}

function MagnetJob({ st, job, m }) {
  const { cx } = job;
  const mag = useRef(null);
  useJob(m, job, (at) => put(mag, at.mag));
  const grips = gripsX(job.slots.length);
  return (
    <g>
      <path d={`M${cx - 128} 452Q${cx - 128} 432 ${cx - 108} 432H${cx + 108}Q${cx + 128} 432 ${cx + 128} 452V790H${cx - 128}Z`} fill="#FF8A6B" stroke={INK} strokeWidth="12" />
      <g {...LINE}><rect x={cx - 92} y="470" width="184" height="150" rx="18" fill="#2B2B45" /><circle cx={cx - 40} cy="545" r="24" fill="#FFC61A" /><circle cx={cx + 40} cy="545" r="24" fill="#6CF5B0" /></g>
      <path d={`M${cx - 130} 390Q${cx} 300 ${cx + 130} 390M${cx + 130} 390l-8 -34M${cx + 130} 390l-36 -2`} fill="none" stroke="#FFC61A" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="26 20" className="uf-mine" />
      <Sign x={cx} y={740} width={226}>{JOB.magnet}</Sign>
      <g {...LINE}><path d={`M${cx + MAGNET.to.x - 88} 640H${cx + MAGNET.to.x + 88}V790H${cx + MAGNET.to.x - 88}Z`} fill="#6FB6FF" /><rect x={cx + MAGNET.to.x - 100} y="618" width="200" height="34" rx="12" fill="#DDE2EC" /></g>
      <rect x={cx + MAGNET.to.x - 104} y={MAGNET.to.y - 60} width="208" height="116" rx="30" fill="none" stroke="#FFC61A" strokeWidth="10" strokeDasharray="22 14" className="uf-mine" />
      <g ref={mag} transform={`translate(${cx + MAGNET.from.x} ${MAGNET.from.y})`}>
        <g {...LINE}><path d="M-104 58V-6Q-104 -52 -58 -52H58Q104 -52 104 -6V58H58V8Q58 -6 44 -6H-44Q-58 -6 -58 8V58Z" fill="#E3201B" /><path d="M-104 30H-58V58H-104ZM58 30H104V58H58Z" fill="#DDE2EC" /></g>
        {job.slots.map((s) => <g key={s.i} transform={`translate(${grips[s.i]} -58)`}>{(s.by || s.for) && <circle r="20" fill={colorOf(st, s.by ?? s.for)} {...LINE} />}{!s.by && s.for && <circle r="30" fill="none" stroke={colorOf(st, s.for)} strokeWidth="8" className="uf-mine" />}{!s.by && s.for && <T y={-40 - (s.i % 2) * 34} size={30} width={120} edge={9} fill={colorOf(st, s.for)}>{nameIn(st, s.for)}</T>}</g>)}
      </g>
    </g>
  );
}

const HEAD = <g {...LINE}><ellipse rx="66" ry="52" fill="#C8F560" /><circle cx="-24" cy="-18" r="14" fill="#fff" /><circle cx="22" cy="-18" r="14" fill="#fff" /><g fill={INK} stroke="none"><circle cx="-22" cy="-16" r="6" /><circle cx="24" cy="-16" r="6" /></g><path d="M-30 18Q0 36 30 18" fill="none" /></g>;
const wave = (from, to) => { let d = `M${from} ${SNAKE_Y}`; const n = 6; const w = (to - from) / n; for (let i = 0; i < n; i++) d += `q${w / 2} ${i % 2 ? 34 : -34} ${w} 0`; return d; };
function SnakeJob({ st, job, m }) {
  const { slots, two } = job;
  const xs = tailsX(slots.length, two);
  const boxes = snakeBoxes(two);
  const [[left, width]] = boxes;
  const headX = left + width * 0.42;
  const end = Math.max(...xs) + 70;
  const skin = useRef(null);
  const tip = useRef(null);
  const head = useRef(null);
  useJob(m, job, ({ pull }) => {
    const k = pull / PULL;
    const [from, to] = [headX + k * width * 0.36, end + k * (W - 100 - end)];
    for (const p of skin.current?.children ?? []) p.setAttribute('d', wave(from, to));
    skin.current?.lastChild.setAttribute('stroke-dashoffset', (-pull * 1.6).toFixed(1));
    put(tip, { x: to, y: SNAKE_Y });
    put(head, { x: from, y: SNAKE_Y });
  });
  const box = ([x, w], hole) => <g><rect x={x} y={BOX.top + 40} width={w} height={BOX.bottom - BOX.top - 40} rx="30" fill="#FF8A6B" stroke={INK} strokeWidth="12" />{hole}</g>;
  return (
    <g>
      {box(boxes[0], <rect x={left + 34} y="500" width={width - 68} height="216" rx="24" fill="#2B2B45" {...LINE} />)}
      <Sign x={left + width / 2} y={770} width={180}>{JOB.snake}</Sign>
      <g ref={skin} fill="none" strokeLinecap="round"><path d={wave(headX, end)} stroke={INK} strokeWidth="66" /><path d={wave(headX, end)} stroke="#C8F560" strokeWidth="50" /><path d={wave(headX, end)} stroke="#5FA83A" strokeWidth="50" strokeDasharray="18 60" strokeLinecap="butt" /></g>
      <path d={`M${left + width - 34} 500V716`} {...LINE} strokeWidth="12" />
      <g ref={tip} transform={`translate(${end} ${SNAKE_Y})`}><path d="M-6 -29Q46 -22 84 0Q46 22 -6 29Z" fill="#C8F560" {...LINE} strokeWidth="8" /></g>
      <g ref={head} transform={`translate(${headX} ${SNAKE_Y})`}>{HEAD}</g>
      {two && box(boxes[1], <g><g fill={INK}><ellipse cx={boxes[1][0] + 8} cy={SNAKE_Y} rx="16" ry="48" /><ellipse cx={boxes[1][0] + boxes[1][1] - 8} cy={SNAKE_Y} rx="16" ry="48" /></g><g {...LINE}><rect x={boxes[1][0] + 50} y="500" width={boxes[1][1] - 100} height="80" rx="16" fill="#2B2B45" /><circle cx={boxes[1][0] + 100} cy="540" r="16" fill="#FFC61A" /><circle cx={boxes[1][0] + 150} cy="540" r="16" fill="#6CF5B0" /><circle cx={boxes[1][0] + 200} cy="540" r="16" fill="#FF8FC8" /></g></g>)}
      {slots.map((s) => <g key={s.i} transform={`translate(${xs[s.i]} ${SNAKE_Y})`}><Mark st={st} s={s} r={44} y={-56 - (s.i % 2) * 36} /></g>)}
    </g>
  );
}
// After the round: it's out, and it doesn't mind.
export const Snake = () => <g transform="translate(960 640)"><g fill="none" strokeLinecap="round"><path d="M-230 60Q-60 -60 60 40T300 30" stroke={INK} strokeWidth="66" /><path d="M-230 60Q-60 -60 60 40T300 30" stroke="#C8F560" strokeWidth="50" /><path d="M-230 60Q-60 -60 60 40T300 30" stroke="#5FA83A" strokeWidth="50" strokeDasharray="18 60" strokeLinecap="butt" /></g><g transform="translate(-240 40)">{HEAD}</g></g>;
const JOBS = { dead: BatteryJob, fresh: BatteryJob, wires: WiresJob, magnet: MagnetJob, snake: SnakeJob };

// ---------- arms ----------
// All arms first and then all hands, so an arm never covers somebody's name.
function Arm({ st, id, home, m }) {
  const g = useRef(null);
  useFrame(() => {
    const at = m.step().h[id];
    if (!g.current) return;
    g.current.style.display = at ? '' : 'none';
    if (at) for (const p of g.current.children) p.setAttribute('d', armPath(home, at));
  });
  return <g ref={g} fill="none" strokeLinecap="round" opacity={fade(st, id)}><path stroke={INK} strokeWidth="46" /><path stroke={colorOf(st, id)} strokeWidth="33" /></g>;
}
function Fist({ st, id, m }) {
  const g = useRef(null);
  useFrame(() => {
    const at = m.step().h[id];
    if (!g.current) return;
    g.current.style.display = at ? '' : 'none';
    if (!at) return;
    put(g, at);
    g.current.dataset.how = at.how;
  });
  return <g ref={g} className="uf-hand" opacity={fade(st, id)}><Hand look={lookOf(st, id)} /><T y={82} size={36} width={170} edge={11} fill={colorOf(st, id)}>{nameIn(st, id)}</T><T className="ow" y={-78} size={72} edge={16} fill="#FF5A45">OW!</T></g>;
}
const fade = (st, id) => (playerIn(st, id)?.connected === false ? 0.45 : 1);
function Says({ fx, m }) {
  const now = useServerTime(fx.map((e) => e.at + SAY_MS));
  return fx.filter((e) => ['under', 'slip'].includes(e.what) && now - e.at < SAY_MS && m.h[e.by]).slice(-3).map((e) => {
    const text = e.what === 'under' ? 'STUCK UNDERNEATH!' : 'WAIT FOR ME!';
    const w = text.length * 20 + 46;
    const { x, y } = m.h[e.by];
    const cx = Math.min(W - 14 - w / 2, Math.max(w / 2 + 14, x));
    return <g key={e.id} className="uf-says"><rect x={cx - w / 2} y={y - 160} width={w} height="62" rx="24" fill="#fff" {...LINE} /><T x={cx} y={y - 116} size={36} fill={INK}>{text}</T></g>;
  });
}

// ---------- the round ----------
export default function TvHands({ st }) {
  const fx = useGame((s) => s.ufo.fx);
  const m = useMotion(st);
  useBangs(fx);
  const now = useServerTime(fx.map((e) => e.at + 380));
  const level = useDanger(st);
  const hit = fx.some((e) => e.cost > 0 && now - e.at < 380);
  const { jobs, home, two, snake, bays } = st.hands;
  const here = st.crew.filter((id) => playerIn(st, id) && home[id] !== undefined);
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="All hands">
        <g className={hit ? 'uf-shake' : ''}>
          <Room level={level} />
          {!two && !snake && <g transform="translate(180 800) scale(.9)"><Cow /></g>}
          {two && !snake && bays.map((b, i) => b.free && !jobs.some((j) => j.bay === i) && <g key={i} transform={`translate(${middles(true)[i]} 600)`}><circle r="120" fill="#6CF5B0" {...LINE} strokeWidth="12" /><path d="M-54 4L-14 46L58 -42" fill="none" stroke={INK} strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" /></g>)}
          {jobs.map((job) => { const Job = JOBS[job.kind]; return <Job key={job.id} st={st} job={{ ...START, ...job }} m={m} />; })}
          {here.map((id) => <Arm key={id} st={st} id={id} home={home[id]} m={m} />)}
          {here.map((id) => <Fist key={id} st={st} id={id} m={m} />)}
          <Says fx={fx} m={m} />
        </g>
        <Alert level={level} />
        <Lamps st={st} />
        <Clock st={st} sound />
        <Banner fx={fx} />
      </svg>
    </div>
  );
}

// Before it: who works on which side, and what's left on the clock.
export function HandsRest({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const { two, bays } = st.hands;
  const spots = stations(bays.flatMap((b) => b.crew).filter((id) => playerIn(st, id)));
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Before all hands">
        <Ship />
        <T x={960} y={92} size={92} edge={16}>2. All hands</T>
        <T x={960} y={156} size={48} edge={12}>Your hand is here. Nobody can do it alone!</T>
        <g transform="translate(1660 100)"><circle r="68" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={34} size={94} fill="#FFC61A">{Math.max(1, secondsLeft ?? 1)}</T></g>
        <g transform="translate(270 96)"><rect x="-170" y="-60" width="340" height="120" rx="28" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={-14} size={32}>Saved time</T><T y={42} size={54} fill="#FFC61A">{clockText(st.left)}</T></g>
        {middles(two).map((x, i) => {
          const mine = bays[i].crew;
          return (
            <g key={x} transform={`translate(${x} -40)`}>
              <rect x="-190" y="440" width="380" height="220" rx="28" fill="#FF8A6B" stroke={INK} strokeWidth="12" /><rect x="-150" y="466" width="300" height="168" rx="20" fill="#2B2B45" {...LINE} />
              <g transform="translate(0 556) scale(.9)"><Battery /></g>
              <g transform="translate(0 396)" {...LINE}><rect x="-206" y="-8" width="412" height="36" rx="14" fill="#E3201B" /></g>
              {[-130, 130].map((dx, k) => mine[k] && <g key={dx} transform={`translate(${dx} 376)`}><g data-how="1" className="uf-hand"><Hand look={lookOf(st, mine[k])} /></g></g>)}
            </g>
          );
        })}
        {two && <path d="M960 380V900" stroke={INK} strokeWidth="8" strokeDasharray="26 22" />}
        {Object.entries(spots).map(([id, { x, size, step }]) => <g key={id} transform={`translate(${x} 834)`}><g transform={`scale(${size})`}><Person color={colorOf(st, id)} look={lookOf(st, id)} how="work" /></g><T y={52} size={40} width={step - 14} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T></g>)}
      </svg>
    </div>
  );
}

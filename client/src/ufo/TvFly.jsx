// This UFO Will Blow on the TV, round 4: fly it home. The ship hangs from its rockets and
// the rocks come from the right. What there is gets drawn once, and only what moves is moved
// on every frame: the server says where it is 20 times a second (events.js), and this glides
// towards it.
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { ease } from './hands-state.js';
import { BEAT_MS, EDGE, GLOW, ROCK, SHIP, WINDOW, colX, countAt, glide, gunAt, shipAt, tilt } from './fly-state.js';
import { H, W, clockText } from './ufo-state.js';
import { Cow, INK, LINE, Person, T } from './art.jsx';
import { Banner, Clock, Lamps, useBangs } from './TvHud.jsx';
import { live } from './events.js';
import { Alert, useDanger } from './Room.jsx';
import { useRockets } from './ufoSounds.js';

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;
const put = (el, x, y, more = '') => el?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${more}`);

// ---------- everything that moves ----------
// Where it's drawn now. One step a frame, whoever asks first.
function useMotion(st) {
  const ref = useRef(null);
  if (!ref.current) { live.now = st.fly.live; ref.current = { far: null, y: null, g: [], s: new Map(), f: [], x: 0, at: 0 }; }
  const m = ref.current;
  m.paused = st.timer.paused;
  m.step = () => {
    const t = performance.now();
    const to = live.now?.y ? live.now : st.fly.live;
    if (m.y && t - m.at < 2) return m;
    const dt = Math.min(0.1, (t - m.at) / 1000);
    m.at = t;
    if (!m.paused || m.far === null) m.far = glide(m.far, to.far, dt);
    m.y = { l: m.y ? ease(m.y.l, to.y[0], dt) : to.y[0], r: m.y ? ease(m.y.r, to.y[1], dt) : to.y[1] };
    m.g = to.g.map((a, i) => (m.g[i] === undefined ? a : ease(m.g[i], a, dt)));
    m.s = new Map(to.s.map(([n, x, y]) => { const o = m.s.get(n); return [n, o ? { x: ease(o.x, x, dt), y: ease(o.y, y, dt) } : { x, y }]; }));
    m.f = to.f;
    m.x = to.x;
    return m;
  };
  return m;
}

// ---------- outside ----------
const STARS = Array.from({ length: 54 }, (_, i) => ({ x: (i * 397) % W, y: (i * 211) % H, r: 2 + (i % 3), slow: i % 2 }));
const Stars = ({ slow }) => [0, W].map((dx) => <g key={dx} transform={`translate(${dx} 0)`}>{STARS.filter((s) => s.slow === slow).map((s) => <circle key={s.x} cx={s.x} cy={s.y} r={s.r} />)}</g>);
const Earth = () => <g {...LINE} strokeWidth="9"><circle r="560" fill="#6FB6FF" /><path d="M-430 -250Q-330 -420 -120 -440Q-20 -360 -110 -270Q-210 -190 -330 -170ZM40 -500Q210 -520 330 -410Q400 -300 300 -250Q170 -210 120 -330Q30 -380 40 -500Z" fill="#6BC76B" /><path d="M-300 -330Q-180 -380 -60 -330M130 -240Q260 -290 380 -230" fill="none" stroke="#fff" strokeWidth="26" opacity=".85" /></g>;
// Slowly going by, far behind the rocks: clouds, a ringed one, and a moon somebody lives on.
const Deep = () => (
  <g>
    <g fill="#33306B"><path d="M120 160Q260 40 460 120Q640 60 700 190Q620 300 440 260Q250 320 120 160Z" /><path d="M1020 700Q1180 580 1400 660Q1600 620 1640 760Q1520 880 1330 830Q1120 880 1020 700Z" /><path d="M1900 220Q2080 90 2280 190Q2440 160 2450 290Q2300 390 2120 340Q1950 370 1900 220Z" /></g>
    <g fill="#40306B"><path d="M260 190Q360 110 480 170Q560 200 480 230Q360 260 260 190Z" /><path d="M1200 720Q1320 650 1440 710Q1500 760 1400 780Q1280 800 1200 720Z" /></g>
    <g transform="translate(1540 250)" {...LINE}><circle r="70" fill="#FFB547" /><path d="M-62 -26Q0 -6 62 -26M-68 16Q0 36 66 20" fill="none" stroke="#E08A2B" strokeWidth="11" /><path d="M-128 34Q-150 12 -66 -14M66 14Q150 -34 128 -44Q100 -56 58 -36M-128 34Q-90 62 66 14" fill="none" stroke="#FFE3A8" strokeWidth="13" /></g>
    <g transform="translate(2150 720)" {...LINE}><circle r="58" fill="#C9C9DC" /><circle cx="-18" cy="-14" r="13" fill="#A2A2BC" stroke="none" /><circle cx="22" cy="18" r="10" fill="#A2A2BC" stroke="none" /><path d="M-16 -56V-84H18V-54" fill="#E3201B" /><rect x="-7" y="-76" width="14" height="14" fill="#FFC61A" strokeWidth="4" /></g>
    <g transform="translate(1795 560)" {...LINE}><circle r="34" fill="#FF8FC8" /><circle cx="-10" cy="-8" r="7" fill="#D9649E" stroke="none" /></g>
  </g>
);
function Space({ m }) {
  const deep = useRef(null);
  const far = useRef(null);
  const near = useRef(null);
  const earth = useRef(null);
  useFrame(() => {
    const at = m.step().far;
    put(deep.current, -at * 0.055, 0);
    put(far.current, -((at * 0.12) % W), 0);
    put(near.current, -((at * 0.3) % W), 0);
    put(earth.current, Math.max(1_120, 3_050 - at * 0.17), 1_230);
  });
  return <g><rect width={W} height={H} fill="#1B1B3A" /><g ref={deep}><Deep /></g><g fill="#fff" opacity=".7"><g ref={far}><Stars slow={1} /></g><g ref={near}><Stars slow={0} /></g></g><g ref={earth} transform="translate(3050 1230)"><Earth /></g></g>;
}

// ---------- rocks ----------
const Rock = ({ x, y, r, hit }) => <g transform={`translate(${x} ${y})`} {...LINE}><path d={`M${-r} 8L${-r * 0.7} ${-r * 0.75}L4 ${-r}L${r * 0.8} ${-r * 0.6}L${r} 12L${r * 0.6} ${r * 0.8}L${-r * 0.4} ${r * 0.9}Z`} fill={hit ? '#8E5A50' : '#8C8CA6'} /><circle cx="-16" cy="-12" r="12" fill="#6E6E88" stroke="none" /><circle cx="22" cy="20" r="9" fill="#6E6E88" stroke="none" /></g>;
function Column({ c, m }) {
  const g = useRef(null);
  useFrame(() => put(g.current, colX(c.at, m.step().far), 0));
  const rocks = [-1, 1].flatMap((dir) => Array.from({ length: 8 }, (_, i) => ({ x: i % 2 ? 16 : -10, y: c.y + dir * (c.half + EDGE + ROCK + i * 112), r: ROCK - (i % 2) * 10 })));
  return <g ref={g} transform="translate(2200 0)">{rocks.filter(({ y }) => y > -80 && y < H + 80).map((r) => <Rock key={r.y} {...r} hit={c.hit} />)}</g>;
}
// Shoot these: they glow, and they have a target on them.
function Glow({ g, m }) {
  const ref = useRef(null);
  useFrame(() => put(ref.current, colX(g.at, m.step().far), g.y));
  return <g ref={ref} transform={`translate(2200 ${g.y})`}><circle r={GLOW + 20} fill="#FFC61A" opacity=".35" className="uf-mine" /><path d={`M${-GLOW} 6L-30 -34L4 ${-GLOW}L36 -30L${GLOW} 8L28 36L-18 42Z`} fill="#FF8A2B" {...LINE} strokeWidth="7" /><g fill="none" stroke="#FFF3C4" strokeWidth="6"><circle r="17" /><path d="M0 -29V-11M0 29V11M-29 0H-11M29 0H11" /></g></g>;
}
const Bits = ({ e }) => <g transform={`translate(${e.x} ${e.y})`}><g className="uf-bits"><circle r="62" fill="#FFC61A" opacity=".7" />{[20, 95, 160, 230, 310].map((a) => <path key={a} transform={`rotate(${a})`} d="M44 -12L78 -4L62 18Z" fill="#FF8A2B" {...LINE} strokeWidth="5" />)}</g></g>;

// ---------- the ship ----------
const FLAME = <g className="uf-flame"><path d="M-24 0Q-30 60 0 104Q30 60 24 0Z" fill="#FF6A2B" /><path d="M-11 0Q-14 34 0 58Q14 34 11 0Z" fill="#FFC61A" stroke="none" /></g>;
const rocketX = (s, four) => (s.side === 'l' ? -1 : 1) * (SHIP.half + (four ? (s.i ? 40 : -40) : 0));
// flames: gets the element of every flame, by seat. The TV switches them on and off.
// level: how bad it is (dangerOf). Cracks in the glass, and smoke.
export function Saucer({ st, seats, flames = null, on = false, holes = null, level = 0, cow = true }) {
  const four = seats.length > 2;
  const inside = st.crew.filter((id) => playerIn(st, id)).slice(0, 2);
  return (
    <g {...LINE}>
      {seats.map((s, k) => <g key={k} transform={`translate(${rocketX(s, four)} 46)`}><g transform="translate(0 28)" ref={flames ? (el) => { flames.current[k] = el; } : null} style={{ display: on ? '' : 'none' }}>{FLAME}</g><rect x="-32" y="-22" width="64" height="54" rx="12" fill={s.by ? colorOf(st, s.by) : '#8C8CA6'} /></g>)}
      <path d="M-94 -20Q-88 -124 0 -124Q88 -124 94 -20Z" fill="#CFF4F2" />
      {inside.map((id, i) => <g key={id} transform={`translate(${-44 + i * 42} -22) scale(.44)`}><Person color={colorOf(st, id)} look={lookOf(st, id)} how="work" /></g>)}
      {cow && <g transform="translate(56 -22) scale(.36)"><Cow /></g>}
      <path d="M-66 -74Q-54 -104 -26 -112" fill="none" stroke="#fff" strokeWidth="8" opacity=".8" />
      {level > 0 && <path d="M40 -116L30 -92L48 -76L36 -56M30 -92L12 -84" fill="none" strokeWidth="5" />}
      <path d="M0 -124V-150" strokeWidth="7" /><circle className={level > 1 ? 'uf-hot' : 'uf-bulb'} cy="-156" r="10" fill="#FF8FC8" />
      <path d="M-240 10Q-210 -38 0 -42Q210 -38 240 10Q200 58 0 62Q-200 58 -240 10Z" fill="#F0E4C4" />
      <path d="M-226 22Q-150 52 0 54Q150 52 226 22" fill="none" stroke="#D3C39A" strokeWidth="9" />
      {level > 1 && <g><path d="M-196 -6L-166 -26L-150 2L-176 14Z" fill="#8E5A50" /><g className="uf-puff" fill="#B9B9CC" stroke="none"><circle cx="-178" cy="-46" r="17" /><circle cx="-196" cy="-74" r="24" /></g></g>}
      {level > 2 && <g className="uf-puff" fill="#8C8CA6" stroke="none" style={{ animationDelay: '-.35s' }}><circle cx="170" cy="-44" r="19" /><circle cx="190" cy="-76" r="27" /></g>}
      <g fill="#FFC61A">{[-150, -75, 0, 75, 150].map((x) => <circle key={x} cx={x} cy="12" r="11" />)}</g>
      {holes}
    </g>
  );
}
const HoleArt = ({ h }) => <g transform={`translate(${h.x} 4)`}><g className="uf-puff" fill="#fff" stroke="none"><circle cx="-14" cy="-54" r="15" /><circle cx="12" cy="-78" r="20" /></g><path d="M-30 4L-20 -16L-4 -22L12 -18L28 -4L22 16L2 22L-18 18Z" fill={INK} /><path d="M-30 4l-16 -6M28 -4l16 -8M2 22l4 14" /></g>;

function TheShip({ st, m, level }) {
  const { seats, guns, holes, auto } = st.fly;
  const four = seats.length > 2;
  const g = useRef(null);
  const flames = useRef([]);
  const names = useRef([]);
  const tags = useRef([]);
  useFrame((now) => {
    const { y, f, x } = m.step();
    put(g.current, SHIP.x, (y.l + y.r) / 2, ` rotate(${tilt(y).toFixed(2)})`);
    g.current?.setAttribute('opacity', x && Math.floor(now / 90) % 2 ? 0.45 : 1);
    seats.forEach((s, k) => {
      const el = flames.current[k];
      if (el) el.style.display = f[k] === 1 || (f[k] === 2 && Math.floor(now / 160) % 2) ? '' : 'none';
      const dx = rocketX(s, four);
      put(names.current[k], SHIP.x + dx, Math.min(four && s.i ? 950 : 905, shipAt(y, dx) + (four && s.i ? 232 : 186)));
    });
    holes.forEach((h, k) => put(tags.current[k], SHIP.x + h.x, Math.max(210, shipAt(y, h.x) - 156 - (k % 2) * 58)));
  });
  return (
    <g>
      <g ref={g}><Saucer st={st} seats={seats} flames={flames} level={level} holes={holes.map((h) => <HoleArt key={h.n} h={h} />)} /></g>
      {guns.map((id, i) => <Gun key={id} st={st} id={id} i={i} m={m} off={holes.some((h) => h.by === id)} />)}
      {seats.map((s, k) => <g key={k} ref={(el) => { names.current[k] = el; }}><T size={42} width={230} edge={11} fill={s.by ? colorOf(st, s.by) : '#C9C9E6'}>{s.by ? nameIn(st, s.by) : 'autopilot'}</T></g>)}
      {holes.map((h, k) => <g key={h.n} ref={(el) => { tags.current[k] = el; }}><rect x="-120" y="-36" width="240" height="50" rx="18" fill={h.since ? '#6CF5B0' : '#FF5A45'} {...LINE} /><T y={1} size={32} width={220} fill={INK}>{h.by ? `${nameIn(st, h.by)}: hole!` : 'Hole!'}</T></g>)}
      {auto && !st.fly.land && <T x={SHIP.x} y={196} size={40} edge={10} fill="#6CF5B0">It flies itself for a moment…</T>}
    </g>
  );
}
// The barrel, where it points, and whose it is at the end of the line.
function Gun({ st, id, i, m, off }) {
  const g = useRef(null);
  const tag = useRef(null);
  const color = colorOf(st, id);
  useFrame(() => {
    const { y, g: all } = m.step();
    const a = all[i] ?? 0;
    const at = gunAt(y, i);
    put(g.current, at.x, at.y, ` rotate(${a.toFixed(1)})`);
    const r = (a * Math.PI) / 180;
    const far = 330 + (i % 3) * 70;
    put(tag.current, at.x + Math.cos(r) * far, at.y + Math.sin(r) * far + 12);
  });
  return (
    <g opacity={off ? 0.3 : 1}>
      <g ref={g}><path d={`M64 0H${290 + (i % 3) * 70}`} stroke={color} strokeWidth="6" strokeDasharray="6 18" strokeLinecap="round" opacity=".9" /><g {...LINE}><rect x="-8" y="-13" width="66" height="26" rx="8" fill={color} /><rect x="52" y="-17" width="14" height="34" rx="5" fill="#C5C9DA" /><circle r="19" fill="#5A6076" /></g></g>
      <g ref={tag}><T size={34} width={170} edge={10} fill={color}>{nameIn(st, id)}</T></g>
    </g>
  );
}
// Shots come and go too fast for React: a few lines that go wherever there is one.
function Shots({ m }) {
  const g = useRef(null);
  useFrame(() => {
    const list = [...m.step().s.values()];
    [...(g.current?.children ?? [])].forEach((el, i) => { const s = list[i]; el.style.display = s ? '' : 'none'; if (s) put(el, s.x, s.y); });
  });
  return <g ref={g}>{Array.from({ length: 12 }, (_, i) => <g key={i} style={{ display: 'none' }}><circle r="17" fill="#6CF5B0" {...LINE} /><circle r="7" fill="#fff" /></g>)}</g>;
}

// ---------- 3, 2, 1 ----------
function Seats({ st, seats, x, y, title }) {
  const side = (s) => seats.filter((q) => q.side === s && q.by).map((q) => q.by);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-350" y="-150" width="700" height="300" rx="36" fill="#FFFDF5" {...LINE} strokeWidth="10" />
      <T y={-84} size={58} fill={INK}>{title}</T>
      {['l', 'r'].map((s, k) => <g key={s} transform={`translate(${k ? 172 : -172} 0)`}><T y={-20} size={34} fill="#8A4B00">{k ? 'Right rocket' : 'Left rocket'}</T>{side(s).map((id, i) => <g key={id} transform={`translate(0 ${32 + i * 64})`}><rect x="-150" y="-30" width="300" height="56" rx="20" fill={colorOf(st, id)} {...LINE} /><T y={13} size={38} width={270} fill={INK}>{nameIn(st, id)}</T></g>)}</g>)}
      <path d="M0 -40V120" stroke="#D3C39A" strokeWidth="6" />
    </g>
  );
}
function Swap({ st }) {
  const { swapAt, next } = st.fly;
  const now = useServerTime([1, 2, 3].map((s) => swapAt - s * 1_000));
  const n = Math.max(1, Math.min(3, Math.ceil((swapAt - now) / 1_000)));
  useEffect(() => { playTick(0.9); }, [n]);
  return <g><Seats st={st} seats={next} x={1_330} y={560} title="Swap seats!" /><g transform="translate(1330 330)"><circle r="78" fill={INK} stroke="#FFC61A" strokeWidth="11" /><T y={40} size={112} fill="#FFC61A">{st.timer.paused ? '…' : n}</T></g></g>;
}

// ---------- the red button ----------
function RedButton({ st }) {
  const { land } = st.fly;
  const { paused } = st.timer;
  const { one } = land;
  const now = useServerTime([one - 2 * BEAT_MS, one - BEAT_MS, one, one + WINDOW]);
  const n = paused ? null : countAt(one, now);
  const ring = useRef(null);
  useEffect(() => { if (n) playTick(n === 1 ? 1 : 0.8); }, [n]);
  // The ring gets there exactly on the 1.
  useFrame(() => { const left = Math.max(0, one - serverNow()); ring.current?.setAttribute('r', paused || left > 2 * BEAT_MS ? 244 : 186 + (left / (2 * BEAT_MS)) * 58); });
  const ids = st.crew.filter((id) => playerIn(st, id));
  const row = ids.length > 5 ? Math.ceil(ids.length / 2) : ids.length;
  const step = Math.min(230, 1_160 / row);
  return (
    <g>
      <T x={1290} y={246} size={80} width={1160} edge={16}>{land.tries ? 'Again! Press on the 1!' : 'Everybody, press on the 1!'}</T>
      <g transform="translate(1290 520)">
        <circle ref={ring} r="244" fill="none" stroke="#FFC61A" strokeWidth="13" />
        <ellipse cy="22" rx="190" ry="184" fill="#5A6076" {...LINE} strokeWidth="11" /><circle cy={n === 1 ? 12 : 0} r="160" fill="#8E0D0A" {...LINE} strokeWidth="10" /><circle cy={n === 1 ? 4 : -16} r="156" fill={n === 1 ? '#FF5A45' : '#E3201B'} {...LINE} strokeWidth="10" />
        {n ? <T key={n} y={n === 1 ? 74 : 56} size={220} edge={16} className="uf-banner">{n}</T> : <T y={6} size={50} edge={10}>{n === 0 ? '…' : 'Wait for it…'}</T>}
      </g>
      {ids.map((id, i) => { const on = land.pressed.includes(id); return <g key={id} transform={`translate(${1290 + ((i % row) - ((i < row ? row : ids.length - row) - 1) / 2) * step} ${(ids.length > row ? 832 : 872) + Math.floor(i / row) * 76})`}><rect x={-step / 2 + 6} y="-34" width={step - 12} height="60" rx="22" fill={on ? colorOf(st, id) : '#2B2B45'} {...LINE} /><T y={11} size={34} width={step - 30} fill={on ? INK : colorOf(st, id)}>{nameIn(st, id)}</T></g>; })}
    </g>
  );
}

// ---------- the round ----------
export default function TvFly({ st }) {
  const fx = useGame((s) => s.ufo.fx);
  const m = useMotion(st);
  useBangs(fx);
  const level = useDanger(st);
  useRockets(() => (m.paused || st.fly.land ? 0 : m.f.filter((f) => f === 1).length / m.f.length));
  const now = useServerTime(fx.flatMap((e) => [e.at + 380, e.at + 450]));
  const hit = fx.some((e) => ['crash', 'bump'].includes(e.what) && now - e.at < 380);
  const { cols, glows, swapAt, land } = st.fly;
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Fly it home">
        <g className={hit ? 'uf-shake' : ''}>
          <Space m={m} />
          {cols.map((c) => <Column key={c.n} c={c} m={m} />)}
          {glows.map((g) => <Glow key={g.n} g={g} m={m} />)}
          <Shots m={m} />
          {fx.filter((e) => e.what === 'smash' && now - e.at < 450).map((e) => <Bits key={e.id} e={e} />)}
          <TheShip st={st} m={m} level={level} />
        </g>
        <Alert level={level} />
        {swapAt && <Swap st={st} />}
        {land && <RedButton st={st} />}
        <Lamps st={st} />
        <Clock st={st} sound />
        <Banner fx={fx} y={land ? 330 : 164} />
      </svg>
    </div>
  );
}

// Before it: who has which rocket, and who has a cannon.
export function FlyRest({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const { seats, guns } = st.fly;
  const four = seats.length > 2;
  const step = Math.min(300, 1_800 / Math.max(1, guns.length));
  const at = (s) => [960 + rocketX(s, four) * 1.75, four && s.i ? 712 : 650];
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Before fly it home">
        <rect width={W} height={H} fill="#1B1B3A" /><Deep /><g fill="#fff" opacity=".7"><Stars slow={1} /><Stars slow={0} /></g>
        <T x={960} y={92} size={92} edge={16}>4. Fly it home</T>
        <T x={960} y={156} size={48} edge={12}>Hold: your side goes up. Keep it level!</T>
        <g transform="translate(1660 100)"><circle r="68" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={34} size={94} fill="#FFC61A">{Math.max(1, secondsLeft ?? 1)}</T></g>
        <g transform="translate(270 96)"><rect x="-170" y="-60" width="340" height="120" rx="28" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={-14} size={32}>Saved time</T><T y={42} size={54} fill="#FFC61A">{clockText(st.left)}</T></g>
        <g transform="translate(960 420) scale(1.5)"><Saucer st={st} seats={seats} on /></g>
        {seats.map((s, k) => s.by && <T key={k} x={at(s)[0] * (four ? 1 : 1)} y={at(s)[1] + 20} size={50} width={330} edge={12} fill={colorOf(st, s.by)}>{nameIn(st, s.by)}</T>)}
        {guns.length > 0 && <g transform="translate(0 -44)"><T x={960} y={808} size={44} edge={11}>On the cannons: shoot what glows!</T>{guns.map((id, i) => <g key={id} transform={`translate(${960 + (i - (guns.length - 1) / 2) * step} 880)`}><rect x={-step / 2 + 8} y="-40" width={step - 16} height="72" rx="24" fill={colorOf(st, id)} {...LINE} /><T y={12} size={40} width={step - 44} fill={INK}>{nameIn(st, id)}</T></g>)}</g>}
      </svg>
    </div>
  );
}


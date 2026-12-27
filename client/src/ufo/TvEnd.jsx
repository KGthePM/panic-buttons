// This UFO Will Blow on the TV, the end: home, crookedly, in somebody's driveway, or a big
// soft boom with everybody in a bubble of their own. Then the stars and the awards.
import { useEffect } from 'react';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, nameIn } from '../words.js';
import { H, W, clockText, stations } from './ufo-state.js';
import { awardsOf, endTitle } from './ufo-ui.js';
import { Cow, INK, LINE, Person, T } from './art.jsx';
import { Ship } from './Ship.jsx';
import { Saucer } from './TvFly.jsx';
import { Sign } from './TvPress.jsx';
import { playBigBoom, playHome, playMoo, playPop, playStar } from './ufoSounds.js';

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;
const crewOf = (st) => (st.crew.length ? st.crew : st.players.filter((p) => !p.pending).map((p) => p.id)).filter((id) => playerIn(st, id));
const ROOM = 1_420; // the awards are to the right of this

const STAR = 'M0 -44L13 -14L45 -12L20 9L29 41L0 23L-29 41L-20 9L-45 -12L-13 -14Z';
export const Stars3 = ({ n }) => <svg className="uf-stars" viewBox="-160 -52 320 104" role="img" aria-label={`${n} of 3 stars`}>{[0, 1, 2].map((i) => <g key={i} transform={`translate(${(i - 1) * 106} 0)`}><path className={i < n ? 'uf-star' : ''} style={{ animationDelay: `${0.5 + i * 0.35}s` }} d={STAR} fill={i < n ? '#FFC61A' : '#6B6450'} {...LINE} /></g>)}</svg>;

function Awards({ st }) {
  return (
    <ul className="uf-awards">
      {awardsOf(st).map((a, i) => <li key={a.label} style={{ animationDelay: `${1.5 + i * 0.25}s` }}><span>{a.label}</span><b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined, fontSize: fit(a.who, 42, 370) }}>{a.who}</b><i>{a.value}</i></li>)}
    </ul>
  );
}
// Everybody in a row on the left, so the awards have the right side to themselves.
function row(ids, awards) {
  if (!awards) return stations(ids);
  const step = Math.min(260, ROOM / Math.max(1, ids.length));
  return Object.fromEntries(ids.map((id, i) => [id, { x: Math.round(ROOM / 2 + 10 + (i - (ids.length - 1) / 2) * step), step, size: Math.min(1, step / 175) }]));
}

// ---------- home ----------
const DOTS = Array.from({ length: 54 }, (_, i) => ({ x: (i * 397) % W, y: ((i * 211) % H) * 0.6, r: 2 + (i % 3) }));
const Tree = ({ x, y, k = 1 }) => <g transform={`translate(${x} ${y}) scale(${k})`} {...LINE} strokeWidth="9"><path d="M0 0V-90" strokeWidth="34" /><path d="M0 0V-90" stroke="#8A5A33" strokeWidth="18" /><path d="M-86 -80Q-120 -150 -60 -170Q-50 -240 10 -226Q80 -236 78 -166Q124 -130 80 -80Q0 -50 -86 -80Z" fill="#3E7F4B" /></g>;
// The neighbour has seen enough for tonight.
const Neighbour = ({ awake }) => <g><defs><clipPath id="uf-window"><rect x="174" y="474" width="112" height="102" /></clipPath></defs><rect x="170" y="470" width="120" height="110" rx="8" fill={awake ? '#FFE48A' : '#2B2B55'} {...LINE} strokeWidth="9" />{awake && <g clipPath="url(#uf-window)"><g className="uf-peek"><circle cx="230" cy="548" r="27" fill="#E8B98A" {...LINE} /><path d="M205 536Q230 500 255 536Q230 526 205 536Z" fill="#B49CFF" {...LINE} /><path d="M254 520L276 508" stroke={INK} strokeWidth="6" /><circle cx="278" cy="506" r="7" fill="#fff" {...LINE} strokeWidth="4" /><g fill={INK}><circle cx="221" cy="548" r="4" /><circle cx="240" cy="548" r="4" /></g></g></g>}<path d="M170 470Q200 520 176 580H170ZM290 470Q260 520 284 580H290Z" fill="#E3201B" {...LINE} strokeWidth="5" /></g>;
const Street = ({ awake }) => (
  <g>
    <rect width={W} height={H} fill="#2C2F63" /><rect y="430" width={W} height="300" fill="#4B4487" />
    <g fill="#fff" opacity=".7">{DOTS.map((s) => <circle key={s.x} cx={s.x} cy={s.y} r={s.r} />)}</g><g><circle cx="730" cy="150" r="62" fill="#FFF3C4" {...LINE} /><circle cx="712" cy="136" r="11" fill="#E8D9A0" /><circle cx="750" cy="170" r="15" fill="#E8D9A0" /></g>
    {/* down the street */}
    <g fill="#38366F" stroke={INK} strokeWidth="7" strokeLinejoin="round"><path d="M700 726V620L790 552L880 620V726Z" /><path d="M1130 726V604L1240 530L1350 604V726Z" /><path d="M1590 726V624L1690 556L1790 624V726Z" /></g><g fill="#FFC61A" opacity=".8"><rect x="770" y="640" width="36" height="34" /><rect x="1200" y="626" width="34" height="38" /><rect x="1252" y="626" width="34" height="38" /></g>
    <path d={`M-20 720H${W + 20}V${H + 20}H-20Z`} fill="#4F9A5B" {...LINE} strokeWidth="9" />
    <g stroke="#3E7F4B" strokeWidth="8" strokeLinecap="round">{[[70, 800], [420, 850], [1_620, 800], [1_840, 880], [1_520, 900], [250, 920]].map(([x, y]) => <path key={x} d={`M${x} ${y}l-12 -22M${x + 8} ${y}V${y - 28}M${x + 16} ${y}l12 -22`} />)}</g>
    <Tree x={36} y={736} k={1.1} /><Tree x={1_850} y={742} k={1.2} />
    <g {...LINE} strokeWidth="9"><path d="M110 400H620V730H110Z" fill="#F0E4C4" /><rect x="480" y="236" width="56" height="120" fill="#A3473A" /><path d="M60 410L365 220L670 410Z" fill="#A3473A" /><path d="M130 366H600M210 316H520" strokeWidth="4" opacity=".5" /><rect x="360" y="510" width="110" height="220" rx="8" fill="#6FB6FF" /><circle cx="446" cy="626" r="8" fill={INK} /><circle cx="520" cy="560" r="15" fill="#FFC61A" /></g>
    <Neighbour awake={awake} />
    <path d="M660 726H1290L1500 990H560Z" fill="#8C8CA6" {...LINE} strokeWidth="9" /><path d="M700 850H1392M676 780H1338" stroke="#6E6E88" strokeWidth="6" />
    <g {...LINE}><path d="M1530 760V650" strokeWidth="16" /><path d="M1480 610H1560Q1584 610 1584 634V662H1480Z" fill="#E3201B" /><path d="M1500 610V580H1524" fill="none" strokeWidth="8" /></g>
    {/* a garden gnome */}
    <g transform="translate(585 742)" {...LINE} strokeWidth="5"><path d="M-18 0Q-22 -36 0 -38Q22 -36 18 0Z" fill="#4C8DFF" /><circle cy="-46" r="12" fill="#F3CFA8" /><path d="M-15 -50L0 -92L15 -50Z" fill="#E3201B" /><path d="M-11 -42Q0 -14 11 -42Z" fill="#fff" /></g>
  </g>
);
const Chute = () => <g {...LINE} strokeWidth="8"><path d="M-150 -170L-70 -40M150 -170L70 -40M0 -170V-90" fill="none" /><path d="M-190 -170Q-190 -340 0 -340Q190 -340 190 -170Q150 -200 126 -170Q94 -204 62 -170Q30 -204 0 -170Q-30 -204 -62 -170Q-94 -204 -126 -170Q-150 -200 -190 -170Z" fill="#FF8FC8" /><path d="M-62 -170Q-60 -300 0 -340Q60 -300 62 -170" fill="none" strokeWidth="6" /></g>;
const Dust = () => <g fill="#C9C9DC" className="uf-dust">{[-300, -220, -130, 130, 220, 300].map((x, i) => <circle key={x} cx={x} r={34 + (i % 2) * 16} />)}</g>;
const PILOTS = [{ side: 'l', i: 0 }, { side: 'r', i: 0 }];
// calls: the neighbour is on the phone about his driveway.
export function Home({ st, calls = false }) {
  const over = st.phase === 'OVER';
  const { title, sub } = endTitle(st);
  const ids = crewOf(st);
  useEffect(() => {
    if (over) { playHome(0.9); return undefined; }
    const timers = [...Array.from({ length: st.stars }, (_, i) => setTimeout(() => playStar(i, 0.8), 500 + i * 350)), setTimeout(() => playMoo(0.6), 700 + ids.length * 160)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const spots = row(ids, !over);
  const crooked = st.landed === 'sideways' ? 74 : 13;
  return (
    <div className="uf-tv end home">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <Street awake={!over || calls} />
        <g transform={`translate(985 ${st.landed === 'sideways' ? 640 : 672})`}>
          {over && <g transform="translate(0 70)"><Dust /></g>}
          <g className={over ? 'uf-down' : ''}><g transform={`rotate(${crooked})`}><Saucer st={{ ...st, crew: over ? ids : [] }} seats={PILOTS} cow={over} level={over ? 1 : 2} />{over && <Chute />}</g></g>
        </g>
        {/* everybody climbs out, and the cow comes last */}
        {!over && ids.map((id, i) => { const { x, size, step } = spots[id]; return <g key={id} transform={`translate(${x} 892)`}><g className="uf-out" style={{ '--dx': `${985 - x}px`, animationDelay: `${i * 0.16}s` }}><g transform={`scale(${(size * 1.1).toFixed(3)})`}><g className="uf-hop" style={{ animationDelay: `${-i * 0.13}s` }}><Person color={colorOf(st, id)} look={lookOf(st, id)} how="cheer" /></g></g></g><T y={50} size={38} width={step - 10} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T></g>; })}
        {!over && <g transform="translate(1690 900)"><g className="uf-out" style={{ '--dx': '-700px', animationDelay: `${0.4 + ids.length * 0.16}s` }}><Cow /></g></g>}
        {over && <T x={390} y={150} size={150} edge={22}>{title}</T>}
      </svg>
      {!over && <><section><h1>{title}</h1><Stars3 n={st.stars} /><p className="uf-left"><b>{clockText(st.left)}</b> left. {sub}</p></section><Awards st={st} /></>}
    </div>
  );
}

// ---------- boom ----------
const Space = () => <g><rect width={W} height={H} fill="#1B1B3A" /><g fill="#fff">{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 397) % W} cy={(i * 211) % H} r={2 + (i % 3)} opacity=".7" />)}</g></g>;
const spiky = (r, n = 14) => Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n; const q = i % 2 ? r * 0.72 : r; return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(0)} ${(Math.sin(a) * q).toFixed(0)}`; }).join('') + 'Z';
const Blast = () => (
  <g transform="translate(960 470)">
    {[['#FF6A2B', 560, 0.12], ['#FFC61A', 420, 0.06], ['#FFFDF5', 270, 0]].map(([fill, r, s]) => <path key={fill} className="uf-blast" d={spiky(r)} fill={fill} {...LINE} strokeWidth="14" style={{ animationDelay: `${s}s` }} />)}
    <g fill="#F0E4C4" stroke={INK} strokeWidth="8">{[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => <g key={a} transform={`rotate(${a})`}><circle className="uf-cloud" r={90 + (i % 3) * 22} style={{ animationDelay: `${0.18 + (i % 3) * 0.05}s` }} /></g>)}</g>
  </g>
);
// What's left of the ship, clear of the words. The sign is fine.
const WRECK = [
  [230, 410, -24, <path key="hull" d="M-180 10Q-150 -38 0 -42L-20 -4L24 14L-10 36L10 60Q-140 56 -180 10Z" fill="#F0E4C4" />],
  [1_270, 420, 31, <path key="dome" d="M-94 40Q-88 -64 0 -64Q88 -64 94 40L52 22L24 44L-14 18L-46 42Z" fill="#CFF4F2" />],
  [140, 130, 64, <g key="rocket"><rect x="-32" y="-34" width="64" height="66" rx="12" fill="#8C8CA6" /><path d="M-32 6H32" strokeWidth="5" /></g>],
  [470, 490, -50, <g key="bit"><path d="M-44 -20L10 -34L46 6L4 34L-40 22Z" fill="#BFE6D3" /><circle cx="0" cy="0" r="9" fill="#FFC61A" /></g>],
];
const from = (x, y) => ({ '--dx': `${960 - x}px`, '--dy': `${470 - y}px` });
export function Boom({ st }) {
  const over = st.phase === 'OVER';
  const { title, sub } = endTitle(st);
  const ids = crewOf(st);
  useEffect(() => {
    if (!over) return undefined;
    playBigBoom(1);
    const timers = [...ids.map((_, i) => setTimeout(() => playPop(i, 0.5), 1_000 + i * 110)), setTimeout(() => playMoo(0.5), 2_600)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const spots = row(ids, !over);
  const cow = over ? { x: 1_660, y: 400 } : { x: 730, y: 390 };
  const bob = (id, i, draw) => {
    const { x, size, step } = spots[id];
    const y = i % 2 ? 755 : 660;
    return <g key={id} transform={`translate(${x} ${y})`}><g className={over ? 'uf-burst' : ''} style={from(x, y)}><g className="uf-float" style={{ animationDelay: `${-i * 0.9}s` }}>{draw(Math.min(size * 1.08, step / 205), step)}</g></g></g>;
  };
  return (
    <div className="uf-tv end boom">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <Space />
        {WRECK.map(([x, y, a, art]) => <g key={x} transform={`translate(${x} ${y})`}><g className={over ? 'uf-burst' : ''} style={from(x, y)}><g className="uf-float" style={{ animationDelay: `${-x / 300}s` }}><g transform={`rotate(${a})`} {...LINE}>{art}</g></g></g></g>)}
        <g transform="translate(860 430)"><g className={over ? 'uf-burst' : ''} style={from(860, 430)}><g className="uf-float" style={{ animationDelay: '-2s' }}><g transform="rotate(-9) scale(.72)"><Sign loose /></g></g></g></g>
        <g transform={`translate(${cow.x} ${cow.y})`}><g className={over ? 'uf-burst' : ''} style={from(cow.x, cow.y)}><g className="uf-float" style={{ animationDelay: '-3s' }}><g transform={`rotate(-18) scale(${over ? 0.9 : 0.72})`}><Cow /></g></g></g></g>
        {ids.map((id, i) => bob(id, i, (k) => <><g transform={`rotate(${(i * 47) % 50 - 25}) scale(${(k * 0.86).toFixed(3)}) translate(0 90)`}><Person color={colorOf(st, id)} look={lookOf(st, id)} how="float" /></g><circle r={118 * k} fill="#CFF4F2" fillOpacity=".2" stroke="#CFF4F2" strokeWidth="6" /><path d={`M${-78 * k} ${-46 * k}Q${-62 * k} ${-80 * k} ${-30 * k} ${-92 * k}`} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".8" /></>))}
        {/* the names go last: in a big crew the bubbles overlap */}
        {ids.map((id, i) => bob(id, i, (k, step) => <T y={118 * k + 38} size={36} width={step - 10} edge={9} fill={colorOf(st, id)}>{nameIn(st, id)}</T>))}
        {over && <Blast />}
      </svg>
      <section className={over ? 'late' : ''}><h1>{title}</h1>{!over && <p>{sub}</p>}</section>
      {!over && <Awards st={st} />}
    </div>
  );
}

// The host ended it: everybody's still in the ship.
export function Stopped({ st }) {
  const { title, sub } = endTitle(st);
  const ids = crewOf(st);
  const spots = stations(ids);
  return (
    <div className="uf-tv end stopped">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <Ship />
        {ids.map((id) => { const { x, size, step } = spots[id]; return <g key={id} transform={`translate(${x} 880)`}><g transform={`scale(${(size * 1.15).toFixed(3)})`}><Person color={colorOf(st, id)} look={lookOf(st, id)} /></g><T y={52} size={40} width={step - 14} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T></g>; })}
      </svg>
      <section><h1>{title}</h1><p>{sub}</p></section>
    </div>
  );
}

// The inside of the UFO on the TV, behind everything: a round room under a glass dome,
// with home far away outside. What's above your eyes bends up at the sides (the rim),
// what's below bends down (the floor). That's what makes it round.
import { memo } from 'react';
import { H, W } from './ufo-state.js';
import { INK, LINE } from './art.jsx';

const RIM = { side: 196, mid: 290 };
const FLOOR = { side: 838, mid: 748 };
const bend = ({ side, mid }, x) => side + (mid - side) * (1 - ((x - W / 2) / (W / 2)) ** 2);
const arc = (c, dy = 0) => `M-20 ${c.side + dy}Q${W / 2} ${2 * c.mid - c.side + dy} ${W + 20} ${c.side + dy}`;
const STRUTS = [-90, 330, 700, 1220, 1590, 2010]; // where they meet the rim
const RIBS = [150, 470, 790, 1130, 1450, 1770];
const rib = (x) => { const out = (x - W / 2) * 0.09; return `M${x} ${bend(RIM, x)}Q${x + out * 1.7} 540 ${x + out * 0.4} ${bend(FLOOR, x) + 4}`; };
const BULBS = ['#FFC61A', '#FF8FC8', '#6CF5B0'];
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 397) % W, y: (i * 83) % 290, r: 1.6 + (i % 3) }));
// What the aliens wrote on the wall. It means nothing, as far as we know.
const GLYPHS = ['M-20 14L-8 -16L4 14L16 -16', 'M0 -18L18 14H-18Z', 'M-16 -16H16M0 -16V18M-10 4H10', 'M12 -16A18 18 0 1 0 12 16', 'M-16 0H16M-10 -14L10 14M10 -14L-10 14'];
const Glyphs = ({ x, y, list, color }) => <g fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">{list.map((g, i) => <path key={i} className={i === 1 ? 'uf-blink' : ''} transform={`translate(${x + i * 52} ${y})`} d={GLYPHS[g]} />)}</g>;
// Goo in a glass tube, at both ends of the room.
const Goo = ({ x }) => (
  <g transform={`translate(${x} 0)`}>
    <rect x="-34" y="330" width="68" height="450" rx="34" fill="#DFFBEF" {...LINE} />
    <path d="M-31 430Q-15 415 0 430T31 430V746Q31 777 0 777Q-31 777 -31 746Z" fill="#6CF5B0" />
    {[0, 1, 2].map((i) => <circle key={i} className="uf-bubble" cx={-12 + i * 12} cy="740" r={6 + i * 2} fill="#DFFBEF" style={{ animationDelay: `${-i * 1.3}s` }} />)}
    <g fill="#5A6076" {...LINE}><rect x="-46" y="310" width="92" height="40" rx="14" /><rect x="-46" y="764" width="92" height="44" rx="14" /></g>
  </g>
);
// A round hatch with an iris in it.
const Hatch = ({ x, y, children }) => <g transform={`translate(${x} ${y})`} {...LINE}><circle r="104" fill="#F0E4C4" /><circle r="80" fill="#2B2B45" />{Array.from({ length: 8 }, (_, i) => <circle key={i} cx={92 * Math.cos((i * Math.PI) / 4)} cy={92 * Math.sin((i * Math.PI) / 4)} r="5" fill={INK} stroke="none" />)}{children}</g>;

export const Ship = memo(({ plain = false }) => (
  <g>
    <defs>
      <linearGradient id="uf-round"><stop offset="0" stopColor="#1F5C4C" stopOpacity=".6" /><stop offset=".28" stopColor="#1F5C4C" stopOpacity="0" /><stop offset=".72" stopColor="#1F5C4C" stopOpacity="0" /><stop offset="1" stopColor="#1F5C4C" stopOpacity=".6" /></linearGradient>
      <radialGradient id="uf-glow"><stop offset="0" stopColor="#E9FFF4" /><stop offset=".6" stopColor="#6CF5B0" /><stop offset="1" stopColor="#2FBF86" /></radialGradient>
      <linearGradient id="uf-beam" x2="0" y2="1"><stop offset="0" stopColor="#6CF5B0" stopOpacity="0" /><stop offset="1" stopColor="#6CF5B0" stopOpacity=".5" /></linearGradient>
    </defs>
    {/* outside */}
    <rect width={W} height="320" fill="#1B1B3A" />
    <g fill="#fff">{STARS.map((s) => <circle key={s.x} cx={s.x} cy={s.y} r={s.r} opacity=".8" />)}</g>
    <g {...LINE}><circle cx="1230" cy="292" r="128" fill="#6FB6FF" /><path d="M1140 236Q1180 176 1236 196Q1262 226 1222 246Q1196 262 1140 236ZM1262 262Q1310 226 1344 262L1340 300H1262Z" fill="#6BC76B" /></g>
    <g {...LINE}><circle cx="740" cy="196" r="34" fill="#FFB547" /><ellipse cx="740" cy="196" rx="66" ry="13" fill="none" stroke="#FFE3A8" transform="rotate(-18 740 196)" /></g>
    {/* the dome over it */}
    <path d={`M0 0H${W}V60Q960 -40 0 60Z`} fill="#8CC9B0" />
    {STRUTS.map((x) => { const top = W / 2 + (x - W / 2) * 0.62; return <g key={x} fill="none"><path d={`M${top} -30Q${(top + x) / 2 + (x - W / 2) * 0.09} 120 ${x} ${bend(RIM, x) + 10}`} stroke={INK} strokeWidth="38" /><path d={`M${top} -30Q${(top + x) / 2 + (x - W / 2) * 0.09} 120 ${x} ${bend(RIM, x) + 10}`} stroke="#8CC9B0" strokeWidth="25" /></g>; })}
    <path d="M250 40Q210 110 215 176M1500 34Q1530 90 1530 150" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".28" fill="none" />
    {/* the wall */}
    <path d={`${arc(RIM)}V${H}H-20Z`} fill="#BFE6D3" />
    <g fill="none" strokeLinecap="round">{RIBS.map((x) => <g key={x}><path d={rib(x)} stroke="#7FBFA6" strokeWidth="26" /><path d={rib(x)} stroke="#D9F3E7" strokeWidth="9" /></g>)}</g>
    <path d={arc({ side: 610, mid: 590 })} fill="none" stroke="#9AD0BA" strokeWidth="12" />
    {!plain && <><Hatch x={305} y={470}><g className="uf-iris">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M0 -78L30 -20L0 0Z" transform={`rotate(${a})`} fill="#6CF5B0" strokeWidth="4" />)}</g></Hatch>
    <Hatch x={1615} y={470}><g className="uf-iris">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M0 -78L30 -20L0 0Z" transform={`rotate(${a})`} fill="#FF8FC8" strokeWidth="4" />)}</g></Hatch>
    <g><rect x="560" y="384" width="184" height="78" rx="22" fill="#2B2B45" {...LINE} /><Glyphs x={600} y={423} list={[0, 1, 3]} color="#6CF5B0" /></g>
    <g><rect x="1176" y="384" width="184" height="78" rx="22" fill="#2B2B45" {...LINE} /><Glyphs x={1216} y={423} list={[4, 2, 0]} color="#FFC61A" /></g></>}
    <path d={`${arc(RIM)}V${H}H-20Z`} fill="url(#uf-round)" />
    <Goo x={44} /><Goo x={W - 44} />
    {/* the rim, all around */}
    <g fill="none"><path d={arc(RIM, 6)} stroke={INK} strokeWidth="66" /><path d={arc(RIM, 6)} stroke="#F0E4C4" strokeWidth="48" /></g>
    {Array.from({ length: 21 }, (_, i) => { const x = 20 + i * 94; return <circle key={i} className="uf-bulb" cx={x} cy={bend(RIM, x) + 6} r="13" fill={BULBS[i % 3]} {...LINE} strokeWidth="5" style={{ animationDelay: `${(i % 3) * 0.5}s` }} />; })}
    {/* the floor: rings around the hatch they beam cows through */}
    <path d={`${arc(FLOOR)}V${H + 20}H-20Z`} fill="#F0E4C4" />
    <path d={arc(FLOOR)} fill="none" stroke={INK} strokeWidth="10" />
    <g fill="none" stroke="#D3C39A" strokeWidth="9"><ellipse cx={W / 2} cy="1010" rx="1230" ry="214" /><ellipse cx={W / 2} cy="1010" rx="860" ry="164" /></g>
    <g stroke="#D3C39A" strokeWidth="7">{[-860, -560, 560, 860].map((x) => <path key={x} d={`M${W / 2 + x * 0.55} ${H}L${W / 2 + x * 0.95} ${bend(FLOOR, W / 2 + x * 0.95) + 8}`} />)}</g>
    <path d={`M${W / 2 - 330} 600H${W / 2 + 330}L${W / 2 + 430} 950H${W / 2 - 430}Z`} fill="url(#uf-beam)" className="uf-beam" />
    <ellipse cx={W / 2} cy="958" rx="480" ry="70" fill="#5A6076" {...LINE} strokeWidth="9" /><ellipse cx={W / 2} cy="958" rx="420" ry="50" fill="url(#uf-glow)" className="uf-beam" />
  </g>
));

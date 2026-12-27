// The room everybody is in, and how bad it is: the less time is left, the more it shakes,
// cracks, steams and glows red. See dangerOf in ufo-state.js.
import { memo, useEffect, useState } from 'react';
import { useFrame } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { H, ROUND_PHASES, W, clockOf, dangerOf } from './ufo-state.js';
import { INK } from './art.jsx';
import { Ship } from './Ship.jsx';
import { playGroan } from './ufoSounds.js';

const GROAN_MS = [0, 11_000, 7_000, 4_500];
export function useDanger(st) {
  const [level, setLevel] = useState(() => dangerOf(clockOf(st, serverNow())));
  useFrame((now) => { const is = dangerOf(clockOf(st, now)); if (is !== level) setLevel(is); });
  const now = ROUND_PHASES.includes(st.phase) ? level : 0;
  const { paused } = st.timer;
  useEffect(() => {
    if (!now || paused) return undefined;
    playGroan(0.35 + now * 0.12);
    const t = setInterval(() => playGroan(0.3 + now * 0.12), GROAN_MS[now]);
    return () => clearInterval(t);
  }, [now, paused]);
  return paused ? 0 : now;
}

const CRACKS = [ // [x, y, from which level]
  ['M0 0L26 34L10 58L44 96L30 128M10 58L-24 80M44 96L78 104', 196, 588, 1],
  ['M0 0L-30 26L-12 62L-46 88M-12 62L22 84', 1_722, 602, 1],
  ['M0 0L18 40L-14 66L12 110L-6 142M-14 66L-50 74M12 110L46 120', 960, 392, 2],
  ['M0 0L-22 30L10 52L-10 92M10 52L42 60', 520, 520, 2],
  ['M0 0L24 28L-4 60L30 90', 1_420, 512, 3],
];
const JETS = [[150, 372, 28, 1], [1_776, 380, -32, 2], [838, 330, 14, 3]];
export const Damage = memo(({ level }) => (
  <g>
    <g fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">{CRACKS.filter((c) => level >= c[3]).map(([d, x, y]) => <path key={x} className="uf-crack" d={d} transform={`translate(${x} ${y})`} />)}</g>
    {JETS.filter((j) => level >= j[3]).map(([x, y, a]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}><g fill="#fff">{[0, 1, 2, 3].map((i) => <circle key={i} className="uf-jet" r={20 + i * 3} style={{ animationDelay: `${-i * 0.24}s` }} />)}</g></g>)}
  </g>
));
export const Alert = ({ level }) => (level > 2 ? <rect className="uf-alert" width={W} height={H} fill="#FF2A1B" pointerEvents="none" /> : null);

// calm: nothing blinks or steams (round 3: people read the lights). plain: no hatches,
// where something big stands in front of them. children shake along.
export function Room({ level = 0, calm = false, plain = false, children }) {
  return <g className={`uf-room d${level}`}><Ship plain={plain} />{!calm && <Damage level={level} />}{children}</g>;
}

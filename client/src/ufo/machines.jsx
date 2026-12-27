// This UFO Will Blow: the machines of the repair line, as big as life on the TV. In a box of
// 244 x 262 around the middle, with the name on a plate below. They move when somebody
// works them (.uf-on, ufo.css).
import { INK, LINE, T } from './art.jsx';
import { NAMES } from './ufo-ui.js';

const BODY = {
  hammer: (
    <g {...LINE}>
      <path d="M-98 -96V44M98 -96V44" strokeWidth="30" /><path d="M-98 -96V44M98 -96V44" stroke="#9AA3B5" strokeWidth="17" />
      <rect x="-118" y="-130" width="236" height="44" rx="16" fill="#5A6076" /><g fill="#FFC61A"><circle cx="-88" cy="-108" r="8" /><circle cx="88" cy="-108" r="8" /></g>
      <path d="M-86 62H86L62 24H-62Z" fill="#5A6076" /><rect x="-74" y="12" width="148" height="22" rx="8" fill="#9AA3B5" />
      <g className="uf-ram"><rect x="-13" y="-96" width="26" height="54" fill="#DDE2EC" /><rect x="-58" y="-56" width="116" height="42" rx="12" fill="#E3201B" /><path d="M-38 -36H38" stroke="#FFC61A" strokeWidth="8" strokeDasharray="14 16" /></g>
    </g>
  ),
  oven: (
    <g {...LINE}>
      <g className="uf-smoke" fill="#fff" stroke="none"><circle cx="72" cy="-142" r="13" /><circle cx="84" cy="-162" r="17" /></g>
      <rect x="50" y="-134" width="42" height="50" rx="8" fill="#5A6076" />
      <rect x="-116" y="-98" width="232" height="160" rx="30" fill="#E3201B" /><rect x="-86" y="-74" width="172" height="92" rx="20" fill="#3A1410" />
      <path className="uf-fire" d="M-76 16Q-68 -20 -54 -6Q-44 -44 -26 -10Q-12 -50 4 -10Q18 -44 32 -8Q48 -34 58 -6Q72 -18 76 16Z" fill="#FF6A2B" stroke="none" /><path className="uf-fire late" d="M-52 16Q-44 -8 -30 2Q-14 -24 0 2Q14 -20 30 2Q44 -8 52 16Z" fill="#FFC61A" stroke="none" />
      <path d="M-86 -28H86M-86 -4H86" strokeWidth="4" opacity=".55" /><circle cx="-62" cy="41" r="9" fill="#FFC61A" /><circle cx="-34" cy="41" r="9" fill="#FFFDF5" /><path d="M8 41H74" strokeWidth="8" />
    </g>
  ),
  drill: (
    <g {...LINE}>
      <path d="M-92 -84V52" strokeWidth="32" /><path d="M-92 -84V52" stroke="#FFB547" strokeWidth="19" />
      <rect x="-116" y="-126" width="180" height="58" rx="20" fill="#FFB547" /><rect x="-40" y="-90" width="96" height="50" rx="12" fill="#5A6076" /><circle cx="-84" cy="-97" r="11" fill="#6CF5B0" />
      <g className="uf-bit"><path d="M-16 -40H32V-24H-16Z" fill="#9AA3B5" /><path d="M-12 -24H28L8 26Z" fill="#DDE2EC" /><path d="M-7 -12L22 -4M-1 4L15 9" strokeWidth="5" /></g>
      <rect x="-116" y="34" width="232" height="28" rx="10" fill="#5A6076" /><path d="M64 -97H100V-60" fill="none" strokeWidth="10" /><circle cx="100" cy="-54" r="13" fill="#E3201B" />
    </g>
  ),
  paint: (
    <g {...LINE}>
      <path d="M-104 -2H104L88 62H-88Z" fill="#B49CFF" /><ellipse cy="-2" rx="104" ry="20" fill="#FF8FC8" /><path d="M-70 14Q-64 44 -56 14M20 16Q30 56 40 14" fill="#FF8FC8" />
      <g className="uf-roll"><path d="M66 -78H92V-122H4V-134" fill="none" strokeWidth="11" /><rect x="-66" y="-102" width="132" height="48" rx="20" fill="#FF8FC8" /><path d="M-44 -88H20" stroke="#fff" strokeWidth="7" /><rect x="-10" y="-150" width="28" height="30" rx="9" fill="#C98A4B" /></g>
    </g>
  ),
  engine: (
    <g {...LINE}>
      <path d="M-120 -60H-70M-120 0H-70M120 -60H70M120 0H70" strokeWidth="34" /><path d="M-120 -60H-70M-120 0H-70M120 -60H70M120 0H70" stroke="#6CF5B0" strokeWidth="20" />
      <circle cy="-34" r="94" fill="#6FB6FF" /><circle cy="-34" r="66" fill="#2B2B45" />
      <g transform="translate(0 -34)"><g className="uf-fan">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M-9 -20L-17 -56Q0 -66 17 -56L9 -20Z" fill="#CFF4F2" strokeWidth="5" />)}</g><circle r="21" fill="#FFC61A" className="uf-core" /></g>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <circle key={a} cx={80 * Math.cos((a * Math.PI) / 180)} cy={-34 + 80 * Math.sin((a * Math.PI) / 180)} r="5" fill={INK} stroke="none" />)}
    </g>
  ),
  airlock: (
    <g {...LINE}>
      <circle cx="-10" cy="-34" r="94" fill="#C5C9DA" /><circle cx="-10" cy="-34" r="68" fill="#1B1B3A" /><g fill="#fff" stroke="none"><circle cx="-44" cy="-58" r="5" /><circle cx="14" cy="-76" r="4" /><circle cx="30" cy="-18" r="5" /><circle cx="-30" cy="0" r="4" /></g><circle cx="-12" cy="-32" r="15" fill="#FF8FC8" strokeWidth="5" />
      {[20, 65, 110, 155, 200, 245, 290, 335].map((a) => <circle key={a} cx={-10 + 81 * Math.cos((a * Math.PI) / 180)} cy={-34 + 81 * Math.sin((a * Math.PI) / 180)} r="6" fill={INK} stroke="none" />)}
      <rect x="92" y="-104" width="24" height="136" rx="12" fill="#3A3A55" /><g className="uf-lever"><path d="M104 -34V-84" strokeWidth="12" /><circle cx="104" cy="-90" r="19" fill="#E3201B" /></g>
    </g>
  ),
};
// kinds: one, or two next to each other when somebody has both.
export function Machine({ kinds, busy = false }) {
  const two = kinds.length > 1;
  return kinds.map((k, i) => (
    <g key={k} transform={two ? `translate(${i ? 63 : -63} 0)` : undefined}>
      <g className={`uf-m ${busy ? 'uf-on' : ''}`} transform={two ? 'translate(0 26) scale(.52)' : undefined}>{BODY[k]}</g>
      <rect x={two ? -59 : -112} y="72" width={two ? 118 : 224} height="58" rx="18" fill="#FFFDF5" {...LINE} strokeWidth="8" /><T y={two ? 112 : 117} size={two ? 32 : 44} width={two ? 104 : 206} fill={INK}>{NAMES[k]}</T>
    </g>
  ));
}

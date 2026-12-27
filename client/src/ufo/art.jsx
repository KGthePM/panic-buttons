// This UFO Will Blow, drawn: machines, parts, people in pajamas and the cow. The same
// drawings on the TV and the phones. Thick black outlines, cream and mint.
import { memo } from 'react';
import { fit } from '../words.js';

export const INK = '#161310';
export const LINE = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' };
const mix = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

// edge: an outline, for text on top of a drawing.
export const T = ({ x = 0, y = 0, size, fill = '#FFFDF5', edge = 0, width = 0, children, ...rest }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={width ? fit(String(children), size, width) : size} fill={fill} {...(edge ? { stroke: INK, strokeWidth: edge, strokeLinejoin: 'round', paintOrder: 'stroke' } : {})} {...rest}>{children}</text>
);

// ---------- machines ----------
const ICONS = {
  hammer: <g {...LINE}><path d="M0 -8V40" strokeWidth="17" /><path d="M0 -8V40" stroke="#C98A4B" strokeWidth="7" /><rect x="-34" y="-38" width="68" height="34" rx="8" fill="#9AA3B5" /></g>,
  oven: <g {...LINE}><rect x="-38" y="-38" width="76" height="76" rx="12" fill="#E3201B" /><rect x="-26" y="-14" width="52" height="40" rx="8" fill="#3A1410" /><path d="M-12 24Q-18 8 -6 -4Q-2 6 4 -8Q18 8 10 24Z" fill="#FFC61A" stroke="none" /><path d="M-22 -26H22" strokeWidth="5" /></g>,
  drill: <g {...LINE}><path d="M-26 -38H26V-12H-26Z" fill="#FFB547" /><path d="M-16 -12H16L12 4H-12Z" fill="#5A6076" /><path d="M-10 4H10L0 42Z" fill="#DDE2EC" /><path d="M-7 14L7 18M-4 26L4 30" strokeWidth="4" /></g>,
  paint: <g {...LINE}><rect x="-36" y="-38" width="62" height="30" rx="10" fill="#FF8FC8" /><path d="M26 -24H38V2H4V12" fill="none" /><rect x="-5" y="10" width="18" height="32" rx="6" fill="#C98A4B" /></g>,
  engine: <g {...LINE}><circle r="38" fill="#6FB6FF" /><circle r="25" fill="#2B2B45" /><g fill="#CFF4F2" stroke="none">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M-4 -8L-7 -21Q0 -25 7 -21L4 -8Z" />)}</g><circle r="8" fill="#FFC61A" strokeWidth="4" /></g>,
  airlock: <g {...LINE}><circle r="38" fill="#C5C9DA" /><circle r="24" fill="#1B1B3A" /><g fill="#fff" stroke="none"><circle cx="-8" cy="-6" r="3" /><circle cx="8" cy="4" r="2.5" /><circle cx="-2" cy="12" r="2" /></g></g>,
};
export const Icon = ({ kind, k = 1 }) => <g transform={`scale(${k})`}>{ICONS[kind]}</g>;

// ---------- start the ship ----------
export const WIRE = { RED: '#E3201B', BLUE: '#4C8DFF', YELLOW: '#FFC61A', GREEN: '#3FBF6B', PINK: '#FF8FC8' };
const SIGN = [
  <><circle r="27" /><circle r="8" fill={INK} /></>,
  <path d="M-28 16L-12 -20L4 16L20 -20L30 4" />,
  <><path d="M0 -30L28 22H-28Z" /><path d="M0 -8V22" /></>,
  <path d="M14 -28A30 30 0 1 0 14 28A22 22 0 1 1 14 -28Z" fill={INK} />,
  <path d="M0 -30V30M-28 -10H28M-18 16H18" />,
];
export const Sign = ({ n, k = 1 }) => <g transform={`scale(${k})`} fill="none" stroke={INK} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">{SIGN[n]}</g>;
const PART = {
  wires: <g fill="none" strokeLinecap="round">{[[-22, 'RED'], [0, 'YELLOW'], [22, 'BLUE']].map(([y, c]) => <g key={c}><path d={`M-38 ${y}Q-19 ${y - 12} 0 ${y}T38 ${y}`} stroke={INK} strokeWidth="17" /><path d={`M-38 ${y}Q-19 ${y - 12} 0 ${y}T38 ${y}`} stroke={WIRE[c]} strokeWidth="8" /></g>)}</g>,
  dial: <g {...LINE}><circle r="38" fill="#F0E4C4" /><path d="M0 0L18 -20" strokeWidth="10" /><path d="M-28 0H-24M0 -28V-24M28 0H24" /></g>,
  signs: <g><rect x="-38" y="-38" width="76" height="76" rx="16" fill="#F0E4C4" {...LINE} /><Sign n={2} k={0.8} /></g>,
  lever: <g {...LINE}><rect x="-26" y="8" width="52" height="30" rx="8" fill="#9AA3B5" /><path d="M0 14L16 -22" strokeWidth="13" /><circle cx="18" cy="-26" r="14" fill="#E3201B" /></g>,
};
export const PartIcon = ({ kind, k = 1 }) => <g transform={`scale(${k})`}>{PART[kind]}</g>;

// ---------- parts ----------
const LUMP = 'M-40 20Q-52 -10 -28 -26Q-14 -46 10 -36Q38 -38 42 -8Q54 18 30 34Q0 46 -40 20Z';
const PLATE = 'M-60 -9Q-60 -19 -50 -19H50Q60 -19 60 -9V9Q60 19 50 19H-50Q-60 19 -60 9Z';
// has: the works it has had. heat: 0 to 1 is getting hot, above that it burns. squash: 0 to 1.
export function Lump({ has, heat = 0, squash = 0, dabs = null }) {
  const flat = has.includes('hammer');
  const hot = has.includes('oven');
  const painted = has.includes('paint');
  const h = hot ? 1 : Math.min(1, heat);
  const color = heat > 1.55 ? '#3B2A28' : mix(painted ? '#FF8FC8' : '#9AA3B5', '#FF6A2B', painted ? h * 0.35 : h);
  return (
    <g {...LINE}>
      {h > 0.8 && <ellipse rx="74" ry="52" fill="#FFB020" opacity=".35" stroke="none" />}
      <path d={flat ? PLATE : LUMP} transform={flat ? 'scale(1 1.12)' : `scale(${1 + squash * 0.35} ${1 - squash * 0.4})`} fill={color} />
      {!flat && <path d="M-20 -8Q-12 -20 0 -18" fill="none" stroke="#fff" opacity=".6" />}
      {painted && <g fill="#FFFDF5" stroke="none"><circle cx="-36" cy={flat ? -4 : 4} r="6" /><circle cx="2" cy={flat ? 6 : -16} r="6" /><circle cx="36" cy="-2" r="6" /></g>}
      {has.includes('drill') && <g fill={INK} stroke="none"><ellipse cx="-18" cy="2" rx="10" ry={flat ? 7 : 10} /><ellipse cx="20" cy="2" rx="10" ry={flat ? 7 : 10} /></g>}
      {dabs?.map((d) => <circle key={`${d.x} ${d.y}`} cx={d.x} cy={d.y} r="22" fill="#FF8FC8" stroke="none" />)}
    </g>
  );
}
// fuse: what's written on it. The TV and the phones keep that up to date.
export const Bomb = ({ fuse, textRef }) => (
  <g>
    <g {...LINE}><path d="M14 -38Q26 -66 46 -56" fill="none" strokeWidth="8" /><circle r="44" fill="#33333F" /><path d="M-24 -12Q-18 -28 -4 -30" stroke="#fff" fill="none" /><path className="uf-spark" d="M46 -72V-40M30 -56H62M35 -67L57 -45M57 -67L35 -45" /></g>
    <text ref={textRef} textAnchor="middle" y="16" fontSize="44" fill="#fff">{fuse}</text>
  </g>
);
// What it still needs, ticked off one by one. Green all over: ready for the engine.
export function Needs({ p, k = 1, y = 0 }) {
  const n = p.recipe.length;
  const w = n * 46 + 10;
  return (
    <g transform={`translate(0 ${y}) scale(${k})`}>
      <rect x={-w / 2} y="-25" width={w} height="50" rx="25" fill={p.todo.length ? '#FFFDF5' : '#6CF5B0'} stroke={INK} strokeWidth="5" />
      {p.recipe.map((kind, i) => {
        const ok = !p.todo.includes(kind);
        return <g key={kind} transform={`translate(${(i - (n - 1) / 2) * 46} 0)`}><g opacity={ok ? 0.35 : 1}><Icon kind={kind} k={0.42} /></g>{ok && <path d="M-13 1L-3 12L15 -12" fill="none" stroke="#0B7A44" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />}</g>;
      })}
    </g>
  );
}
export const doneOf = (p) => p.recipe.filter((k) => !p.todo.includes(k));
// A part as it is, or what the engine wants (todo: nothing).
export const Part = ({ p, needs = true, fuse, textRef, ...more }) => (p.bomb ? <Bomb fuse={fuse} textRef={textRef} /> : <g><Lump has={doneOf(p)} {...more} />{needs && <Needs p={p} y={66} k={0.8} />}</g>);

// ---------- people ----------
const SKIN = ['#E8B98A', '#8D5A3A', '#F3CFA8', '#C58A5C', '#6E4530'];
const HAIR = ['#4A2B1B', '#1E1A18', '#D9A03A', '#8E3B1F', '#2B2233', '#B8B0A6'];
const CUTS = [
  'M-32 -138Q-46 -176 -16 -166Q-6 -186 8 -168Q34 -182 32 -138Q10 -156 -32 -138Z', // bed hair
  'M-33 -118Q-44 -172 0 -170Q44 -172 33 -118Q30 -148 0 -152Q-30 -148 -33 -118Z', // a bob
  'M-30 -144Q-24 -168 0 -168Q24 -168 30 -144Q0 -154 -30 -144ZM-14 -168Q-14 -192 4 -188Q20 -186 12 -168Z', // a bun
  'M-32 -136L-38 -164L-20 -160L-12 -182L2 -164L18 -182L22 -160L40 -162L32 -136Q0 -154 -32 -136Z', // spikes
  'M-33 -132Q-58 -146 -40 -164Q-34 -190 -8 -178Q14 -194 28 -174Q54 -166 40 -146Q44 -134 32 -132Q14 -152 -33 -132Z', // curls
];
// What's on their pajamas: stripes, dots, or stars and a moon.
const PAJAMAS = [
  <g fill="none" stroke="#fff" strokeWidth="5" opacity=".75"><path d="M-28 -84H28M-29 -66H29" /></g>,
  <g fill="#fff" stroke="none" opacity=".85"><circle cx="-17" cy="-86" r="4.5" /><circle cx="17" cy="-86" r="4.5" /><circle cx="-20" cy="-64" r="4.5" /><circle cx="20" cy="-64" r="4.5" /></g>,
  <g fill="#fff" stroke="none" opacity=".9"><path d="M-17 -92l3 6l7 1l-5 5l1 7l-6 -3l-6 3l1 -7l-5 -5l7 -1ZM24 -70A9 9 0 1 1 14 -80A7 7 0 0 0 24 -70Z" /></g>,
];
// look: their seat's number, so everybody looks different. how: idle, work, cheer, float or panic.
export const Person = memo(({ color, look = 0, how = 'idle' }) => {
  const arms = { idle: 'M-27 -84Q-46 -66 -40 -44M27 -84Q46 -66 40 -44', work: 'M-27 -86Q-50 -96 -46 -122M27 -86Q50 -96 46 -122', cheer: 'M-27 -88Q-56 -112 -50 -150M27 -88Q56 -112 50 -150', float: 'M-27 -86Q-58 -92 -62 -118M27 -86Q58 -74 64 -96', panic: 'M-27 -88Q-62 -100 -44 -148M27 -88Q62 -100 44 -148' }[how];
  const wide = how === 'panic';
  return (
    <g {...LINE}>
      <path d={arms} fill="none" strokeWidth="27" /><path d={arms} fill="none" stroke={color} strokeWidth="15" />
      <path d="M-15 -8V-50M15 -8V-50" strokeWidth="31" /><path d="M-15 -8V-50M15 -8V-50" stroke={color} strokeWidth="19" />
      <ellipse cx="-18" cy="-4" rx="18" ry="9" fill="#fff" /><ellipse cx="18" cy="-4" rx="18" ry="9" fill="#fff" />
      <path d="M-30 -50Q-36 -108 0 -108Q36 -108 30 -50Z" fill={color} />
      {PAJAMAS[look % PAJAMAS.length]}
      <circle cy="-134" r="31" fill={SKIN[look % SKIN.length]} />
      <path d={CUTS[look % CUTS.length]} fill={HAIR[(look * 5 + 1) % HAIR.length]} />
      <g fill={INK} stroke="none">{!wide && <><circle cx="-10" cy="-132" r="4" /><circle cx="11" cy="-132" r="4" /></>}<circle cy="-90" r="4" /><circle cy="-72" r="4" /></g>
      {wide && <g strokeWidth="4"><circle cx="-11" cy="-136" r="9" fill="#fff" /><circle cx="12" cy="-136" r="9" fill="#fff" /><g fill={INK} stroke="none"><circle cx="-11" cy="-135" r="3.5" /><circle cx="12" cy="-135" r="3.5" /></g><ellipse cy="-115" rx="8" ry="10" fill={INK} /></g>}
      {!wide && <path d={how === 'cheer' ? 'M-9 -120Q0 -108 10 -120Z' : 'M-7 -118Q1 -112 9 -118'} fill={how === 'cheer' ? INK : 'none'} strokeWidth="4" />}
    </g>
  );
});
export const Cow = () => <g {...LINE}><path d="M-52 -40V0M-28 -36V0M34 -36V0M56 -40V0" strokeWidth="16" /><path d="M-52 -40V-4M-28 -36V-4M34 -36V-4M56 -40V-4" stroke="#fff" strokeWidth="6" /><rect x="-72" y="-104" width="142" height="72" rx="30" fill="#fff" /><path d="M-40 -104Q-20 -66 6 -84Q16 -96 12 -104ZM34 -34Q26 -64 52 -66Q66 -60 66 -48Q58 -32 34 -34Z" fill={INK} /><rect x="-124" y="-124" width="62" height="60" rx="20" fill="#fff" /><rect x="-132" y="-88" width="54" height="30" rx="14" fill="#FFB5C5" /><g fill={INK} stroke="none"><circle cx="-106" cy="-104" r="4" /><circle cx="-84" cy="-104" r="4" /></g></g>;
// A hand, open and closed. Which one shows is up to data-how on what's around it (ufo.css).
const FINGERS = 'M-24 -6L-34 -46M-7 -12V-58M12 -12L16 -55M28 6L49 -20';
export const Hand = ({ look = 0 }) => {
  const skin = SKIN[look % SKIN.length];
  return (
    <g {...LINE}>
      <g className="open"><path d={FINGERS} strokeWidth="27" /><circle cy="8" r="34" fill={skin} /><path d={FINGERS} stroke={skin} strokeWidth="15" /></g>
      <g className="shut"><rect x="-37" y="-30" width="74" height="64" rx="26" fill={skin} /><path d="M-14 -26v24M6 -26v24" /></g>
    </g>
  );
};

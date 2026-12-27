// Crater Crashers: what's behind the road, for each track. Three layers that go by at their
// own speed. From docs/crater-crashers-art.html, where the ground is at 230: SCALE makes
// that the top of the road here.
import { LANES } from './drive.js';
import { VIEW } from './motion.js';
import { INK } from './art.jsx';

const GROUND = 230;
const SCALE = VIEW.top / GROUND;
const RIDGE = 1200; // the hills repeat after this
const MID = 2000; // and what stands in front of them
const STEEL = '#C9D3D6';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };

const Stars = ({ n, h, seed }) => {
  let s = seed;
  const next = (to) => { s = (s * 9301 + 49297) % 233280; return Math.round((s / 233280) * to); };
  return <g fill="#fff" opacity=".8">{Array.from({ length: n }, (_, i) => <circle key={i} cx={next(1200)} cy={next(h)} r={(1 + (i % 3) * 0.6).toFixed(1)} />)}</g>;
};
// top: the skyline, from 0 to RIDGE. It starts and ends at the same height, so it goes round.
const Hills = ({ top, fill }) => [0, RIDGE].map((x) => <g key={x} transform={`translate(${x} 0)`}><path d={`${top}h2V${GROUND + 4}H0Z`} fill={fill} /><path d={top} fill="none" {...line} /></g>);
const Row = ({ things }) => [0, MID].map((dx) => things.map(([x, Thing, k = 1]) => <g key={`${dx}${x}`} transform={`translate(${x + dx} ${GROUND}) scale(${k})`} {...line}><Thing /></g>));

// ---------- things to drive past ----------
const Lander = () => <><path d="M-30 -14L-20 -50H20L30 -14Z" fill="#ffd25a" /><path d="M-24 -70H24V-48H-24Z" fill={STEEL} /><path d="M-34 0L-24 -18M34 0L24 -18M-42 0H-28M28 0H42" /><path d="M0 -70V-88" /><circle cy="-91" r="4" fill="#ff5d73" /><circle cx="-8" cy="-59" r="5" fill="#3a7bd5" /></>;
const Flag = ({ fill = '#ff5d73' }) => <><path d="M0 0V-46" /><path className="cr-flag" d="M0 -46H28V-30H0Z" fill={fill} /></>;
const BlueFlag = () => <Flag fill="#6FB6FF" />;
const Boulders = () => <><path d="M-34 2Q-36 -22 -14 -24Q6 -26 8 2Z" fill="#7a7a92" /><path d="M0 2Q2 -14 18 -14Q34 -12 32 2Z" fill="#8c8ca6" /></>;
// Somebody parked here in 1971.
const OldRover = () => <><path d="M-34 -10H30L24 -18H-30Z" fill={STEEL} /><path d="M-10 -18V-34H-24M14 -18L20 -46" fill="none" /><path d="M8 -52Q22 -60 32 -46Q18 -40 8 -52Z" fill="#fff" /><g fill="#4B4346"><circle cx="-24" cy="-6" r="8" /><circle cx="22" cy="-6" r="8" /></g></>;
const Barn = () => <g transform="translate(0 2)"><path d="M-60 0Q-60 -70 0 -70Q60 -70 60 0Z" fill="#ff5d73" strokeWidth="4" /><path d="M-16 -36H16V0H-16Z" fill="#7a2030" /><path d="M-16 -36L16 0M16 -36L-16 0" stroke="#FFFDF5" /><path d="M-44 -22Q-38 -52 -12 -60" fill="none" stroke="#ff9aa8" strokeWidth="5" /></g>;
const Silo = () => <><path d="M-16 -96H16V2H-16Z" fill={STEEL} strokeWidth="4" /><path d="M-16 -96Q0 -116 16 -96Z" fill="#3E5AA8" strokeWidth="4" /><path d="M-16 -68H16M-16 -40H16" /></>;
const Fence = () => <g><path d="M-160 -12H160M-160 -26H160" stroke={INK} strokeWidth="8" /><path d="M-160 -12H160M-160 -26H160" stroke="#E8D2A6" strokeWidth="4" /><path d="M-140 2V-34M-70 2V-34M0 2V-34M70 2V-34M140 2V-34" stroke={INK} strokeWidth="9" /><path d="M-140 1V-33M-70 1V-33M0 1V-33M70 1V-33M140 1V-33" stroke="#E8D2A6" strokeWidth="5" /></g>;
const Grazer = () => <g transform="translate(0 -14) scale(.7)"><path d="M-32 -2Q-32 -22 -8 -22H22Q34 -22 34 -6V12H-32Z" fill="#FFFDF5" /><circle cx="-8" cy="-10" r="6" fill={INK} stroke="none" /><path d="M-28 12V20M28 12V20" strokeWidth="5" /><path d="M34 -4Q50 -4 50 8Q48 18 36 14Z" fill="#FF8FC8" /><path d="M-18 -22L-24 -34" /><circle cx="-24" cy="-36" r="4" fill="#B49CFF" /></g>;
const Bales = () => <><circle cx="-16" cy="-14" r="16" fill="#ffd25a" /><path d="M-16 -14m-8 0a8 8 0 1 1 8 8" fill="none" /><circle cx="20" cy="-12" r="14" fill="#f0bd45" /><path d="M20 -12m-7 0a7 7 0 1 1 7 7" fill="none" /></>;
const Crystals = () => <><ellipse cx="16" cy="-14" rx="52" ry="34" fill="#6fd6e8" stroke="none" className="cr-glow" /><path d="M0 0L12 -44L24 0Z" fill="#6fd6e8" /><path d="M20 0L30 -28L38 0Z" fill="#9be8f5" /><path d="M-12 0L-6 -20L2 0Z" fill="#4fb4cc" /></>;
const Beacon = () => <><circle cy="-40" r="24" fill="#ff3b4e" opacity=".25" stroke="none" className="cr-blink" /><path d="M0 0V-34" strokeWidth="4" /><circle cy="-40" r="8" fill="#ff3b4e" className="cr-blink" /></>;
const Spikes = () => <path d="M-40 2L-26 -34L-14 -8L2 -52L16 -12L28 -30L42 2Z" fill="#2c2746" />;

const LOOKS = {
  flats: {
    road: ['#a8a8bc', '#9a9aae'], edge: '#6b6b80', crater: '#6b6b80', pebble: '#83839a',
    sky: <><rect width="1200" height="240" fill="#0b0620" /><Stars n={80} h={200} seed={7} /><g {...line} strokeWidth="4"><circle cx="980" cy="116" r="50" fill="#3a7bd5" /><path d="M948 100q20 -14 34 4q-6 18 -26 14zM990 132q18 -6 26 10q-14 12 -28 2z" fill="#5ad17a" stroke="none" /><path d="M944 86Q966 72 990 74" fill="none" stroke="#fff" strokeWidth="5" opacity=".6" /></g></>,
    far: ['M0 186L90 160L170 180L300 140L420 178L560 150L700 184L840 142L980 180L1090 156L1200 186', '#3f3f55'],
    near: ['M0 206Q130 164 260 200Q400 232 540 194Q690 160 840 202Q1020 236 1200 206', '#5a5a70'],
    mid: [[120, Boulders], [330, Lander, 1.1], [560, Flag], [610, BlueFlag, 0.85], [900, OldRover, 1.1], [1180, Boulders, 0.8], [1420, Flag, 1.1], [1700, Lander, 0.7], [1860, Boulders, 1.2]],
  },
  cows: {
    road: ['#b9a6cc', '#ab97c0'], edge: '#7d6a92', crater: '#7d6a92', pebble: '#9582aa',
    sky: <><rect width="1200" height="240" fill="#4a2070" /><rect y="130" width="1200" height="110" fill="#7a3a86" /><rect y="176" width="1200" height="60" fill="#b0558f" /><Stars n={34} h={120} seed={3} /><g {...line}><circle cx="180" cy="116" r="30" fill="#ffd25a" /><circle cx="256" cy="148" r="14" fill="#ff8fc8" /></g></>,
    far: ['M0 184Q150 144 330 178Q520 206 700 166Q880 136 1020 174Q1120 196 1200 184', '#6b4a90'],
    near: ['M0 208Q200 184 420 208Q660 228 900 202Q1060 186 1200 208', '#8a6aa8'],
    mid: [[190, Fence], [430, Barn], [545, Silo], [700, Grazer], [760, Bales, 0.9], [1010, Fence], [1090, Grazer], [1330, Barn, 0.8], [1500, Bales], [1660, Fence], [1870, Silo, 0.85], [1930, Grazer]],
  },
  dark: {
    road: ['#3f3a58', '#363150'], edge: '#1c1830', crater: '#0d0a1a', rim: '#a79dd6', pebble: '#524b70',
    sky: <><rect width="1200" height="240" fill="#05030d" /><Stars n={130} h={210} seed={11} />{[[120, 60, 0], [560, 50, 2.1], [930, 70, 3.7]].map(([x, y, s]) => <g key={x} transform={`translate(${x} ${y})`}><g className="cr-shoot" style={{ animationDelay: `${-s}s` }}><path d="M0 0L90 60" stroke="#ff8a3b" strokeWidth="5" strokeLinecap="round" /><circle cx="92" cy="62" r="8" fill="#ff8a3b" stroke={INK} strokeWidth="2" /></g></g>)}</>,
    far: ['M0 170L110 134L200 172L330 120L450 168L590 130L700 174L830 116L960 166L1080 132L1200 170', '#15122a'],
    near: ['M0 200L80 180L150 214L260 164L360 208L480 172L600 214L720 156L840 206L960 176L1080 214L1200 200', '#1e1a33'],
    mid: [[140, Crystals], [380, Beacon], [560, Spikes], [760, Crystals, 1.2], [1010, Beacon], [1160, Crystals, 0.8], [1360, Spikes, 1.2], [1590, Beacon], [1760, Crystals, 1.1], [1930, Spikes, 0.8]],
  },
};
export const lookOfTrack = (id) => LOOKS[id] ?? LOOKS.flats;

// The TV moves these. A layer's speed: how far it goes for every step on the road.
export const LAYERS = [
  { key: 'far', speed: 0.1, every: RIDGE * SCALE },
  { key: 'near', speed: 0.22, every: RIDGE * SCALE },
  { key: 'mid', speed: 0.45, every: MID * SCALE },
];
const DASH = 180;
const PEBBLES = [[90, 0.3], [330, 2.45], [520, 4.5], [760, 1.4], [980, 3.5], [1150, 0.75], [1390, 2.2], [1610, 4.2], [1700, 1.8]];
export const ROAD_EVERY = DASH * 10;
export const layerX = (cam, { speed, every }) => -(((cam + 500) * speed) % every);

const BOTTOM = VIEW.top + LANES * VIEW.lane;
// refs: an object that gets every element that moves, by its key ('far', 'road'...).
export function Backdrop({ track, refs = null }) {
  const look = lookOfTrack(track);
  const ref = (key) => (refs ? (el) => { refs[key] = el; } : null);
  return (
    <g>
      <g transform={`scale(${SCALE})`}>{look.sky}</g>
      <g ref={ref('far')}><g transform={`scale(${SCALE})`}><Hills top={look.far[0]} fill={look.far[1]} /></g></g>
      <g ref={ref('near')}><g transform={`scale(${SCALE})`}><Hills top={look.near[0]} fill={look.near[1]} /></g></g>
      <g ref={ref('mid')}><g transform={`scale(${SCALE})`}><Row things={look.mid} /></g></g>
      {Array.from({ length: LANES }, (_, i) => <rect key={i} y={VIEW.top + i * VIEW.lane} width={VIEW.w} height={VIEW.lane + 1} fill={look.road[i % 2]} />)}
      <rect y={BOTTOM} width={VIEW.w} height={VIEW.h - BOTTOM} fill={look.edge} />
      <path d={`M0 ${VIEW.top}H${VIEW.w}M0 ${BOTTOM}H${VIEW.w}`} stroke={INK} strokeWidth="5" />
      <g ref={ref('road')}>
        {Array.from({ length: LANES - 1 }, (_, i) => <path key={i} d={`M0 ${VIEW.top + (i + 1) * VIEW.lane}H${ROAD_EVERY + VIEW.w}`} stroke="#ffffff50" strokeWidth="5" strokeDasharray={`70 ${DASH - 70}`} />)}
        <g fill={look.pebble}>{[0, ROAD_EVERY].map((dx) => PEBBLES.map(([x, y]) => <ellipse key={x + dx} cx={x + dx} cy={VIEW.top + (y + 0.2) * VIEW.lane} rx="9" ry="4" />))}</g>
      </g>
    </g>
  );
}

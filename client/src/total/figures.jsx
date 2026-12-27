// The players of Total Panic and Team Panic: ten nervous people in the players' colors, each with
// whatever they grabbed on the way out. All our own. The poses are in figures.css.
import { PLAYER_COLORS } from '../ui.jsx';
import { TeamMark } from '../teams/teams.jsx';
import { TankHead } from '../sewer/folk.jsx';

const INK = '#161310';
const line = { stroke: INK, strokeWidth: 6.5, strokeLinejoin: 'round', strokeLinecap: 'round' };
const STEEL = '#C9D3D6';
const YELLOW = '#FFC61A';
const RED = '#E3201B';
const CREAM = '#FFFDF5';

// What's on their head, by seat color. The top of the head is at 0,-128.
export const HATS = [
  // a saucepan
  <g><path d="M28 -128 L68 -139" strokeWidth="17" /><path d="M32 -129 L66 -138" stroke="#6B4A3A" strokeWidth="6" /><path d="M-34 -112 L-30 -152 H30 L34 -112 Q0 -102 -34 -112 Z" fill={STEEL} /><path d="M-18 -143 L-20 -122" stroke={CREAM} strokeWidth="5" /></g>,
  // a traffic cone
  <g><path d="M-22 -118 L-7 -174 H7 L22 -118 Z" fill="#FF7A1F" /><path d="M-17 -137 L-12 -155 H12 L17 -137 Z" fill={CREAM} strokeWidth="4.5" /><path d="M-40 -122 H40 L36 -110 H-36 Z" fill="#FF7A1F" /></g>,
  // a beanie with a propeller
  <g><path d="M0 -142 V-156" /><g transform="translate(0 -158)"><g className="tf-prop"><path d="M0 0 Q-20 -13 -34 -2 Q-20 9 0 0 Q20 -11 34 2 Q20 13 0 0 Z" fill={RED} strokeWidth="5" /></g></g><path d="M-35 -106 Q-34 -143 0 -143 Q34 -143 35 -106 Q0 -118 -35 -106 Z" fill={YELLOW} /><path d="M-11 -141 Q-17 -126 -14 -113 M11 -141 Q17 -126 14 -113" fill="none" strokeWidth="4.5" /></g>,
  // a rubber duck
  <g><path d="M-30 -126 Q-38 -144 -24 -142 Q-16 -138 -4 -140 Q-6 -166 13 -167 Q31 -166 29 -148 Q28 -140 24 -137 Q28 -120 8 -117 H-12 Q-26 -117 -30 -126 Z" fill={YELLOW} /><path d="M28 -156 L43 -151 L28 -145 Z" fill="#FF7A1F" strokeWidth="4.5" /><circle cx="15" cy="-154" r="3.6" fill={INK} stroke="none" /><path d="M-15 -132 Q-6 -124 4 -131" fill="none" strokeWidth="4.5" /></g>,
  // a chef's hat
  <g><path d="M-25 -112 L-27 -138 Q-46 -146 -35 -161 Q-25 -172 -13 -164 Q-2 -180 13 -166 Q28 -174 37 -160 Q45 -145 27 -138 L25 -112 Q0 -120 -25 -112 Z" fill={CREAM} /><path d="M-9 -132 V-144 M9 -132 V-144" strokeWidth="4.5" /></g>,
  // a party hat, still from last night
  <g><path d="M-23 -116 L6 -172 L25 -118 Q0 -126 -23 -116 Z" fill="#B49CFF" /><path d="M-11 -138 L19 -135 M-1 -157 L12 -156" stroke={CREAM} strokeWidth="6" /><circle cx="6" cy="-174" r="8" fill={RED} strokeWidth="5" /></g>,
  // curlers
  <g>{[[-24, -122, -28], [0, -133, 0], [24, -122, 28]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-13" y="-13" width="26" height="25" rx="8" fill="#6FD6E8" strokeWidth="5" /><path d="M-5 -11 V10 M5 -11 V10" strokeWidth="3.5" /></g>)}</g>,
  // a snorkel
  <g><path d="M-36 -78 Q-51 -80 -50 -98 V-154" fill="none" strokeWidth="19" /><path d="M-36 -78 Q-51 -80 -50 -98 V-154" fill="none" stroke={YELLOW} strokeWidth="7" /><path d="M-50 -148 V-157" strokeWidth="19" /><path d="M-50 -149 V-156" stroke={RED} strokeWidth="7" /><path d="M-33 -106 Q0 -124 33 -106" fill="none" strokeWidth="9" /></g>,
  // a pot plant
  <g><path d="M0 -146 Q-6 -166 -30 -168 Q-28 -148 0 -146 Q2 -172 22 -178 Q30 -156 0 -146 Q16 -162 38 -154 Q28 -140 0 -146 Z" fill="#3FAE5A" strokeWidth="5" /><path d="M-22 -134 H22 L17 -112 H-17 Z" fill="#C2693A" /><path d="M-27 -146 H27 V-133 H-27 Z" fill="#C2693A" /></g>,
  // a hard hat with a siren
  <g><path d="M-10 -142 V-154 Q-10 -164 0 -164 Q10 -164 10 -154 V-142 Z" fill={RED} strokeWidth="5" /><path d="M-32 -112 Q-32 -145 0 -145 Q32 -145 32 -112 Z" fill={YELLOW} /><path d="M-7 -143 L-9 -114 M7 -143 L9 -114" strokeWidth="4.5" /><path d="M-43 -112 Q0 -124 43 -112 Q0 -104 -43 -112 Z" fill={YELLOW} /></g>,
];

const EYES = {
  open: <g className="tf-eyes" strokeWidth="5"><circle cx="-10" cy="-94" r="14" fill={CREAM} /><circle cx="15" cy="-94" r="13" fill={CREAM} /><g className="tf-pupils" stroke="none" fill={INK}><circle cx="-8" cy="-93" r="4.6" /><circle cx="16" cy="-93" r="4.6" /></g></g>,
  happy: <path d="M-22 -91 Q-11 -108 0 -91 M9 -91 Q19 -107 29 -91" fill="none" strokeWidth="6.5" />,
  out: <path d="M-20 -103 l17 17 m0 -17 l-17 17 M8 -103 l17 17 m0 -17 l-17 17" fill="none" strokeWidth="6" />,
};
const MOUTHS = {
  stand: <path d="M-7 -71 Q3 -66 13 -71" fill="none" strokeWidth="5" />,
  panic: <path d="M-12 -69 l6 -6 6 6 6 -6 6 6 6 -6" fill="none" strokeWidth="5" />,
  run: <ellipse cx="4" cy="-71" rx="8" ry="7" fill={INK} stroke="none" />,
  cheer: <path d="M-12 -79 H20 Q18 -59 4 -59 Q-10 -59 -12 -79 Z" fill="#8E0D0A" strokeWidth="5" />,
  down: <g strokeWidth="4.5"><path d="M-9 -72 H15" /><path d="M2 -72 V-64 Q7 -58 12 -64 V-72" fill="#FF8FC8" /></g>,
};
const EYES_IN = { cheer: 'happy', down: 'out' };

// Knitted by Tank, with ducks on it. Over somebody who fell over, up to their chin.
const Duck = ({ x, y }) => <g transform={`translate(${x} ${y}) scale(.62)`} strokeWidth="4.5"><path d="M-14 0 Q-10 12 4 12 Q18 11 16 -4 Q8 0 4 -3 Q8 -8 4 -14 Q-3 -20 -9 -14 L-17 -9 L-10 -6 Q-15 -5 -14 0 Z" fill={YELLOW} /></g>;
const Blanket = () => (
  <g className="tf-blanket">
    <path d="M-24 -52 Q4 -66 34 -57 Q66 -62 88 -44 L94 2 L84 -3 L74 3 L63 -3 L52 3 L41 -3 L30 3 L19 -3 L8 3 L-3 -3 L-14 3 L-28 0 Z" fill="#6FB6FF" />
    <path d="M-24 -52 Q-14 -58 -6 -59 L-10 1 L-14 3 L-28 0 Z" fill={CREAM} strokeWidth="5" />
    <Duck x={14} y={-30} /><Duck x={44} y={-22} /><Duck x={72} y={-32} />
  </g>
);

// Feet at 0,0, about 180 tall with the hat. seat: their color's number.
// pose: stand, panic, run, cheer, or down (falls over and stays there).
// look: their team's (teams/teams.jsx), for the cape and the badge.
// tucked: Tank has been by with a blanket.
export function Person({ seat = 0, pose = 'stand', look = null, tucked = false }) {
  const n = seat % PLAYER_COLORS.length;
  const color = PLAYER_COLORS[n];
  const limb = (d) => <><path d={d} strokeWidth="20" fill="none" /><path d={d} stroke={color} strokeWidth="8" fill="none" /></>;
  const arm = <>{limb('M0 0 V20')}<circle cx="0" cy="25" r="9" fill={CREAM} strokeWidth="5.5" /></>;
  const leg = <>{limb('M0 0 V14')}<path d="M-9 26 V13 H9 Q21 15 20 26 Z" fill="#4B4346" strokeWidth="5.5" /></>;
  return (
    <g className={`tf ${pose}`} {...line}>
      <g className="tf-all">
        {look && <path className="tf-cape" d="M-19 -62 Q-34 -40 -50 -8 Q-36 -14 -26 -5 Q-13 -13 0 -4 Q13 -13 26 -5 Q36 -14 50 -8 Q34 -40 19 -62 Z" fill={look.color} />}
        <g transform="translate(-11 -26)"><g className="tf-leg-b">{leg}</g></g>
        <g transform="translate(9 -26)"><g className="tf-leg-f">{leg}</g></g>
        <g className="tf-top">
          <path d="M-20 -64 H20 Q28 -42 23 -22 H-23 Q-28 -42 -20 -64 Z" fill={color} />
          <path d="M-25 -38 Q0 -32 25 -38 L24 -26 Q0 -20 -24 -26 Z" fill={YELLOW} strokeWidth="4.5" /><path d="M-14 -34 l-5 9 M0 -33 l-5 9 M14 -34 l-5 9" strokeWidth="5" />
          <TeamMark look={look} y={-42} r={17} />
          <g className="tf-head">
            <path d="M-37 -92 Q-37 -128 0 -128 Q37 -128 37 -92 Q37 -56 0 -56 Q-37 -56 -37 -92 Z" fill={color} />
            {EYES[EYES_IN[pose] ?? 'open']}
            {pose === 'panic' && <path d="M-26 -113 L-8 -117 M31 -113 L15 -117" strokeWidth="5" />}
            {MOUTHS[pose]}
            {HATS[n]}
            {pose === 'panic' && <path className="tf-sweat" d="M47 -112 Q58 -98 51 -92 Q43 -89 41 -97 Q41 -103 47 -112 Z" fill="#6FD6E8" strokeWidth="4.5" />}
          </g>
          <g transform="translate(-22 -56)"><g className="tf-arm-b">{arm}</g></g>
          <g transform="translate(22 -56)"><g className="tf-arm-f">{arm}</g></g>
        </g>
      </g>
      {pose === 'down' && tucked && <Blanket />}
      {pose === 'down' && <g className="tf-stars" strokeWidth="4.5" fill={YELLOW}>{[[34, -88], [66, -100], [94, -84]].map(([x, y]) => <path key={x} d={`M${x} ${y - 11} l3.5 7 8 1 -6 5.5 1.5 8 -7 -4 -7 4 1.5 -8 -6 -5.5 8 -1 Z`} />)}</g>}
    </g>
  );
}

// One of them on their own. Whoever falls over may stick out a bit.
export const PersonPic = ({ seat, pose, look, tucked, className = '' }) => <svg className={`tf-pic ${className}`} viewBox="-80 -184 160 192" aria-hidden="true"><Person seat={seat} pose={pose} look={look} tucked={tucked} /></svg>;
// Tank from the radio, out of his manhole, with an armful of blankets. Feet at 0,0.
export const TankPic = ({ talking }) => (
  <svg viewBox="-110 -290 220 300" aria-hidden="true">
    <g {...line}>
      <g className="tk-leg-b"><path d="M-40 -62 H-4 V-8 H-40 Z" fill="#3E5AA8" /><path d="M-50 4 V-10 H-4 V4 Z" fill="#4B4346" /></g>
      <g className="tk-leg-f"><path d="M4 -62 H40 V-8 H4 Z" fill="#3E5AA8" /><path d="M-6 4 V-10 H40 V4 Z" fill="#4B4346" /></g>
      <g className="tk-top">
        <path d="M-70 -62 C-84 -120 -68 -172 -34 -176 H34 C68 -172 84 -120 70 -62 Q0 -46 -70 -62 Z" fill="#FF6A4D" />
        <g transform="translate(0 -96)"><g className={talking ? 'sw-tank-talks' : ''}><TankHead /></g></g>
        <g transform="translate(-14 -84)">
          <path d="M-62 -4 H54 Q62 8 54 20 H-62 Q-70 8 -62 -4 Z" fill="#6FB6FF" /><path d="M-58 -27 H50 Q58 -15 50 -4 H-58 Q-66 -15 -58 -27 Z" fill="#FF8FC8" /><path d="M-60 -50 H48 Q56 -38 48 -27 H-60 Q-68 -38 -60 -50 Z" fill="#6CF5B0" />
          <Duck x={-8} y={-38} /><Duck x={-8} y={9} />
        </g>
        <path d="M70 -150 Q104 -110 66 -74 L-4 -62 Q-14 -76 -2 -84 L46 -98 Q58 -112 50 -128 Z" fill="#C98A5E" />
      </g>
    </g>
  </svg>
);
// Just the head, next to a name.
export const HeadPic = ({ seat }) => <svg className="tf-face" viewBox="-60 -182 130 132" aria-hidden="true"><Person seat={seat} /></svg>;

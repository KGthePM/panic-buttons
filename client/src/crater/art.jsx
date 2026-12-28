// Crater Crashers: the buggies, who drives them, and what's on the road. From
// docs/crater-crashers-art.html. Wheels on the ground at 0,14; the front is to the right.
import { HATS } from '../total/figures.jsx';
import { TeamMark } from '../teams/teams.jsx';

export const INK = '#161310';
const CREAM = '#FFFDF5';
const STEEL = '#C9D3D6';
export const LINE = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' };

// ---------- drivers ----------
const Eyes = () => <g strokeWidth="2.5"><circle cx="-3" cy="-55" r="5" fill={CREAM} /><circle cx="9" cy="-55" r="5" fill={CREAM} /><g fill={INK} stroke="none"><circle cx="-1" cy="-55" r="2.2" /><circle cx="11" cy="-55" r="2.2" /></g></g>;
const FACES = {
  grin: <><Eyes /><path d="M-6 -46Q2 -40 9 -47" fill="none" strokeWidth="3" /></>,
  flat: <><Eyes /><path d="M-6 -44H9" strokeWidth="3" /></>,
  dizzy: <><path d="M-8 -58l6 6m0 -6l-6 6M4 -58l6 6m0 -6l-6 6" strokeWidth="3" /><circle cx="2" cy="-44" r="4" fill="#8E0D0A" strokeWidth="2" /></>,
};
// Under a glass dome, with on top what they also wear in Total Panic, by seat color. The dome
// stands at -30: SEAT puts that on the roof of each buggy.
const Driver = ({ color, seat, face }) => (
  <g>
    <path d="M-12 -30Q-12 -40 2 -40Q16 -40 16 -30V-22H-12Z" fill={color} />
    <path d="M-10 -60L-26 -78M14 -60L30 -78" strokeWidth="3" /><g fill={color} strokeWidth="2.5"><circle cx="-27" cy="-80" r="4" /><circle cx="31" cy="-80" r="4" /></g>
    <ellipse cx="2" cy="-52" rx="17" ry="16" fill={color} />{FACES[face]}
    <path d="M-23 -30V-50Q-23 -73 2 -73Q27 -73 27 -50V-30Z" fill="#bfe8ff40" stroke="#9fd6ff" strokeWidth="3" /><path d="M-15 -52Q-14 -62 -6 -66" fill="none" stroke="#fff" strokeWidth="3" />
    <g transform="translate(2 -16) scale(.46)" strokeWidth="6.5">{HATS[seat % HATS.length]}</g>
  </g>
);

// ---------- buggies ----------
const Wheel = ({ x, r }) => <g transform={`translate(${x} 0)`}><circle r={r} fill="#4B4346" /><g className="cr-wheel"><circle r={r * 0.4} fill={STEEL} strokeWidth="2.5" /><path d={`M0 ${-r * 0.42}V${-r + 3}M0 ${r * 0.42}V${r - 3}`} stroke={STEEL} strokeWidth="2.5" /></g></g>;
const wheels = (r, ...xs) => xs.map((x) => <Wheel key={x} x={x} r={r} />);
const BODIES = {
  hopper: (c) => <>{wheels(16, -30, 32)}<path d="M-46 -12Q-44 -38 -10 -38H24Q46 -38 48 -12Z" fill="#E8E8F2" /><path d="M-40 -20H42" stroke={c} strokeWidth="7" strokeLinecap="butt" /><circle cx="40" cy="-26" r="4" fill="#ffd25a" strokeWidth="2" /></>,
  sled: (c) => <>{wheels(10, -36, 36)}<path d="M-56 -8L-50 -24H34L58 -12L52 -6H-56Z" fill={c} /><path d="M-62 -26H-52Q-48 -26 -48 -22V-14Q-48 -10 -52 -10H-62Q-66 -10 -66 -14V-22Q-66 -26 -62 -26Z" fill={STEEL} strokeWidth="3" /><path d="M-20 -24V-14M0 -24V-14" strokeWidth="3" /></>,
  tin: (c) => <>{wheels(14, -30, 30)}<path d="M-42 -40H40Q44 -40 44 -36V-14Q44 -10 40 -10H-42Q-46 -10 -46 -14V-36Q-46 -40 -42 -40Z" fill={STEEL} /><path d="M-44 -26H42" stroke={c} strokeWidth="8" strokeLinecap="butt" /><path d="M14 -38l16 16M30 -38l-16 16" stroke="#E8D2A6" strokeWidth="6" /><g fill={INK} stroke="none"><circle cx="-36" cy="-34" r="2.5" /><circle cx="34" cy="-16" r="2.5" /></g></>,
  bug: (c) => <>{wheels(9, -36, -12, 12, 36)}<path d="M-48 -10Q-48 -44 0 -44Q48 -44 48 -10Z" fill={c} /><path d="M0 -44V-10" strokeWidth="3" /><g fill={INK} stroke="none"><circle cx="-24" cy="-24" r="5" /><circle cx="22" cy="-28" r="4" /></g></>,
};
const Flame = () => <g className="cr-flame"><path d="M-58 -22L-110 -12L-58 -2Z" fill="#ff8a3b" strokeWidth="3" /><path d="M-58 -18L-88 -12L-58 -6Z" fill="#ffd25a" stroke="none" /></g>;
const Smoke = () => <g fill={STEEL} strokeWidth="2">{[0, 1, 2].map((i) => <circle key={i} className="cr-smoke" style={{ animationDelay: `${-i * 0.36}s` }} cx={-6 + i * 10} cy="-86" r={11 + i * 3} />)}</g>;
const Stars = () => <g className="cr-stars" fill="#ffd25a" strokeWidth="2"><path d="M-30 -112l4 8l8 1l-6 6l2 8l-8 -4l-8 4l2 -8l-6 -6l8 -1Z" /><path d="M26 -116l3 6l6 1l-4 4l1 6l-6 -3l-6 3l1 -6l-4 -4l6 -1Z" /></g>;
const SEAT = { hopper: -5, sled: 9, tin: -7, bug: -9 };
const FACE_OF = { spin: 'dizzy', stall: 'flat' };

// look: go, turbo, stall, spin or done, as the server says. team: their team's look.
export function Buggy({ buggy, color, seat = 0, look = 'go', bubble = false, team = null, driver = true }) {
  return (
    <g className={`cr-buggy ${look}`} {...LINE}>
      <g className="cr-turn">
        {look === 'turbo' && <Flame />}
        {driver && <g className="cr-bob"><g transform={`translate(-2 ${SEAT[buggy] ?? 0})`}><Driver color={color} seat={seat} face={FACE_OF[look] ?? 'grin'} /></g></g>}
        {BODIES[buggy]?.(color)}
        {team && <TeamMark look={team} x={4} y={-24} r={14} />}
      </g>
      {look === 'stall' && <Smoke />}
      {look === 'spin' && <Stars />}
      {bubble && <ellipse className="cr-bubble" cy="-38" rx="76" ry="66" fill="#5ff0bf22" stroke="#5ff0bf" strokeWidth="5" />}
    </g>
  );
}
export const BuggyPic = ({ className = '', ...more }) => <svg className={`cr-pic ${className}`} viewBox="-76 -112 152 134" aria-hidden="true"><ellipse cy="15" rx="56" ry="6" fill="#00000033" /><Buggy {...more} /></svg>;

// ---------- items ----------
const Cow = () => <><path d="M-32 -2Q-32 -22 -8 -22H22Q34 -22 34 -6V12H-32Z" fill={CREAM} /><g fill={INK} stroke="none"><circle cx="-8" cy="-10" r="6" /><circle cx="16" cy="-2" r="5" /></g><path d="M-28 12V20M-12 12V20M14 12V20M28 12V20" strokeWidth="5" /><path d="M34 -18Q48 -20 48 -6Q48 4 36 2" fill="#FF8FC8" /><path d="M-18 -22L-24 -34M-2 -22L2 -34" strokeWidth="3" /><g fill="#B49CFF" strokeWidth="2"><circle cx="-24" cy="-36" r="4" /><circle cx="2" cy="-36" r="4" /></g></>;
const Rock = () => <><circle cx="8" cy="6" r="20" fill="#ff8a3b" /><g fill="#c2552a" stroke="none"><circle cx="2" cy="2" r="5" /><circle cx="14" cy="12" r="4" /></g></>;
const ITEM_ART = {
  turbo: <><path d="M-30 6L10 -10L4 -2L34 -6L-6 14L0 6Z" fill="#ff8a3b" /><path d="M-14 4L8 -4" stroke="#ffd25a" /></>,
  cow: <Cow />,
  meteor: <><path d="M-36 -30L-2 -2" stroke="#ffd25a" strokeWidth="10" opacity=".7" /><Rock /></>,
  bubble: <><circle r="26" fill="#5ff0bf55" stroke="#17996d" strokeWidth="5" /><path d="M-12 -12Q-6 -18 2 -18" stroke="#fff" fill="none" /></>,
};
export const ItemPic = ({ id }) => <svg className="cr-item" viewBox="-55 -45 110 80" aria-hidden="true"><g {...LINE}>{ITEM_ART[id]}</g></svg>;

// ---------- on the road ----------
export const CowOnRoad = () => <g transform="translate(0 -18)" {...LINE}><ellipse cy="20" rx="42" ry="7" fill="#00000033" stroke="none" /><Cow /></g>;
// rim: a lighter edge, for a road as dark as the hole.
export const Crater = ({ fill, rim = INK }) => <g><ellipse rx="42" ry="15" fill={fill} stroke={rim} strokeWidth="4.5" /><ellipse cy="3" rx="27" ry="8" fill="#00000040" /><path d="M-34 -8Q0 -20 34 -8" fill="none" stroke="#ffffff55" strokeWidth="3" /></g>;
export const Box = () => <g className="cr-box"><g transform="scale(1.5) rotate(12)"><path d="M-13 -13H13V13H-13Z" fill="#ffd25a" {...LINE} strokeWidth="3.5" /><text y="6" textAnchor="middle" fontSize="19" fill={INK}>?</text></g></g>;
// A target on the road, and what's on its way to it. At 0,0; the TV moves the rock.
export const Ring = ({ wide }) => <g className="cr-ring"><ellipse rx={wide} ry={wide * 0.29} fill="#ff3b4e22" stroke="#ff3b4e" strokeWidth="8" strokeDasharray="18 12" /></g>;
export const Meteor = () => <g transform="scale(2)" {...LINE}><path d="M-40 -58L-2 -4" stroke="#ffd25a" strokeWidth="16" opacity=".55" /><path d="M-26 -40L2 -2" stroke="#ff8a3b" strokeWidth="14" opacity=".8" /><Rock /></g>;

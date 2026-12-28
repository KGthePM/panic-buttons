// Moon Sports 9, "The Nueve": Polly Clause, Commander Parker and Udo at their desk, the intro,
// and the caption with a portrait of whoever talks. When they talk: useHost.js.
import { useEffect, useRef, useState } from 'react';
import { listenHost } from '../audio/host.js';
import { useTalking } from '../audio/useTalking.js';
import { Miles } from '../rocket/figures.jsx';
import HostCaption from '../tv/HostCaption.jsx';
import { Buggy, CowOnRoad, INK as I } from './art.jsx';
import { Backdrop } from './scenery.jsx';
import { VIEW } from './motion.js';

const C = '#FFFDF5', S = '#C9D3D6', Y = '#FFD25A', R = '#FF5D73';
const L = { stroke: I, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };
const Arm = ({ d, c, w = 20 }) => <><path d={d} fill="none" strokeWidth={w} /><path d={d} fill="none" stroke={c} strokeWidth={w-10} />< />;
const Eye = ({ x, y, k = 13, dx = 3 }) => <><circle cx={x} cy={y} r={k} fill={C} /><circle cx={x+dx} cy={y+1} r={k*.36} fill={I} stroke="none" />< />;
// Everybody: the desk's edge is at y 0, the top of the head around -200.
const Polly = ({ talks = false }) => <g {...L}>
  <path d="M-62 30Q-66 -52 -30 -66H30Q66 -52 62 30Z" fill={Y} /><path d="M-20 -66L0 -22L20 -66" fill={C} /><path d="M-30 -66L-8 -10M30 -66L8 -10" fill="none" />
  <path d="M-15 -86H15V-58Q0 -46 -15 -58Z" fill="#5FC9BE" />
  <path d="M-58 -112Q-86 -186 -34 -206Q0 -232 38 -206Q86 -184 58 -110Q66 -84 44 -78Q30 -112 0 -112Q-30 -112 -44 -78Q-66 -86 -58 -112Z" fill="#E8447A" />
  <path d="M-42 -128Q-44 -176 0 -176Q44 -176 42 -128Q36 -76 0 -74Q-36 -76 -42 -128Z" fill="#7FE0D4" />
  <path d="M-45 -136Q-46 -186 4 -184Q50 -184 45 -134Q30 -162 6 -160Q-22 -160 -45 -136Z" fill="#E8447A" />
  <path d="M-18 -208L-32 -238M18 -210L34 -238" /><circle cx="-33" cy="-242" r="7" fill="#7FE0D4" /><circle cx="35" cy="-242" r="7" fill="#7FE0D4" />
  <Eye x={-17} y={-130} k={15} /><Eye x={18} y={-130} k={15} /><path d="M-32 -150L-12 -154M34 -152L14 -155" strokeWidth="4" />
  {talks ? <g className="cr-mouth"><path d="M-19 -103Q2 -108 22 -104Q18 -80 1 -80Q-15 -80 -19 -103Z" fill="#8E0D0A" /><path d="M-14 -101Q2 -104 17 -101L14 -94Q1 -97 -11 -94Z" fill={C} stroke="none" /></g> : <path d="M-18 -101Q2 -84 21 -102" fill="none" />}
  <path d="M-50 -124Q-60 -200 2 -200Q62 -200 52 -124" fill="none" strokeWidth="11" /><path d="M-50 -124Q-60 -200 2 -200Q62 -200 52 -124" fill="none" stroke={S} strokeWidth="4" />
  <rect x="-61" y="-142" width="19" height="34" rx="8" fill={R} /><rect x="43" y="-142" width="19" height="34" rx="8" fill={R} /><path d="M-51 -109Q-46 -84 -26 -86" fill="none" /><circle cx="-24" cy="-86" r="6" fill={I} />
  <Arm d="M-52 -34Q-94 -22 -80 -84" c={Y} /><g transform="translate(-86 -104) rotate(-14)"><rect x="-26" y="-34" width="52" height="66" rx="5" fill="#A9743F" /><path d="M-19 -26H19V25H-19Z" fill={C} strokeWidth="3" /><path d="M-12 -15H12M-12 -4H12M-12 7H4" strokeWidth="3" /><rect x="-10" y="-40" width="20" height="11" rx="3" fill={S} strokeWidth="4" /></g><circle cx="-78" cy="-78" r="11" fill="#7FE0D4" />
</g>;
const Commander = ({ talks = false }) => <g {...L}>
  <path d="M-78 30Q-82 -44 -46 -62H46Q82 -44 78 30Z" fill="#F1EFE4" /><path d="M-78 4H-52M78 4H52" stroke={R} strokeWidth="8" />
  <rect x="-30" y="-38" width="60" height="44" rx="6" fill={S} /><circle cx="-14" cy="-22" r="6" fill={R} strokeWidth="3" /><circle cx="6" cy="-22" r="6" fill={Y} strokeWidth="3" /><path d="M-18 -6H18" strokeWidth="4" />
  <circle cy="-132" r="74" fill="#F1EFE4" /><path d="M-70 -106Q-88 -106 -84 -134Q-82 -156 -72 -154M70 -106Q88 -106 84 -134Q82 -156 72 -154" fill={S} />
  <path d="M-58 -128Q-58 -184 0 -184Q58 -184 58 -128Q58 -78 0 -78Q-58 -78 -58 -128Z" fill="#26364F" />
  <path d="M-40 -124Q-42 -170 0 -170Q42 -170 40 -124Q36 -80 0 -80Q-36 -80 -40 -124Z" fill="#E9B48C" />
  <path d="M-41 -130Q-44 -172 0 -172Q44 -172 41 -130Q34 -152 14 -154Q-20 -156 -41 -130Z" fill="#E4E2DC" />
  <Eye x={-16} y={-130} k={10} dx={2} /><Eye x={16} y={-130} k={10} dx={2} /><path d="M-30 -146Q-18 -153 -7 -146M30 -146Q18 -153 7 -146" fill="none" stroke={I} strokeWidth="9" /><path d="M-30 -146Q-18 -153 -7 -146M30 -146Q18 -153 7 -146" fill="none" stroke="#E4E2DC" strokeWidth="4" />
  <path d="M-4 -124Q-10 -110 3 -110" fill="none" strokeWidth="4" /><path d="M0 -106Q-14 -114 -36 -98Q-20 -86 0 -96Q20 -86 36 -98Q14 -114 0 -106Z" fill="#E4E2DC" />{talks ? <ellipse className="cr-mouth" cy="-88" rx="11" ry="7" fill="#8E0D0A" strokeWidth="4" /> : <path d="M-10 -88Q0 -83 11 -89" fill="none" strokeWidth="4" />}
  <path d="M-46 -160Q-34 -176 -18 -181" fill="none" stroke="#fff" strokeWidth="6" opacity=".7" />
  <path d="M-74 -62H74" stroke={I} strokeWidth="20" /><path d="M-74 -62H74" stroke={S} strokeWidth="10" />
  <path d="M58 -190L70 -232" /><circle cx="71" cy="-236" r="7" fill={R} />
  <Arm d="M62 -26Q104 -16 86 -50" c="#F1EFE4" w={26} /><g transform="translate(84 -76)"><path d="M18 -10Q38 -8 32 8Q28 18 14 14" fill="none" /><path d="M-20 -20H20V22Q0 28 -20 22Z" fill={R} /><path d="M-9 -34Q-15 -42 -8 -50M7 -34Q1 -42 8 -50" fill="none" stroke="#fff" strokeWidth="4" opacity=".8" /></g><circle cx="78" cy="-56" r="13" fill={S} />
</g>;
const Udo = ({ talks = false }) => <g {...L}>
  <path d="M-72 30Q-78 -46 -38 -60H38Q78 -46 72 30Z" fill="#E0553F" /><path d="M-64 -20H-40M64 -20H40M-46 -44L-40 26M46 -44L40 26" stroke="#8E2A1D" strokeWidth="4" />
  <path d="M-38 30V-26H38V30Z" fill="#3E5AA8" /><path d="M-34 -26L-30 -62M34 -26L30 -62" strokeWidth="18" /><path d="M-34 -26L-30 -62M34 -26L30 -62" stroke="#3E5AA8" strokeWidth="9" /><circle cx="-33" cy="-22" r="5" fill={Y} strokeWidth="3" /><circle cx="33" cy="-22" r="5" fill={Y} strokeWidth="3" />
  <path d="M-52 -112Q-56 -176 0 -176Q56 -176 52 -112Q46 -58 0 -56Q-46 -58 -52 -112Z" fill="#B49CFF" />
  <path d="M-52 -106Q-46 -46 0 -40Q46 -46 52 -106Q44 -84 24 -86Q0 -96 -24 -86Q-44 -84 -52 -106Z" fill="#7A5AC8" />
  {talks ? <ellipse className="cr-mouth" cx="1" cy="-74" rx="13" ry="8" fill="#8E0D0A" strokeWidth="4" /> : <path d="M-12 -74H14" strokeWidth="5" />}<ellipse cx="2" cy="-100" rx="15" ry="11" fill="#9A80EE" />
  <Eye x={-20} y={-124} /><Eye x={22} y={-124} /><path d="M-36 -134H-5V-124H-36ZM8 -134H38V-124H8Z" fill="#B49CFF" strokeWidth="4" />
  <path d="M-30 -196L-44 -226M30 -196L44 -226" /><circle cx="-45" cy="-230" r="7" fill="#B49CFF" /><circle cx="45" cy="-230" r="7" fill="#B49CFF" />
  <path d="M-92 -152Q0 -186 92 -152Q70 -132 0 -138Q-70 -132 -92 -152Z" fill="#F0BD45" /><path d="M-46 -156Q-42 -210 0 -208Q42 -210 46 -156Q0 -168 -46 -156Z" fill="#F0BD45" /><path d="M-46 -160Q0 -174 46 -160" fill="none" stroke={R} strokeWidth="9" />
  <path d="M16 -74Q34 -78 48 -92" fill="none" stroke={I} strokeWidth="7" /><path d="M16 -74Q34 -78 48 -92" fill="none" stroke="#F0BD45" strokeWidth="3" />
  <Arm d="M-54 -20Q-70 6 -26 -2" c="#E0553F" /><Arm d="M54 -20Q70 6 26 -2" c="#E0553F" />
</g>;
const Mic = ({ x }) => <g transform={`translate(${x} 0)`} {...L}><path d="M0 4V-20" /><rect x="-9" y="-46" width="18" height="28" rx="9" fill={S} /><path d="M-9 -32H9" strokeWidth="3" /></g>;

// ---------- the intro ----------
const DESK = [['Polly', 470, Polly], ['Commander', 800, Commander], ['Udo', 1140, Udo]];
const PLATE = { Commander: 'The Commander' };
function AtDesk({ who, x, Who }) {
  const talks = useTalking(who);
  return <g transform={`translate(${x} 0) scale(1.32)`}><g className={talks ? 'cr-chat' : ''}><Who talks={talks} /></g></g>;
}
export const Bug = () => <div className="cr-bug"><b>9</b><span>Moon Sports<br />The Nueve</span></div>;
const LATER = ['competitive napping', 'the hide and seek final', 'extreme waiting', 'cheese rolling, uphill', 'men’s and women’s staring'];
export function Intro() {
  const back = useRef({});
  useEffect(() => back.current.mid?.setAttribute('transform', 'translate(170 0)'), []); // or the lander stands on Polly's head
  const [later] = useState(() => LATER[Math.floor(Math.random() * LATER.length)]);
  return (
    <div className="cr-tv cr-intro" data-phase="INTRO">
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Polly, the Commander and Udo behind their desk, next to the race track">
        <Backdrop track="flats" refs={back.current} />
        <g transform="translate(150 420) scale(1.3)"><Buggy buggy="hopper" color="#FF7A1F" seat={1} look="turbo" /></g>
        <g transform="translate(1455 500) scale(1.3)"><CowOnRoad /></g>
        <g transform="translate(0 534)">
          <ellipse cx="800" cy="146" rx="600" ry="26" fill="#00000040" />
          {DESK.map(([who, x, Who]) => <AtDesk key={who} {...{ who, x, Who }} />)}
          <g {...L} strokeWidth="7"><path d="M290 18H1310L1330 142H270Z" fill={R} /><path d="M270 -4H1330V28H270Z" fill={C} />
            {DESK.map(([who, x], i) => { const w = [95, 195, 95][i]; return <path key={who} d={`M${x - w} 46H${x + w}V100H${x - w}Z`} fill={Y} />; })}</g>
          <Mic x={350} /><Mic x={660} /><Mic x={1278} />
          {DESK.map(([who, x]) => <text key={who} x={x} y="86" textAnchor="middle" fontSize="38" fill={I}>{PLATE[who] ?? who}</text>)}
        </g>
      </svg>
      <Bug />
      <span className="cr-live">Live</span>
      <h1>Crater Crashers Grand Prix</h1>
      <p className="cr-later">Later on the Nueve: {later}</p>
      <Talk phase="INTRO" onStage={['Polly', 'Commander', 'Udo']} />
    </div>
  );
}

// ---------- the caption ----------
const Phone = () => <g {...L}><rect x="-46" y="-190" width="92" height="128" rx="18" fill="#8FE0D6" strokeWidth="7" /><path d="M-22 -146 Q-34 -128 -12 -104 Q12 -82 28 -98 L14 -112 L3 -105 Q-6 -111 -9 -122 L-1 -131 L-14 -148 Z" fill={C} strokeWidth="4" /><path d="M8 -146 Q24 -140 24 -122 M12 -166 Q44 -156 42 -122" fill="none" strokeWidth="6" /></g>;
const Gerald = () => <g transform="translate(0 -96) scale(1.25)"><CowOnRoad /></g>;
const Late = () => <g className="cr-late"><g transform="translate(-4 -128) scale(.8)"><Miles /></g><g transform="translate(0 -84) scale(1.1)"><Buggy buggy="tin" color="#9FE0CF" driver={false} /></g></g>;
const FACES = { Polly: () => <Polly talks />, Commander: () => <Commander talks />, Udo: () => <Udo talks />, Gerald, 'Miles Overdue': Late };
// onStage: they're on screen already.
export function Talk({ phase, onStage = [] }) {
  const [who, setWho] = useState(null);
  useEffect(() => listenHost((l) => setWho(l?.who ?? null)), []);
  if (!who) return null;
  const Face = FACES[who] ?? Phone; // Sunny, her landlord and Brisket call in
  return (
    <div className={`cr-talk ${phase.toLowerCase()}`}>
      {!onStage.includes(who) && <svg key={who} className={who === 'Miles Overdue' ? 'wide' : ''} viewBox={who === 'Miles Overdue' ? '-90 -216 180 150' : '-68 -216 136 150'} aria-hidden="true"><g className="cr-chat"><Face /></g></svg>}
      <HostCaption className="cr-host" />
    </div>
  );
}

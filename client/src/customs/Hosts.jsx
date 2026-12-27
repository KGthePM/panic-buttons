// Who works at Space Customs: Dot at her sock stall, Slippery Pete in his cell, and the
// caption, with a portrait of whoever talks and isn't on screen. Beep is in art.jsx.
import { useEffect, useState } from 'react';
import { listenHost } from '../audio/host.js';
import { useTalking } from '../audio/useTalking.js';
import { TankHead } from '../sewer/folk.jsx';
import HostCaption from '../tv/HostCaption.jsx';
import { Beep, INK, Item } from './art.jsx';

const CREAM = '#FFFDF5';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };
const chat = (talks) => (talks ? 'cu-chat' : '');
const Mouth = ({ y, talks, smile }) => (talks ? <ellipse className="cu-mouth" cx="1" cy={y} rx="10" ry="8" fill="#8E0D0A" strokeWidth="4" /> : <path d={smile} fill="none" strokeWidth="4.5" />);

// Feet at 0,0, about 215 tall with her needles.
export const Dot = ({ talks = false }) => (
  <g className={chat(talks)} {...line}>
    <path d="M-34 -96 Q-50 -40 -48 0 H48 Q50 -40 34 -96 Z" fill="#FF8FC8" />
    <circle cy="-176" r="27" fill="#E9E9F0" /><path d="M-42 -214 L34 -162 M42 -214 L-34 -162" stroke="#8A6A3A" strokeWidth="6" />
    <path d="M-46 -118 Q-50 -166 0 -168 Q50 -166 46 -118 Q36 -84 0 -84 Q-36 -84 -46 -118 Z" fill="#8FD8B8" />
    <path d="M-46 -132 Q-40 -170 0 -170 Q40 -170 46 -132 Q30 -154 0 -152 Q-30 -154 -46 -132 Z" fill="#E9E9F0" />
    <circle cx="-17" cy="-124" r="14" fill={CREAM} /><circle cx="17" cy="-124" r="14" fill={CREAM} /><path d="M-3 -124 H3" fill="none" />
    <g fill={INK} stroke="none"><circle cx="-14" cy="-122" r="4.5" /><circle cx="20" cy="-122" r="4.5" /></g>
    <Mouth y={-97} talks={talks} smile="M-13 -101 Q1 -90 15 -103" />
  </g>
);
// Behind bars that are 59 apart. Head and hands, his chin at 0,-80.
export const Pete = ({ talks = false }) => (
  <g className={chat(talks)} {...line}>
    <path d="M-46 0 Q-52 -72 -28 -86 H28 Q52 -72 46 0 Z" fill={CREAM} /><path d="M-46 -20 H46 M-47 -42 H47 M-42 -64 H42" strokeWidth="9" />
    <path d="M-34 -108 Q-40 -170 0 -172 Q40 -170 34 -108 Q24 -80 0 -80 Q-24 -80 -34 -108 Z" fill="#FFB14A" />
    <path d="M-36 -146 Q0 -160 36 -146 V-120 Q0 -132 -36 -120 Z" fill={INK} /><circle cx="-14" cy="-134" r="8" fill={CREAM} strokeWidth="3" /><circle cx="14" cy="-134" r="8" fill={CREAM} strokeWidth="3" /><g fill={INK} stroke="none"><circle cx="-11" cy="-134" r="3.5" /><circle cx="17" cy="-134" r="3.5" /></g>
    <Mouth y={-90} talks={talks} smile="M-9 -93 Q3 -86 13 -95" />
    <path d="M0 -110 Q-12 -120 -32 -104 Q-14 -96 0 -106 Q14 -96 32 -104 Q12 -120 0 -110 Z" fill={INK} strokeWidth="3" />
  </g>
);
export const PeteHands = () => <g {...line}><path d="M-44 -58 L-59 -84 M44 -58 L59 -84" strokeWidth="18" /><path d="M-44 -58 L-59 -84 M44 -58 L59 -84" stroke={CREAM} strokeWidth="8" /><circle cx="-59" cy="-90" r="12" fill="#FFB14A" /><circle cx="59" cy="-90" r="12" fill="#FFB14A" /></g>;

// Her stall, the floor at 0,0. About 290 wide.
export function Stall() {
  const talks = useTalking('Dot');
  return (
    <g>
      <g transform="translate(0 -34)"><Dot talks={talks} /></g>
      <g {...line}>
        <path d="M-142 -92 H142 V0 H-142 Z" fill="#B97A42" strokeWidth="8" /><rect x="-152" y="-106" width="304" height="22" rx="8" fill="#D99A5B" strokeWidth="8" />
        <rect x="-112" y="-68" width="224" height="50" rx="10" fill={CREAM} />
      </g>
      <text className="cu-text" y="-31" textAnchor="middle" fontSize="33">Dot’s socks</text>
      <g transform="translate(-98 -120) scale(.8)"><Item id="socks" /></g><g transform="translate(98 -120) scale(.8)"><Item id="socks" /></g>
    </g>
  );
}

// ---------- the caption ----------
const Phone = () => <g {...line}><rect x="-46" y="-190" width="92" height="128" rx="18" fill="#B49CFF" strokeWidth="7" /><path d="M-22 -146 Q-34 -128 -12 -104 Q12 -82 28 -98 L14 -112 L3 -105 Q-6 -111 -9 -122 L-1 -131 L-14 -148 Z" fill={CREAM} strokeWidth="4" /><path d="M8 -146 Q24 -140 24 -122 M12 -166 Q44 -156 42 -122" fill="none" strokeWidth="6" /></g>;
const FACES = { Beep: () => <Beep />, Dot: () => <Dot talks />, Pete: () => <Pete talks />, Tank: () => <g {...line} strokeWidth="7"><TankHead /></g> };
// onStage: they're on screen already.
export function Talk({ phase, onStage = [] }) {
  const [who, setWho] = useState(null);
  useEffect(() => listenHost((l) => setWho(l?.who ?? null)), []);
  const Face = who?.startsWith('Ruby') ? Phone : FACES[who];
  return (
    <div className={`cu-talk ${phase.toLowerCase()}`}>
      {Face && !onStage.includes(who) && <svg key={who} viewBox="-60 -216 120 150" aria-hidden="true"><g className={who === 'Beep' || who === 'Tank' ? 'cu-chat' : ''}><Face /></g></svg>}
      <HostCaption className="cu-host" />
    </div>
  );
}

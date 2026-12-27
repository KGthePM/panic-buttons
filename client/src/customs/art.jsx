// Space Customs' cast and cargo: Officer Beep, the smugglers in their trench coats, ten
// things to smuggle, and the crates. From docs/space-customs-characters.html, which has no
// toaster. The hats are the ones people wear in Total Panic.
import { HATS } from '../total/figures.jsx';
import { fit } from '../words.js';
import { itemOf } from './items.js';
import { cutName } from './customs-ui.js';

export const INK = '#161310';
const CREAM = '#FFFDF5';
const COAT = '#C9A46B';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };

// ---------- smugglers ----------
// Feet at 0,0, about 200 tall with the hat.
// pose: innocent (whistling), sweating, busted (hands up) or away (sunglasses, thumbs up).
const EYES = {
  innocent: <><circle cx="-12" cy="-112" r="9" fill={CREAM} strokeWidth="4" /><circle cx="13" cy="-112" r="9" fill={CREAM} strokeWidth="4" /><g className="cu-look" fill={INK} stroke="none"><circle cx="-10" cy="-115" r="4" /><circle cx="15" cy="-115" r="4" /></g></>,
  sweating: <><circle cx="-12" cy="-112" r="10" fill={CREAM} strokeWidth="4" /><circle cx="13" cy="-112" r="10" fill={CREAM} strokeWidth="4" /><g className="cu-dart" fill={INK} stroke="none"><circle cx="-12" cy="-110" r="3.2" /><circle cx="13" cy="-110" r="3.2" /></g></>,
  busted: <path d="M-20 -119 L-5 -105 M-20 -105 L-5 -119 M5 -119 L20 -105 M5 -105 L20 -119" fill="none" />,
  away: <><path d="M-31 -119 H31 V-108 Q20 -99 7 -108 H-7 Q-20 -99 -31 -108 Z" fill={INK} /><path d="M-23 -114 H-13 M12 -114 H20" stroke="#6FB6FF" strokeWidth="3.5" /></>,
};
const MOUTHS = {
  innocent: <><circle cx="4" cy="-93" r="4.5" fill="none" strokeWidth="4" /><g className="cu-note" strokeWidth="4" stroke={CREAM} fill={CREAM}><path d="M47 -112 V-128 L59 -132 V-116" fill="none" /><circle cx="43" cy="-111" r="3.5" /><circle cx="55" cy="-115" r="3.5" /></g></>,
  sweating: <><path d="M-14 -91 q5 -6 10 0 t10 0 t10 0" fill="none" strokeWidth="4" /><path className="cu-drop" d="M43 -134 Q52 -120 46 -114 Q38 -112 37 -120 Q38 -127 43 -134 Z" fill="#6FD6E8" strokeWidth="3.5" /></>,
  busted: <ellipse cy="-91" rx="9" ry="9" fill="#8E0D0A" strokeWidth="4" />,
  away: <path d="M-13 -95 Q4 -82 18 -97" fill="none" strokeWidth="4.5" />,
};
const sleeve = (d) => <><path d={d} fill="none" strokeWidth="22" /><path d={d} fill="none" stroke="#B08D55" strokeWidth="12" /></>;
const hand = (x, y, color) => <circle cx={x} cy={y} r="9" fill={color} strokeWidth="4.5" />;
export function Smuggler({ color, seat = 0, pose = 'innocent' }) {
  return (
    <g className={`cu-smug ${pose}`} {...line}>
      <path d="M-22 -12 V2 H-5 V-12 M5 -12 V2 H22 V-12" fill={color} />
      <g className="cu-lean">
        {pose === 'busted' ? <>{sleeve('M-32 -66 L-52 -112')}{sleeve('M32 -66 L52 -112')}{hand(-54, -122, color)}{hand(54, -122, color)}</>
          : pose === 'away' ? <>{sleeve('M-32 -66 L-46 -36')}{sleeve('M32 -66 L52 -92')}{hand(-47, -28, color)}<path d="M57 -104 V-120" strokeWidth="13" /><path d="M57 -104 V-119" stroke={color} strokeWidth="5" />{hand(57, -101, color)}</>
            : <>{sleeve('M-32 -66 L-45 -38')}{sleeve('M32 -66 L45 -38')}{hand(-46, -30, color)}{hand(46, -30, color)}</>}
        <path d="M-36 -78 Q-46 -34 -43 -8 H43 Q46 -34 36 -78 Q0 -92 -36 -78 Z" fill={COAT} />
        <path d="M0 -60 V-9 M-36 -78 L-8 -50 L0 -62 L8 -50 L36 -78" strokeWidth="4" fill="none" />
        <path d="M-44 -34 Q0 -26 44 -34" strokeWidth="7" stroke="#8A6A3A" fill="none" />
        <g fill={INK} stroke="none"><circle cx="-10" cy="-42" r="3" /><circle cx="-10" cy="-19" r="3" /></g>
        <g className="cu-head">
          <path d="M-24 -138 L-46 -166 M24 -138 L46 -166" fill="none" strokeWidth="4.5" /><circle cx="-48" cy="-169" r="6.5" fill={color} strokeWidth="4" /><circle cx="48" cy="-169" r="6.5" fill={color} strokeWidth="4" />
          <path d="M-36 -100 Q-42 -148 0 -148 Q42 -148 36 -100 Q28 -80 0 -80 Q-28 -80 -36 -100 Z" fill={color} />
          <g transform="translate(0 -20)" strokeWidth="6">{HATS[seat % HATS.length]}</g>
          {EYES[pose]}{MOUTHS[pose]}
        </g>
      </g>
    </g>
  );
}
export const SmugglerPic = ({ color, seat, pose, className = '' }) => <svg className={`cu-pic ${className}`} viewBox="-80 -212 160 222" aria-hidden="true"><Smuggler color={color} seat={seat} pose={pose} /></svg>;

// ---------- Officer Beep ----------
// Feet at 0,0, about 205 tall. The gate is to his right.
// mood: idle, xray, caught or wasted. The visor is in the inspector's color.
export function Beep({ color = '#6CF5B0', name = '', mood = 'idle', waved = false }) {
  const tag = cutName(name || 'BEEP', 7); // small, so only the start of a long name
  const visor = mood === 'wasted' ? '#FF5D73' : color;
  const light = { caught: '#FF3B4E', wasted: '#8A8AA0', xray: '#6CF5B0' }[mood] ?? (waved ? '#6CF5B0' : '#FFD25A');
  const arm = (d) => <><path d={d} strokeWidth="19" fill="none" /><path d={d} stroke="#7B88C4" strokeWidth="9" fill="none" /></>;
  return (
    <g className={`cu-beep ${mood}`} {...line}>
      <rect x="-34" y="-16" width="68" height="18" rx="9" fill="#4B4346" />
      <g className="cu-bob">
        {arm('M-36 -92 L-50 -56')}
        {mood === 'xray' && <path className="cu-beam" d="M58 -98 L250 -150 V10 Z" fill="#6CF5B0" fillOpacity=".4" stroke="none" />}
        <path d="M-36 -106 H36 L30 -14 H-30 Z" fill="#7B88C4" />
        <path d="M-24 -30 H24 M-22 -40 H22" strokeWidth="4" />
        <rect x="-35" y="-91" width="70" height="30" rx="5" fill={CREAM} strokeWidth="4" />
        <text className="cu-tag" y="-69" textAnchor="middle" fontSize={fit(tag, 22, 66)}>{tag}</text>
        {mood === 'xray' ? <>{arm('M36 -92 L52 -96')}<rect x="48" y="-112" width="22" height="28" rx="5" fill="#C9D3D6" /></>
          : mood === 'caught' ? <>{arm('M36 -92 L56 -136')}<g transform="rotate(12 62 -152)"><rect x="46" y="-168" width="34" height="26" rx="3" fill="#FF5D73" strokeWidth="4" /><path d="M54 -159 H72 M54 -151 H66" stroke={CREAM} strokeWidth="4" /></g></>
            : arm('M36 -92 L50 -56')}
        <path d="M0 -164 V-192" /><circle className="cu-lamp" cy="-200" r="10" fill={light} strokeWidth="4.5" />
        <rect x="-41" y="-168" width="82" height="62" rx="15" fill="#9AA7D8" />
        <rect x="-30" y="-152" width="60" height="24" rx="10" fill={visor} strokeWidth="4.5" />
        {mood === 'wasted' ? <path d="M-19 -144 L-6 -138 M19 -144 L6 -138" fill="none" /> : mood === 'caught' ? <path d="M-18 -136 l7 -8 7 8 M4 -136 l7 -8 7 8" fill="none" /> : <g className="cu-scan" fill={INK} stroke="none"><rect x="-15" y="-147" width="10" height="14" rx="3" /><rect x="7" y="-147" width="10" height="14" rx="3" /></g>}
        <path d={mood === 'wasted' ? 'M-10 -114 Q0 -121 10 -114' : mood === 'caught' ? 'M-13 -120 Q0 -108 13 -120' : 'M-9 -117 H9'} fill="none" strokeWidth="4" />
        <path d="M-40 -190 H40 L46 -168 H-46 Z" fill="#3E5AA8" /><path d="M-15 -180 H15" stroke="#FFD25A" strokeWidth="6" />
        {mood === 'wasted' && <g className="cu-steam" stroke="#E9E9F0" strokeWidth="8" fill="none"><path d="M-50 -148 q-16 -4 -14 -20 t-12 -16" /><path d="M50 -148 q16 -4 14 -20 t12 -16" /></g>}
      </g>
    </g>
  );
}
export const BeepPic = ({ className = '', ...is }) => <svg className={`cu-pic ${className}`} viewBox="-90 -218 180 226" aria-hidden="true"><Beep {...is} /></svg>;

// ---------- the cargo ----------
const DUCK = 'M-16 6 Q-22 -8 -8 -8 Q-6 -22 8 -20 Q20 -18 16 -4 Q22 8 4 10 H-10 Q-16 10 -16 6 Z';
const ART = {
  socks: <><path d="M-26 -40 V-2 Q-26 14 -12 14 H6 Q15 14 15 4 Q15 -5 5 -7 H-6 V-40 Z" fill="#E9E9F0" /><path d="M-24 -30 H-8" stroke="#6FB6FF" strokeWidth="6" /><path d="M6 -40 V-2 Q6 14 20 14 H36 Q44 14 44 4 Q44 -5 34 -7 H26 V-40 Z" fill="#E9E9F0" /><path d="M8 -30 H24" stroke="#FF8FC8" strokeWidth="6" /></>,
  map: <><path d="M-38 -32 L-13 -38 L13 -30 L38 -36 V10 L13 16 L-13 8 L-38 14 Z" fill="#E8D2A6" /><path d="M-13 -38 V8 M13 -30 V16" strokeWidth="2.5" /><path d="M-28 0 L-20 -20 L0 -8 L20 -18" stroke="#3E5AA8" strokeWidth="3.5" strokeDasharray="5 6" fill="none" /><path d="M20 -14 l10 10 m0 -10 l-10 10" stroke="#E3201B" strokeWidth="5" /></>,
  rocks: <><path d="M-34 12 Q-42 -10 -22 -16 Q-16 -36 4 -28 Q22 -36 28 -14 Q44 -8 34 12 Z" fill="#B9B6C6" /><g fill="#8B889B" stroke="none"><circle cx="-14" cy="-4" r="6" /><circle cx="12" cy="0" r="7" /><circle cx="6" cy="-17" r="4" /></g></>,
  anvil: <><path d="M-42 -26 H34 Q26 -8 10 -6 V2 L22 14 H-22 L-10 2 V-6 Q-32 -8 -42 -26 Z" fill="#666A80" /><path d="M-26 -19 H16" stroke="#A3A8C0" strokeWidth="4" /></>,
  lamp: <><path d="M-11 -44 H11 L20 0 H-20 Z" fill="#FF8A6B" /><g fill="#FFD25A" stroke="none"><circle cx="-3" cy="-14" r="8" /><circle cx="5" cy="-30" r="5.5" /><circle cx="8" cy="-7" r="4" /></g><path d="M-20 0 H20 L25 15 H-25 Z" fill="#3E5AA8" /></>,
  // The one that isn't on the character sheet: two slots, two antennas, a slice on its way.
  toaster: <><path d="M-24 -30 L-34 -46 M24 -30 L34 -46" fill="none" /><circle cx="-35" cy="-48" r="4" fill="#6CF5B0" strokeWidth="3" /><circle cx="35" cy="-48" r="4" fill="#6CF5B0" strokeWidth="3" /><path d="M-15 -22 V-42 Q-19 -52 -8 -52 H8 Q19 -52 15 -42 V-22 Z" fill="#E8B36B" /><path d="M-6 -41 H6" stroke="#B9803B" strokeWidth="4" /><path d="M-38 12 V-18 Q-38 -30 -26 -30 H26 Q38 -30 38 -18 V12 Z" fill="#C9D3D6" /><path d="M-22 -30 H22" strokeWidth="7" /><path d="M38 -12 H46 V-4" fill="none" /><g strokeWidth="3"><circle cx="-20" cy="-8" r="6" fill="#FF5D73" /><path d="M-4 -12 H22 M-4 -3 H22" /></g><path d="M-28 12 V17 M28 12 V17" strokeWidth="7" /></>,
  ducks: <><path d="M12 -20 L46 -30 M30 2 L48 -2" stroke="#FF3B4E" strokeWidth="5" /><g transform="translate(-14 -2) scale(1.15)"><path d={DUCK} fill="#FFC61A" strokeWidth="4" /><path d="M-2 -17 H14" strokeWidth="6" /></g><g transform="translate(20 8) scale(.72)"><path d={DUCK} fill="#FFC61A" /><path d="M-2 -17 H14" strokeWidth="7" /></g></>,
  eggs: <><circle cy="-12" r="42" fill="#C8F560" fillOpacity=".3" stroke="none" /><g fill="#C8F560" strokeWidth="4.5"><ellipse cx="0" cy="-20" rx="13" ry="18" /><ellipse cx="-19" cy="-3" rx="13" ry="17" /><ellipse cx="19" cy="-3" rx="13" ry="17" /></g><g fill="#5E9E1E" stroke="none"><circle cx="-22" cy="-6" r="3.5" /><circle cx="-15" cy="3" r="2.5" /><circle cx="17" cy="-8" r="3.5" /><circle cx="23" cy="2" r="2.5" /><circle cx="2" cy="-26" r="3.5" /></g></>,
  cow: <><path d="M-28 2 V15 M-12 2 V15 M12 2 V15 M26 2 V15" strokeWidth="8" /><path d="M-38 -20 Q-46 -10 -42 2" fill="none" strokeWidth="4" /><path d="M-38 -8 Q-38 -30 -14 -30 H16 Q32 -30 32 -12 V5 H-38 Z" fill={CREAM} /><g fill={INK} stroke="none"><ellipse cx="-20" cy="-16" rx="9" ry="7" /><ellipse cx="4" cy="-6" rx="8" ry="6" /></g><path d="M22 -40 L16 -52 M38 -40 L44 -52" strokeWidth="4" /><circle cx="15" cy="-53" r="4" fill="#B49CFF" strokeWidth="3" /><circle cx="45" cy="-53" r="4" fill="#B49CFF" strokeWidth="3" /><path d="M14 -34 Q14 -42 30 -42 Q46 -42 46 -34 L43 -10 H17 Z" fill={CREAM} /><path d="M16 -20 H44 Q48 -5 30 -5 Q12 -5 16 -20 Z" fill="#FF8FC8" strokeWidth="4" /><g fill={INK} stroke="none"><circle cx="23" cy="-30" r="3.2" /><circle cx="37" cy="-30" r="3.2" /><circle cx="25" cy="-13" r="2.2" /><circle cx="35" cy="-13" r="2.2" /></g></>,
  hole: <><path d="M-24 -36 H24 Q30 -30 30 -20 V6 Q30 15 20 15 H-20 Q-30 15 -30 6 V-20 Q-30 -30 -24 -36 Z" fill="#B49CFF" fillOpacity=".55" /><g className="cu-hole"><ellipse cy="-9" rx="24" ry="9" fill="none" stroke="#FF8FC8" strokeWidth="5" transform="rotate(-18 0 -9)" /><circle cy="-9" r="12" fill={INK} stroke="none" /><path d="M-22 -3 Q0 6 22 -15" fill="none" stroke="#FF8FC8" strokeWidth="5" /></g><rect x="-28" y="-50" width="56" height="14" rx="4" fill="#C9D3D6" /></>,
};
// About 100 wide around 0,-18.
export const Item = ({ id }) => <g {...line} strokeWidth="4.5">{ART[id]}</g>;
export const ItemPic = ({ id, className = '' }) => <svg className={`cu-item ${className}`} viewBox="-54 -62 108 86" role="img" aria-label={itemOf(id)?.name}><Item id={id} /></svg>;

// What an X-ray shows: a shape, never the thing itself.
const SHAPES = {
  flat: <path d="M-44 -14 Q-30 -26 0 -22 Q34 -28 44 -12 Q36 2 4 -2 Q-34 4 -44 -14 Z" />,
  lumpy: <path d="M-36 8 Q-48 -10 -28 -20 Q-22 -42 0 -32 Q18 -46 28 -22 Q50 -14 36 8 Q16 16 0 8 Q-20 18 -36 8 Z" />,
  blocky: <path d="M-32 -40 H30 V-14 H38 V12 H-38 V-10 H-32 Z" />,
  glow: <><circle cy="-14" r="42" opacity=".35" /><circle cy="-14" r="29" opacity=".6" /><circle cy="-14" r="15" /></>,
};
export const ShapePic = ({ shape }) => <svg className="cu-shape" viewBox="-60 -66 120 92" role="img" aria-label={`X-ray: ${shape}`}><g>{SHAPES[shape]}</g></svg>;

// ---------- crates ----------
// Bottom middle at 0,0. The name and the weight are what the whole room has to read.
export const CRATE = { w: 236, h: 178 };
export function Crate({ color, name, kg = null, open = false, item = null, sealed = true }) {
  const { w, h } = CRATE;
  return (
    <g {...line} strokeWidth="7">
      {open && <path d={`M${-w / 2 + 8} ${-h} L${-w / 2 + 26} ${-h - 24} H${w / 2 - 26} L${w / 2 - 8} ${-h} Z`} fill="#3A2412" />}
      {item && <g className="cu-popped"><g transform={`translate(0 ${-h - 34}) scale(1.75)`}><Item id={item} /></g></g>}
      <rect x={-w / 2} y={-h} width={w} height={h} rx="10" fill="#B97A42" />
      <path d={`M${-w / 2 + 8} ${-h * 0.36} H${w / 2 - 8} M${-w / 2 + 8} ${-h * 0.68} H${w / 2 - 8}`} stroke="#8A5529" strokeWidth="5" />
      <path d={`M${-w / 2 + 14} ${-h + 4} V-4 M${w / 2 - 14} ${-h + 4} V-4`} stroke="#8A5529" strokeWidth="14" />
      {sealed && !open && <><rect x={-w / 2 - 7} y={-h - 16} width={w + 14} height="30" rx="8" fill="#D79455" /><path d={`M-24 ${-h - 16} V${-h + 26} H24 V${-h - 16} Z`} fill="#FFC61A" strokeWidth="5" /></>}
      <rect x={-w / 2 + 12} y={-h * 0.72} width={w - 24} height="58" rx="8" fill={color} strokeWidth="6" />
      <text className="cu-text" y={-h * 0.72 + 43} textAnchor="middle" fontSize={fit(name, 42, w - 44)}>{name}</text>
      {kg !== null && <><rect x="-62" y="-60" width="124" height="46" rx="8" fill={CREAM} strokeWidth="5" /><text className="cu-text" y="-26" textAnchor="middle" fontSize="35">{kg} kg</text></>}
    </g>
  );
}

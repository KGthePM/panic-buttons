// The outlaws, the sheriff, the space cow, the jars and the town, all our own.
const INK = '#161310';
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' };
export const SHOULDER = { x: 10, y: -50 }; // where the gun arm turns, for a figure facing right
export const REACH = 58; // from there to the end of the gun

// Feet at 0,0, about 135 tall with the hat, facing right. pose: still (hand near
// the holster), up (gun drawn, nobody knows for whom), aim, zapped, slow, jar
// (banging on the glass), ride (sitting, one leg down the near side, gun in the
// air), face (for buttons: no legs, no arm).
// aim: degrees, 0 is straight ahead, 90 is down.
export function Outlaw({ color, pose = 'still', aim = 0 }) {
  const gun = ['up', 'aim', 'ride'].includes(pose);
  const arm = { up: -38, ride: -16, aim, zapped: -120, slow: 50, jar: -30 }[pose] ?? 74;
  const limb = (d) => <><path d={d} stroke={INK} strokeWidth="13" fill="none" /></>;
  return (
    <g className={`hm-fig ${pose}`} {...line}>
      {pose === 'ride' && limb('M2 -30 Q20 -14 10 26 H23')}
      {!['face', 'ride'].includes(pose) && <>{limb('M-8 -34 L-10 0 H0')}{limb('M11 -34 L13 0 H23')}</>}
      <g className="hm-body">
        <path d="M-13 -100 Q-24 -122 -21 -134 M19 -100 Q32 -120 30 -132" fill="none" />
        <circle cx="-21" cy="-136" r="6" fill={color} /><circle cx="30" cy="-134" r="6" fill={color} />
        <path d="M-25 -28 Q-31 -98 3 -99 Q36 -97 31 -28 Q3 -15 -25 -28 Z" fill={color} />
        {pose !== 'face' && <><path d="M-27 -40 Q3 -26 32 -40" fill="none" strokeWidth="8" /><rect x="-1" y="-42" width="15" height="14" rx="3" fill="#FFC61A" strokeWidth="4" /></>}
        {pose === 'zapped' ? (
          <g fill="none" strokeWidth="4.5"><path d="M0 -76 l12 12 m0 -12 l-12 12 M18 -76 l11 12 m0 -12 l-11 12" /><ellipse cx="15" cy="-51" rx="6" ry="6" fill={INK} /></g>
        ) : (
          <g stroke="none">
            <circle cx="7" cy="-70" r="9" fill="#FFFDF5" /><circle cx="24" cy="-70" r="8" fill="#FFFDF5" />
            <circle cx="11" cy="-69" r="4.4" fill={INK} /><circle cx="27" cy="-69" r="4.2" fill={INK} />
            <path d={pose === 'slow' ? 'M9 -50 Q16 -56 24 -50' : 'M8 -53 H24'} stroke={INK} strokeWidth="4" fill="none" />
          </g>
        )}
        <g className="hm-hat">
          <path d="M-20 -94 Q-20 -122 -8 -121 Q3 -112 14 -121 Q27 -122 27 -94 Z" fill="#6B4A3A" /><path d="M-20 -99 H27" strokeWidth="8" />
          <path d="M-42 -96 Q-26 -84 3 -86 Q34 -84 50 -96 Q38 -100 27 -94 Q3 -89 -20 -94 Q-30 -100 -42 -96 Z" fill="#6B4A3A" />
        </g>
      </g>
      <g className="hm-arm" transform={`translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${arm})`}>
        <path d="M0 0 H26" stroke={INK} strokeWidth="17" /><path d="M0 0 H26" stroke={color} strokeWidth="7" />
        {gun && <g strokeWidth="4.5"><path d="M24 5 L20 19 H31 L35 5 Z" fill="#E9E3EE" /><rect x="20" y="-8" width="30" height="14" rx="6" fill="#E9E3EE" /><path d="M36 -12 V10 M43 -11 V9" /><circle cx={REACH - 4} cy="-1" r="5" fill="#6CF5B0" /></g>}
      </g>
    </g>
  );
}
export const Bubble = () => <g className="hm-bubble"><ellipse cx="3" cy="-68" rx="74" ry="86" fill="#BFF1FF" fillOpacity="0.38" stroke="#FFFDF5" strokeWidth="9" /><path d="M-46 -92 A56 62 0 0 1 -14 -132" stroke="#FFFDF5" strokeWidth="9" strokeLinecap="round" fill="none" /></g>;

// For buttons.
export const Face = ({ color }) => (
  <svg viewBox="-54 -146 116 132" aria-hidden="true"><Outlaw color={color} pose="face" /></svg>
);

// A bell on legs with a tin star and a big moustache. Feet at 0,0, 170 tall.
export function Sheriff({ mood = 'still', broom = false }) {
  return (
    <g className={`hm-sheriff ${mood}`} {...line} strokeWidth="7">
      <path d="M-26 -24 V-2 H-42 M26 -24 V-2 H42" fill="none" strokeWidth="13" />
      <g className="hm-ringer">
        <circle cx="0" cy="-22" r="13" fill="#6B4A3A" />
        <path d="M-68 -30 Q-52 -48 -50 -88 Q-46 -138 0 -138 Q46 -138 50 -88 Q52 -48 68 -30 Q0 -14 -68 -30 Z" fill="#D9973B" />
        <path d="M-62 -38 Q0 -24 62 -38" fill="none" strokeWidth="5" /><path d="M-36 -98 Q-32 -122 -16 -127" stroke="#FFE3A6" strokeWidth="8" fill="none" />
        <circle cx="-17" cy="-94" r="13" fill="#FFFDF5" strokeWidth="5" /><circle cx="17" cy="-94" r="13" fill="#FFFDF5" strokeWidth="5" />
        <circle cx="-15" cy="-92" r="5" fill={INK} stroke="none" /><circle cx="15" cy="-92" r="5" fill={INK} stroke="none" />
        <path d="M-32 -112 L-8 -106 M32 -112 L8 -106" strokeWidth="6" />
        <path className="hm-tash" d="M0 -76 Q-14 -86 -30 -76 Q-46 -64 -58 -74 Q-52 -48 -28 -52 Q-8 -54 0 -66 Q8 -54 28 -52 Q52 -48 58 -74 Q46 -64 30 -76 Q14 -86 0 -76 Z" fill="#F4EBDD" strokeWidth="5" />
        <path className="hm-star" d="M34 -52 l5 9 10 1 -7 7 2 10 -10 -5 -10 5 2 -10 -7 -7 10 -1 Z" fill="#E9E3EE" strokeWidth="4" />
        <path d="M-30 -136 Q-28 -168 -12 -166 Q0 -160 12 -166 Q28 -168 30 -136 Z M-58 -138 Q0 -124 58 -138 Q40 -130 0 -128 Q-40 -130 -58 -138 Z" fill="#3B2A45" />
      </g>
      {broom && <g className="hm-broom"><path d="M66 -96 L84 -16" stroke="#6B4A3A" strokeWidth="8" /><path d="M72 -20 L98 -24 L108 2 H70 Z" fill="#EBC46B" /></g>}
    </g>
  );
}
export const STAR = { x: 34, y: -42 }; // where the sheriff's zap comes from

// The prize: feet at 0,0, 190 wide and 150 tall, facing right, in a bubble helmet.
// children: whatever is on its back, over the body but behind the head.
export function Cow({ children }) {
  return (
    <g className="hm-cow" {...line}>
      <path d="M-52 -40 V-2 M-26 -36 V-2 M26 -36 V-2 M50 -40 V-2" stroke={INK} strokeWidth="19" /><path d="M-52 -40 V-8 M-26 -36 V-8 M26 -36 V-8 M50 -40 V-8" stroke="#FFFDF5" strokeWidth="8" />
      <path className="hm-tail" d="M-70 -84 Q-98 -78 -94 -46" fill="none" /><circle cx="-94" cy="-42" r="7" fill="#7B4C8C" />
      <path d="M-74 -62 Q-78 -100 -40 -102 H36 Q68 -100 66 -64 Q64 -28 30 -30 H-40 Q-72 -28 -74 -62 Z" fill="#FFFDF5" />
      <path d="M-44 -101 Q-52 -74 -28 -70 Q-6 -72 -10 -101 Z M8 -31 Q4 -56 26 -56 Q46 -52 38 -31 Z M-73 -58 Q-56 -58 -54 -44 Q-56 -34 -64 -36 Q-74 -44 -73 -58 Z" fill="#7B4C8C" strokeWidth="4" />
      <path d="M-20 -30 Q-18 -16 -8 -16 Q2 -16 4 -30 Z" fill="#FF9FB6" strokeWidth="4" />
      {children}
      <path d="M64 -128 L58 -146 M92 -128 L98 -146" /><circle cx="57" cy="-149" r="6" fill="#6CF5B0" strokeWidth="4" /><circle cx="99" cy="-149" r="6" fill="#6CF5B0" strokeWidth="4" />
      <path d="M56 -118 Q56 -132 78 -132 Q100 -132 100 -118 L104 -92 Q102 -76 80 -76 Q56 -76 54 -92 Z" fill="#FFFDF5" />
      <path d="M56 -96 Q80 -106 104 -96 Q106 -76 80 -76 Q54 -76 56 -96 Z" fill="#FF9FB6" strokeWidth="4" />
      <g fill={INK} stroke="none"><circle cx="70" cy="-113" r="5" /><circle cx="90" cy="-113" r="5" /><circle cx="73" cy="-88" r="3" /><circle cx="88" cy="-88" r="3" /></g>
      <circle cx="79" cy="-104" r="43" fill="#BFF1FF" fillOpacity="0.28" stroke="#FFFDF5" strokeWidth="5" />
    </g>
  );
}

// The space cow with one or two outlaws (their colors) in the saddle, the first
// one in front. About 210 tall.
export function Riders({ colors }) {
  const two = colors.length > 1;
  const seats = two ? [-4, -48] : [-20];
  return (
    <Cow>
      {colors.length > 0 && <path d={two ? 'M-76 -100 Q-28 -112 26 -100 L22 -65 H-70 Z' : 'M-56 -100 Q-18 -112 20 -100 L16 -65 H-50 Z'} fill="#B4623A" />}
      {colors.slice(0, 2).map((color, i) => <g key={i} transform={`translate(${seats[i]} ${two ? -84 : -80}) scale(${two ? 0.8 : 0.9})`}><Outlaw color={color} pose="ride" /></g>).reverse()}
    </Cow>
  );
}

// 104 wide, 140 tall, its foot at 0,0. color: whoever is inside.
export const Jar = ({ color }) => (
  <g className="hm-jar" {...line}>
    <g transform="translate(-2 -6) scale(.76)"><Outlaw color={color} pose="jar" /></g>
    <path d="M-34 -122 Q-52 -114 -52 -94 V-14 Q-52 0 -38 0 H38 Q52 0 52 -14 V-94 Q52 -114 34 -122 Z" fill="#BFF1FF" fillOpacity="0.3" />
    <path d="M-38 -92 V-32" stroke="#FFFDF5" strokeWidth="7" /><rect x="-38" y="-142" width="76" height="21" rx="7" fill="#8F6BA0" />
  </g>
);

// ---------- what isn't the bell ----------
export const Tumbleweed = () => <g className="hm-weed" fill="none" stroke="#7A5533" strokeWidth="8" strokeLinecap="round"><circle r="50" /><path d="M-44 -14 Q0 -60 38 22 Q0 58 -38 18 Q-14 -50 32 -28 M-46 6 Q8 30 44 -14 M-8 -48 Q-34 10 14 46" /></g>;
// A moon critter with a horn for a nose. Feet at 0,0.
export const Critter = () => (
  <g {...line}>
    <path d="M-16 -14 V0 H-4 M12 -14 V0 H24" fill="none" />
    <path d="M-44 -44 Q-40 -96 4 -92 Q40 -88 36 -44 Q30 -10 -6 -12 Q-42 -12 -44 -44 Z" fill="#9FE3D4" />
    <circle cx="6" cy="-68" r="10" fill="#FFFDF5" strokeWidth="4" /><circle cx="9" cy="-67" r="4" fill={INK} stroke="none" />
    <path d="M28 -56 L58 -64 L86 -88 V-20 L58 -42 L28 -44 Z" fill="#EBC46B" />
    <path className="hm-toot" d="M102 -84 L124 -98 M106 -54 H134 M102 -24 L124 -10" />
  </g>
);

// ---------- places ----------
// Main street, 1920 wide. The ground starts at y.
const House = ({ x, w, h, top = 'flat', sign }) => (
  <g transform={`translate(${x} 0)`}>
    <path className="hm-house" d={top === 'step' ? `M0 0 V${-h} H${w * 0.2} V${-h - 34} H${w * 0.8} V${-h} H${w} V0 Z` : top === 'peak' ? `M0 0 V${-h} L${w / 2} ${-h - 48} L${w} ${-h} V0 Z` : `M0 0 V${-h} H${w} V0 Z`} />
    <path className="hm-awning" d={`M-10 -62 H${w + 10} V-76 H-10 Z`} />
    <path className="hm-window" d={`M${w * 0.14} -12 V-46 H${w * 0.32} V-12 Z M${w * 0.68} -12 V-46 H${w * 0.86} V-12 Z`} />
    <path className="hm-door" d={`M${w * 0.41} 0 V-50 H${w * 0.59} V0 Z`} />
    {sign && <text className="hm-sign" x={w / 2} y={-h + 34}>{sign}</text>}
  </g>
);
export const Town = ({ y }) => (
  <g transform={`translate(0 ${y})`}>
    <path className="hm-mesa" d="M-10 0 V-96 L90 -120 H260 L300 -60 L560 -44 L640 -110 H800 L850 -30 L1100 -36 L1160 -92 H1330 L1390 -48 L1620 -56 L1680 -130 H1850 L1930 -100 V0 Z" />
    <House x={36} w={210} h={112} top="step" sign="Saloon" /><House x={270} w={170} h={92} top="peak" /><House x={464} w={220} h={104} sign="Jars" />
    <House x={1236} w={220} h={104} top="step" sign="Bank" /><House x={1480} w={170} h={90} /><House x={1674} w={210} h={114} top="peak" sign="Feed" />
  </g>
);
// The desert moon from space, radius 200 around 0,0.
export const Moon = () => (
  <g {...line} strokeWidth="9">
    <circle r="200" fill="#EBD7AC" />
    <path d="M-150 -132 A200 200 0 0 0 40 196 Q-130 90 -150 -132 Z" fill="#CFA873" stroke="none" />
    {[[-70, -90, 34], [90, -60, 24], [-30, 70, 28], [110, 70, 40], [30, -140, 16]].map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.7} fill="#CFA873" strokeWidth="5" />)}
    <path d="M-14 -2 V-18 H-4 V-28 H8 V-12 H20 V-2 Z" fill="#5E3A6B" strokeWidth="4" />
    <circle r="200" fill="none" />
  </g>
);
const STARS = [[90, 120, 5], [260, 420, 4], [380, 90, 6], [520, 700, 5], [180, 820, 6], [690, 240, 4], [820, 60, 5], [1010, 880, 5], [1190, 130, 6], [1330, 760, 4], [1480, 300, 5], [1610, 90, 4], [1720, 620, 6], [1840, 200, 5], [1780, 880, 4], [60, 600, 4]];
export const Stars = () => <g fill="#FFFDF5">{STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>;

// The sewer folk, all our own. Each is drawn in a 200x200 box around 0,0, feet
// at the bottom, and has its own outline: a gumdrop, a star with the same hair, a stop sign, a
// King. Kinds must read upside down and without color.
const INK = '#161310';
const SKINS = [
  { skin: '#8EE04A', dark: '#58A822', bristle: '#FF7FB0' },
  { skin: '#FF8FB8', dark: '#D4527F', bristle: '#5BD6D0' },
  { skin: '#5BD6D0', dark: '#239B96', bristle: '#FFD75E' },
];
const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: 'round', strokeLinecap: 'round' };

// A drain gremlin with a toilet brush for hair.
function Dweller({ look = 0 }) {
  const { skin, dark, bristle } = SKINS[look % SKINS.length];
  return (
    <g {...line}>
      <path d="M-13 -58 L-26 -94 M-4 -60 L-9 -99 M5 -60 L9 -99 M14 -58 L27 -93" stroke={INK} strokeWidth="15" />
      <path d="M-13 -58 L-26 -94 M-4 -60 L-9 -99 M5 -60 L9 -99 M14 -58 L27 -93" stroke={bristle} strokeWidth="6" />
      <path d="M-58 -24 C-104 -62 -108 8 -70 18 Z M58 -24 C104 -62 108 8 70 18 Z" fill={dark} />
      <path d="M-74 94 C-96 28 -80 -64 0 -66 C80 -64 96 28 74 94 Z" fill={skin} />
      <path d="M-50 90 C-58 62 -36 52 0 52 C36 52 58 62 50 90" fill={dark} stroke="none" opacity="0.45" />
      <circle cx="-26" cy="-16" r="30" fill="#fff" />
      <circle cx="33" cy="-10" r="21" fill="#fff" />
      <circle cx="-20" cy="-10" r="12" fill={INK} stroke="none" />
      <circle cx="35" cy="-6" r="9" fill={INK} stroke="none" />
      <path d="M-44 28 Q0 46 50 24 Q44 66 2 66 Q-36 64 -44 28 Z" fill={INK} />
      <path d="M-26 62 L-22 40 L-6 44 L-6 66 Z M14 66 L16 44 L32 40 L32 58 Z" fill="#FFFDF5" strokeWidth="4" />
      <path d="M-88 94 a17 15 0 0 1 34 0 Z M54 94 a17 15 0 0 1 34 0 Z" fill={skin} />
    </g>
  );
}

const STAR = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 ? 70 : i === 0 ? 76 : 98; // short on top, where the hair is
  return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
}).join(' L');
const spark = (x, y, r) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;
function Golden() {
  return (
    <g {...line}>
      <path d="M-14 -70 L-24 -102 M-5 -72 L-8 -108 M5 -72 L8 -108 M14 -70 L24 -102" stroke={INK} strokeWidth="14" />
      <path d="M-14 -70 L-24 -102 M-5 -72 L-8 -108 M5 -72 L8 -108 M14 -70 L24 -102" stroke="#fff" strokeWidth="6" />
      <path d={`M${STAR} Z`} fill="#FFC61A" />
      <circle r="58" fill="#FFE277" stroke="none" />
      <path d="M-48 -26 H48 L42 6 Q24 16 8 0 L0 -8 L-8 0 Q-24 16 -42 6 Z" fill={INK} />
      <path d="M-34 -18 L-22 0 M18 -18 L30 0" stroke="#fff" strokeWidth="6" />
      <path d="M-36 22 Q0 34 36 20 Q34 54 2 54 Q-30 52 -36 22 Z" fill={INK} />
      <path d="M-20 49 L-17 31 L-4 33 V52 Z M12 52 L13 33 L26 30 V46 Z" fill="#fff" strokeWidth="4" />
      <path d={`${spark(-80, -76, 22)} ${spark(84, -68, 17)} ${spark(80, 78, 20)}`} fill="#fff" strokeWidth="4" />
    </g>
  );
}

// Boxy, on a stop sign, one palm up.
function Cop() {
  return (
    <g {...line}>
      <path d="M-42 -100 H42 L100 -42 V42 L42 100 H-42 L-100 42 V-42 Z" fill="#fff" />
      <path d="M-36 -86 H36 L86 -36 V36 L36 86 H-36 L-86 36 V-36 Z" fill="#2B59D9" strokeWidth="4" />
      <path d="M-50 94 V46 Q-50 34 -38 34 H38 Q50 34 50 46 V94 Z" fill="#17307F" />
      <path d="M-42 -22 H42 V30 Q42 48 24 48 H-24 Q-42 48 -42 30 Z" fill="#C9B79C" />
      <path d="M-56 -36 Q-62 -78 0 -78 Q62 -78 56 -36 Z" fill="#17307F" />
      <path d="M-62 -36 H62 L54 -20 H-54 Z" fill={INK} />
      <path d={spark(0, -57, 15)} fill="#FFC61A" strokeWidth="4" />
      <path d="M-34 -10 L-10 -2 M34 -10 L10 -2" strokeWidth="8" />
      <circle cx="-19" cy="8" r="6" fill={INK} stroke="none" />
      <circle cx="19" cy="8" r="6" fill={INK} stroke="none" />
      <path d="M-6 26 H14 V38 H-6 Z M14 26 a11 11 0 1 1 0 18 Z" fill="#FFC61A" strokeWidth="5" />
      {/* an open palm, five fingers up */}
      <path d="M48 98 V66 L36 52 a6 6 0 0 1 9 -8 L56 54 V24 a6 6 0 0 1 12 0 V18 a6 6 0 0 1 12 0 V22 a6 6 0 0 1 12 0 V34 a6 6 0 0 1 12 0 V78 Q104 98 86 98 Z" fill="#E9D9BE" strokeWidth="5" />
      <path d="M68 24 V52 M80 22 V52 M92 34 V54" strokeWidth="4" />
    </g>
  );
}

// Seen from above, like the lid: a long snout with teeth all round.
function Gator() {
  const teeth = [-58, -34, -10, 14].flatMap((y) => [`M-50 ${y} L-74 ${y + 10} L-50 ${y + 20} Z`, `M50 ${y} L74 ${y + 10} L50 ${y + 20} Z`]).join(' ');
  return (
    <g {...line}>
      <path d={teeth} fill="#FFFDF5" strokeWidth="5" />
      <path d="M-30 -96 Q0 -108 30 -96 Q56 -84 54 -40 L58 34 Q98 44 92 96 H-92 Q-98 44 -58 34 L-54 -40 Q-56 -84 -30 -96 Z" fill="#1F9E5A" />
      <path d="M-26 -30 h52 M-28 -4 h56" stroke="#136B3B" strokeWidth="8" />
      <circle cx="-17" cy="-80" r="7" fill={INK} stroke="none" /><circle cx="17" cy="-80" r="7" fill={INK} stroke="none" />
      <circle cx="-46" cy="40" r="25" fill="#FFC61A" /><circle cx="46" cy="40" r="25" fill="#FFC61A" />
      <path d="M-46 24 v32 M46 24 v32" strokeWidth="11" />
      <path d="M-74 14 L-24 30 M74 14 L24 30" strokeWidth="11" />
      <path d="M-24 92 l12 -20 l12 20 l12 -20 l12 20" fill="#136B3B" strokeWidth="5" />
    </g>
  );
}

// A fake out is a dweller too: in the pipes nothing gives it away.
const KINDS = { dweller: Dweller, golden: Golden, cop: Cop, gator: Gator };
export function Folk({ kind, look }) {
  const Who = KINDS[kind] ?? Dweller;
  return <Who look={look} />;
}

// Manhole lid for a hat, taps for a crown, a plunger for a sceptre.
export function King({ beaten = false }) {
  return (
    <g {...line}>
      <path d="M104 96 V-26" stroke={INK} strokeWidth="17" />
      <path d="M104 96 V-26" stroke="#B98046" strokeWidth="8" />
      <path d="M78 -24 Q80 -62 104 -62 Q128 -62 130 -24 Z" fill="#E3201B" />
      <path d="M-108 100 C-124 10 -92 -44 0 -44 C92 -44 124 10 108 100 Z" fill="#7B4FC9" />
      <path d="M-108 100 C-112 62 -84 46 0 72 C84 46 112 62 108 100 Z" fill="#FFFDF5" />
      <path d="M-70 82 v8 M-34 80 v8 M0 86 v8 M34 80 v8 M70 82 v8" strokeWidth="8" />
      <path d="M-70 66 C-84 -8 -66 -56 0 -56 C66 -56 84 -8 70 66 Q0 84 -70 66 Z" fill="#8EE04A" />
      {beaten ? (
        <path d="M-44 -28 l28 28 m0 -28 l-28 28 M16 -28 l28 28 m0 -28 l-28 28" strokeWidth="10" />
      ) : (
        <>
          <circle cx="-30" cy="-12" r="21" fill="#fff" /><circle cx="30" cy="-12" r="21" fill="#fff" />
          <circle cx="-25" cy="-7" r="9" fill={INK} stroke="none" /><circle cx="25" cy="-7" r="9" fill={INK} stroke="none" />
          <path d="M-56 -40 L-12 -28 M56 -40 L12 -28" strokeWidth="10" />
        </>
      )}
      <path d={beaten ? 'M-26 56 Q0 34 26 56 Z' : 'M-34 38 Q0 66 34 38 Z'} fill={INK} />
      <path d="M0 18 C-18 6 -52 14 -62 36 C-40 42 -14 42 0 28 C14 42 40 42 62 36 C52 14 18 6 0 18 Z" fill="#B98046" />
      <path d="M-66 -52 L-76 -98 L-40 -78 L-26 -116 L0 -84 L26 -116 L40 -78 L76 -98 L66 -52 Q0 -36 -66 -52 Z" fill="#FFC61A" />
      <path d="M-40 -116 h28 M12 -116 h28 M-88 -98 h24 M64 -98 h24" strokeWidth="9" />
    </g>
  );
}

// Tank's head, with a flat top. His neck is at 0,-70.
export const TankHead = ({ ouch = false }) => (
  <>
    <path d="M-42 -146 Q-44 -178 0 -178 Q44 -178 42 -146 V-108 Q40 -70 0 -70 Q-40 -70 -42 -108 Z" fill="#C98A5E" />
    <path d="M-45 -144 L-43 -186 H43 L45 -144 Q0 -162 -45 -144 Z" fill="#3A2A20" />
    <path d="M-42 -112 Q-22 -100 0 -106 Q22 -100 42 -112 Q46 -66 0 -64 Q-46 -66 -42 -112 Z" fill="#3A2A20" />
    {ouch ? <path d="M-28 -138 l16 9 l-16 9 M28 -138 l-16 9 l16 9" strokeWidth="6" fill="none" /> : (
      <>
        <circle cx="-17" cy="-128" r="11" fill="#fff" strokeWidth="5" /><circle cx="17" cy="-128" r="11" fill="#fff" strokeWidth="5" />
        <circle cx="-15" cy="-126" r="5" fill={INK} stroke="none" /><circle cx="19" cy="-126" r="5" fill={INK} stroke="none" />
        <path d="M-29 -146 L-10 -150 M29 -146 L10 -150" strokeWidth="6" />
      </>
    )}
    <path className="sw-tank-mouth" d={ouch ? 'M-10 -86 a10 8 0 1 1 20 0 a10 8 0 1 1 -20 0 Z' : 'M-15 -92 Q0 -78 15 -92 Z'} fill="#FFFDF5" strokeWidth="5" />
  </>
);

// The radio's Tank, stuck in a manhole up to his belt: he ate the soup. 0,0 is the
// middle of the hole. out: he got loose, and took the manhole with him.
export function Tank({ ouch = false, out = false }) {
  return (
    <g {...line}>
      {out && <path d="M-46 0 V62 H-6 V34 H6 V62 H46 V0 Z" fill="#3E5AA8" />}
      <ellipse rx="132" ry="31" fill="#8E97B5" />
      <ellipse rx="100" ry="19" fill={INK} />
      {/* shoulders and shirt */}
      <path d="M-72 8 C-82 -44 -70 -78 -34 -82 H34 C70 -78 82 -44 72 8 Q0 26 -72 8 Z" fill="#C98A5E" />
      <path d="M-50 12 V-40 Q-46 -70 -30 -82 Q0 -52 30 -82 Q46 -70 50 -40 V12 Q0 22 -50 12 Z" fill="#FF6A4D" />
      <TankHead ouch={ouch} />
      {/* arms on the rim, and the soup bowl, empty */}
      <path d="M-70 -46 C-112 -40 -118 -2 -88 10 L-52 14 L-54 -6 L-80 -10 C-84 -22 -76 -26 -62 -26 Z" fill="#C98A5E" />
      <path d="M70 -46 C112 -40 118 -2 88 10 L52 14 L54 -6 L80 -10 C84 -22 76 -26 62 -26 Z" fill="#C98A5E" />
      <path d="M-132 0 A132 31 0 0 0 132 0 L100 0 A100 19 0 0 1 -100 0 Z" fill="#C3C9DC" />
      {!out && <path d="M-34 -8 H34 Q30 24 0 24 Q-30 24 -34 -8 Z M20 -10 L46 -38" fill="#FFFDF5" />}
    </g>
  );
}

// A fake out: the lid lifts, and that's all you get.
export function Peek({ color }) {
  return (
    <g>
      <circle r="100" fill={INK} />
      <g transform="translate(0 74)">
        <circle cx="-24" r="19" fill="#fff" /><circle cx="24" r="19" fill="#fff" />
        <circle cx="-20" cy="4" r="8" fill={INK} /><circle cx="28" cy="4" r="8" fill={INK} />
      </g>
      <g transform="translate(0 -48)"><LidTop color={color} /></g>
    </g>
  );
}

// Behind a hot lid.
export const Flames = () => (
  <g className="sw-flames" stroke={INK} strokeWidth="7" strokeLinejoin="round">
    <path d="M-104 20 C-130 -40 -96 -60 -98 -108 C-70 -92 -64 -70 -62 -54 C-54 -90 -40 -110 -14 -146 C0 -116 10 -104 18 -76 C30 -92 38 -104 40 -126 C66 -104 70 -78 70 -58 C82 -70 88 -82 90 -100 C116 -62 124 -30 104 20 Z" fill="#FF5A1F" />
    <path d="M-70 20 C-86 -18 -64 -34 -60 -58 C-46 -44 -42 -32 -40 -22 C-32 -50 -18 -64 -4 -88 C10 -62 16 -50 20 -28 C30 -38 38 -48 42 -62 C62 -36 78 -10 70 20 Z" fill="#FFC61A" stroke="none" />
  </g>
);

// The hand that does the slapping, in a player's color. Fingers point down.
export function Hand({ color }) {
  return (
    <g {...line} fill={color}>
      <path d="M-46 -96 H46 V-6 H-46 Z" />
      <path d="M-50 -20 h23 V64 a11 11 0 0 1 -23 0 Z M-25 -14 h23 V84 a11 11 0 0 1 -23 0 Z M1 -14 h23 V80 a11 11 0 0 1 -23 0 Z M27 -20 h23 V58 a11 11 0 0 1 -23 0 Z" />
      <path d="M46 -64 Q92 -50 82 -2 a11 11 0 0 1 -22 -4 Q64 -22 44 -28 Z" />
      <path d="M-42 -40 H42 V-6 H-42 Z" stroke="none" />
    </g>
  );
}

// A manhole lid from above, in the player's color.
export function LidTop({ color, children }) {
  return (
    <g>
      <circle r="98" fill={INK} />
      <circle r="90" fill={color} />
      <circle r="78" fill="none" stroke={INK} strokeWidth="5" opacity="0.55" />
      <g fill={INK} opacity="0.5">
        {[-54, -36, -18, 0, 18, 36, 54].flatMap((x) => [-62, -46, 46, 62].map((y) => (Math.hypot(x, y) < 72 ? <rect key={`${x} ${y}`} x={x - 6} y={y - 4} width="12" height="8" rx="4" /> : null)))}
      </g>
      <path d="M-86 -9 v18 M86 -9 v18" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      {children}
    </g>
  );
}

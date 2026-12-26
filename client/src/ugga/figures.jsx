// Ugga Ugga's drawings, all our own: the tribe, the T. rex, what's in the way, and the
// moon they live on. Fur, bone and rock first, space second: everything they own is made
// of rock, wood and string, and it works in space. Nobody explains why.
const INK = '#161310';
const BONE = '#F6EBD2';
const FUR = '#9A5B32';
const SKIN = '#D89A66';
const HAIR = '#3B2418';
const WOOD = '#A56A3A';
const GLASS = '#CFF4F2';
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' };
const thin = { ...line, strokeWidth: 4 };

// A bone lying flat, 60 long, its middle at 0,0.
const BoneShape = ({ fill = BONE, w = 5 }) => <path d="M-19 -5 A9 9 0 1 0 -30 0 A9 9 0 1 0 -19 5 H19 A9 9 0 1 0 30 0 A9 9 0 1 0 19 -5 Z" fill={fill} stroke={INK} strokeWidth={w} strokeLinejoin="round" />;

// ---------- the tribe ----------
// Hair, beards and bones, one look per player color, so two people are never told apart
// by color alone. behind goes behind the face, front over it. The face is at 4,-112.
const H = { fill: HAIR, ...thin };
const LOOKS = [
  // a mop over the eyes
  { front: <path {...H} d="M-24 -104 Q-34 -140 -4 -143 Q30 -146 31 -116 L22 -124 L17 -112 L9 -125 L2 -113 L-6 -124 L-12 -108 L-18 -114 Z" /> },
  // a topknot, held together by a bone
  { front: <><path {...H} d="M-22 -110 Q-24 -138 4 -137 Q30 -137 30 -116 Q14 -128 -4 -124 Q-14 -120 -22 -110 Z" /><circle {...H} cx="2" cy="-140" r="9" /><g transform="translate(2 -139) rotate(-14) scale(.5)"><BoneShape w={7} /></g></> },
  // a beard down to the belt, nothing on top
  { front: <><path {...H} d="M-20 -108 Q-20 -72 4 -62 Q30 -72 29 -106 Q24 -93 6 -94 Q-12 -92 -20 -108 Z" /><path d="M-3 -88 Q6 -82 16 -88" fill="none" stroke={BONE} strokeWidth="5" strokeLinecap="round" /></> },
  // two braids
  { behind: <><path {...H} d="M-24 -108 Q-38 -92 -30 -74 Q-22 -70 -18 -80 L-14 -104 Z" /><path {...H} d="M26 -106 Q38 -92 33 -76 Q26 -72 22 -82 Z" /></>, front: <path {...H} d="M-23 -106 Q-26 -140 4 -140 Q33 -140 31 -108 Q24 -126 5 -132 Q-14 -126 -23 -106 Z" /> },
  // a mohawk
  { front: <path {...H} d="M-12 -132 L-16 -147 L-5 -142 L0 -150 L8 -142 L17 -148 L17 -138 L26 -136 L22 -126 Q4 -138 -12 -132 Z" /> },
  // one eyebrow, one moustache, both enormous
  { front: <><path {...H} d="M-14 -122 Q-4 -131 5 -124 Q14 -131 28 -122 Q14 -119 5 -118 Q-4 -118 -14 -122 Z" /><path {...H} d="M7 -96 Q-4 -104 -18 -92 Q-6 -86 7 -92 Q20 -86 32 -93 Q18 -104 7 -96 Z" /></> },
  // curls
  { behind: <g {...H}><circle cx="-20" cy="-104" r="11" /><circle cx="29" cy="-104" r="9" /></g>, front: <g {...H}><circle cx="-18" cy="-121" r="10" /><circle cx="-7" cy="-134" r="11" /><circle cx="9" cy="-137" r="11" /><circle cx="24" cy="-127" r="10" /></g> },
  // long and straight, with a leaf in it
  { behind: <path {...H} d="M-26 -110 Q-30 -82 -26 -74 H-8 V-112 Z M18 -112 V-76 H33 Q36 -92 31 -112 Z" />, front: <><path {...H} d="M-25 -98 Q-30 -142 4 -141 Q36 -141 32 -98 Q26 -122 3 -131 Q-17 -122 -25 -98 Z" /><path d="M-18 -132 Q-26 -148 -10 -147 Q-2 -138 -18 -132 Z" fill="#7BC74D" {...thin} /></> },
  // a pudding-bowl cut and a beard to match
  { front: <><path {...H} d="M-25 -112 Q-26 -143 4 -143 Q33 -143 32 -112 Q4 -122 -25 -112 Z" /><path {...H} d="M-18 -100 Q-14 -76 6 -76 Q26 -78 28 -100 Q18 -90 6 -91 Q-8 -90 -18 -100 Z" /><path d="M-1 -85 H13" stroke={BONE} strokeWidth="5" /></> },
  // puffs on both sides
  { behind: <g {...H}><circle cx="-24" cy="-126" r="13" /><circle cx="31" cy="-126" r="13" /></g>, front: <path {...H} d="M-20 -112 Q-22 -138 4 -138 Q30 -138 29 -113 Q18 -128 5 -128 Q-9 -128 -20 -112 Z" /> },
];
// Beards cover the mouth, so they bring their own.
const BEARDED = [2, 5, 8];

// Feet at 0,0, about 165 tall, facing right. look: the player's number (0 to 9).
// how is the class that moves them (ugga.css): run, idle, push, cheer, eaten, duck.
// has: what's in their hand, 'torch' or 'club'.
export function Caveman({ color, look = 0, how = 'idle', has = null, dizzy = false }) {
  const { behind, front } = LOOKS[look % LOOKS.length];
  const leg = <><path d="M0 0 V28" stroke={INK} strokeWidth="25" /><path d="M0 0 V28" stroke={color} strokeWidth="14" /><path d="M-10 32 Q-11 46 -5 46 H21 Q27 38 17 34 L9 29 Z" fill={SKIN} strokeWidth="5" /><path d="M12 38 V44 M18 39 V44" strokeWidth="2.5" /></>;
  const arm = <><path d="M0 0 L4 25" stroke={INK} strokeWidth="22" /><path d="M0 0 L4 25" stroke={color} strokeWidth="12" /><circle cx="5" cy="31" r="8" fill={SKIN} strokeWidth="5" /></>;
  return (
    <g className={`ug-man ${how}`} {...line}>
      {how !== 'eaten' && <><g transform="translate(-11 -46)"><g className="ug-leg b">{leg}</g></g><g transform="translate(12 -46)"><g className="ug-leg f">{leg}</g></g></>}
      <g className="ug-body">
        {/* air, from a hollow log, tied on with string */}
        <rect x="-45" y="-86" width="25" height="46" rx="8" fill={WOOD} /><ellipse cx="-32.5" cy="-85" rx="12.5" ry="6" fill="#E7B97F" strokeWidth="5" /><path d="M-45 -62 H-20" strokeWidth="4" stroke={BONE} />
        <g transform="translate(20 -76)"><g className="ug-arm b">{arm}</g></g>
        <path d="M-25 -78 Q-1 -92 26 -78 Q34 -52 27 -32 H-26 Q-34 -54 -25 -78 Z" fill={color} />
        {/* the fur, over one shoulder */}
        <path d="M-28 -66 L30 -48 L31 -34 L22 -24 L14 -35 L4 -23 L-6 -35 L-16 -23 L-24 -34 L-33 -28 Q-33 -52 -28 -66 Z" fill={FUR} />
        <path d="M-28 -66 L-16 -84 L0 -80 L-2 -58 Z" fill={FUR} strokeWidth="5" />
        <g fill="#5F3319" stroke="none"><ellipse cx="-15" cy="-54" rx="5" ry="4" /><ellipse cx="3" cy="-46" rx="4.5" ry="3.5" /><ellipse cx="20" cy="-39" rx="4.5" ry="3.5" /><ellipse cx="-20" cy="-41" rx="4" ry="3.5" /><ellipse cx="-7" cy="-71" rx="4" ry="3" /></g>
        {/* the head, in its fishbowl */}
        <circle cx="4" cy="-112" r="40" fill={GLASS} stroke="none" opacity="0.55" />
        {behind}
        <path d="M-20 -112 Q-22 -136 4 -136 Q28 -136 29 -113 Q31 -84 6 -83 Q-19 -84 -20 -112 Z" fill={SKIN} strokeWidth="5" />
        {dizzy ? <path d="M-3 -119 l9 9 m0 -9 l-9 9 M14 -119 l9 9 m0 -9 l-9 9" strokeWidth="4" fill="none" />
          : <><g stroke="none"><circle cx="1" cy="-113" r="7.5" fill="#FFFDF5" /><circle cx="18" cy="-113" r="7.5" fill="#FFFDF5" /><circle cx="4" cy="-112" r="3.600" fill={INK} /><circle cx="21" cy="-112" r="3.600" fill={INK} /></g><path d="M-9 -122 H27" strokeWidth="6" /></>}
        <ellipse cx="13" cy="-103" rx="8" ry="6" fill="#C47F4C" strokeWidth="4" />
        {!BEARDED.includes(look % LOOKS.length) && <g className="ug-lips"><path d="M-3 -95 H20 Q17 -85 8 -85 Q-1 -86 -3 -95 Z" fill="#5E1A1A" strokeWidth="4" /><rect x="8" y="-95" width="6" height="5" fill="#FFFDF5" stroke="none" /></g>}
        {front}
        <circle cx="4" cy="-112" r="41" fill="none" strokeWidth="15" /><circle cx="4" cy="-112" r="41" fill="none" stroke={color} strokeWidth="6" /><path d="M-25 -122 Q-21 -139 -7 -144" stroke="#FFFDF5" strokeWidth="6" fill="none" />
        <path d="M-21 -78 Q4 -66 31 -78" stroke={INK} strokeWidth="15" fill="none" /><path d="M-21 -78 Q4 -66 31 -78" stroke={BONE} strokeWidth="6" fill="none" />
        <g className="ug-antenna"><path d="M4 -159 V-168" strokeWidth="5" /><g transform="translate(4 -174) rotate(-12) scale(.62)"><BoneShape w={7} /></g></g>
        <g transform="translate(-22 -76)"><g className={`ug-arm f ${has ? 'holds' : ''}`}>{has && <g transform="translate(5 31)">{has === 'torch' ? <Torch /> : <Club />}</g>}{arm}</g></g>
      </g>
    </g>
  );
}
// Held at 0,0.
const Torch = () => <g transform="rotate(-140)"><path d="M0 14 V-34" stroke={INK} strokeWidth="15" /><path d="M0 14 V-34" stroke={WOOD} strokeWidth="6" /><g className="ug-flame"><path d="M0 -92 Q6 -76 17 -66 Q24 -48 12 -37 Q0 -30 -12 -37 Q-24 -50 -13 -66 Q-8 -62 -6 -62 Q-8 -78 0 -92 Z" fill="#FF7A1F" strokeWidth="5" /><path d="M1 -64 Q10 -54 7 -44 Q0 -38 -7 -44 Q-8 -52 1 -64 Z" fill="#FFE27A" stroke="none" /></g></g>;
const Club = () => <path transform="rotate(-155)" d="M-4 12 L-12 -44 Q-10 -62 2 -62 Q14 -60 12 -44 L5 12 Z" fill={WOOD} strokeWidth="5" />;

// For the phones and the walls: one of the tribe, on its own.
export const Portrait = ({ color, look, how = 'idle', has = null, className = 'ug-portrait' }) => <svg viewBox="-78 -200 152 208" className={className} aria-hidden="true"><Caveman color={color} look={look} how={how} has={has} /></svg>;
export const Face = ({ color, look }) => <svg viewBox="-46 -184 100 122" className="ug-face" aria-hidden="true"><Caveman color={color} look={look} how="eaten" /></svg>;

// ---------- the T. rex ----------
// Its nose is at 0 and its feet are on 0, about 640 tall and 950 long, facing right. A
// space suit with tiny sleeves, and a helmet that's far too small, worn as a hat. She
// carries a handbag that isn't hers: somebody left it at her place.
// eaten: whoever is in the mouth, [{ color, look }], drawn between the jaws.
export const MOUTH = { x: -92, y: -446 }; // where people fly in and out
const REX = '#3F9B74';
const REX_DARK = '#2A6E52';
const SUIT = '#F3E4C6';
export function Rex({ how = 'run', eaten = [], face = 'grin', nigel = false, bag = true }) {
  const leg = <><path d="M-62 -40 Q-60 -110 4 -104 Q70 -96 60 -20 Q50 40 14 84 L-34 78 Q-56 20 -62 -40 Z" fill={SUIT} /><path d="M-38 62 L20 74" stroke="#E5662B" strokeWidth="13" /><path d="M-34 84 Q-46 128 -34 138 H70 Q86 118 58 108 L14 90 Z" fill={REX} /><path d="M36 138 L40 122 M54 138 L58 122 M18 138 L22 122" strokeWidth="5" /></>;
  const teeth = (x0, n, y, up) => <path d={Array.from({ length: n }, (_, i) => `M${x0 + i * 25} ${y} l12 ${up ? -23 : 25} l12 ${up ? 23 : -25} Z`).join(' ')} fill="#FFFDF5" strokeWidth="5" />;
  return (
    <g className={`ug-trex ${how} ${eaten.length ? 'full' : ''}`} {...line} strokeWidth="9">
      <g transform="translate(-448 -140)"><g className="ug-stomp b"><g opacity="0.999">{leg}</g></g></g>
      <g className="ug-hulk">
        <g className="ug-tail"><path d="M-470 -330 Q-640 -330 -760 -400 Q-860 -452 -960 -440 Q-900 -330 -760 -248 Q-620 -170 -470 -150 Z" fill={SUIT} /><path d="M-700 -368 L-662 -196 M-800 -416 L-768 -252" stroke="#E5662B" strokeWidth="15" fill="none" /><path d="M-960 -440 Q-900 -444 -858 -428 L-838 -290 Q-920 -360 -960 -440 Z" fill={REX} /></g>
        <path d="M-300 -500 Q-196 -430 -190 -330 Q-184 -206 -276 -148 Q-380 -96 -490 -140 Q-560 -200 -520 -310 Q-480 -450 -392 -530 Z" fill={SUIT} />
        <path d="M-394 -528 Q-470 -458 -506 -350" stroke="#D3BE95" strokeWidth="16" fill="none" />
        {/* a rope for a belt, a stone for a button */}
        <path d="M-528 -236 Q-370 -176 -196 -262" stroke={INK} strokeWidth="24" fill="none" /><path d="M-528 -236 Q-370 -176 -196 -262" stroke={WOOD} strokeWidth="9" strokeDasharray="17 9" strokeLinecap="butt" fill="none" />
        <path d="M-286 -258 l30 -14 24 14 -6 30 -34 8 Z" fill="#A9AFB2" strokeWidth="7" />
        <g transform="translate(-448 -330)"><path d="M-22 -18 L26 -26 L30 22 L-18 28 Z" fill="#E5662B" strokeWidth="7" /><path d="M-30 -14 l-9 3 M34 -22 l9 -3 M-26 26 l-8 5 M38 18 l8 -2" strokeWidth="5" /></g>
        {/* the collar the helmet was made for */}
        <path d="M-404 -520 Q-344 -430 -232 -450" stroke={INK} strokeWidth="42" fill="none" /><path d="M-404 -520 Q-344 -430 -232 -450" stroke="#A9AFB2" strokeWidth="23" fill="none" />
        <g className="ug-head">
          <path d="M-404 -560 Q-410 -470 -330 -444 L-232 -430 L-214 -560 Z" fill={REX} />
          <path d="M-250 -470 L-40 -482 L-60 -404 L-240 -396 Z" fill="#5E1A1A" strokeWidth="7" />
          {/* the top half */}
          <path d="M-410 -560 Q-400 -652 -300 -648 Q-236 -648 -206 -606 L-60 -580 Q2 -566 0 -512 Q-2 -478 -34 -476 L-226 -462 Q-272 -458 -300 -440 Q-392 -456 -410 -560 Z" fill={REX} />
          <g fill={REX_DARK} stroke="none"><ellipse cx="-352" cy="-600" rx="20" ry="13" /><ellipse cx="-376" cy="-556" rx="13" ry="10" /><ellipse cx="-318" cy="-622" rx="12" ry="8" /><ellipse cx="-150" cy="-572" rx="13" ry="7" /></g>
          <ellipse cx="-30" cy="-536" rx="9" ry="6" fill={INK} stroke="none" />
          {teeth(-206, 7, -470, false)}
          {face === 'sulk' ? <><path d="M-280 -590 Q-246 -622 -212 -590 Z" fill="#FFE27A" strokeWidth="7" /><circle cx="-238" cy="-596" r="7" fill={INK} stroke="none" /><path d="M-290 -588 H-204" strokeWidth="10" /></>
            : face === 'love' ? <path d="M-246 -570 l-30 -30 a16 16 0 0 1 30 -15 a16 16 0 0 1 30 15 Z" fill="#FF5B6E" strokeWidth="7" />
              : face === 'ouch' ? <path d="M-270 -620 l44 40 m0 -40 l-44 40" strokeWidth="11" />
                : <><circle cx="-246" cy="-600" r="29" fill="#FFE27A" strokeWidth="7" /><circle cx="-236" cy="-596" r="11" fill={INK} stroke="none" /><path d="M-288 -634 L-212 -618" strokeWidth="13" /></>}
          {/* people hang out over the lower half */}
          {eaten.map((p, i) => <g key={p.id ?? i} transform={`translate(${-70 - i * 74} -348) scale(.92)`}><g className="ug-stuck" style={{ animationDelay: `${-i * 0.37}s` }}><Caveman {...p} how="eaten" /></g></g>)}
          {nigel && <g transform={`translate(${-70 - eaten.length * 74} -400) scale(1.15)`}><g className="ug-stuck"><NigelHead /></g></g>}
          <g transform="translate(-262 -424)"><g className="ug-jaw">
            <path d="M-34 -8 Q-10 6 24 4 L206 14 Q230 24 222 48 Q210 70 170 70 L30 66 Q-40 60 -58 14 Z" fill={REX} />
            <g transform="translate(0 0)">{teeth(66, 6, 8, true)}</g>
            <path d="M40 48 H150" stroke={REX_DARK} strokeWidth="8" />
          </g></g>
          {/* the hat, with its strap */}
          <path d="M-352 -640 Q-388 -520 -318 -424" stroke={WOOD} strokeWidth="8" fill="none" />
          <g className="ug-hat"><path d="M-384 -642 Q-396 -724 -322 -728 Q-250 -728 -256 -646 Q-320 -630 -384 -642 Z" fill={GLASS} fillOpacity="0.72" /><path d="M-392 -640 Q-320 -622 -248 -644" strokeWidth="19" fill="none" /><path d="M-392 -640 Q-320 -622 -248 -644" stroke="#E5662B" strokeWidth="7" fill="none" /><path d="M-366 -668 Q-366 -700 -344 -708" stroke="#FFFDF5" strokeWidth="9" fill="none" /><path d="M-320 -728 V-748" strokeWidth="7" /><g transform="translate(-320 -756) rotate(9)"><BoneShape w={6} /></g></g>
        </g>
        {/* the tiny arm, and the bag */}
        <g transform="translate(-216 -330)"><g className="ug-tiny">
          {bag && <g transform="translate(58 30)"><g className="ug-bag"><Handbag /></g></g>}
          <path d="M-14 -20 Q20 -26 40 -6 L34 24 Q4 26 -16 16 Z" fill={SUIT} strokeWidth="7" /><path d="M34 -12 L30 24" stroke="#E5662B" strokeWidth="8" />
          <path d="M40 -4 Q58 -4 66 6 M37 14 Q52 18 60 26" strokeWidth="17" fill="none" /><path d="M40 -4 Q58 -4 66 6 M37 14 Q52 18 60 26" stroke={REX} strokeWidth="6" fill="none" />
        </g></g>
      </g>
      <g transform="translate(-340 -140)"><g className="ug-stomp f">{leg}</g></g>
    </g>
  );
}

const Handbag = () => <><path d="M-22 8 Q-20 -26 4 -26 Q26 -26 26 8" fill="none" strokeWidth="7" /><path d="M-34 6 H38 L46 62 H-42 Z" fill="#E8434B" strokeWidth="7" /><path d="M-36 26 H40" strokeWidth="5" /><circle cx="2" cy="28" r="7" fill="#FFC61A" strokeWidth="5" /></>;

// ---------- Professor Nigel Fossil, who films all this from a bush ----------
// His chin at 0,0. A sun hat in space, and binoculars, because his glasses are in the bag.
const NigelHead = ({ glasses = false }) => (
  <g {...line} strokeWidth="5">
    <path d="M-36 -62 Q-40 2 0 6 Q42 2 38 -62 Z" fill="#F0BE98" />
    <path d="M-37 -46 q-13 5 -7 24 l11 3 Z M39 -46 q13 5 7 24 l-11 3 Z" fill="#E9E9F0" strokeWidth="4" />
    <path d="M-8 -8 Q1 -2 11 -8" strokeWidth="4" fill="none" />
    <path d="M-27 -11 Q-16 -25 1 -18 Q18 -25 29 -11 Q14 -8 1 -13 Q-12 -8 -27 -11 Z" fill="#FFFDF5" strokeWidth="3.5" />
    <ellipse cx="1" cy="-24" rx="7" ry="6" fill="#E39A74" strokeWidth="3.5" />
    {glasses ? <><circle cx="-15" cy="-39" r="14" fill="#FFFDF5" strokeWidth="4.5" /><circle cx="18" cy="-39" r="14" fill="#FFFDF5" strokeWidth="4.5" /><g fill={INK} stroke="none"><circle cx="-12" cy="-38" r="5" /><circle cx="21" cy="-38" r="5" /></g></>
      : <><path d="M-4 -40 H8" strokeWidth="9" /><g fill="#8C9299" strokeWidth="4"><circle cx="-15" cy="-39" r="14" /><circle cx="18" cy="-39" r="14" /></g><g fill={GLASS} strokeWidth="3"><circle cx="-15" cy="-39" r="8.5" /><circle cx="18" cy="-39" r="8.5" /></g></>}
    <path d="M-36 -64 Q-36 -106 1 -108 Q38 -106 38 -64 Z" fill="#D9C08A" /><path d="M-36 -74 Q1 -84 38 -74" stroke="#8A6A3A" strokeWidth="7" fill="none" /><path d="M-62 -54 Q-44 -72 1 -72 Q46 -72 64 -54 Q30 -62 1 -62 Q-28 -62 -62 -54 Z" fill="#E9D3A0" /><path d="M1 -108 V-116" strokeWidth="7" />
  </g>
);
// Feet at 0,0, about 220 tall. talks: he bobs. bag: he has it back, and his glasses on.
export const NigelBush = ({ talks = false, bag = false }) => (
  <g {...line} className={`ug-nigel ${talks ? 'talks' : ''}`}>
    <g className="ug-nigel-head" transform="translate(4 -88) scale(1.15)"><g><NigelHead glasses={bag} /></g></g>
    <path d="M-92 0 Q-116 -40 -76 -56 Q-78 -92 -38 -80 Q-18 -104 8 -76 Q40 -104 60 -72 Q100 -80 92 -46 Q118 -22 90 0 Z" fill="#5E8F3C" />
    <path d="M-58 -26 q14 -14 28 0 M-6 -46 q14 -14 28 0 M34 -22 q14 -14 28 0" stroke="#3E6427" fill="none" />
    {bag && <g transform="translate(74 -58) scale(.8)"><Handbag /></g>}
  </g>
);

// ---------- what's in the way: one picture each, 200 x 200, the middle at 0,0 ----------
const PIC = {
  branch: <><path d="M100 -70 Q30 -62 -22 -26 Q-60 -4 -92 -6" fill="none" stroke={INK} strokeWidth="36" /><path d="M100 -70 Q30 -62 -22 -26 Q-60 -4 -92 -6" fill="none" stroke={WOOD} strokeWidth="22" /><path d="M14 -46 Q10 -76 -18 -88 M-34 -20 Q-34 8 -56 26" stroke={INK} strokeWidth="20" fill="none" /><path d="M14 -46 Q10 -76 -18 -88 M-34 -20 Q-34 8 -56 26" stroke={WOOD} strokeWidth="8" fill="none" /><path d="M-20 -90 Q-58 -96 -66 -66 Q-34 -60 -20 -90 Z M-56 26 Q-94 26 -92 58 Q-60 62 -56 26 Z M30 -44 Q22 -6 50 12 Q66 -20 30 -44 Z" fill="#7BC74D" /></>,
  hole: <><ellipse cx="0" cy="22" rx="94" ry="50" fill="#D9A25E" /><ellipse cx="0" cy="26" rx="70" ry="33" fill={INK} /><g fill="#FFFDF5" stroke="none"><circle cx="-16" cy="26" r="8" /><circle cx="14" cy="26" r="8" /></g><path d="M-86 -20 l-10 -16 M-40 -42 l-6 -20 M20 -46 l4 -22 M72 -30 l12 -18" strokeWidth="8" /></>,
  log: <><path d="M-52 -44 H58 Q96 -44 96 4 Q96 52 58 52 H-52 Z" fill={WOOD} /><path d="M-6 -22 H58 M10 6 H76 M-4 32 H48" strokeWidth="5" /><ellipse cx="-52" cy="4" rx="36" ry="48" fill="#E7B97F" /><path d="M-52 -22 Q-34 -20 -34 4 Q-36 28 -52 28 Q-70 26 -68 4 Q-66 -8 -52 -8 Q-46 0 -50 8" fill="none" strokeWidth="5" /><path d="M-30 -78 Q10 -98 48 -74 M48 -74 l-6 -18 M48 -74 l-20 2" fill="none" strokeWidth="8" /></>,
  mud: <><path d="M-96 34 Q-94 -4 -56 0 Q-44 -34 -8 -22 Q24 -44 46 -12 Q92 -14 96 30 Q92 66 0 66 Q-92 66 -96 34 Z" fill="#7A4A2B" /><path d="M-60 24 Q-40 12 -20 24 M10 38 Q34 24 58 36" stroke="#4B2B17" strokeWidth="8" fill="none" /><g transform="translate(30 -30) rotate(18)"><path d="M-14 26 V-24 Q-14 -34 -2 -34 H14 V0 L38 8 Q46 26 34 30 H-14 Z" fill={SKIN} /></g></>,
  swamp: <><path d="M-98 26 Q-60 0 0 2 Q64 0 98 26 Q84 66 0 66 Q-84 66 -98 26 Z" fill="#7BC74D" /><path d="M-66 16 V-62 M66 20 V-44" strokeWidth="9" /><rect x="-76" y="-84" width="20" height="46" rx="10" fill="#7A4A2B" /><rect x="56" y="-66" width="20" height="42" rx="10" fill="#7A4A2B" /><circle cx="-14" cy="4" r="19" fill="#B8EC8A" /><circle cx="22" cy="-22" r="12" fill="#B8EC8A" /><circle cx="0" cy="-54" r="8" fill="#B8EC8A" /><circle cx="28" cy="34" r="10" fill="#B8EC8A" /></>,
  rock: <><path d="M96 -96 L18 -22 M66 -100 L-2 -44 M100 -62 L42 -4" stroke={INK} strokeWidth="24" /><path d="M96 -96 L18 -22 M66 -100 L-2 -44 M100 -62 L42 -4" stroke="#FF7A1F" strokeWidth="12" /><path d="M-78 22 L-62 -28 L-18 -48 L30 -30 L50 16 L28 62 L-24 78 L-66 60 Z" fill="#A9AFB2" /><path d="M-40 -6 l18 -10 M-10 46 l24 -8 M10 0 l8 16" strokeWidth="6" /></>,
};
// Creatures: space dinosaurs in moon boots, each with one thing you can yell. Nothing else
// about them may stand out, so no horns on the one with wings.
const Beast = ({ fill, eyes = true, head = true, children, back }) => (
  <>
    {back}
    <path d="M52 26 Q92 20 98 -14 Q74 -8 44 -8 Z" fill={fill} />
    <path d="M-22 48 V72 M24 48 V72" stroke={INK} strokeWidth="30" /><path d="M-22 44 V66 M24 44 V66" stroke={fill} strokeWidth="17" />
    <path d="M-44 90 Q-48 68 -24 68 H-10 V90 Z M2 90 Q-2 68 22 68 H36 V90 Z" fill="#A9AFB2" />
    <ellipse cx="6" cy="22" rx="56" ry="37" fill={fill} /><path d="M-18 48 Q8 58 38 46" stroke={BONE} strokeWidth="9" fill="none" />
    {head && <path d="M-22 16 Q-40 14 -76 0 Q-96 -14 -82 -36 Q-62 -62 -28 -52 Q4 -44 6 -8 Z" fill={fill} />}
    {eyes && <Eye x={-48} y={-32} />}
    {head && <path d="M-82 -10 Q-64 0 -44 -6" strokeWidth="6" fill="none" />}
    {children}
  </>
);
const Eye = ({ x, y, r = 11 }) => <><circle cx={x} cy={y} r={r} fill="#FFFDF5" strokeWidth="5" /><circle cx={x - 3} cy={y + 1} r={r * 0.42} fill={INK} stroke="none" /></>;
Object.assign(PIC, {
  eyes: <Beast fill="#F08A5D" eyes={false}><Eye x={-68} y={-46} r={17} /><Eye x={-34} y={-62} r={17} /><Eye x={-2} y={-44} r={17} /></Beast>,
  jetpack: <Beast fill="#8FB8E8" back={null}><path d="M26 32 L16 70 L38 60 L46 88 L62 56 L78 64 L66 26 Z" fill="#FF7A1F" strokeWidth="5" transform="translate(-2 -22)" /><rect x="8" y="-66" width="30" height="78" rx="13" fill="#A9AFB2" /><rect x="42" y="-66" width="30" height="78" rx="13" fill="#A9AFB2" /><path d="M8 -28 H72" stroke={WOOD} strokeWidth="10" /></Beast>,
  dish: <Beast fill="#E7B84B"><path d="M-40 -52 V-70" strokeWidth="9" /><path d="M-94 -96 Q-78 -56 -34 -62 Q2 -68 10 -106 Z" fill="#E9E9F0" /><path d="M-42 -96 V-84" strokeWidth="7" /><circle cx="-42" cy="-100" r="8" fill="#E8434B" strokeWidth="5" /></Beast>,
  neck: <Beast fill="#7CC8A4" head={false} eyes={false}><path d="M-34 34 Q-58 -20 -46 -66 L-14 -66 Q-20 -24 10 0 Z" fill="#7CC8A4" /><path d="M-10 -56 Q-10 -100 -50 -98 Q-96 -92 -92 -72 Q-88 -56 -46 -56 Z" fill="#7CC8A4" /><Eye x={-46} y={-80} r={9} /></Beast>,
  horn: <Beast fill="#C79AE0"><path d="M-74 -46 L-96 -100 L-46 -56 Z" fill={BONE} /><path d="M-84 -74 L-70 -80" strokeWidth="5" /></Beast>,
  wings: <Beast fill="#F29CB7"><path d="M-6 0 Q-14 -76 40 -98 Q36 -80 52 -76 Q46 -60 66 -52 Q56 -40 72 -26 Q40 -6 30 8 Z" fill="#FFD6E2" /><path d="M4 -10 Q14 -50 38 -76 M14 -8 Q32 -32 52 -46" strokeWidth="5" fill="none" /></Beast>,
  heads: <Beast fill="#9CCB5A" head={false} eyes={false}><path d="M-32 30 Q-60 18 -66 -8 L-34 -20 Q-22 -4 0 4 Z M-14 6 Q-22 -30 0 -52 L30 -40 Q22 -14 36 8 Z" fill="#9CCB5A" /><path d="M-34 -8 Q-24 -46 -62 -46 Q-98 -42 -98 -22 Q-96 -4 -60 -2 Z" fill="#9CCB5A" /><path d="M34 -40 Q44 -88 2 -88 Q-38 -84 -36 -64 Q-32 -46 4 -44 Z" fill="#9CCB5A" /><Eye x={-58} y={-28} r={9} /><Eye x={6} y={-68} r={9} /></Beast>,
  spikes: <Beast fill="#5FB7C4" back={<path d="M-34 -30 L-30 -78 L-6 -40 L10 -88 L28 -36 L52 -74 L56 -20 L88 -42 L72 14 Z" fill="#E8434B" />} />,
});
export const Thing = ({ pic }) => <g {...line}>{PIC[pic]}</g>;
export const Pic = ({ pic, className = 'ug-pic' }) => <svg viewBox="-104 -112 208 208" className={className} aria-hidden="true"><Thing pic={pic} /></svg>;

// Something is coming, and this is all the TV says: a bush that tiptoes ahead of them.
// Feet at 0,0, 120 wide.
export const Bush = () => (
  <g {...line} className="ug-bush">
    <path className="ug-toe" d="M-16 -16 V-4 H-28" fill="none" strokeWidth="9" /><path className="ug-toe b" d="M18 -16 V-4 H6" fill="none" strokeWidth="9" />
    <path className="ug-leaves" d="M-56 -16 Q-70 -44 -44 -54 Q-46 -84 -16 -80 Q2 -102 22 -80 Q52 -82 48 -54 Q70 -40 54 -16 Q0 -4 -56 -16 Z" fill="#5E8F3C" />
    <path d="M-34 -36 q10 -10 20 0 M8 -56 q10 -10 20 0 M12 -28 q9 -9 18 0" stroke="#3E6427" fill="none" />
  </g>
);

// ---------- rock, meat and stars ----------
// 200 across, its middle at 0,0.
export const BoulderArt = () => <g {...line} strokeWidth="9"><path d="M-190 40 L-172 -76 L-104 -158 L4 -184 L112 -150 L180 -58 L186 56 L118 152 L0 184 L-116 158 Z" fill="#9BA0A6" /><path d="M-172 -76 L-104 -158 L4 -184 L112 -150 L60 -110 L-60 -96 L-126 -30 Z" fill="#C3C8CC" strokeWidth="5" /><path d="M60 -20 l40 24 -12 34 M-70 60 l36 -16 40 22 M-20 -40 l24 10" fill="none" strokeWidth="7" /><path d="M-128 110 Q-96 88 -70 118 Q-90 146 -116 146 Z M126 70 Q150 50 172 66 L150 108 Z" fill="#7BC74D" strokeWidth="6" /></g>;
export const Pebble = () => <path {...line} d="M-28 8 L-20 -20 L8 -28 L28 -8 L22 20 L-10 28 Z" fill="#C3C8CC" />;
export const Meat = () => <g {...line}><path d="M20 20 L44 44" stroke={INK} strokeWidth="22" /><path d="M20 20 L42 42" stroke={BONE} strokeWidth="11" /><circle cx="50" cy="42" r="9" fill={BONE} strokeWidth="5" /><circle cx="42" cy="51" r="9" fill={BONE} strokeWidth="5" /><path d="M-44 -26 Q-34 -54 0 -46 Q34 -34 34 0 Q34 32 4 34 Q-22 34 -38 10 Q-48 -8 -44 -26 Z" fill="#C44A3A" /><path d="M-26 -22 Q-14 -34 4 -28" stroke="#F1A08F" strokeWidth="8" fill="none" /></g>;
const STAR = 'M50 9 L62 37 L92 40 L69 60 L76 90 L50 74 L24 90 L31 60 L8 40 L38 37 Z';
export const Star = ({ on }) => <svg viewBox="0 0 100 100" className={`ug-star ${on ? 'on' : ''}`} aria-hidden="true"><path d={STAR} strokeWidth="8" strokeLinejoin="round" stroke={INK} /></svg>;
export const Bonk = () => <g transform="translate(-50 -50)"><path d={STAR} fill="#FFE27A" {...line} strokeWidth="7" /></g>;

// ---------- the moon ----------
// A mushroom as big as a tree, its foot at 0,0, 230 tall.
export const Mushroom = ({ cap = '#C9485B' }) => <g {...line} strokeWidth="7"><path d="M-22 0 Q-10 -70 -20 -130 H20 Q12 -70 26 0 Z" fill={BONE} /><path d="M-100 -118 Q-104 -226 0 -230 Q104 -226 100 -118 Q0 -96 -100 -118 Z" fill={cap} /><g fill="#FFFDF5" strokeWidth="5"><ellipse cx="-44" cy="-168" rx="17" ry="13" /><ellipse cx="18" cy="-194" rx="19" ry="13" /><ellipse cx="58" cy="-146" rx="13" ry="10" /></g></g>;
// Whatever that was, it was big. 260 wide.
export const Ribs = () => <g {...line} strokeWidth="6">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${-90 + i * 58} 4 Q${-120 + i * 58} ${-96 + i * 9} ${-52 + i * 58} ${-120 + i * 11} Q${-92 + i * 58} ${-80 + i * 8} ${-68 + i * 58} 4 Z`} fill={BONE} />)}</g>;
export const Crater = ({ w = 130 }) => <><ellipse rx={w} ry={w * 0.24} className="ug-rim" /><ellipse cx={w * 0.04} cy={w * 0.04} rx={w * 0.78} ry={w * 0.15} className="ug-pit" /></>;
// Radius 100 around 0,0, with its ring.
export const Planet = () => <g {...line} strokeWidth="6"><circle r="100" className="ug-planet" /><path d="M-88 -46 Q0 -20 92 -40 M-99 10 Q0 42 98 16" stroke="#00000033" strokeWidth="15" fill="none" /><path d="M-94 34 Q-196 66 -172 88 Q-128 112 30 56 Q190 -4 176 -34 Q164 -54 92 -40 Q136 -36 128 -22 Q104 10 6 40 Q-100 68 -114 58 Q-120 50 -94 34 Z" className="ug-ring-of" /></g>;
// The way in at 0,0, on the ground, 460 wide and 380 tall. Somebody left a light on.
export const Cave = () => (
  <g {...line} strokeWidth="9">
    <path d="M-330 0 Q-320 -130 -230 -190 Q-200 -330 -60 -340 Q60 -400 170 -310 Q300 -270 310 -130 Q360 -70 360 0 Z" className="ug-hill" />
    <path d="M-128 0 Q-140 -200 0 -214 Q140 -200 130 0 Z" fill="#FFB23E" /><path d="M-70 0 Q-76 -128 0 -136 Q78 -128 72 0 Z" fill="#FFE27A" stroke="none" />
    <path d="M-168 0 V-34 L-140 -44 L-122 0 Z M124 0 L142 -52 L172 -36 V0 Z" fill="#C3C8CC" />
    {/* a dish of stone, for the football */}
    <path d="M190 -292 V-330" strokeWidth="11" /><path d="M150 -372 Q166 -318 226 -330 Q250 -344 250 -370 Z" fill="#C3C8CC" />
    <g fill="none" stroke="#8E2B2B" strokeWidth="9"><path d="M-228 -110 q24 -26 48 0 q10 16 -4 30 M-216 -104 v26 M-190 -104 v26" /><path d="M200 -170 v34 m-14 -22 h28 m-28 44 l14 -22 14 22" /><circle cx="200" cy="-182" r="9" /></g>
  </g>
);
// It clearly won't fly again. 170 tall, its foot at 0,0.
export const StoneRocket = () => <g {...line} strokeWidth="6" transform="rotate(14)"><path d="M-38 -20 L-66 14 L-60 24 L-30 8 Z M38 -20 L62 6 L58 20 L30 8 Z" fill="#8D8587" /><path d="M0 -176 Q40 -130 42 -74 Q42 -24 32 12 H-32 Q-42 -24 -42 -74 Q-40 -130 0 -176 Z" fill="#B9BDC1" /><circle cx="0" cy="-94" r="17" fill={GLASS} /><path d="M-41 -52 H41" stroke={INK} strokeWidth="14" /><path d="M-41 -52 H41" stroke={WOOD} strokeWidth="6" /><path d="M14 -152 l-14 26 16 12 M-26 -30 l14 12 -8 18" fill="none" strokeWidth="5" /></g>;

// ---------- paint, for the walls ----------
// What somebody does, in one color: 64 x 64.
const GLYPH = {
  shaman: <><path d="M32 6 Q52 8 50 30 Q48 52 32 58 Q16 52 14 30 Q12 8 32 6 Z" /><path className="cut" d="M22 26 h7 M35 26 h7 M26 42 h12" /><path d="M14 18 L2 8 M20 9 L14 -2 M44 9 L50 -2 M50 18 L62 8" /></>,
  torch: <><path d="M27 34 H37 L34 62 H30 Z" /><path d="M32 2 Q36 12 45 18 Q50 30 40 34 H24 Q14 30 19 18 Q24 20 25 20 Q24 10 32 2 Z" /></>,
  boss: <><path d="M6 44 L10 22 L26 8 L46 10 L58 26 L56 46 L42 58 L20 58 Z" /><path className="cut" d="M22 46 V30 M29 44 V24 M36 44 V25 M43 46 V31" /></>,
  hunter: <><path d="M14 40 A9 9 0 1 1 12 26 A9 9 0 1 1 26 14 L50 38 A9 9 0 1 1 52 52 A9 9 0 1 1 38 50 Z" /></>,
};
export const Glyph = ({ role }) => <svg viewBox="-2 -6 68 72" className="ug-glyph" aria-hidden="true">{GLYPH[role]}</svg>;
// The tribe as somebody painted it, much later.
export const Stick = ({ color }) => <g fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"><circle cx="0" cy="-92" r="20" /><path d="M0 -72 V-34 M0 -34 L-20 0 M0 -34 L22 -4 M0 -60 L-26 -78 M0 -60 L28 -72 M0 -112 V-126" /></g>;
export const PaintedRex = () => <g fill="none" stroke="#8E2B2B" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"><path d="M-240 -90 Q-150 -100 -110 -150 Q-90 -230 0 -232 L96 -214 L92 -184 L16 -176 L88 -160 L80 -140 L10 -146 Q30 -90 -20 -62 L-10 0 M-70 -60 L-80 0 M-110 -150 Q-120 -70 -70 -60 Q-160 -50 -240 -90 M20 -112 L46 -104" /><circle cx="6" cy="-204" r="5" /><path d="M-26 -236 Q-24 -270 0 -270 Q22 -268 22 -234" /></g>;

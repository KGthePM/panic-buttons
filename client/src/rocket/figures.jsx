// The astronauts, the rocks, the rocket, the volcano and the planet, all our own.
const INK = '#161310';
const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Feet at 0,0, about 112 tall, in the player's color. The class around it poses
// it (rocket.css): rk-crouch, rk-leap, rk-stand, rk-slip, rk-wave.
export function Astronaut({ color }) {
  const limb = (d) => <><path d={d} stroke={INK} strokeWidth="21" fill="none" /><path d={d} stroke={color} strokeWidth="9" fill="none" /></>;
  return (
    <g className="rk-astro" {...line}>
      <g className="rk-legs">
        <g transform="translate(-9 -28)"><g className="rk-leg-b">{limb('M0 0 V19 H4')}</g></g>
        <g transform="translate(9 -28)"><g className="rk-leg-f">{limb('M0 0 V19 H5')}</g></g>
      </g>
      <g className="rk-top">
        <rect x="-33" y="-64" width="22" height="36" rx="7" fill="#E8E2D6" />
        <g transform="translate(15 -56)"><g className="rk-arm-b">{limb('M0 0 L6 22')}</g></g>
        <path d="M-19 -60 H19 Q23 -40 19 -22 H-19 Q-23 -40 -19 -60 Z" fill={color} />
        <path d="M-6 -44 H12 V-34 H-6 Z" fill="#E8E2D6" strokeWidth="4" />
        <path d="M-8 -108 L-12 -120" strokeWidth="6" /><circle cx="-13" cy="-122" r="5" fill="#FFC61A" strokeWidth="5" />
        <circle cx="0" cy="-82" r="30" fill={color} />
        <ellipse cx="8" cy="-81" rx="20" ry="18" fill="#22343C" strokeWidth="5" />
        <g className="rk-eyes" stroke="none" fill="#FFFDF5"><circle cx="4" cy="-82" r="5.5" /><circle cx="18" cy="-82" r="5.5" /></g>
        <g transform="translate(-14 -56)"><g className="rk-arm-f">{limb('M0 0 L-3 22')}</g></g>
      </g>
    </g>
  );
}

// Miles Overdue, always late for the rocket: tweed, a bow tie, a suitcase, one shoe.
export const Miles = () => (
  <g>
    <Astronaut color="#BF9068" />
    <g {...line} strokeWidth="5">
      <path d="M2 -54 L-11 -61 V-46 Z M2 -54 L15 -61 V-46 Z" fill="#E8434B" />
      <path d="M4 -8 H20 Q26 -4 25 2 H4 Z" fill="#E8434B" />
      <path d="M-46 -30 V-39 H-28 V-30" fill="none" />
      <rect x="-62" y="-30" width="50" height="34" rx="6" fill="#4FA39A" />
      <path d="M-52 -30 V4 M-22 -30 V4" />
      <circle cx="-37" cy="-13" r="7" fill="#FFC61A" strokeWidth="4" />
    </g>
  </g>
);

// A slab of basalt, its top at 0,0, 170 wide.
export function Rock({ letter, taken = false }) {
  return (
    <g {...line}>
      <path d="M-86 0 L-70 50 L-28 66 L30 62 L72 46 L86 0 Z" fill="#2E2629" />
      <path d="M-86 0 L-58 -20 L-8 -27 L56 -20 L86 0 L52 17 L-10 23 L-62 15 Z" fill={taken ? '#8D8587' : '#75686B'} />
      {letter && <text className="rk-letter" y="46" opacity={taken ? 0.4 : 1} stroke="none">{letter}</text>}
    </g>
  );
}

// 420 tall, standing on 0,0. seat: the color of whoever sits in it.
export function Rocket({ seat = null, open = true, flame = false }) {
  return (
    <g {...line}>
      {flame && <g className="rk-flame"><path d="M-46 -46 Q-60 40 -26 78 Q-20 50 0 128 Q18 52 28 82 Q58 40 46 -46 Z" fill="#FFC61A" /><path d="M-24 -46 Q-28 20 0 66 Q28 20 24 -46 Z" fill="#FFFDF5" stroke="none" /></g>}
      <path d="M-66 -170 L-124 -76 L-118 0 L-60 -52 Z M66 -170 L124 -76 L118 0 L60 -52 Z" fill="#FFC61A" />
      <path d="M-34 -52 H34 L46 -22 H-46 Z" fill="#4B4346" />
      <path d="M0 -424 Q80 -330 78 -200 Q76 -100 54 -50 H-54 Q-76 -100 -78 -200 Q-80 -330 0 -424 Z" fill="#FFFDF5" />
      <path d="M0 -424 Q48 -368 66 -306 H-66 Q-48 -368 0 -424 Z" fill="#FFC61A" />
      <path d="M-72 -128 H72" />
      <circle cx="0" cy="-252" r="33" fill={seat ? '#22343C' : '#BFE9F5'} />
      {seat && <g><path d="M-20 -232 Q-22 -268 0 -270 Q22 -268 20 -232 Q0 -222 -20 -232 Z" fill={seat} strokeWidth="5" /><ellipse cx="3" cy="-248" rx="13" ry="11" fill="#22343C" strokeWidth="4" /><circle cx="-1" cy="-249" r="3" fill="#fff" stroke="none" /><circle cx="8" cy="-249" r="3" fill="#fff" stroke="none" /></g>}
      <path d="M-28 -56 V-128 Q-28 -168 0 -168 Q28 -168 28 -128 V-56 Z" fill={open ? INK : '#D9D2C4'} />
      {open ? <path d="M28 -56 L60 -44 V-124 Q58 -158 28 -150 Z" fill="#D9D2C4" /> : <circle cx="14" cy="-104" r="5" fill={INK} stroke="none" />}
    </g>
  );
}

// 460 wide, 300 tall, its foot at 0,0.
export const Volcano = () => (
  <g {...line}>
    <path d="M-280 0 L-150 -120 L-120 -128 L-66 -262 L-34 -250 L-8 -262 L30 -248 L60 -264 L118 -140 L160 -118 L290 0 Z" fill="#3A2E33" />
    <path className="rk-hot" d="M-30 -250 L-46 -190 L-20 -150 L-60 -70 L-40 0 H-8 L-26 -64 L16 -146 L-12 -192 L2 -254 Z M36 -250 L58 -196 L44 -160 L92 -84 L88 -62 L30 -156 L40 -192 L22 -248 Z" fill="#FF7A1F" strokeWidth="5" />
    <ellipse cx="-3" cy="-256" rx="62" ry="13" className="rk-hot" fill="#FFB52E" />
  </g>
);

// Radius 200 around 0,0. Cracked all over.
export const Planet = () => (
  <g {...line} strokeWidth="9">
    <circle r="200" fill="#4A3A40" />
    <path d="M-150 -132 A200 200 0 0 0 -60 191 Q-150 60 -150 -132 Z" fill="#33282D" stroke="none" />
    <path className="rk-hot" d="M-20 -199 L-44 -120 L10 -84 L-30 -10 L36 30 L-6 98 L22 198 L50 194 L28 104 L76 22 L10 -14 L52 -92 L0 -126 L16 -199 Z M196 -34 L120 -46 L92 6 L140 48 L188 66 L192 48 L156 30 L118 2 L132 -22 L199 -10 Z M-196 34 L-128 20 L-96 66 L-128 122 L-114 164 L-96 176 L-104 124 L-66 64 L-112 -4 L-199 10 Z" fill="#FF7A1F" strokeWidth="5" />
    <ellipse cx="-90" cy="-108" rx="34" ry="20" fill="#33282D" strokeWidth="5" />
    <circle r="200" fill="none" strokeWidth="9" />
  </g>
);

const STARS = [[90, 120, 5], [260, 420, 4], [380, 90, 6], [520, 700, 5], [180, 820, 6], [690, 240, 4], [820, 60, 5], [1010, 880, 5], [1190, 130, 6], [1330, 760, 4], [1480, 300, 5], [1610, 90, 4], [1720, 620, 6], [1840, 200, 5], [1780, 880, 4], [60, 600, 4], [610, 900, 4]];
export const Stars = () => <g fill="#FFFDF5">{STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>;

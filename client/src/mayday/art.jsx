// Mayday's drawings, all our own: station icons, code shapes, the crew, the ship,
// the monster. React draws them once; poseSailor moves their parts every frame.
export const INK = '#161310';
export const CREAM = '#FFFDF5';
const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: 'round', strokeLinecap: 'round' };

// ---------- station icons: one color, so they never look like a code ----------
const ICONS = {
  lookout: <><path d="M6 40 L38 22 L46 38 L14 54 Z" /><path d="M40 16 L52 10 L62 32 L50 38 Z" /></>,
  helm: <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"><circle cx="32" cy="32" r="17" /><path d="M32 4 V60 M4 32 H60 M12 12 L52 52 M52 12 L12 52" /></g>,
  radio: <><path d="M12 28 H52 V58 H12 Z M16 6 L22 4 L30 26 H24 Z" /><path className="md-cutout" d="M20 36 H34 M20 44 H34 M20 52 H34" /><circle className="md-cutout" cx="44" cy="44" r="4" /></>,
  patcher: <><path d="M6 14 H40 V30 H6 Z M40 17 H50 Q58 18 60 28 L40 27 Z" /><path d="M18 30 H29 V60 H18 Z" /></>,
  firefighter: <><path d="M10 26 H54 L48 60 H16 Z" /><path d="M12 24 Q32 -8 52 24" fill="none" stroke="currentColor" strokeWidth="6" /></>,
  navigator: <><circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeWidth="6" /><path d="M45 17 L36 37 L19 47 L28 27 Z" /></>,
};
export const StationIcon = ({ job, ...rest }) => <svg viewBox="0 0 64 64" className="md-icon" aria-hidden="true" fill="currentColor" {...rest}>{ICONS[job]}</svg>;

// ---------- codes ----------
export const CODES = [
  { name: 'Blue circle', color: '#2F6BFF', d: 'M50 16 A34 34 0 1 1 49.9 16 Z' },
  { name: 'Yellow square', color: '#FFC400', d: 'M20 20 H80 V80 H20 Z' },
  { name: 'Green triangle', color: '#12A150', d: 'M50 15 L87 80 H13 Z' },
  { name: 'Pink star', color: '#FF4FA3', d: 'M50 9 L62 37 L92 40 L69 60 L76 90 L50 74 L24 90 L31 60 L8 40 L38 37 Z' },
];
export const CodeTile = ({ c }) => (
  <svg viewBox="0 0 100 100" className="md-tile" role="img" aria-label={CODES[c].name}>
    <rect x="3" y="3" width="94" height="94" rx="20" fill={CODES[c].color} stroke={INK} strokeWidth="6" />
    <g transform="translate(50 50) scale(.74) translate(-50 -50)"><path d={CODES[c].d} fill={CREAM} stroke={INK} strokeWidth="7" strokeLinejoin="round" /></g>
  </svg>
);

export const BigArrow = ({ side }) => (
  <svg viewBox="0 0 200 160" className="md-arrow" aria-hidden="true"><path transform={side === 'right' ? 'translate(200 0) scale(-1 1)' : undefined} d="M12 80 L92 10 V48 H188 V112 H92 V150 Z" fill={CREAM} stroke={INK} strokeWidth="12" strokeLinejoin="round" /></svg>
);

// ---------- things in the water and the air ----------
export const FlameArt = () => (
  <g strokeLinejoin="round">
    <path d="M50 4 Q56 26 74 40 Q92 58 82 80 Q72 97 50 97 Q26 97 18 78 Q10 56 28 42 Q32 52 38 54 Q34 26 50 4 Z" fill="#FF7A1F" stroke={INK} strokeWidth="6" />
    <path d="M52 44 Q58 58 66 66 Q72 84 52 88 Q32 86 36 68 Q46 64 52 44 Z" fill="#FFD84A" />
  </g>
);
export const Flame = (props) => <svg viewBox="0 0 100 100" aria-hidden="true" {...props}><FlameArt /></svg>;

// A barnacled old thing: one shell, two horns, far too many teeth. 300 wide, 300 tall, feet at 0.
export const MonsterArt = () => (
  <g {...line}>
    <path d="M-86 -210 Q-128 -250 -112 -300 Q-78 -276 -54 -240 Z M86 -210 Q128 -250 112 -300 Q78 -276 54 -240 Z" fill="#E9DDBE" />
    <path d="M-150 0 Q-158 -168 -92 -222 Q0 -286 92 -222 Q158 -168 150 0 Z" fill="#6B4E9B" />
    <path d="M-118 0 Q-108 -112 0 -116 Q108 -112 118 0 Z" fill="#3A2459" />
    <path d="M-104 -56 L-84 -14 L-62 -82 L-38 -22 L-12 -98 L12 -26 L38 -92 L62 -20 L84 -70 L104 -24" fill="none" stroke={CREAM} strokeWidth="13" />
    <circle cx="-54" cy="-166" r="31" fill="#FFE27A" /><circle cx="54" cy="-166" r="31" fill="#FFE27A" />
    <circle cx="-46" cy="-158" r="12" fill={INK} stroke="none" /><circle cx="46" cy="-158" r="12" fill={INK} stroke="none" />
    <path d="M-92 -204 L-26 -178 M92 -204 L26 -178" strokeWidth="13" />
    <circle cx="0" cy="-214" r="9" fill="#9A7CC9" strokeWidth="5" /><circle cx="22" cy="-234" r="6" fill="#9A7CC9" strokeWidth="5" /><circle cx="-122" cy="-108" r="8" fill="#9A7CC9" strokeWidth="5" />
  </g>
);
export const Monster = (props) => <svg viewBox="-170 -312 340 316" aria-hidden="true" {...props}><MonsterArt /></svg>;
export const RockArt = ({ shadow = false }) => (
  <path d="M-130 10 L-104 -74 L-66 -60 L-34 -150 L10 -172 L42 -96 L74 -112 L118 -26 L136 10 Z" fill={shadow ? '#0B1826' : '#6D7580'} {...(shadow ? {} : line)} />
);

export const RescueBoat = () => (
  <g {...line}>
    <path d="M-120 -40 H120 L92 14 H-88 Z" fill="#FF7A1F" />
    <path d="M-108 -18 H108" stroke={CREAM} strokeWidth="11" />
    <path d="M-52 -40 V-94 H46 L62 -40 Z" fill={CREAM} />
    <path d="M-34 -80 H-4 V-58 H-34 Z M10 -80 H34 L42 -58 H10 Z" fill="#8FD0E6" strokeWidth="5" />
    <path d="M0 -94 V-138" /><circle className="md-beacon" cx="0" cy="-144" r="11" fill="#FFE27A" />
  </g>
);

// On board of the rescue boat: Miles Overdue at the bow, the Speaking Clock at the stern.
export const BoatCrew = ({ talking }) => (
  <g>
    <g transform="translate(86 -36) scale(.86)"><g className={`md-says ${talking === 'Miles Overdue' ? 'on' : ''}`}>
      <Sailor color="#BF9068" still="idle" />
      <path {...line} strokeWidth="5" d="M2 -52 L-13 -60 V-43 Z M2 -52 L17 -60 V-43 Z" fill="#E8434B" />
    </g></g>
    <g transform="translate(-84 -40)"><g className={`md-says ${talking === 'The Speaking Clock' ? 'on' : ''}`} {...line}>
      <path d="M-18 -8 L-26 2 M18 -8 L26 2" />
      <circle cx="0" cy="-34" r="31" fill="#F3E3B3" />
      <path d="M0 -34 V-54 M0 -34 L14 -40" strokeWidth="5" />
      <g stroke="none" fill={INK}><circle cx="-12" cy="-34" r="4" /><circle cx="14" cy="-28" r="4" /></g>
      <path d="M-9 -20 Q1 -11 11 -19" strokeWidth="5" fill="none" />
    </g></g>
  </g>
);

// ---------- the crew ----------
// A little person in a slicker and a rain hat of their color. 100 tall, feet at 0,0.
export function Sailor({ color, parts = { current: {} }, still = null }) {
  const ref = (name) => (el) => { parts.current[name] = el; if (el && still && name === 'all') poseSailor(parts.current, still, 0); };
  const arm = <path d="M0 0 L3 23" stroke={INK} strokeWidth="17" strokeLinecap="round" />;
  const sleeve = <path d="M0 0 L2 16" stroke={color} strokeWidth="8" strokeLinecap="round" />;
  return (
    <g ref={ref('all')}>
      <g ref={ref('pump')} style={{ display: 'none' }}>
        <path d="M30 0 V-34 H52 V0 Z" fill="#8A979C" stroke={INK} strokeWidth="5" />
        <g ref={ref('handle')}><path d="M41 -30 V-60 M27 -60 H55" stroke={INK} strokeWidth="8" strokeLinecap="round" /></g>
      </g>
      <path d="M-13 -14 V-4 H-6 M10 -14 V-4 H18" stroke={INK} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <g ref={ref('body')}>
        <g ref={ref('armB')}>{arm}{sleeve}</g>
        <path d="M-27 -14 Q-28 -54 -13 -62 H14 Q28 -54 27 -14 Q0 -6 -27 -14 Z" fill={color} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M0 -58 V-14" stroke={INK} strokeWidth="4" /><circle cx="8" cy="-42" r="3" fill={INK} /><circle cx="8" cy="-27" r="3" fill={INK} />
        <circle cx="0" cy="-70" r="17" fill="#FFF1DC" stroke={INK} strokeWidth="5" />
        <g ref={ref('eyes')}><circle cx="-6" cy="-69" r="3" fill={INK} /><circle cx="7" cy="-69" r="3" fill={INK} /></g>
        <path ref={ref('dizzy')} style={{ display: 'none' }} d="M-10 -73 l7 7 m0 -7 l-7 7 M3 -73 l7 7 m0 -7 l-7 7" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M-29 -76 Q-21 -80 -18 -88 Q0 -108 18 -88 Q21 -80 29 -76 Q0 -86 -29 -76 Z" fill={color} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <g ref={ref('armF')}>{arm}{sleeve}</g>
      </g>
    </g>
  );
}
// how: idle, act (doing their job), pump, down, cheer. t: ms, for the wobble.
// Nobody ever points or looks to a side: that could give a wave away.
export function poseSailor(p, how, t) {
  if (!p.body) return;
  const quick = Math.sin(t / 90);
  const slow = Math.sin(t / 520);
  const stroke = Math.sin(t / 130);
  const pose = {
    idle: { arms: [12 + slow * 5, -12 - slow * 5], up: slow * 1.2 },
    act: { arms: [120 + quick * 28, -120 - quick * 28], up: Math.abs(quick) * 7 },
    pump: { arms: [-62 + stroke * 20, -62 + stroke * 20], up: stroke * 5 },
    down: { arms: [100, -100], up: 0 },
    cheer: { arms: [155 + quick * 16, -155 - quick * 16], up: Math.abs(Math.sin(t / 170)) * 16 },
  }[how];
  p.all.setAttribute('transform', how === 'down' ? `translate(40 -14) rotate(-86)` : `translate(0 ${how === 'cheer' ? -pose.up : 0})`);
  p.body.setAttribute('transform', `translate(0 ${how === 'cheer' ? 0 : -pose.up})`);
  p.armB.setAttribute('transform', `translate(-19 -52) rotate(${pose.arms[0]})`);
  p.armF.setAttribute('transform', `translate(19 -52) rotate(${pose.arms[1]})`);
  p.eyes.style.display = how === 'down' ? 'none' : '';
  p.dizzy.style.display = how === 'down' ? '' : 'none';
  p.pump.style.display = how === 'pump' ? '' : 'none';
  if (how === 'pump') p.handle.setAttribute('transform', `translate(0 ${10 - stroke * 9})`);
}

// Waves as one long path, to slide sideways by one period.
export function wavePath(y, amp, period, width, bottom) {
  let d = `M${-period} ${y}`;
  for (let x = -period; x < width + period; x += period) d += ` q${period / 4} ${-amp * 2} ${period / 2} 0 t${period / 2} 0`;
  return `${d} V${bottom} H${-period} Z`;
}
export const Drop = () => <svg viewBox="0 0 40 50" className="md-drop" aria-hidden="true"><path d="M20 3 Q37 26 36 33 A16 15 0 0 1 4 33 Q3 26 20 3 Z" fill="#5CC4E8" stroke={INK} strokeWidth="5" strokeLinejoin="round" /></svg>;
export const Star = ({ on }) => <svg viewBox="0 0 100 100" className={`md-star ${on ? 'on' : ''}`} aria-hidden="true"><path d={CODES[3].d} strokeWidth="8" strokeLinejoin="round" stroke={INK} /></svg>;

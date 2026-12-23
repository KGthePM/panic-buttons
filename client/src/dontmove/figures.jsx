// The Night Watchman and the people sneaking up on it, all our own. Feet at
// 0,0. React draws them once; the pose functions move their parts on every frame.
const INK = '#161310';
const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: 'round', strokeLinecap: 'round' };

// ---------- the Night Watchman ----------
// A tall old security robot: a lighthouse lamp in a cap, on a rusty coat of
// steel. 800 tall. Its one eye sits on a head that turns all the way round.
export const EYE_Y = -676;
const HEAD = 84;
export const FACING = -50; // degrees: towards the street, a bit towards us
const AWAY = 130;

export function Watchman({ parts = { current: {} }, still = null }) {
  const ref = (name) => (el) => { parts.current[name] = el; if (el && still !== null && name === 'head') poseWatchman(parts.current, still); };
  return (
    <g {...line}>
      <path d="M-42 -190 V-18 M42 -190 V-18" stroke={INK} strokeWidth="36" />
      <path d="M-42 -190 V-18 M42 -190 V-18" stroke="#8A979C" strokeWidth="22" />
      <path d="M-92 0 V-14 Q-88 -40 -50 -40 H-20 V0 Z M20 0 V-40 H50 Q88 -40 92 -14 V0 Z" fill="#33424B" />
      {/* the far arm, with the keys */}
      <path d="M96 -520 Q150 -420 128 -318" stroke={INK} strokeWidth="38" fill="none" />
      <path d="M96 -520 Q150 -420 128 -318" stroke="#8A979C" strokeWidth="24" fill="none" />
      <circle cx="126" cy="-276" r="28" fill="none" strokeWidth="8" stroke="#FFC61A" />
      <path d="M112 -254 L104 -206 h14 M126 -248 V-196 h13 M140 -254 L152 -212 h12" stroke="#FFC61A" strokeWidth="8" fill="none" />
      {/* the coat */}
      <path d="M-84 -560 H84 L124 -176 H-124 Z" fill="#5D7480" />
      <path d="M-84 -560 H-20 L-46 -176 H-124 Z" fill="#7C95A1" stroke="none" />
      <path d="M-84 -560 H84 L124 -176 H-124 Z" fill="none" />
      <path d="M10 -556 L16 -180" strokeWidth="6" />
      <path d="M-124 -176 L-117 -240 L-92 -216 L-70 -248 L-44 -204 L-20 -176 Z M124 -176 L116 -252 L92 -230 L78 -176 Z" fill="#C2693A" strokeWidth="5" />
      <path d="M-106 -350 H106 L110 -306 H-110 Z" fill="#33424B" />
      <rect x="-22" y="-358" width="62" height="60" rx="8" fill="#FFC61A" />
      <path d="M-58 -484 l11 23 25 3 -18 18 4 25 -22 -12 -22 12 4 -25 -18 -18 25 -3 Z" fill="#FFC61A" strokeWidth="6" />
      {[-470, -420, -270, -220].map((y) => <circle key={y} cx="42" cy={y} r="7" fill={INK} stroke="none" />)}
      {/* the near arm hangs straight */}
      <path d="M-92 -528 Q-140 -430 -134 -300" stroke={INK} strokeWidth="40" fill="none" />
      <path d="M-92 -528 Q-140 -430 -134 -300" stroke="#A9B7BC" strokeWidth="26" fill="none" />
      <path d="M-160 -292 h50 v28 l-12 24 h-26 l-12 -24 Z" fill="#33424B" />
      <path d="M-34 -596 H34 V-556 H-34 Z" fill="#33424B" />
      {/* the head */}
      <g ref={ref('head')}>
        <rect x={-HEAD} y={EYE_Y - 80} width={HEAD * 2} height="160" rx="30" fill="#A9B7BC" />
        <path d={`M${-HEAD + 6} ${EYE_Y - 52} H${HEAD - 6} M${-HEAD + 6} ${EYE_Y + 54} H${HEAD - 6}`} strokeWidth="6" />
        <g ref={ref('vent')}><path d="M-26 -22 H26 M-26 0 H26 M-26 22 H26" strokeWidth="10" /></g>
        <g ref={ref('eye')}>
          <circle r="47" fill={INK} />
          <circle className="dm-lens" r="36" fill="#FFF2B8" stroke="none" />
          <circle ref={ref('pupil')} r="15" fill={INK} stroke="none" />
        </g>
        <path ref={ref('lid')} d="M-40 0 H40" strokeWidth="13" style={{ display: 'none' }} />
        <path d={`M-104 ${EYE_Y - 74} H104 L88 ${EYE_Y - 102} H-88 Z`} fill={INK} />
        <path d={`M-84 ${EYE_Y - 100} Q-90 ${EYE_Y - 156} -30 ${EYE_Y - 158} H40 Q94 ${EYE_Y - 154} 84 ${EYE_Y - 100} Z`} fill="#24506B" />
        <path d={`M0 ${EYE_Y - 158} V${EYE_Y - 186}`} strokeWidth="9" />
        <circle className="dm-bulb" cx="0" cy={EYE_Y - 196} r="15" fill="#FF5A45" />
      </g>
    </g>
  );
}
const rad = (deg) => (deg * Math.PI) / 180;
// turn: 0 back turned, 1 facing the street (see headTurn). off: tapped out.
export function poseWatchman(p, turn, off = false) {
  if (!p.eye) return;
  const a = off ? FACING : AWAY + (FACING - AWAY) * turn;
  const put = (el, deg) => {
    const wide = Math.cos(rad(deg));
    el.style.display = wide > 0.05 ? '' : 'none';
    el.setAttribute('transform', `translate(${Math.sin(rad(deg)) * (HEAD - 12)} ${EYE_Y}) scale(${Math.max(0.05, wide)} 1)`);
  };
  put(p.eye, a);
  put(p.vent, a + 180);
  p.lid.style.display = off ? '' : 'none';
  if (off) { p.eye.style.display = 'none'; p.lid.setAttribute('transform', `translate(${Math.sin(rad(a)) * (HEAD - 12)} ${EYE_Y})`); }
  p.head.setAttribute('transform', off ? `rotate(-16 0 ${EYE_Y + 80}) translate(0 12)` : '');
}
// The light, as a polygon in street pixels: its far edge sweeps over the street
// and reaches the start line when the head is all the way round.
export function beamOf(turn, eye, road) {
  const a = rad(AWAY + (FACING - AWAY) * turn);
  const wide = Math.cos(a);
  if (wide <= 0.02) return null;
  const side = Math.sin(a);
  const x0 = eye.x + side * eye.r;
  const far = side > 0 ? eye.x + side * 420 : eye.x + (side / Math.sin(rad(FACING))) * (road.left - eye.x);
  const near = side > 0 ? eye.x - 60 : eye.x - 40;
  return { points: `${x0},${eye.y} ${far},${road.top} ${far},${road.bottom} ${near},${road.bottom}`, bright: Math.min(1, wide * 1.6) };
}

// ---------- the runners ----------
// A bean with legs, 100 tall, in the player's color.
export function Runner({ color, parts, still = false }) {
  const ref = (name) => (el) => { parts.current[name] = el; if (el && still && name === 'body') poseRunner(parts.current, { d: 0 }); };
  const limb = { stroke: INK, strokeWidth: 11, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <g>
      <g ref={ref('legB')}><path d="M0 0 V26 H9" {...limb} /></g>
      <g ref={ref('legF')}><path d="M0 0 V26 H9" {...limb} /></g>
      <g ref={ref('body')}>
        <g ref={ref('armB')}><path d="M0 0 L4 24" {...limb} strokeWidth="9" /></g>
        <path className="dm-bean" d="M-23 -36 Q-27 -96 3 -97 Q32 -95 27 -36 Q3 -24 -23 -36 Z" fill={color} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <g ref={ref('eyes')}>
          <circle cx="7" cy="-73" r="7.5" fill="#fff" /><circle cx="21" cy="-73" r="7" fill="#fff" />
          <circle cx="10" cy="-72" r="3.6" fill={INK} /><circle cx="24" cy="-72" r="3.4" fill={INK} />
          <path d="M9 -55 H20" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
        <g ref={ref('dizzy')} style={{ display: 'none' }}>
          <path d="M1 -79 l12 12 m0 -12 l-12 12 M17 -79 l11 12 m0 -12 l-11 12" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="14" cy="-53" rx="6" ry="7" fill={INK} />
        </g>
        <g ref={ref('armF')}><path d="M0 0 L4 24" {...limb} strokeWidth="9" /></g>
      </g>
    </g>
  );
}
// Legs follow the distance, so whoever stops freezes in the middle of a step.
// how: 'run', 'caught' (arms up), 'drag' (on their back), 'out' (sitting down).
export function poseRunner(p, { d = 0, how = 'run', moving = false }) {
  if (!p.body) return;
  const s = d > 0 ? Math.sin(d * 4.2) : 0;
  const pose = {
    run: { legs: [s * 46, -s * 46], arms: [-s * 60, s * 60], body: moving ? 11 : d > 0 ? 6 : 0, up: d > 0 ? Math.abs(Math.cos(d * 4.2)) * 5 : 0 },
    caught: { legs: [16, -16], arms: [-140, 140], body: -6, up: 0 },
    drag: { legs: [-24, -4], arms: [-130, -110], body: 0, up: 0 },
    out: { legs: [-78, -62], arms: [20, -30], body: -6, up: -20 },
  }[how];
  p.legB.setAttribute('transform', `translate(-6 ${-36 - pose.up}) rotate(${pose.legs[0]})`);
  p.legF.setAttribute('transform', `translate(9 ${-36 - pose.up}) rotate(${pose.legs[1]})`);
  p.body.setAttribute('transform', `translate(0 ${-pose.up}) rotate(${pose.body} 0 -36)`);
  p.armB.setAttribute('transform', `translate(16 -52) rotate(${pose.arms[0]})`);
  p.armF.setAttribute('transform', `translate(-10 -52) rotate(${pose.arms[1]})`);
  const bad = how !== 'run';
  p.eyes.style.display = bad ? 'none' : '';
  p.dizzy.style.display = bad ? '' : 'none';
}

// ---------- the items ----------
// In a box of 60 by 60.
export function Item({ item }) {
  const l = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };
  if (item === 'tire') return <g {...l}><circle cx="30" cy="30" r="25" fill="#33424B" /><circle cx="30" cy="30" r="12" fill="#A9B7BC" /><path d="M30 5 V11 M30 49 V55 M5 30 H11 M49 30 H55 M12 12 L17 17 M43 43 L48 48 M48 12 L43 17 M12 48 L17 43" stroke="#A9B7BC" strokeWidth="4" /></g>;
  if (item === 'mirror') return <g {...l}><path d="M30 42 V56" strokeWidth="11" /><path d="M30 43 V55" stroke="#C2693A" strokeWidth="5" /><ellipse cx="30" cy="23" rx="19" ry="20" fill="#BFE9F5" /><path d="M22 26 L32 13 M29 31 L38 19" stroke="#fff" strokeWidth="4" /></g>;
  return <g {...l}><path d="M8 46 L20 34 L26 40 Z" fill="#FFC61A" /><path d="M18 26 L8 32 L20 38 L22 50 L34 42" fill="#24506B" /><path d="M18 34 Q26 8 53 7 Q52 34 26 42 Z" fill="#FF5A45" /><circle cx="37" cy="23" r="6" fill="#FFFDF5" /></g>;
}

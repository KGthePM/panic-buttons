// This UFO Will Blow on the TV, before the first round: the lobby, and the opening. There's
// a big red button that says DO NOT PRESS, and somebody presses it.
import { useEffect, useRef } from 'react';
import { useFrame, useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { H, PRESS, W, clockText, levelOf, pressStage } from './ufo-state.js';
import { Cow, Hand, INK, LINE, Person, T } from './art.jsx';
import { Alert, Room } from './Room.jsx';
import { playCreep, playMoo, playPressed } from './ufoSounds.js';

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;

// ---------- the button ----------
export const DoNotPress = ({ down = false }) => (
  <g {...LINE} strokeWidth="9">
    <path d="M-128 250L-104 60H104L128 250Z" fill="#5A6076" /><path d="M-116 170H116" stroke="#FFC61A" strokeWidth="26" strokeDasharray="30 24" strokeLinecap="butt" /><path d="M-116 154H116M-116 186H116" strokeWidth="7" />
    <ellipse cy="60" rx="150" ry="44" fill="#9AA3B5" /><ellipse cy="50" rx="112" ry="30" fill="#5E0806" />
    <g style={{ transform: `translateY(${down ? 34 : 0}px)`, transition: 'transform 90ms ease-in' }}><path d="M-104 44V8Q-104 -56 0 -56Q104 -56 104 8V44Q60 72 0 72Q-60 72 -104 44Z" fill={down ? '#FF5A45' : '#E3201B'} /><path d="M-70 -8Q-60 -34 -24 -38" fill="none" stroke="#fff" strokeWidth="11" opacity=".8" /></g>
  </g>
);
// It hangs from two chains, until it doesn't.
export const Sign = ({ loose = false }) => (
  <g className={loose ? 'uf-loose' : 'uf-sway'}>
    <g fill="none" stroke={INK} strokeWidth="9" strokeDasharray="15 9" strokeLinecap="butt"><path d="M-222 0V-120" />{!loose && <path d="M222 0V-120" />}</g>
    <g {...LINE}><rect x="-272" y="-6" width="544" height="142" rx="20" fill="#FFFDF5" strokeWidth="11" /><rect x="-254" y="12" width="508" height="106" rx="12" fill="none" stroke="#E3201B" strokeWidth="7" /></g>
    <T y={91} size={70} fill="#E3201B">DO NOT PRESS</T>
  </g>
);

// ---------- the hand ----------
// How far it has come: 0 to 1. It hesitates, twice, and goes back a bit.
const CREEP = [[0, 0], [0.3, 0.46], [0.42, 0.4], [0.62, 0.8], [0.74, 0.76], [0.9, 0.93], [1, 1]];
export function creep(k) {
  const i = Math.max(1, CREEP.findIndex(([t]) => t >= k));
  const [[a, x], [b, y]] = [CREEP[i - 1], CREEP[i]];
  const s = Math.min(1, Math.max(0, (k - a) / (b - a)));
  return x + (y - x) * s * s * (3 - 2 * s);
}
const mix = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
const TIP = { x: 960, y: 560 };
function Sneak({ st, id, from }) {
  const arm = useRef(null);
  const hand = useRef(null);
  const place = (now) => {
    const t = PRESS.ms - (st.timer.paused ? st.timer.remainingMs ?? 0 : (st.timer.endsAt ?? now) - now);
    const k = Math.max(0.02, creep(Math.min(1, Math.max(0, (t - PRESS.reach) / (PRESS.down - PRESS.reach)))));
    const over = { x: from.x + (TIP.x - from.x) * 0.45, y: 470 };
    const [a, b] = [mix(from, over, k), mix(over, TIP, k)];
    const end = mix(a, b, k);
    if (t >= PRESS.down) end.y += 34;
    return { d: `M${from.x} ${from.y}Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`, end };
  };
  useFrame((now) => {
    const { d, end } = place(now);
    for (const p of arm.current?.children ?? []) p.setAttribute('d', d);
    hand.current?.setAttribute('transform', `translate(${end.x.toFixed(1)} ${(end.y - 14).toFixed(1)}) rotate(${from.x < W / 2 ? 128 : -128}) scale(.9)`);
  });
  const { d } = place(serverNow());
  return <g><g ref={arm} fill="none" strokeLinecap="round"><path d={d} stroke={INK} strokeWidth="40" /><path d={d} stroke={colorOf(st, id)} strokeWidth="27" /></g><g ref={hand} className="uf-hand" data-how="0"><Hand look={lookOf(st, id)} /></g></g>;
}

// ---------- the opening ----------
// Half of them on each side of the button.
export function sides(ids) {
  const left = Math.ceil(ids.length / 2);
  return Object.fromEntries(ids.map((id, i) => {
    const mine = i < left ? left : ids.length - left;
    const step = Math.min(210, 690 / mine);
    const k = i < left ? i : i - left;
    return [id, { x: Math.round((i < left ? 385 : 1_535) + (k - (mine - 1) / 2) * step), step, size: Math.min(1.35, step / 118) }];
  }));
}
export default function TvPress({ st }) {
  const starts = (st.timer.endsAt ?? 0) - PRESS.ms;
  const now = useServerTime([starts + PRESS.reach, starts + PRESS.down]);
  const stage = st.phase === 'INTRO' ? 0 : pressStage(st, now);
  const ids = st.players.filter((p) => !p.pending).map((p) => p.id);
  const spots = sides(ids);
  const who = spots[st.presser] ? st.presser : null;
  const was = useRef(stage);
  useEffect(() => {
    const [from] = [was.current];
    was.current = stage;
    if (stage === from && stage !== 1) return undefined;
    if (stage === 1) playCreep(0.6);
    if (stage !== 2) return undefined;
    playPressed(0.9);
    const t = setTimeout(() => playMoo(0.5), 2_900);
    return () => clearTimeout(t);
  }, [stage]);
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="A button that says do not press">
        <g className={stage === 2 ? 'uf-jolt' : ''}>
          <Room level={stage === 2 ? 2 : 0} plain>
            <g transform="translate(960 262)"><Sign loose={stage === 2} /></g>
            <g transform="translate(1186 800) scale(.56)"><Cow /></g>
            {ids.map((id) => {
              const { x, size, step } = spots[id];
              return (
                <g key={id} transform={`translate(${x} 880)`}>
                  <g transform={`scale(${size.toFixed(3)})`}><g className={stage === 2 ? 'uf-hop' : ''} style={{ animationDelay: `${-(x % 7) * 0.06}s` }}><Person color={colorOf(st, id)} look={lookOf(st, id)} how={stage === 2 && id !== who ? 'panic' : 'idle'} /></g></g>
                  <T y={52} size={40} width={step - 12} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T>
                </g>
              );
            })}
            <g transform="translate(960 640)"><DoNotPress down={stage === 2} /></g>
            {who && stage > 0 && <Sneak st={st} id={who} from={{ x: spots[who].x + (spots[who].x < W / 2 ? 24 : -24) * spots[who].size, y: 880 - 88 * spots[who].size }} />}
          </Room>
        </g>
        {stage === 2 && <Alert level={3} />}
        {stage < 2
          ? <><T x={960} y={96} size={96} edge={16}>You’ve been abducted.</T><T x={960} y={164} size={52} edge={12}>Nobody touch anything.</T></>
          : <g className="uf-banner"><rect x="360" y="24" width="1200" height="196" rx="38" fill="#FF5A45" {...LINE} strokeWidth="10" /><T x={960} y={118} size={92} width={1120} fill={INK}>{who ? `${nameIn(st, who)} pressed it!` : 'Somebody pressed it!'}</T><T x={960} y={190} size={54} fill={INK}>This UFO will blow in {clockText(levelOf(st.settings).clock.start)}</T></g>}
      </svg>
    </div>
  );
}

// ---------- the lobby ----------
// Everybody who joins stands around it in their pajamas. The more people are ready, the
// closer the hands get.
const DOTS = Array.from({ length: 26 }, (_, i) => [(i * 97) % 470, (i * 37) % 58, 1 + (i % 2)]);
export function SaucerLobby({ st, pressed }) {
  const ids = st.players.map((p) => p.id);
  const n = ids.length;
  const half = Math.ceil(n / 2);
  const near = n ? pressed / n : 0;
  return (
    <svg className="uf-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="uf-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#uf-lobby-clip)">
        <rect width="470" height="200" fill="#1B1B3A" /><g fill="#fff">{DOTS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g><circle cx="352" cy="52" r="26" fill="#6FB6FF" stroke={INK} strokeWidth="4" /><path d="M334 42Q344 30 356 36Q356 48 334 50Z" fill="#6BC76B" />
        <path d="M-6 40Q235 78 476 40V206H-6Z" fill="#BFE6D3" stroke={INK} strokeWidth="5" /><path d="M-6 44Q235 82 476 44" fill="none" stroke={INK} strokeWidth="17" /><path d="M-6 44Q235 82 476 44" fill="none" stroke="#F0E4C4" strokeWidth="10" />
        {[30, 90, 150, 210, 270, 330, 390, 450].map((x, i) => <circle key={x} className="uf-bulb" cx={x} cy={63 - ((x - 235) / 235) ** 2 * 18} r="4" fill={['#FFC61A', '#FF8FC8', '#6CF5B0'][i % 3]} stroke={INK} strokeWidth="2" style={{ animationDelay: `${(i % 3) * 0.5}s` }} />)}
        <path d="M-6 160Q235 138 476 160V206H-6Z" fill="#F0E4C4" stroke={INK} strokeWidth="5" />
        <g transform="translate(235 84) scale(.26)"><Sign /></g>
        <g transform="translate(296 166) scale(.2)"><Cow /></g>
        {ids.map((id, i) => {
          const left = i < half;
          const mine = left ? half : n - half;
          const k = left ? i : i - half;
          const step = Math.min(38, 170 / Math.max(1, mine));
          const x = (left ? 98 - near * 14 : 372 + near * 14) + (k - (mine - 1) / 2) * step + (left ? 1 : -1) * near * 26;
          const p = playerIn(st, id);
          return <g key={id} style={{ transform: `translate(${x.toFixed(1)}px, ${k % 2 ? 192 : 186}px) scale(.33)`, transition: 'transform 600ms ease-out' }}><g className={p.ready ? 'uf-hop' : ''}><Person color={colorOf(st, id)} look={p.color} how={p.ready ? 'cheer' : 'idle'} /></g></g>;
        })}
        <g transform="translate(235 142) scale(.21)"><DoNotPress /></g>
      </g>
    </svg>
  );
}

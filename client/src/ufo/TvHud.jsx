// This UFO Will Blow on the TV: what every round has. The clock, the lamps, the banner
// with what just happened, and the sounds that go with it.
import { useEffect, useRef } from 'react';
import { useFrame, useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { HOT_MS, W, clockOf, clockText } from './ufo-state.js';
import { banner } from './ufo-ui.js';
import { INK, LINE, T } from './art.jsx';
import { playAlarm, playBoing, playBombIn, playBoom, playClick, playClunk, playCreak, playCrunch, playDrill, playHammer, playHiss, playOuch, playOut, playOven, playPaint, playPhew, playSlam, playSteam, playSwap, playThud, playZap } from './ufoSounds.js';

const BANNER_MS = 1_500;

export function Clock({ st, sound = false }) {
  const text = useRef(null);
  const box = useRef(null);
  const last = useRef(null);
  useFrame((now) => {
    const ms = clockOf(st, now);
    const s = Math.ceil(ms / 1000);
    if (!text.current || s === last.current) return;
    const hot = ms <= HOT_MS;
    text.current.textContent = clockText(ms);
    text.current.setAttribute('fill', hot ? '#FF5A45' : '#FFC61A');
    box.current.setAttribute('stroke', hot ? '#FF5A45' : '#FFC61A');
    if (sound && hot && s > 0 && last.current !== null && !st.timer.paused) playAlarm(0.6);
    last.current = s;
  });
  return <g><rect ref={box} x="800" y="18" width="320" height="126" rx="28" fill={INK} stroke="#FFC61A" strokeWidth="9" /><text ref={text} x="960" y="118" textAnchor="middle" fontSize="106" fill="#FFC61A">{clockText(clockOf(st, serverNow()))}</text></g>;
}
export function Lamps({ st }) {
  const cols = st.need > 6 ? Math.ceil(st.need / 2) : st.need;
  return Array.from({ length: st.need }, (_, i) => <circle key={i} className={i < st.done ? 'uf-lit' : ''} cx={W - 62 - (cols - 1 - (i % cols)) * 72} cy={(st.need > 6 ? 58 : 82) + Math.floor(i / cols) * 66} r="25" fill={i < st.done ? '#FFC61A' : '#3B4A45'} {...LINE} />);
}
export function Banner({ fx, y = 164 }) {
  const now = useServerTime(fx.map((e) => e.at + BANNER_MS));
  const last = fx.filter((e) => banner(e) && now - e.at < BANNER_MS).at(-1);
  if (!last) return null;
  const { text, bad, big } = banner(last);
  const size = big ? 92 : 68;
  const w = text.length * size * 0.56 + 90;
  return <g key={last.id} className="uf-banner"><rect x={960 - w / 2} y={y} width={w} height={size + 34} rx="28" fill={bad ? '#FF5A45' : '#FFC61A'} {...LINE} /><T x={960} y={y + size + 1} size={size} fill={INK}>{text}</T></g>;
}

const SOUND = { fixed: playSlam, notme: playBoing, nofit: playBoing, swap: playSwap, bomb: playBombIn, out: playOut, lost: playOut, boom: playBoom, burnt: playCrunch, floor: playCrunch, vent: playSteam, vented: playPhew, steam: playBoom,
  job: playSlam, snake: playHiss, creak: playCreak, ouch: playOuch, slam: playThud, thud: playThud, slip: playBoing, under: playBoing, plugged: playClick, putin: playClick, wrong: playCrunch, lights: playClunk,
  shot: playZap, smash: playCrunch, crash: playBoom, bump: playBoom, hole: playSteam, leak: playHiss, shut: playClick, gap: playClick, seats: playSwap, button: playBombIn, press: playClick, missed: playBoing };
const WORK = { hammer: playHammer, oven: playOven, drill: playDrill, paint: playPaint };
export function useBangs(fx) {
  const last = fx.at(-1);
  const seen = useRef(last?.id ?? 0);
  useEffect(() => {
    for (const e of fx) if (e.id > seen.current) (e.what === 'worked' ? WORK[e.kind] : SOUND[e.what])?.(e.what === 'worked' ? 0.4 : 0.75);
    seen.current = last?.id ?? 0;
  }, [last?.id]);
}

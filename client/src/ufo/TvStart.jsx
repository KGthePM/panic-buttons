// This UFO Will Blow on the TV, round 3: start the ship. The clues are on a big board that
// nothing ever covers. Below it everybody with their part, and who has the page for it.
// What's on a page is never here: people have to say it.
import { useEffect } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { H, W, clockText, stations } from './ufo-state.js';
import { PARTS } from './ufo-ui.js';
import { INK, LINE, PartIcon, Person, Sign, T } from './art.jsx';
import { Banner, Clock, Lamps, useBangs } from './TvHud.jsx';
import { Ship } from './Ship.jsx';
import { Room, useDanger } from './Room.jsx';

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

// what: 0 dark, 1 on, 2 blinking. A blinking one also has rays, for whoever looks away or
// can't see it blink.
function Light({ x, what }) {
  return (
    <g transform={`translate(${x} 276)`}>
      <circle r="50" fill="#15152A" {...LINE} />
      {what === 2 && <g stroke="#FFC61A" strokeWidth="9" strokeLinecap="round">{RAYS.map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -64V-76" />)}</g>}
      {what > 0 && <g className={what === 2 ? 'uf-wink' : ''}>{what === 1 && <circle r="68" fill="#FFC61A" opacity=".28" />}<circle r="50" fill="#FFC61A" {...LINE} /><path d="M-20 -18Q-12 -32 2 -32" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" /></g>}
    </g>
  );
}
function Board({ board }) {
  const { lights, signs, name, code } = board;
  return (
    <g>
      <rect x="250" y="168" width="1420" height="268" rx="36" fill="#2B2B45" stroke={INK} strokeWidth="14" />
      <path d="M800 196V408M1262 196V408" stroke="#44446A" strokeWidth="7" />
      {lights.map((what, i) => <Light key={`${i} ${what}`} x={362 + i * 164} what={what} />)}
      {signs.map((n, i) => <g key={i} transform={`translate(${890 + i * 141} 276)`}><rect x="-62" y="-62" width="124" height="124" rx="22" fill="#F0E4C4" {...LINE} /><Sign n={n} k={1.45} /></g>)}
      <T x={1466} y={318} size={118} width={350} fill="#6CF5B0">{`${name}-${code}`}</T>
      <T x={526} y={412} size={40} fill="#C9C9E6">Lights</T><T x={1031} y={412} size={40} fill="#C9C9E6">Signs</T><T x={1466} y={412} size={40} fill="#C9C9E6">Ship’s number</T>
    </g>
  );
}
function Crew({ st, spots, how }) {
  return Object.entries(spots).map(([id, { x, size, step }]) => (
    <g key={id} transform={`translate(${x} 880)`} opacity={playerIn(st, id)?.connected === false ? 0.45 : 1}>
      <g transform={`scale(${Math.min(1, size * 1.2).toFixed(3)})`}><g className={how(id) === 'cheer' ? 'uf-hop' : ''}><Person color={colorOf(st, id)} look={lookOf(st, id)} how={how(id)} /></g></g>
      <T y={52} size={40} width={step - 14} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T>
    </g>
  ));
}
// What somebody has to fix, and who to listen to.
function PartCard({ st, id, spot }) {
  const part = st.start.parts[id];
  if (!part) return null;
  const w = Math.min(300, spot.step - 16);
  const by = st.start.reader[id];
  return (
    <g transform={`translate(${spot.x} 636)`}>
      <rect x={-w / 2} y="-52" width={w} height="104" rx="22" fill={part.ok ? '#6CF5B0' : '#FFFDF5'} {...LINE} strokeWidth="8" />
      <g transform={`translate(${-w / 2 + 42} 0)`}><PartIcon kind={part.kind} k={0.72} /></g>
      {part.ok
        ? <path d={`M8 2L26 22L62 -22`} fill="none" stroke="#0B7A44" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
        : <><T x={36} y={-6} size={40} width={w - 96} fill={INK}>{PARTS[part.kind]}</T><T x={36} y={34} size={30} width={w - 96} fill="#8A4B00">{by ? `ask ${nameIn(st, by)}` : '…'}</T></>}
    </g>
  );
}

export default function TvStart({ st }) {
  const fx = useGame((s) => s.ufo.fx);
  useBangs(fx);
  const now = useServerTime(fx.map((e) => e.at + 380));
  const level = useDanger(st);
  const hit = fx.some((e) => e.cost > 0 && now - e.at < 380);
  const { board, parts } = st.start;
  const spots = stations(st.crew.filter((id) => playerIn(st, id)));
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Start the ship">
        {/* Nothing else may blink here: people look for lights that do. */}
        <g className={`uf-calm ${hit ? 'uf-shake' : ''}`}>
          <Room level={level} calm />
          <Crew st={st} spots={spots} how={(id) => (parts[id]?.ok ? 'cheer' : 'work')} />
          {Object.entries(spots).map(([id, spot]) => <PartCard key={id} st={st} id={id} spot={spot} />)}
        </g>
        {board && <Board board={board} />}
        <T x={400} y={100} size={56} width={700} edge={12}>Read it out loud!</T>
        <Lamps st={st} />
        <Clock st={st} sound />
        <Banner fx={fx} y={450} />
      </svg>
    </div>
  );
}

// The rest: who reads to whom. They stand in a circle, everybody next to who they read to.
export function StartRest({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const spots = stations(st.crew.filter((id) => playerIn(st, id)));
  const arrows = Object.entries(st.start.reader).filter(([to, by]) => spots[to] && spots[by]);
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Before start the ship">
        <Ship />
        <T x={960} y={92} size={92} edge={16}>3. Start the ship</T>
        <T x={960} y={156} size={48} edge={12}>Read it out loud. Do what you hear!</T>
        <g transform="translate(1660 100)"><circle r="68" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={34} size={94} fill="#FFC61A">{Math.max(1, secondsLeft ?? 1)}</T></g>
        <g transform="translate(270 96)"><rect x="-170" y="-60" width="340" height="120" rx="28" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={-14} size={32}>Saved time</T><T y={42} size={54} fill="#FFC61A">{clockText(st.left)}</T></g>
        <g transform="translate(960 300)">
          <path d="M-430 -86H150Q176 -86 176 -60V60Q176 86 150 86H-370L-440 124L-424 74Q-456 70 -456 56V-60Q-456 -86 -430 -86Z" fill="#FFFDF5" {...LINE} strokeWidth="9" />
          <T x={-140} y={-14} size={50} width={580} fill={INK}>“Any light blinking?</T><T x={-140} y={48} size={50} width={580} fill={INK}>Lever UP. None? DOWN.”</T>
          <path d="M206 0H280M256 -26L284 0L256 26" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(388 6)"><PartIcon kind="lever" k={2} /></g>
        </g>
        <g transform="translate(0 -46)">{arrows.map(([to, by]) => {
          const [a, b] = [spots[by].x, spots[to].x];
          const dir = Math.sign(b - a);
          const up = Math.abs(b - a) > spots[to].step * 1.5; // the one that closes the circle goes over the top
          const [x1, x2] = [a + dir * 22, b - dir * 22];
          const y = up ? 500 : 620;
          return <g key={to} fill="none" stroke={colorOf(st, by)} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">{[INK, null].map((c, i) => <path key={i} {...(c ? { stroke: c, strokeWidth: 25 } : {})} d={`M${x1} 676C${x1} ${y} ${x2} ${y} ${x2} 672M${x2 - 18} 652L${x2} 676L${x2 + 18} 652`} />)}</g>;
        })}
        <Crew st={st} spots={spots} how={() => 'idle'} /></g>
      </svg>
    </div>
  );
}

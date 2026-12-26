// This UFO Will Blow on the TV. Round 1: everybody stands at their machine, and parts fly
// across the room. Above them the clock, what the engine wants and what's fixed. There are
// no secrets in this round. It says what went wrong, never who did it.
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { H, HOT_MS, W, clockOf, clockText, flight, machinesOf, stations } from './ufo-state.js';
import { NAMES, banner, bubble, endTitle, tallyOf } from './ufo-ui.js';
import { Cow, INK, Icon, LINE, Lump, Needs, Part, Person, T } from './art.jsx';
import { playAlarm, playBoing, playBombIn, playBoom, playCrunch, playDrill, playHammer, playOut, playOven, playPaint, playPhew, playRuns, playSlam, playSteam, playSwap } from './ufoSounds.js';

const BANNER_MS = 1_500;
const BUBBLE_MS = 1_500;

export default function TvUfo({ st }) {
  if (st.phase === 'GAME_END' || (st.phase === 'OVER' && st.outcome === 'boom')) return <End st={st} />;
  return st.phase === 'REST' ? <Rest st={st} /> : <Line st={st} />;
}
const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;

const Wall = () => (
  <g>
    <rect width={W} height={H} fill="#BFE6D3" /><path d={`M0 0H${W}V130Q960 230 0 130Z`} fill="#8CC9B0" />
    <g stroke="#9AD0BA" strokeWidth="8"><path d={`M0 380H${W}M0 590H${W}M480 170V750M960 190V750M1440 170V750`} /></g>
    <path d={`M0 750H${W}V${H}H0Z`} fill="#F0E4C4" /><path d={`M0 750H${W}`} stroke={INK} strokeWidth="10" />
  </g>
);

// ---------- machines and people ----------
// Somebody can have several machines. Then they're smaller, side by side.
function places(st, spots) {
  return st.units.filter((u) => spots[u.by]).map((u) => {
    const mine = st.units.filter((q) => q.by === u.by);
    const { x, size, step } = spots[u.by];
    const each = Math.min(size, (step - 16) / (mine.length * 252));
    return { ...u, x: x + (mine.indexOf(u) - (mine.length - 1) / 2) * 252 * each, size: each };
  });
}
function Machines({ st, spots, fx }) {
  const now = useServerTime(fx.map((e) => e.at + 450));
  return places(st, spots).map((u) => {
    const busy = fx.some((e) => ['worked', 'fixed', 'out'].includes(e.what) && e.by === u.by && u.kinds.includes(e.kind ?? { fixed: 'engine', out: 'airlock' }[e.what]) && now - e.at < 450);
    const two = u.kinds.length > 1;
    return (
      <g key={u.u} className="uf-machine" style={{ transform: `translate(${u.x}px, 440px) scale(${u.size})` }}>
        <g className={busy ? 'uf-busy' : ''}>
          <rect x="-122" y="-130" width="244" height="262" rx="34" fill="#2B2B45" stroke={INK} strokeWidth="14" />
          {u.kinds.map((k, i) => <g key={k} transform={`translate(${two ? (i ? 58 : -58) : 0} -30) scale(${two ? 1.25 : 1.85})`}><Icon kind={k} /></g>)}
          {u.kinds.map((k, i) => <T key={k} x={two ? (i ? 58 : -58) : 0} y={98} size={two ? 32 : 46} width={two ? 108 : 210}>{NAMES[k]}</T>)}
        </g>
      </g>
    );
  });
}
function Crew({ st, spots, how = () => 'idle' }) {
  return Object.entries(spots).map(([id, { x, size, step }]) => (
    <g key={id} transform={`translate(${x} 880)`} opacity={playerIn(st, id)?.connected === false ? 0.45 : 1}>
      <g transform={`scale(${Math.min(1, size * 1.2).toFixed(3)})`}><g className={how(id) === 'work' ? 'uf-hop' : ''}><Person color={colorOf(st, id)} look={lookOf(st, id)} how={how(id)} /></g></g>
      <T y={52} size={40} width={step - 14} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T>
    </g>
  ));
}

// ---------- parts ----------
const fuse = (p, now) => String(Math.max(0, Math.ceil((p.bomb - now) / 1000)));
// Counts by itself: the picture is only drawn again when something really changes.
function Fused({ p, paused, ...more }) {
  const ref = useRef(null);
  useFrame((now) => { if (ref.current && !paused) ref.current.textContent = fuse(p, now); });
  return <Part p={p} textRef={ref} fuse={fuse(p, serverNow())} {...more} />;
}
function Flying({ p, spots, paused }) {
  const g = useRef(null);
  const from = spots[p.fly.from]?.x;
  const to = spots[p.fly.to] ?? { x: W / 2, size: 1 };
  const place = (now) => {
    const k = flight(p.fly, now);
    const x = from === undefined ? to.x : from + (to.x - from) * k;
    const y = from === undefined ? -80 + 702 * k * k : 622 - Math.sin(k * Math.PI) * 220;
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${p.bomb ? 0 : ((p.fly.back ? -1 : 1) * k * 360).toFixed(0)}) scale(${0.95 * Math.max(0.75, to.size)})`;
  };
  useFrame((now) => { if (g.current && !paused) g.current.setAttribute('transform', place(now)); });
  return <g ref={g} transform={place(serverNow())}>{p.bomb ? <Fused p={p} paused={paused} /> : <Part p={p} needs={false} />}</g>;
}
// The one they work on in front of them, the rest in a pile next to them.
function Held({ st, id, spot, paused }) {
  const mine = st.parts.filter((p) => p.at === id);
  const { x, size, step } = spot;
  return mine.slice(0, 6).map((p, i) => (
    <g key={p.n} className="uf-put" style={{ transform: `translate(${x + (i ? step * 0.31 : 0)}px, ${i ? 868 - i * 46 * Math.max(0.8, size) : 622}px) scale(${(i ? 0.5 : 0.82) * Math.max(0.72, size)})` }}>
      {p.bomb ? <Fused p={p} paused={paused} /> : <Part p={p} needs={!i} />}
    </g>
  ));
}

function Bubbles({ fx, spots }) {
  const now = useServerTime(fx.map((e) => e.at + BUBBLE_MS));
  const last = new Map(fx.filter((e) => bubble(e) && spots[e.by] && now - e.at < BUBBLE_MS).map((e) => [e.by, e]));
  return [...last.values()].map((e) => {
    const text = bubble(e);
    const w = text.length * 21 + 50;
    const { x } = spots[e.by];
    const cx = Math.min(W - 14 - w / 2, Math.max(w / 2 + 14, x));
    return <g key={e.id} className="uf-says"><g {...LINE}><path d={`M${x - 16} 604L${x} 640L${x + 16} 604`} fill="#fff" /><rect x={cx - w / 2} y="542" width={w} height="66" rx="24" fill="#fff" /><path d={`M${x - 13} 606H${x + 13}`} stroke="#fff" /></g><T x={cx} y={589} size={38} fill={INK}>{text}</T></g>;
  });
}

// ---------- the top ----------
function Clock({ st, sound = false }) {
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
function Wants({ st }) {
  const n = st.wants.length;
  const step = Math.min(182, 740 / Math.max(1, n));
  return (
    <g transform="translate(30 0)">
      <g transform="translate(0 18)"><rect width={n * step + 14} height="184" rx="26" fill="#6FB6FF" stroke={INK} strokeWidth="9" /><T x={(n * step + 14) / 2} y={36} size={30} fill={INK}>The engine wants</T></g>
      {st.wants.map((w, i) => <g key={i} transform={`translate(${7 + (i + 0.5) * step} 126)`}><rect x={-step / 2 + 7} y="-62" width={step - 14} height="130" rx="16" fill="#2B2B45" stroke={INK} strokeWidth="6" /><g transform="translate(0 -18) scale(.84)"><Lump has={w} /></g><Needs p={{ recipe: w, todo: w }} y={44} k={Math.min(0.8, (step - 24) / (w.length * 46 + 10))} /></g>)}
    </g>
  );
}
function Lamps({ st }) {
  const cols = st.need > 6 ? Math.ceil(st.need / 2) : st.need;
  return Array.from({ length: st.need }, (_, i) => <circle key={i} className={i < st.done ? 'uf-lit' : ''} cx={W - 62 - (cols - 1 - (i % cols)) * 72} cy={(st.need > 6 ? 58 : 82) + Math.floor(i / cols) * 66} r="25" fill={i < st.done ? '#FFC61A' : '#3B4A45'} {...LINE} />);
}
function Banner({ fx }) {
  const now = useServerTime(fx.map((e) => e.at + BANNER_MS));
  const last = fx.filter((e) => banner(e) && now - e.at < BANNER_MS).at(-1);
  if (!last) return null;
  const { text, bad, big } = banner(last);
  const size = big ? 92 : 68;
  const w = text.length * size * 0.56 + 90;
  return <g key={last.id} className="uf-banner"><rect x={960 - w / 2} y="164" width={w} height={size + 34} rx="28" fill={bad ? '#FF5A45' : '#FFC61A'} {...LINE} /><T x={960} y={164 + size + 1} size={size} fill={INK}>{text}</T></g>;
}
function VentPanel({ st }) {
  const { vent } = st;
  if (!vent) return null;
  return (
    <div className="uf-vent">
      <div className="uf-steam" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ left: `${i * 15 - 6}%`, animationDelay: `${-i * 0.7}s` }} />)}</div>
      <section><div><h2>{vent.since ? 'Don’t let go!' : 'Hold the vent!'}</h2><ul>{vent.who.map((id) => <li key={id} className={vent.hands.includes(id) ? 'on' : ''} style={{ '--pc': colorOf(st, id) }}>{nameIn(st, id)}</li>)}</ul></div><i key={vent.since ?? 'none'} className={vent.since ? 'run' : ''} /></section>
    </div>
  );
}

// ---------- the round ----------
function Line({ st }) {
  const fx = useGame((s) => s.ufo.fx);
  const { paused } = st.timer;
  const spots = stations(st.crew.filter((id) => playerIn(st, id)));
  useBangs(fx);
  const over = st.phase === 'OVER';
  const now = useServerTime(fx.map((e) => e.at + 380));
  const hit = fx.filter((e) => e.cost > 0 && now - e.at < 380).at(-1);
  const how = (id) => (over ? 'cheer' : st.vent?.hands.includes(id) || st.parts.some((p) => p.at === id) ? 'work' : 'idle');
  useEffect(() => { if (over) playRuns(0.9); }, [over]);
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The repair line">
        <g className={hit ? 'uf-shake' : ''}>
          <Wall />
          {st.crew.length < 5 && <g transform="translate(1840 742) scale(.62)"><Cow /></g>}
          <Machines st={st} spots={spots} fx={fx} />
          <Crew st={st} spots={spots} how={how} />
          {!over && Object.entries(spots).map(([id, spot]) => <Held key={id} st={st} id={id} spot={spot} paused={paused} />)}
          {!over && st.parts.filter((p) => p.fly).map((p) => <Flying key={`${p.n} ${p.fly.at}`} p={p} spots={spots} paused={paused} />)}
          <Bubbles fx={fx} spots={spots} />
        </g>
        {!over && <Wants st={st} />}
        <Lamps st={st} />
        <Clock st={st} sound />
        {over ? <g className="uf-banner"><rect x="460" y="172" width="1000" height="140" rx="34" fill="#FFC61A" {...LINE} /><T x={960} y={276} size={112} fill={INK}>{endTitle(st).title}</T></g> : <Banner fx={fx} />}
      </svg>
      {!over && <VentPanel st={st} />}
    </div>
  );
}
const SOUND = { fixed: playSlam, notme: playBoing, nofit: playBoing, swap: playSwap, bomb: playBombIn, out: playOut, lost: playOut, boom: playBoom, burnt: playCrunch, floor: playCrunch, vent: playSteam, vented: playPhew, steam: playBoom };
const WORK = { hammer: playHammer, oven: playOven, drill: playDrill, paint: playPaint };
function useBangs(fx) {
  const last = fx.at(-1);
  const seen = useRef(last?.id ?? 0);
  useEffect(() => {
    for (const e of fx) if (e.id > seen.current) (e.what === 'worked' ? WORK[e.kind] : SOUND[e.what])?.(e.what === 'worked' ? 0.4 : 0.75);
    seen.current = last?.id ?? 0;
  }, [last?.id]);
}

// ---------- the rest ----------
const EXAMPLE = [[], ['hammer'], ['hammer', 'oven']];
function Rest({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const spots = stations(st.crew.filter((id) => playerIn(st, id)));
  const arrow = (x) => <path d={`M${x - 26} 262H${x + 22}M${x + 4} 242L${x + 24} 262L${x + 4} 282`} fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <div className="uf-tv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Before the repair line">
        <Wall />
        <T x={960} y={92} size={92} edge={16}>1. The repair line</T>
        <T x={960} y={158} size={48} fill={INK}>Do your bit. Flick it to the next!</T>
        {EXAMPLE.map((has, i) => <g key={i} transform={`translate(${520 + i * 250} 258) scale(1.05)`}><Lump has={has} /></g>)}
        {[0, 1, 2].map((i) => <g key={i}>{arrow(645 + i * 250)}</g>)}
        <g transform="translate(1270 258) scale(1.2)"><Icon kind="engine" /></g>
        <g transform="translate(1500 252)"><circle r="68" fill={INK} stroke="#FFC61A" strokeWidth="9" /><T y={34} size={94} fill="#FFC61A">{Math.max(1, secondsLeft ?? 1)}</T></g>
        <g transform="translate(0 50)"><Machines st={st} spots={spots} fx={[]} /></g>
        <Crew st={st} spots={spots} how={(id) => (machinesOf(st, id).length > 1 ? 'work' : 'idle')} />
      </svg>
    </div>
  );
}

// ---------- the end ----------
// Home is three rounds away. For now: it runs, or everybody floats in a bubble of their own.
function End({ st }) {
  const boom = st.outcome === 'boom';
  const { title, sub } = endTitle(st);
  useEffect(() => { if (st.phase === 'OVER') playBoom(1); }, []);
  const ids = (st.crew.length ? st.crew : st.players.filter((p) => !p.pending).map((p) => p.id)).filter((id) => playerIn(st, id));
  const spots = stations(ids);
  return (
    <div className={`uf-tv end ${boom ? 'boom' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {boom ? <Space /> : <Wall />}
        {ids.map((id, i) => {
          const { x, size, step } = spots[id];
          const k = size * 1.15;
          return boom
            ? <g key={id} transform={`translate(${x} ${i % 2 ? 735 : 650})`}><g className="uf-float" style={{ animationDelay: `${-i * 0.9}s` }}><g transform={`rotate(${(i * 47) % 50 - 25}) scale(${(k * 0.9).toFixed(3)}) translate(0 90)`}><Person color={colorOf(st, id)} look={lookOf(st, id)} how="float" /></g><circle r={128 * k} fill="#CFF4F2" fillOpacity=".2" stroke="#CFF4F2" strokeWidth="6" /><T y={128 * k + 40} size={36} width={step - 10} edge={9} fill={colorOf(st, id)}>{nameIn(st, id)}</T></g></g>
            : <g key={id} transform={`translate(${x} 880)`}><g transform={`scale(${k})`}><g className="uf-hop" style={{ animationDelay: `${-i * 0.13}s` }}><Person color={colorOf(st, id)} look={lookOf(st, id)} how={st.outcome ? 'cheer' : 'idle'} /></g></g><T y={52} size={40} width={step - 14} edge={10} fill={colorOf(st, id)}>{nameIn(st, id)}</T></g>;
        })}
        {boom && <g transform="translate(1660 470) rotate(-18) scale(.8)"><Cow /></g>}
      </svg>
      <section>
        <h1>{title}</h1>
        {st.outcome === 'fixed' && <p className="uf-left"><b>{clockText(st.left)}</b> left on the clock</p>}
        {st.phase === 'GAME_END' && <><p>{sub}</p><ul className="uf-tally">{tallyOf(st).map(([n, what]) => <li key={what}><b>{n}</b> {what}</li>)}</ul></>}
      </section>
    </div>
  );
}
const Space = () => <g><rect width={W} height={H} fill="#1B1B3A" /><g fill="#fff">{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 397) % W} cy={(i * 211) % H} r={2 + (i % 3)} opacity=".7" />)}</g></g>;

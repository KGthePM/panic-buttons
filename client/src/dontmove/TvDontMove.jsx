// Don't Move on the TV: a street at night, one lane per player, and the Night
// Watchman at the far end. React says what exists; useFrame moves it.
import { TeamBadge, TeamMark, endTitle, lookOf } from '../teams/teams.jsx';
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, listNames, nameIn, signed } from '../words.js';
import { TRACK, dragAt, guardStage, headTurn, isDown, isLocked, momentsOf, placeAt } from './move-state.js';
import { closeCall, lockLine, outcome, placeOf, raceTitle, ranked } from './move-ui.js';
import { EYE_Y, FACING, Item, Runner, Watchman, beamOf, poseRunner, poseWatchman } from './figures.jsx';
import HostCaption from '../tv/HostCaption.jsx';
import { useHost } from './useHost.js';
import { Pea } from './PhoneDontMove.jsx';
import { playAlarm, playDoom, playDragged, playLook, playPea, playTappedOut, playThunk, playTwitch, playPing, playRocket, playWon, playZap, useFootsteps } from './moveSounds.js';

const W = 1920;
const H = 968;
const ROAD = 316; // where the road begins
const START = 340;
const FINISH = 1530;
const GUARD = { x: 1722, y: 934, k: 1.06 };
const EYE = { x: GUARD.x, y: GUARD.y + EYE_Y * GUARD.k, r: 72 * GUARD.k };
// Where its eye is when it looks down the street: the laser starts there.
const LENS = EYE.x + Math.sin((FACING * Math.PI) / 180) * EYE.r;
const xOf = (d) => START + (d / TRACK) * (FINISH - START);
const VOL = 0.6;
const WHISTLE_SHOWN = 2_600;

export default function TvDontMove({ st }) {
  useHost(st);
  let screen = <Street key={st.round} st={st} />;
  if (st.phase === 'INTRO') screen = <Intro st={st} />;
  if (st.phase === 'GAME_END') screen = <End st={st} />;
  if (st.phase === 'BREAK') screen = <Break key={st.round} st={st} />;
  return <>{screen}<HostCaption className={`dm-host ${st.phase.toLowerCase()}`} /></>;
}

// ---------- the intro ----------
// Nell talks, everybody lines up, and the Watchman has a look at them now and then.
function Intro({ st }) {
  const bot = useRef({});
  const beam = useRef(null);
  const began = useRef(null);
  useFrame((t) => {
    began.current ??= t;
    const at = began.current + 3_500 + Math.floor((t - began.current) / 8_000) * 8_000;
    const turn = headTurn({ kind: 'turn', at, face: at + 900, back: at + 2_900 }, t);
    poseWatchman(bot.current, turn);
    const b = beamOf(turn, EYE, { left: -40, top: ROAD, bottom: H });
    beam.current.style.opacity = b ? b.bright * 0.92 : 0;
    if (b) beam.current.setAttribute('points', b.points);
  });
  const gap = Math.min(150, 1_400 / st.players.length);
  return (
    <div className="dm-tv dm-intro">
      <svg className="dm-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Houses />
        <rect y={ROAD} width={W} height={H - ROAD} fill="#1D3B42" />
        <polygon ref={beam} className="dm-beam" points="0,0" />
        <rect y={ROAD - 14} width={W} height="16" fill="#161310" />
        {st.players.map((p, i) => <g key={p.id} transform={`translate(${110 + i * gap} 740) scale(1.5)`}><StillRunner color={colorOf(st, p.id)} /></g>)}
        <g transform={`translate(${GUARD.x} ${GUARD.y}) scale(${GUARD.k})`}><Watchman parts={bot} /></g>
      </svg>
      <h1>Don’t Move</h1>
    </div>
  );
}

// ---------- the street ----------
function Street({ st }) {
  const move = useGame((s) => s.move);
  const { guard, caughts, lastCaught, whistleAt, tire } = move;
  const live = st.phase === 'LIVE' && !st.timer.paused;
  const over = st.phase === 'FINISH';
  const tapped = over && st.result?.why === 'finish';
  const ids = st.players.map((p) => p.id).filter((id) => move.runners[id]);
  const lane = Math.min(150, 610 / Math.max(1, ids.length));
  const top = ROAD + 22 + (610 - lane * ids.length) / 2;
  const size = Math.min(1.55, (lane * 1.22) / 100);
  const feet = (i) => top + lane * (i + 1) - Math.min(18, lane * 0.16);

  const now = useServerTime([...momentsOf(guard), (whistleAt ?? 0) + WHISTLE_SHOWN]);
  const stage = live ? guardStage(guard, now) : 'away';
  const whistling = live && whistleAt && now < whistleAt + WHISTLE_SHOWN;

  const bot = useRef({});
  const beam = useRef(null);
  const people = useRef({}); // id -> { g, shadow, parts }
  const partsOf = (id) => (people.current[id] ??= { parts: { current: {} } });
  useFrame((t) => {
    const turn = over ? (tapped ? 0 : 1) : headTurn(guard, t);
    poseWatchman(bot.current, turn, tapped);
    const b = tapped ? null : beamOf(turn, EYE, { left: -40, top: ROAD, bottom: H });
    beam.current.style.opacity = b ? b.bright * 0.92 : 0;
    if (b) beam.current.setAttribute('points', b.points);
    const m = useGame.getState().move;
    ids.forEach((id, i) => {
      const r = m.runners[id];
      const el = people.current[id];
      if (!r || !el?.g) return;
      const drag = dragAt(m.caughts[id], r, t);
      const d = drag ? drag.d : placeAt(r, m.guard, t);
      const how = drag ? (drag.held ? 'caught' : 'drag') : r.out ? (t < (m.caughts[id]?.at ?? 0) + 900 ? 'caught' : 'out') : isDown(r, id, m.guard, t) ? 'out' : t < (m.caughts[id]?.at ?? 0) + 500 ? 'caught' : 'run';
      const moving = how === 'run' && !!r.from && d < TRACK && guardStage(m.guard, t) !== 'look';
      const flat = how === 'drag' ? ` translate(-30 -14) rotate(-84)` : '';
      el.g.setAttribute('transform', `translate(${xOf(d)} ${feet(i)}) scale(${size})${flat}`);
      el.shadow.setAttribute('transform', `translate(${xOf(d)} ${feet(i)}) scale(${size})`);
      el.shadow.style.opacity = turn > 0.85 && !tapped ? 0.6 : 0;
      poseRunner(el.parts.current, { d, how, moving });
      el.lock.style.display = live && isLocked(st.lock, id, m.guard, t) ? '' : 'none';
      el.wind.style.display = moving && r.k > 1 ? '' : 'none';
    });
  });

  useStreetSounds({ tire, rockets: ids.filter((id) => move.runners[id].k > 2).length, st, stage, guard, lastCaught, whistleAt, tapped, live, running: ids.some((id) => move.runners[id].from) });
  return (
    <div className={`dm-tv ${stage} ${st.roundType === 'sudden' ? 'sudden' : ''}`} data-stage={stage} data-n={guard?.n ?? 0}>
      <svg className="dm-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Houses />
        <rect y={ROAD} width={W} height={H - ROAD} fill="#1D3B42" />
        <polygon ref={beam} className="dm-beam" points="0,0" />
        <rect y={ROAD - 14} width={W} height="16" fill="#161310" />
        {ids.map((id, i) => i > 0 && <path key={id} d={`M${START - 10} ${top + lane * i} H${FINISH}`} className="dm-lane" />)}
        <path d={`M${START - 34} ${top} V${top + lane * ids.length}`} stroke="#FFFDF5" strokeWidth="10" />
        <Checkers x={FINISH + 26} y={top} h={lane * ids.length} />
        {ids.map((id, i) => {
          const name = nameIn(st, id);
          const h = Math.min(62, lane - 10);
          return (
            <g key={id} transform={`translate(24 ${top + lane * (i + 0.5) - h / 2})`} opacity={move.runners[id].out || !playerIn(st, id)?.connected ? 0.45 : 1}>
              <rect width="258" height={h} rx="12" fill={colorOf(st, id)} stroke="#161310" strokeWidth="6" />
              <text className="dm-name" x="129" y={h / 2} fontSize={fit(name, h * 0.62, lookOf(st, id) ? 180 : 236)}>{name}</text>
              <TeamMark look={lookOf(st, id)} x={14} y={h / 2} r={Math.min(28, h * 0.5)} />
              {move.runners[id].item && <g key={move.runners[id].item} transform={`translate(232 ${h / 2 - 28}) scale(.93)`}><g className="dm-got"><circle cx="30" cy="30" r="37" fill="#FFFDF5" stroke="#161310" strokeWidth="5" /><Item item={move.runners[id].item} /></g></g>}
            </g>
          );
        })}
        <g transform={`translate(${GUARD.x} ${GUARD.y}) scale(${GUARD.k})`}><Watchman parts={bot} /></g>
        {ids.map((id, i) => {
          const hit = caughts[id];
          return hit && now < hit.at + 2_000 ? <ellipse key={`${id}${hit.n}`} className="dm-lock" cx={xOf(hit.d)} cy={feet(i) - 46 * size} rx={86 * size} ry={74 * size} /> : null;
        })}
        {ids.map((id) => <g key={id} ref={(el) => { partsOf(id).shadow = el; }} style={{ opacity: 0 }}><path d="M-8 -4 L-150 6 Q-172 -6 -150 -14 L10 -12 Z" fill="#161310" /></g>)}
        {ids.map((id) => (
          <g key={id} className={move.runners[id].out ? 'dm-out' : ''} ref={(el) => { partsOf(id).g = el; }}>
            <path ref={(el) => { partsOf(id).wind = el; }} className="dm-wind" d="M-44 -78 H-92 M-40 -54 H-118 M-44 -30 H-84" style={{ display: 'none' }} />
            <g ref={(el) => { partsOf(id).lock = el; }} className="dm-padlock" style={{ display: 'none' }}><path d="M46 -62 V-78 A15 15 0 0 1 76 -78 V-62" fill="none" /><rect x="38" y="-62" width="46" height="38" rx="7" fill="#FFC61A" /><path d="M61 -48 V-38" /></g>
            <Runner color={move.runners[id].out ? '#8B9296' : colorOf(st, id)} parts={partsOf(id).parts} />
          </g>
        ))}
        {ids.map((id, i) => {
          const hit = caughts[id];
          return hit && now < hit.at + 2_000 ? <Laser key={`${id}${hit.n}`} x={xOf(hit.d)} y={feet(i) - 56 * size} size={size} saved={hit.saved} /> : null;
        })}
        {tire && ids.includes(tire.id) && (
          <g key={tire.at} className="dm-tire" style={{ '--x0': `${xOf(tire.from)}px`, '--y0': `${feet(ids.indexOf(tire.by)) - 26 * size}px`, '--x1': `${xOf(tire.to)}px`, '--y1': `${feet(ids.indexOf(tire.id)) - 26 * size}px` }}><g><g transform={`scale(${size}) translate(-30 -30)`}><Item item="tire" /></g></g></g>
        )}
        {ids.map((id, i) => {
          const hit = caughts[id];
          if (!hit) return null;
          const type = Math.min(104, Math.max(58, lane * 0.8));
          return <text key={`${id}${hit.n}`} className={`dm-caught ${hit.saved ? 'saved' : ''}`} x={Math.min(FINISH - 190, Math.max(START + 230, xOf(hit.d) + 60))} y={feet(i) - 34 * size} fontSize={type}>{hit.saved ? 'Saved!' : hit.out ? 'Out!' : 'Caught!'}</text>;
        })}
      </svg>
      <div className="dm-edge" />
      {live && <Clock timer={st.timer} />}
      {stage === 'warn' && <b className="dm-word">Let go!</b>}
      {stage === 'look' && <b className="dm-word">Don’t move</b>}
      {stage === 'fake' && <b className="dm-q">?</b>}
      {whistling && <div className="dm-blown"><Pea /><b>Whistle!</b></div>}
      {st.phase === 'READY' && <Ready st={st} />}
      {over && <Over st={st} />}
    </div>
  );
}

// From its eye to whoever it caught.
const SPARKS = 'M0 -70 L14 -24 L58 -44 L28 -4 L74 20 L24 22 L18 70 L-8 28 L-50 52 L-28 10 L-76 -6 L-28 -16 L-46 -56 L-12 -28 Z';
const Laser = ({ x, y, size, saved }) => (
  <g className="dm-laser">
    {saved && <path className="dm-bounce" pathLength="1" d={`M${x} ${y} L${x + 420} ${-60}`} stroke="#BFE9F5" strokeWidth="22" />}
    <path pathLength="1" d={`M${LENS} ${EYE.y} L${x} ${y}`} stroke="#E3201B" strokeWidth="34" />
    <path pathLength="1" d={`M${LENS} ${EYE.y} L${x} ${y}`} stroke="#FFFDF5" strokeWidth="12" />
    <g transform={`translate(${x} ${y}) scale(${size * 0.62})`}><path className="dm-sparks" d={SPARKS} /></g>
  </g>
);

function useStreetSounds({ tire, rockets, st, stage, guard, lastCaught, whistleAt, tapped, live, running }) {
  useFootsteps(live && running && stage !== 'look', 0.3);
  useEffect(() => {
    if (stage === 'warn') playAlarm(VOL, guard.face - serverNow());
    if (stage === 'fake') playTwitch(VOL);
    if (stage === 'look') playLook(VOL);
  }, [stage, guard?.n]);
  useEffect(() => {
    if (!lastCaught || serverNow() - lastCaught.at > 1_000) return undefined;
    playZap(0.7);
    if (lastCaught.saved) { playPing(0.8); return undefined; }
    playThunk(0.9);
    if (lastCaught.out) return undefined;
    const t = setTimeout(() => playDragged(VOL), 750);
    return () => clearTimeout(t);
  }, [lastCaught]);
  useEffect(() => { if (tire && serverNow() - tire.at < 1_000) playThunk(0.8); }, [tire]);
  useEffect(() => { if (rockets) playRocket(VOL); }, [rockets]);
  useEffect(() => { if (whistleAt && serverNow() - whistleAt < 1_000) playPea(VOL); }, [whistleAt]);
  useEffect(() => { if (st.phase === 'FINISH') (tapped ? playTappedOut : playWon)(0.8); }, [st.phase]);
}

const HOUSES = [[-20, 250, 176], [230, 190, 226], [420, 280, 150], [700, 210, 208], [910, 250, 160], [1160, 180, 236], [1340, 260, 180], [1600, 340, 214]];
const Houses = () => (
  <g>
    <rect width={W} height={ROAD} fill="#0F2429" />
    {HOUSES.map(([x, w, h], i) => (
      <g key={x}>
        <path d={`M${x} ${ROAD} V${ROAD - h} L${x + w / 2} ${ROAD - h - (i % 2 ? 54 : 20)} L${x + w} ${ROAD - h} V${ROAD} Z`} fill={i % 2 ? '#1A3940' : '#163037'} />
        {[0.2, 0.6].map((f, j) => <g key={f}><rect x={x + w * f} y={ROAD - h + 34} width="40" height="56" rx="4" fill={(i * 3 + j) % 7 === 2 ? '#FFC61A' : '#0F2429'} /><path d={`M${x + w * f + 20} ${ROAD - h + 34} v56`} stroke={i % 2 ? '#1A3940' : '#163037'} strokeWidth="5" /></g>)}
      </g>
    ))}
  </g>
);
const Checkers = ({ x, y, h }) => {
  const n = Math.max(2, Math.round(h / 24));
  const s = h / n;
  return <g>{Array.from({ length: n * 2 }, (_, i) => <rect key={i} x={x + (i % 2) * 20} y={y + Math.floor(i / 2) * s} width="20" height={s} fill={(Math.floor(i / 2) + (i % 2)) % 2 ? '#161310' : '#FFFDF5'} />)}</g>;
};

function Clock({ timer }) {
  const { secondsLeft } = useClock(timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 5) playTick(0.5); }, [secondsLeft]);
  return <div className={`dm-clock ${secondsLeft <= 10 ? 'late' : ''}`} role="timer">{secondsLeft}</div>;
}

function Ready({ st }) {
  const { secondsLeft } = useClock(st.timer);
  const n = Math.min(3, Math.max(1, secondsLeft ?? 3));
  const final = st.roundType === 'sudden';
  useEffect(() => { if (final) playDoom(0.9); }, []);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const boosted = st.boost && nameIn(st, st.boost);
  const title = final ? 'Sudden Death' : raceTitle(st).replace(/^r/, 'R');
  return (
    <div className="dm-ready">
      <h1>{title}</h1>
      {!(boosted && st.lock) && <p>{final ? 'Double points. Caught means out.' : st.round === 1 ? 'Hold to run. Let go before it looks.' : st.sprint && st.round === 3 ? 'Long runs win you an item.' : 'Caught? Whistle, and it turns round.'}</p>}
      {boosted && <p><b style={{ color: colorOf(st, st.boost) }}>{boosted}</b> starts extra fast!</p>}
      {st.lock && <p><b style={{ color: colorOf(st, st.lock.id) }}>{nameIn(st, st.lock.id)}</b> is locked out for 3 seconds!</p>}
      <b key={n}>{n}</b>
    </div>
  );
}

function Over({ st }) {
  const { title, sub } = outcome(st);
  return <div className="dm-ready dm-over"><h1 style={{ fontSize: fit(title, 170, 1400) }}>{title}</h1><p>{sub}</p></div>;
}

// ---------- between races ----------
function Rows({ st, order = [] }) {
  const rows = ranked(st);
  return (
    <ol className="dm-rows" style={{ '--n': rows.length }}>
      {rows.map((p) => {
        const o = order.find((x) => x.id === p.id);
        return (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span className="dm-place">{placeOf(st, p)}</span>
            <b style={{ fontSize: fit(p.name, 44, 330) }}><TeamBadge st={st} id={p.id} />{p.name}</b>
            <span className="dm-extra">{o?.coldFeet && <i>Cold Feet +1</i>}{o?.whistle && <i>Whistle +1</i>}</span>
            <span className="dm-plus">{o ? signed(o.points) : ''}</span>
            <span className="dm-total">{p.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Break({ st }) {
  const { closest, order } = st.result ?? {};
  const target = st.handicap?.target;
  useEffect(() => { if (target) playThunk(0.9); }, [target]);
  return (
    <div className="dm-tv dm-break">
      <section className="dm-replay">
        <h1>{closest ? 'Closest call' : 'No close calls'}</h1>
        {closest ? <Replay st={st} call={closest} /> : <svg className="dm-slowmo" viewBox="0 0 860 560" aria-hidden="true"><g transform="translate(430 548) scale(.62)"><Watchman still={0} /></g></svg>}
        {closest && <p><b style={{ color: colorOf(st, closest.id) }}>{nameIn(st, closest.id)}</b><br />{closeCall(closest.margin)}<br />Starts the next one extra fast!</p>}
      </section>
      <Rows st={st} order={order} />
      {st.handicap && <div className={`dm-lockline ${target ? 'done' : ''}`}>{lockLine(st)}</div>}
    </div>
  );
}

// That moment again, at less than half speed: the light comes round, they let go.
const SLOW = 0.42;
function Replay({ st, call }) {
  const bot = useRef({});
  const beam = useRef(null);
  const who = useRef(null);
  const parts = useRef({});
  const began = useRef(null);
  const guard = { kind: 'turn', at: 1_000, face: 2_000, back: null };
  const stopAt = Math.min(2_100, Math.max(1_050, guard.face - call.margin));
  useFrame((now) => {
    began.current ??= now;
    const t = 550 + Math.max(0, now - began.current - 250) * SLOW;
    const turn = headTurn(guard, t);
    poseWatchman(bot.current, turn);
    const b = beamOf(turn, { x: 690, y: 548 + EYE_Y * 0.62, r: 45 }, { left: -20, top: 400, bottom: 560 });
    beam.current.style.opacity = b ? b.bright * 0.92 : 0;
    if (b) beam.current.setAttribute('points', b.points);
    const run = Math.min(t, stopAt);
    who.current.setAttribute('transform', `translate(${60 + run * 0.17} 530) scale(1.7)`);
    poseRunner(parts.current, { d: 1 + run * 0.0032, moving: t < stopAt });
  });
  return (
    <svg className="dm-slowmo" viewBox="0 0 860 560" aria-hidden="true">
      <rect y="400" width="860" height="160" fill="#1D3B42" />
      <polygon ref={beam} className="dm-beam" points="0,0" />
      <g transform="translate(690 548) scale(.62)"><Watchman parts={bot} /></g>
      <g ref={who}><Runner color={colorOf(st, call.id)} parts={parts} /></g>
    </svg>
  );
}

// ---------- the end ----------
function awardsOf(st) {
  const { stats = {}, closest } = st.end ?? {};
  const most = (label, key, unit) => {
    const has = Object.entries(stats).filter(([id, s]) => s[key] > 0 && playerIn(st, id));
    const best = Math.max(0, ...has.map(([, s]) => s[key]));
    return best && { label, ids: has.filter(([, s]) => s[key] === best).map(([id]) => id), value: `${best} ${best === 1 ? unit : `${unit}s`}` };
  };
  return [
    most('Caught the most', 'caught', 'time'),
    closest && { label: 'Closest call', ids: [closest.id], value: closest.margin < 0 ? `${(-closest.margin / 1000).toFixed(2)} s late` : `${(closest.margin / 1000).toFixed(2)} s` },
    most('Fell for the most fakes', 'fakes', 'fake'),
  ].filter(Boolean);
}
function End({ st }) {
  const winners = st.end?.winners ?? [];
  useEffect(() => { if (winners.length && !endTitle(st)) playWon(0.9); }, []);
  const title = endTitle(st) ?? (winners.length ? `${listNames(winners.map((id) => nameIn(st, id)))} ${winners.length > 1 ? 'share it' : 'wins'}` : 'Game over');
  return (
    <div className="dm-tv dm-end-tv">
      <h1 style={{ fontSize: fit(title, 160, 1700), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <Rows st={st} order={st.end?.result?.order} />
      <section className="dm-awards">
        <div>
          {awardsOf(st).map((a) => (
            <div key={a.label}>
              <span>{a.label}</span>
              <b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined }}>{a.ids.length > 2 ? `${a.ids.length} players` : listNames(a.ids.map((id) => nameIn(st, id)))}</b>
              <i>{a.value}</i>
            </div>
          ))}
        </div>
        <svg viewBox="-170 -880 340 890" aria-hidden="true"><Watchman still={0.86} /></svg>
      </section>
    </div>
  );
}

// ---------- the lobby ----------
// Its back is turned. Whenever somebody joins, the light flicks at them.
export function StreetLobby({ st }) {
  const bot = useRef({});
  const beam = useRef(null);
  const guard = useRef(null);
  const n = st.players.length;
  useEffect(() => { const t = serverNow(); guard.current = { kind: 'turn', at: t, face: t + 320, back: t + 1_000 }; }, [n]);
  useFrame((t) => {
    const turn = headTurn(guard.current, t);
    poseWatchman(bot.current, turn);
    const b = beamOf(turn, { x: 416, y: 192 + EYE_Y * 0.21, r: 15 }, { left: 0, top: 128, bottom: 200 });
    beam.current.style.opacity = b ? b.bright * 0.9 : 0;
    if (b) beam.current.setAttribute('points', b.points);
  });
  return (
    <svg className="dm-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="dm-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#dm-lobby-clip)">
        <rect width="470" height="200" fill="#0F2429" />
        <path d="M0 128 V62 L46 40 L92 62 V84 H150 V54 L196 30 L242 54 V74 H330 V128 Z" fill="#1A3940" />
        <rect y="126" width="470" height="74" fill="#1D3B42" />
        <polygon ref={beam} className="dm-beam" points="0,0" />
        <g transform="translate(416 192) scale(.21)"><Watchman parts={bot} /></g>
        {st.players.map((p, i) => (
          <g key={p.id} className="dm-joins"><g transform={`translate(${30 + i * 32} ${i % 2 ? 192 : 178}) scale(.44)`}><StillRunner color={colorOf(st, p.id)} /></g></g>
        ))}
      </g>
    </svg>
  );
}
function StillRunner({ color }) {
  const parts = useRef({});
  return <Runner color={color} parts={parts} still />;
}

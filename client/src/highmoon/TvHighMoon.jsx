// High Moon on the TV: main street with everyone in a circle around the space cow,
// two suns that creep together, and a sheriff who is also the bell. After the bell
// comes the part people shout about: who shot whom, in the order they tapped.
import { TeamBadge, TeamMark, endTitle, lookOf } from '../teams/teams.jsx';
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { hostBusy } from '../audio/host.js';
import HostCaption from '../tv/HostCaption.jsx';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, listNames, nameIn, seconds, signed } from '../words.js';
import { HIT, momentsOf, placeOnCircle, replayAt, replayMoments, shownAt, streetStage, sunGap } from './moon-state.js';
import { bountyTitle, placeOf, ranked, rideTitle, tagName, winnersOf } from './moon-ui.js';
import { useHost } from './useHost.js';
import { Bubble, Cow, Critter, Jar, Moon, Outlaw, REACH, Riders, SHOULDER, STAR, Sheriff, Stars, Town, Tumbleweed } from './figures.jsx';
import { playBell, playBlocked, playDuel, playFake, playGun, playHit, playJar, playMoo, playRattle, playSheriff, playShield, playShot, playSlow, playSmallMoo, playSundown, playWon, useClockTicks, useWind } from './moonSounds.js';

const W = 1920;
const H = 968;
const GROUND = 372;
const RING = { x: 960, y: 582, rx: 770, ry: 188 };
const SHERIFF = { x: 960, y: 378, k: 1.02 };
const SUN_Y = 104;
const ZAPPED_MS = 900; // on the street, before the jar
const EARLY_MS = 2_600; // how long the TV says who fired early
const VOL = 0.7;
const DANTE = { x: 100, y: 912, k: 0.95, color: '#FFC61A' }; // his jar, clear of the circle and the captions

export default function TvHighMoon({ st }) {
  const dante = useHost(st);
  const screen = {
    INTRO: () => <Intro />,
    GAME_END: () => <End st={st} />,
    RIDE: () => <Ride st={st} />,
  }[st.phase]?.() ?? <Street key={st.round} st={st} dante={dante} />;
  return <>{screen}<HostCaption className="hm-host" /></>;
}

// The hosts talk. Then READY flies in from here.
const Space = ({ still }) => (
  <svg className={`hm-space ${still ? 'still' : ''}`} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
    <Stars /><circle cx="420" cy="230" r="90" fill="#FFE08A" /><circle cx="1490" cy="190" r="58" fill="#FF9E7A" /><g transform="translate(960 520) scale(1.5)"><Moon /></g>
  </svg>
);
const Intro = () => <div className="hm-tv"><Space still /><div className="hm-ready"><h1>High Moon</h1></div></div>;

const slotOf = (i) => ({ x: i % 2 ? W - 84 - 126 * ((i - 1) / 2) : 84 + 126 * (i / 2), y: 158, k: 0.74 });

// ---------- the street ----------
function Street({ st, dante }) {
  const s = useGame((g) => g.moon);
  const drawing = st.phase === 'DRAW';
  const { paused } = st.timer;
  const early = Object.entries(s.early).filter(([, e]) => e.out).sort((a, b) => a[1].at - b[1].at);
  const now = useServerTime([...momentsOf(s), ...replayMoments(st), ...Object.values(s.early).flatMap((e) => [e.at + ZAPPED_MS, e.at + EARLY_MS]), dante ? dante + ZAPPED_MS : 0].filter(Boolean));
  const stage = drawing && !paused ? streetStage(s, now) : drawing || st.phase === 'READY' ? 'wait' : 'over';
  const r = st.phase === 'REPLAY' ? st.result : null;
  const at = replayAt(st, now);
  const seen = r ? shownAt(r, at) : null;
  const step = seen && seen.step >= 0 && !seen.tail ? r.steps[seen.step] : null;
  const duel = drawing ? st.duel : !!r?.duel;
  const again = !!r?.back.length && seen.tail; // the sheriff got everybody: they all come back

  // Who is where: on the street, or in which jar.
  const standing = drawing ? st.circle.filter((id) => s.alive.includes(id) || s.early[id]?.out) : r ? r.before : st.phase === 'READY' ? st.circle : st.alive;
  const jars = [...st.out.map((o) => o.id), ...(drawing ? early.map(([id]) => id) : r?.back ?? [])];
  const shotBySheriff = (id) => (drawing ? s.early[id]?.out : r?.sheriff.includes(id));
  const jarred = (id) => {
    if (!standing.includes(id)) return true;
    if (again) return false;
    if (shotBySheriff(id)) return now >= (s.early[id]?.at ?? 0) + ZAPPED_MS;
    const hit = r?.steps.find((x) => x.what === 'zap' && x.target === id);
    return !!hit && at >= hit.from + 2 * HIT;
  };
  const pair = duel ? st.circle.filter((id) => standing.includes(id)).sort((a, b) => placeOnCircle(st.circle.indexOf(a), st.circle.length).x - placeOnCircle(st.circle.indexOf(b), st.circle.length).x) : [];
  const size = Math.min(1.5, 1.92 - st.circle.length * 0.082);
  const spotOf = (id) => {
    if (duel && pair.includes(id)) return { x: pair.indexOf(id) ? 1500 : 420, y: 800, k: 2.6, left: pair.indexOf(id) === 1 };
    const p = placeOnCircle(st.circle.indexOf(id), st.circle.length);
    // A full street: the front row stands wider than the back row, so nobody covers a name.
    const wider = st.circle.length > 6 ? 1 + 0.3 * p.y : 1;
    return { x: RING.x + RING.rx * p.x * wider, y: RING.y + RING.ry * p.y, k: size * (1 + 0.1 * p.y), left: p.x > 0.01 };
  };

  const poseOf = (id) => {
    if (shotBySheriff(id) || seen?.zapped.has(id)) return { pose: again ? 'still' : 'zapped' };
    if (drawing) return { pose: s.drawn.includes(id) ? 'up' : 'still' };
    const i = r ? r.steps.findIndex((x) => x.id === id) : -1;
    const x = r?.steps[i];
    if (!x || x.target === 'shield') return { pose: 'still' };
    if (seen.tail && !['zap', 'miss'].includes(x.what)) return { pose: 'still' };
    if (seen.step < i) return { pose: 'up' };
    if (x.what === 'slow') return { pose: 'slow' };
    return { pose: 'aim', at: x.target };
  };
  const aimAt = (from, target) => {
    const to = spotOf(target);
    const side = from.left ? -1 : 1;
    const x0 = from.x + side * SHOULDER.x * from.k;
    const y0 = from.y + SHOULDER.y * from.k;
    return Math.atan2(to.y - 58 * to.k - y0, to.x - x0);
  };

  useStreetSounds({ st, s, stage, drawing, paused, r, seen, step });
  const talk = drawing ? early.filter(([, e]) => now < e.at + EARLY_MS).map(([id]) => id) : [];
  const jam = drawing ? Object.entries(s.early).filter(([, e]) => !e.out && e.at && now < e.at + EARLY_MS).map(([id]) => id) : [];
  const sundown = st.sundown && (!r?.sundown || seen.sundown); // not before the replay says so
  return (
    <div className={`hm-tv ${stage} ${sundown ? 'sundown' : ''} ${duel ? 'duel' : ''}`} data-stage={stage}>
      <svg className="hm-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <rect className="hm-sky" width={W} height={GROUND} /><rect className="hm-haze" y={GROUND - 150} width={W} height={160} />
        <Suns stage={stage} replay={!!r} paused={paused} near={duel} />
        <Town y={GROUND} />
        <rect className="hm-sand" y={GROUND} width={W} height={H - GROUND} />
        <path className="hm-ruts" d="M120 470 Q500 452 760 466 M1180 470 Q1500 450 1800 474 M60 660 H240 M1660 700 H1880 M300 880 Q800 856 1240 884 M1420 850 H1700" />
        <g transform={`translate(${SHERIFF.x} ${SHERIFF.y}) scale(${SHERIFF.k})`}><Sheriff mood={stage === 'bell' ? 'ringing' : stage === 'fake' && s.fake.kind === 'hiccup' ? 'hiccup' : 'still'} /></g>
        <g transform={`translate(${RING.x - 10} ${duel ? 770 : 660}) scale(${duel ? 1.5 : 1.1})`}><Cow /></g>
        {stage === 'fake' && s.fake.kind === 'tumbleweed' && <g className="hm-roll"><Tumbleweed /></g>}
        {stage === 'fake' && s.fake.kind === 'honk' && <g transform="translate(1180 520) scale(1.3)"><g className="hm-pop"><Critter /></g></g>}
        {st.circle.filter((id) => playerIn(st, id)).sort((a, b) => spotOf(a).y - spotOf(b).y || (a < b ? -1 : 1)).map((id) => {
          const inside = jarred(id);
          const place = inside ? slotOf(Math.max(0, jars.indexOf(id))) : spotOf(id);
          const { pose, at: target } = inside ? {} : poseOf(id);
          const angle = target ? (aimAt(place, target) * 180) / Math.PI : 0;
          const name = tagName(nameIn(st, id), inside ? 7 : 9);
          const type = inside ? 30 : duel ? 58 : Math.min(46, 30 * place.k + 4);
          const wide = inside ? 118 : name.length * type * 0.56 + 30;
          const look = lookOf(st, id);
          const badge = look && !inside ? type * 1.25 : 0; // room for it on the tag
          const x = r?.steps.findIndex((q) => q.id === id && q.target !== 'shield') ?? -1;
          const mark = !inside && x >= 0 && seen.step >= x && !seen.tail;
          const slow = r?.steps[x]?.what === 'slow' && seen.step >= x && !inside;
          return (
            <g key={id} opacity={playerIn(st, id).connected ? 1 : 0.5}>
              <g className="hm-place" style={{ transform: `translate(${place.x}px, ${place.y}px) scale(${place.k})` }}>
                <g className={st.phase === 'READY' ? 'hm-walk' : ''} style={{ '--from': `${place.left ? 700 : -700}px`, animationDelay: `${st.round === 1 ? 1500 : 0}ms` }}>
                  <g className={inside && drawing && stage === 'fake' && s.fake.rattle ? 'hm-shaking' : ''}>
                    {inside ? <Jar color={colorOf(st, id)} /> : <g transform={place.left ? 'scale(-1 1)' : undefined}><Outlaw color={colorOf(st, id)} pose={pose} aim={place.left ? 180 - angle : angle} /></g>}
                  </g>
                  {!inside && seen?.shields.has(id) && <Bubble />}
                </g>
              </g>
              <g className={`hm-tag ${st.phase === 'READY' ? 'hm-later' : ''}`} style={{ animationDelay: `${st.round === 1 ? 2600 : 1100}ms`, transform: `translate(${place.x}px, ${place.y + (inside ? 6 : 12)}px)` }}>
                <rect x={-(wide + badge) / 2} width={wide + badge} height={type * 1.25} rx="10" /><text x={badge / 2 - (badge && 5)} y={type * 0.66} fontSize={fit(name, type, wide - 14)} fill={colorOf(st, id)}>{name}</text>
                <TeamMark look={look} x={-(wide + badge) / 2 + (inside ? 0 : type * 0.68)} y={inside ? -type * 0.5 : type * 0.625} r={type * (inside ? 0.62 : 0.58)} />
              </g>
              {mark && <g transform={`translate(${place.x + (place.left ? 1 : -1) * 58 * place.k} ${place.y - 112 * place.k})`}><g className="hm-pop"><circle r={duel ? 44 : 32} className="hm-nr" /><text className="hm-nr-text" fontSize={duel ? 56 : 42}>{x + 1}</text></g></g>}
              {slow && <text className="hm-slow" x={place.x} y={place.y - 146 * place.k} fontSize={duel ? 90 : 52}>Too slow</text>}
              {seen?.tail && r.before.includes(id) && r.deltas[id] > 0 && <text className="hm-plus-up" x={inside ? Math.min(W - 60, Math.max(60, place.x)) : place.x} y={inside ? 250 : place.y - 146 * place.k} fontSize="72">{signed(r.deltas[id])}</text>}
            </g>
          );
        })}
        {dante && (now < dante + ZAPPED_MS
          ? <Bolt x1={SHERIFF.x + STAR.x} y1={SHERIFF.y + STAR.y} x2={DANTE.x} y2={DANTE.y - 60} />
          : <g transform={`translate(${DANTE.x} ${DANTE.y})`}><g className="hm-pop"><g transform={`scale(${DANTE.k})`}><Jar color={DANTE.color} /></g></g><g className="hm-tag" transform="translate(0 6)"><rect x="-62" width="124" height="40" rx="10" /><text y="21" fontSize="32" fill={DANTE.color}>Dante</text></g></g>)}
        {step && step.target !== 'shield' && !['slow'].includes(step.what) && <Beam key={seen.step} step={step} from={spotOf(step.id)} to={spotOf(step.target)} angle={aimAt(spotOf(step.id), step.target)} color={colorOf(st, step.id)} />}
        {early.filter(([, e]) => now < e.at + ZAPPED_MS).map(([id]) => {
          const p = spotOf(id);
          return <g key={id}><Bolt x1={SHERIFF.x + STAR.x} y1={SHERIFF.y + STAR.y} x2={p.x} y2={p.y - 60 * p.k} /></g>;
        })}
      </svg>
      {stage === 'bell' && <b className="hm-shout">Draw!</b>}
      {stage === 'fake' && <b className="hm-shout hm-huh">?</b>}
      {seen?.sundown && <b className="hm-shout hm-down">Sundown</b>}
      <p className="hm-line" key={r ? `r${seen.step}${seen.tail}${seen.sundown}` : `${talk}${jam}`}>
        {r ? <Told st={st} r={r} seen={seen} step={step} payback={s.payback.includes(seen.step)} />
          : talk.length ? <>{names(st, talk)} fired too early!</>
            : jam.length ? <>{names(st, jam)} fired too early and {st.duel ? 'has to wait' : `${jam.length > 1 ? 'lose' : 'loses'} a turn`}</>
              : <Quiet st={st} n={s.alive.length} stage={stage} over={s.over} rattle={stage === 'fake' && s.fake.rattle} />}
      </p>
      {st.phase === 'READY' && <Ready st={st} />}
    </div>
  );
}
const Who = ({ st, id }) => <span style={{ color: colorOf(st, id) }}>{nameIn(st, id)}</span>;
const names = (st, ids) => ids.map((id, i) => <span key={id}>{i ? (i === ids.length - 1 ? ' and ' : ', ') : ''}<Who st={st} id={id} /></span>);

function Quiet({ st, n, stage, over, rattle }) {
  if (st.phase !== 'DRAW') return null;
  if (stage === 'bell') return st.duel ? 'First shot wins!' : 'Zap somebody, or shield!';
  if (stage === 'fake') return rattle ? 'Somebody rattled a jar!' : 'That’s not the bell!';
  if (stage === 'over') return over ? 'Hold it!' : 'Time’s up!';
  if (st.duel) return 'The final duel. No shields.';
  return st.sundown ? `Hands off… ${n} left, no more shields` : `Hands off… ${n} left`;
}
// One line for every shot.
function Told({ st, r, seen, step, payback }) {
  const caught = r.sheriff.length > 0 && <>The sheriff got {r.back.length ? 'everybody. Once more!' : names(st, r.sheriff)}</>;
  if (seen.sundown) return 'Nobody gets zapped? Then no more shields!';
  if (!step) {
    if (!seen.tail && r.steps.length) return 'Who was quickest?';
    if (r.back.length) return caught;
    if (r.duel && r.gone.length) return <><Who st={st} id={r.before.find((id) => !r.gone.includes(id))} /> is the last one standing!</>;
    if (r.steps.some((x) => x.what === 'miss')) return 'Same moment! Both miss. Once more!';
    if (r.fastest) return <><Who st={st} id={r.fastest.id} /> drew fastest: {seconds(r.fastest.ms)}, +1</>;
    return caught || (r.steps.length ? 'Nobody got zapped!' : 'Nobody fired!');
  }
  const a = <Who st={st} id={step.id} />;
  const b = step.target !== 'shield' && <Who st={st} id={step.target} />;
  const nr = <i>{seen.step + 1}</i>;
  return {
    zap: <>{nr}{a} zapped {b}{payback ? '. Payback!' : `, ${seconds(step.t)}`}</>,
    blocked: <>{nr}{b} blocked {a}</>,
    shield: <>{nr}{a} put up a shield</>,
    slow: <>{nr}{a} was too slow{!r.duel && <> to get {b}</>}</>,
    gone: <>{nr}{a} shot at {b}, already gone</>,
    stopped: <>{nr}{st.next === 'duel' ? 'Two left!' : 'One team left!'} {a} doesn’t count</>,
    miss: <>{nr}{a} missed!</>,
  }[step.what];
}

// Each shot leaves the gun, crosses the street and lands HIT ms later.
function Beam({ step, from, to, angle, color }) {
  const side = from.left ? -1 : 1;
  const x1 = from.x + side * SHOULDER.x * from.k + Math.cos(angle) * REACH * from.k;
  const y1 = from.y + SHOULDER.y * from.k + Math.sin(angle) * REACH * from.k;
  const wideOf = step.what === 'miss' || step.what === 'gone' || step.what === 'stopped';
  const far = wideOf ? 1.5 : 1;
  const x2 = x1 + (to.x - x1) * far;
  const y2 = y1 + (to.y - 58 * to.k - y1) * far - (step.what === 'miss' ? 150 : 0);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${deg})`}>
      <g className="hm-beam" style={{ '--len': `${len}px`, animationDuration: `${HIT}ms` }}><rect x="-90" y="-15" width="96" height="30" rx="15" fill={color} stroke="#161310" strokeWidth="7" /><rect x="-60" y="-5" width="54" height="10" rx="5" fill="#FFFDF5" /></g>
      {!wideOf && <g transform={`translate(${len} 0) rotate(${-deg})`}><path className={`hm-burst ${step.what}`} style={{ animationDelay: `${HIT}ms` }} d="M0 -92 L22 -38 L78 -56 L46 -8 L92 26 L34 30 L26 88 L-8 42 L-54 74 L-42 20 L-94 6 L-42 -20 L-58 -70 L-14 -40 Z" /></g>}
    </g>
  );
}
const Bolt = ({ x1, y1, x2, y2 }) => {
  const zig = [0.25, 0.5, 0.75].map((p, i) => `L${x1 + (x2 - x1) * p + (i % 2 ? 26 : -26)} ${y1 + (y2 - y1) * p + (i % 2 ? -22 : 22)}`).join(' ');
  return <g className="hm-bolt"><path d={`M${x1} ${y1} ${zig} L${x2} ${y2}`} stroke="#161310" strokeWidth="30" /><path d={`M${x1} ${y1} ${zig} L${x2} ${y2}`} stroke="#FFFDF5" strokeWidth="14" /></g>;
};

// They creep together, and only the bell lines them up.
function Suns({ stage, replay, paused, near }) {
  const big = useRef(null);
  const small = useRef(null);
  const gap = useRef(1);
  useFrame((t) => {
    const want = stage === 'bell' || replay ? 0 : paused ? gap.current : sunGap(useGame.getState().moon, t) * (near ? 0.45 : 1);
    gap.current += (want - gap.current) * (want === 0 ? 0.4 : 0.1);
    big.current?.setAttribute('transform', `translate(${W / 2 - 560 * gap.current} ${SUN_Y})`);
    small.current?.setAttribute('transform', `translate(${W / 2 + 560 * gap.current} ${SUN_Y + 10 * gap.current})`);
  });
  return <><g ref={big}><circle className="hm-glow" r="118" /><circle className="hm-sun" r="82" /></g><g ref={small}><circle className="hm-sun two" r="52" /></g></>;
}

function useStreetSounds({ st, s, stage, drawing, paused, r, seen, step }) {
  const waiting = drawing && !paused && stage === 'wait';
  useWind(waiting, 0.55);
  useClockTicks(waiting, 0.6);
  useEffect(() => {
    if (!drawing || paused) return;
    if (stage === 'bell') playBell(1);
    if (stage === 'fake') { playFake(s.fake.kind, 0.9); if (s.fake.rattle) playRattle(0.8); }
  }, [stage]);
  const count = (n, fn) => {
    const last = useRef(n);
    useEffect(() => { if (drawing && n > last.current) fn(); last.current = n; }, [n]);
  };
  count(Object.values(s.early).filter((e) => e.out).length, () => { playSheriff(0.9); setTimeout(() => playJar(VOL), ZAPPED_MS); });
  count(Object.values(s.early).filter((e) => !e.out).length, () => playSlow(VOL));
  count(s.drawn.length, () => playGun(0.4));
  useEffect(() => { if (st.phase === 'DRAW' && st.duel && !paused) playDuel(VOL); }, [st.phase, st.duel]);
  useEffect(() => {
    if (!step) return undefined;
    if (step.what === 'shield') { playShield(VOL); return undefined; }
    if (step.what === 'slow') { playSlow(VOL); return undefined; }
    playShot(VOL);
    const ts = [];
    if (step.what === 'zap') ts.push(setTimeout(() => playHit(0.9), HIT), setTimeout(() => playJar(VOL), 2 * HIT + 250));
    if (step.what === 'blocked') ts.push(setTimeout(() => playBlocked(VOL), HIT));
    return () => ts.slice(0, 1).forEach((t) => seen.tail && clearTimeout(t));
  }, [r && step ? `${st.draws}/${seen.step}` : null]);
  useEffect(() => { if (seen?.sundown) playSundown(0.9); }, [seen?.sundown]);
}

// ---------- before a bounty ----------
function Ready({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3 && !hostBusy()) playTick(0.6); }, [secondsLeft]);
  useEffect(() => { const t = setTimeout(() => (st.round === 1 ? playMoo(0.3) : playSmallMoo(0.25)), st.round === 1 ? 1_700 : 300); return () => clearTimeout(t); }, []);
  return (
    <>
      {st.round === 1 && <Space />}
      <div className="hm-ready"><h1>{bountyTitle(st).replace(/^b/, 'B')}</h1><p>{st.round === 1 ? 'Last one standing gets the space cow.' : 'Everybody is out of their jar. The cow is back too.'}</p></div>
    </>
  );
}

// ---------- off into the suns ----------
function Ride({ st }) {
  useEffect(() => { playMoo(0.4); const t = setTimeout(() => playWon(0.8), 1_100); return () => clearTimeout(t); }, []);
  const winners = winnersOf(st);
  const title = rideTitle(st);
  return (
    <div className="hm-tv hm-riding">
      <svg className="hm-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <rect className="hm-sky" width={W} height="620" />
        <circle className="hm-glow" cx="410" cy="560" r="330" /><circle className="hm-sun" cx="410" cy="560" r="250" /><circle className="hm-sun two" cx="410" cy="560" r="160" />
        <path className="hm-mesa" d="M-10 625 V520 L70 500 H170 L215 610 L640 606 L700 540 H900 L950 600 L1400 590 L1460 500 H1700 L1760 580 L1930 570 V625 Z" />
        <rect className="hm-sand" y="618" width={W} height={H - 618} />
        <g className="hm-leave"><g className="hm-trot"><Riders colors={winners.map((id) => colorOf(st, id))} /></g></g>
      </svg>
      <div className="hm-board">
        <h1 style={{ fontSize: fit(title, 104, 1080), color: winners.length === 1 ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
        <Rows st={st} order={st.order} />
      </div>
    </div>
  );
}

function Rows({ st, order }) {
  const rows = ranked(st);
  return (
    <ol className="hm-rows" style={{ '--n': rows.length }}>
      {rows.map((p) => {
        const o = order?.find((x) => x.id === p.id);
        return (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span className="hm-nth">{placeOf(st, p)}</span>
            <b style={{ fontSize: fit(p.name, 44, 420) }}><TeamBadge st={st} id={p.id} />{p.name}</b>
            <span className="hm-got">{o ? signed(o.points) : ''}</span>
            <span className="hm-total">{p.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- the end ----------
function awardsOf(st) {
  const { stats = {}, grudge } = st.end ?? {};
  const list = Object.entries(stats).filter(([id]) => playerIn(st, id));
  const top = (label, key, show, pick = Math.max) => {
    const has = list.filter(([, s]) => s[key]);
    if (!has.length) return null;
    const best = pick(...has.map(([, s]) => s[key]));
    return { label, ids: has.filter(([, s]) => s[key] === best).map(([id]) => id), value: show(best) };
  };
  const times = (word) => (n) => `${n} ${n === 1 ? word : `${word}s`}`;
  return [
    grudge && playerIn(st, grudge.by) && playerIn(st, grudge.over) && { label: 'Biggest grudge', ids: [grudge.by], value: `${grudge.n} shots at ${nameIn(st, grudge.over)}` },
    top('Most zaps', 'zaps', times('zap')),
    top('Fastest draw', 'best', seconds, Math.min),
    top('Fell for the most', 'fooled', times('fake out')),
    top('Best rattler', 'rattled', times('victim')),
  ].filter(Boolean).slice(0, 4);
}
function End({ st }) {
  const winners = st.end?.winners ?? [];
  useEffect(() => { if (winners.length && !endTitle(st)) playWon(0.9); }, []);
  const title = endTitle(st) ?? (winners.length ? `${listNames(winners.map((id) => nameIn(st, id)))} ${winners.length > 1 ? 'share it' : 'wins'}` : 'Game over');
  return (
    <div className="hm-tv hm-end-tv">
      <h1 style={{ fontSize: fit(title, 150, 1700), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <Rows st={st} />
      <section className="hm-awards">
        <div>
          {awardsOf(st).map((a) => (
            <div key={a.label}>
              <span>{a.label}</span>
              <b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined }}>{a.ids.length > 2 ? `${a.ids.length} players` : listNames(a.ids.map((id) => nameIn(st, id)))}</b>
              <i>{a.value}</i>
            </div>
          ))}
        </div>
        <svg viewBox="-115 -215 260 230" aria-hidden="true"><Riders colors={winners.map((id) => colorOf(st, id))} /></svg>
      </section>
    </div>
  );
}

// ---------- the lobby ----------
// The sheriff sweeps the street while the outlaws walk in.
export function TownLobby({ st }) {
  return (
    <svg className="hm-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="hm-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#hm-lobby-clip)">
        <rect className="hm-sky" width="470" height="110" /><circle className="hm-sun" cx="180" cy="34" r="22" /><circle className="hm-sun two" cx="290" cy="38" r="14" />
        <g transform="scale(.245 .5)"><Town y={214} /></g><rect className="hm-sand" y="106" width="470" height="100" />
        <g className="hm-sweeper"><g transform="translate(0 124) scale(.5)"><Sheriff broom /></g></g>
        {st.players.map((p, i) => <g key={p.id} className="hm-joins"><g transform={`translate(${30 + i * 45.5} ${i % 2 ? 178 : 190}) scale(${i < 5 ? 0.52 : -0.52} .52)`}><Outlaw color={colorOf(st, p.id)} /></g></g>)}
      </g>
    </svg>
  );
}

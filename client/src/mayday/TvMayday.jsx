// Mayday on the TV: the ship from the side, cut open so everyone sees the water.
// It shows that something is up, never what the phones know: a wave and a monster
// are the same dark shape, rising behind the ship so it has no side.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { hostBusy } from '../audio/host.js';
import { useTalking } from '../audio/useTalking.js';
import { playTick } from '../audio/uiSounds.js';
import HostCaption from '../tv/HostCaption.jsx';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, listNames, nameIn } from '../words.js';
import { gameNow, jobOf, justDealt, leftOf, listOf, placesOf, sideOf, unmanned, voyage } from './mayday-state.js';
import { JOBS, awardsOf, endTitle, fxText, shortName } from './mayday-ui.js';
import { BoatCrew, CREAM, Drop, FlameArt, INK, MonsterArt, RescueBoat, RockArt, Sailor, Star, poseSailor, wavePath } from './art.jsx';
import { Reel, useLanded } from './Reel.jsx';
import { comesLate } from './host.js';
import { useHost } from './useHost.js';
import { playBuzz, playCannon, playClunk, playCrackle, playCrunch, playLanded, playPlop, playReel, playRescue, playRumble, playSink, playSizzle, playSplash, playSwoosh, playThunder, useKlaxon, useLastSeconds, useWeather } from './maydaySounds.js';

const W = 1920;
const H = 968;
const VOL = 0.6;
const FX_MS = 1_900;
const FLOOR = 818; // inside the hull: empty...
const FULL = 298; // ...and this much higher: 100%
const SIZE = 1.25;
// Where everyone stands, in ship pixels (feet), and where their name goes.
const AT = {
  lookout: { x: 790, y: 236, tag: 240 }, lookout2: { x: 970, y: 236, tag: 240 },
  navigator: { x: 510, y: 488, tag: 492 }, firefighter: { x: 680, y: 488, tag: 492 },
  radio: { x: 1085, y: 488, tag: 492 }, helm: { x: 1400, y: 430, tag: 436 },
  patcher: { x: 690, hull: true, tag: 772 }, patcher2: { x: 1210, hull: true, tag: 772 },
};
const SPARE = [845, 965, 1235, 595, 510, 680].map((x) => ({ x, y: 488, tag: 492 }));
// During the intro nobody has a station yet. Room for eight, with every name in sight.
const WAITING = [...[850, 1020, 680, 1190, 510].map((x) => ({ x, y: 488, tag: 492 })), AT.helm, AT.lookout, AT.lookout2];
const LEAKS = {
  bow: ['M446 640 Q520 590 590 740', 'M446 640 Q540 620 640 790'],
  middle: ['M960 818 Q950 690 890 790', 'M960 818 Q970 660 1040 790', 'M960 818 V690'],
  stern: ['M1460 640 Q1390 590 1320 740', 'M1460 640 Q1370 620 1270 790'],
};
const SEA_PERIODS = [420, 340, 280];

export default function TvMayday({ st }) {
  useHost(st);
  return <>{st.phase === 'GAME_END' ? <End st={st} /> : <Sea st={st} />}<HostCaption className="md-host" /></>;
}

// ---------- the sea ----------
function Sea({ st }) {
  const fx = useGame((s) => s.mayday.fx);
  const now = useServerTime(fx.map((e) => e.at + FX_MS));
  const storm = st.phase === 'STORM';
  const calm = st.phase === 'CALM';
  // The swap has the screen to itself.
  const recent = calm ? [] : fx.filter((e) => now < e.at + FX_MS);
  const { paused } = st.timer;
  const places = placesOf(st);
  const ids = Object.keys(places);
  // New stations are a surprise until the reels stop.
  const fresh = justDealt(st, serverNow());
  // Too late for the ship, but he does turn up.
  const late = st.phase === 'FINALE' && st.radio.djs && comesLate(st);

  const el = useRef({});
  const ref = (name) => (node) => { el.current[name] = node; };
  const crew = useRef({}); // id -> { g, tag, parts }
  const partsOf = (id) => (crew.current[id] ??= { parts: { current: {} } });
  const intro = st.phase === 'INTRO';
  const shown = useRef({ water: st.water, voyage: 0, low: intro ? 1 : 0 });
  const over = useRef(null); // when the finale began
  const steered = useRef({ rudder: st.rudder, at: 0 });
  if (steered.current.rudder !== st.rudder) steered.current = { rudder: st.rudder, at: serverNow() };

  useFrame((real) => {
    const t = gameNow(st, real);
    const e = el.current;
    if (!e.ship) return;
    const { water: target, pumping, fx: all } = useGame.getState().mayday;
    if (st.phase === 'FINALE') over.current ??= t; else over.current = null;
    const age = over.current === null ? 0 : (t - over.current) / 1000;
    const sunk = st.outcome === 'sunk' && age ? Math.min(1, age / 5.5) : 0;
    const saved = st.outcome === 'rescued' && age ? Math.min(1, age / 2.6) : 0;
    const come = late && age ? Math.min(1, Math.max(0, age - 2.4) / 2.6) : 0;
    const wild = storm ? 0.6 + st.round * 0.35 : 0.45;

    // The ship: rolling, leaning when it's full, thrown about by a hit.
    const water = (shown.current.water += (target - shown.current.water) * 0.07);
    const hit = [...all].reverse().find((x) => x.what === 'landed');
    const since = hit ? (t - hit.at) / 1000 : 9;
    let dy = Math.sin(t / 900) * 9 * wild;
    let turn = Math.sin(t / 1300) * 1.5 * wild - listOf(water);
    let dx = 0;
    if (hit && since < 1.1) {
      const k = 1 - since / 1.1;
      if (!hit.ok) { dx = Math.sin(since * 48) * 26 * k; turn += Math.sin(since * 22) * 5 * k; }
      else if (hit.kind === 'wave') { dy -= Math.sin(Math.PI * (since / 1.1)) * 62; turn += Math.sin(Math.PI * 2 * (since / 1.1)) * 5; }
    }
    shown.current.low += ((intro ? 1 : 0) - shown.current.low) * 0.07;
    dy += sunk ** 1.6 * 640 + Math.max(saved, shown.current.low) * 118; // down a bit, so the title fits above the crow's nest
    turn -= sunk * 22;
    e.ship.setAttribute('transform', `translate(${dx} ${dy}) rotate(${turn} 930 700)`);
    const surface = FLOOR - (water / 100) * FULL;
    e.water.setAttribute('transform', `rotate(${-turn} 930 ${surface}) translate(${-((t / 9) % 160)} ${surface})`);
    e.wheel.setAttribute('transform', `translate(1330 372) rotate(${{ left: -70, center: 0, right: 70 }[st.rudder] + Math.sin(t / 400) * 4})`);

    SEA_PERIODS.forEach((period, i) => e[`wave${i}`].setAttribute('transform', `translate(${-((t * (0.05 + i * 0.03) * (0.6 + wild)) % period)} ${Math.sin(t / 1100 + i * 2) * 8 * wild})`));

    // The rescue boat, a bit closer all the time.
    const v = voyage(st, real);
    shown.current.voyage += (v - shown.current.voyage) * 0.05;
    const far = shown.current.voyage;
    e.boat.setAttribute('transform', `translate(${70 + far * 90} ${606 + Math.sin(t / 800) * 4}) scale(${0.26 + far * 0.3}) rotate(${Math.sin(t / 900) * 3})`);

    e.boat.style.opacity = saved || come ? 0 : 1;
    e.rescue?.setAttribute('transform', `translate(${-240 + (1 - (1 - (saved || come)) ** 2) * (late ? 1200 : 440)} ${868 + Math.sin(t / 700) * 7}) scale(1.4) rotate(${Math.sin(t / 900) * 3})`);

    // What's on its way.
    for (const p of st.problems) {
      if (!p.end) continue;
      const left = leftOf(p, t);
      const ring = e[`ring${p.n}`];
      if (ring) ring.style.strokeDashoffset = 100 * (1 - left);
      const art = e[`art${p.n}`];
      if (art && p.type === 'sea') art.setAttribute('transform', `translate(960 ${640 + left * 330})`);
      if (art && p.type === 'rock') art.setAttribute('transform', `translate(${220 - left * 270} 850) scale(${1.25 - left * 0.4})`);
    }

    for (const id of ids) {
      const { key, spare } = places[id];
      const c = crew.current[id];
      if (!c?.g) continue;
      const at = key ? AT[key] : intro ? WAITING[spare % WAITING.length] : SPARE[spare % SPARE.length];
      const y = at.hull ? Math.max(650, Math.min(768, surface + 74)) : at.y;
      c.g.setAttribute('transform', `translate(${at.x} ${y}) scale(${SIZE})`);
      c.tag.setAttribute('transform', `translate(${at.x} ${at.tag})`);
      const doing = all.some((x) => x.by === id && t - x.at < 800) || (key === 'helm' && t - steered.current.at < 700);
      const how = saved ? 'cheer' : sunk ? 'act' : (st.down[id] ?? 0) > t ? 'down' : doing ? 'act' : storm && pumping.includes(id) ? 'pump' : 'idle';
      poseSailor(c.parts.current, how, t + at.x * 7);
    }
  });

  useSeaSounds({ st, fx, storm, paused });
  const seas = st.problems.filter((p) => p.type === 'sea');
  const rocks = st.problems.filter((p) => p.type === 'rock');
  const fire = st.problems.find((p) => p.type === 'fire');
  const mood = st.phase === 'FINALE' ? (st.outcome === 'rescued' ? 'dawn' : 'storm3') : storm ? `storm${st.round}` : 'calm';
  const hidden = useHidden(fresh, st.round);
  return (
    <div className={`md-tv ${mood} ${paused ? 'held' : ''}`} data-mood={mood}>
      <svg className="md-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><clipPath id="md-hull"><path d={INSIDE} /></clipPath></defs>
        <rect className="md-sky" width={W} height={H} />
        <g className="md-clouds"><path d={CLOUDS} /></g>
        <path ref={ref('wave0')} className="md-wave far" d={wavePath(610, 9, SEA_PERIODS[0], W, H)} />
        <g ref={ref('boat')}><RescueBoat />{st.radio.djs && <Aboard />}</g>
        {seas.map((p) => <g key={p.n} ref={ref(`art${p.n}`)} transform="translate(960 970)"><path className="md-hump" d="M-620 20 Q-470 -40 -380 -230 Q-240 -500 0 -510 Q240 -500 380 -230 Q470 -40 620 20 Z" /></g>)}
        <path ref={ref('wave1')} className="md-wave mid" d={wavePath(660, 13, SEA_PERIODS[1], W, H)} />

        <g ref={ref('ship')}>
          <Rigging />
          <Hull />
          <g ref={ref('wheel')}><circle r="38" fill="none" stroke={INK} strokeWidth="17" /><circle r="38" fill="none" stroke="#D89A55" strokeWidth="8" /><path d="M0 -56 V56 M-56 0 H56" stroke={INK} strokeWidth="9" strokeLinecap="round" /></g>
          <g clipPath="url(#md-hull)">
            {ids.filter((id) => AT[places[id].key]?.hull).map((id) => <Person key={id} st={st} id={id} place={places[id]} c={partsOf(id)} hidden={hidden} />)}
            <g ref={ref('water')}><path className="md-water" d={wavePath(0, 6, 160, 2100, 900)} /></g>
          </g>
          <path d={INSIDE} fill="none" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          {st.problems.filter((p) => p.type === 'leak').map((p) => <g key={p.n} className="md-leak" data-spot={p.spot}>{LEAKS[p.spot].map((d) => <g key={d}><path className="edge" d={d} /><path d={d} /></g>)}</g>)}
          {ids.filter((id) => !AT[places[id].key]?.hull).map((id) => <Person key={id} st={st} id={id} place={places[id]} c={partsOf(id)} hidden={hidden} />)}
          {ids.map((id) => <Tag key={id} st={st} id={id} place={places[id]} c={partsOf(id)} hidden={hidden} />)}
          {recent.filter((e) => e.what === 'patched').map((e) => <Sparkle key={e.id} spot={e.spot} />)}
          {recent.filter((e) => e.what === 'cannon').map((e) => <g key={e.id} className="md-shot"><circle cx="296" cy="392" r="60" fill="#FFE27A" /><circle className="md-ball" cx="296" cy="392" r="20" fill={INK} /></g>)}
        </g>
        {fire && <g className={`md-smoke ${fire.smoke ? 'thick' : ''}`}>{SMOKE.map(([x, y, r], i) => <circle key={x} cx={x} cy={y} r={r} style={{ animationDelay: `${-i * 0.7}s` }} />)}</g>}

        {recent.filter((e) => e.what === 'landed').map((e) => <Landed key={e.id} e={e} />)}
        {rocks.map((p) => <g key={p.n} ref={ref(`art${p.n}`)} transform="translate(-50 850)"><RockArt shadow /></g>)}
        {(st.outcome === 'rescued' || late) && <g ref={ref('rescue')} transform="translate(-240 868)"><RescueBoat />{st.radio.djs && <Aboard />}</g>}
        <path ref={ref('wave2')} className="md-wave near" d={wavePath(872, 14, SEA_PERIODS[2], W, H + 60)} />
        {storm && <path className={`md-rain s${st.round}`} d={RAIN} />}

        {seas.map((p) => <Ring key={p.n} x={1230} y={120} ringRef={ref(`ring${p.n}`)}><path d="M-34 22 Q-24 -30 6 -28 Q34 -26 30 0 Q14 -14 4 2 Q0 16 34 22 Z" fill={CREAM} /></Ring>)}
        {rocks.map((p) => <Ring key={p.n} x={200} y={720} ringRef={ref(`ring${p.n}`)}><g transform="translate(0 26) scale(.27)"><path d="M-130 10 L-104 -74 L-66 -60 L-34 -150 L10 -172 L42 -96 L74 -112 L118 -26 L136 10 Z" fill={CREAM} /></g></Ring>)}
        {fire && <Ring x={1690} y={330} hot={fire.smoke} ringRef={ref(`ring${fire.n}`)}><g transform="translate(-36 -38) scale(.72)"><FlameArt /></g></Ring>}
      </svg>
      {storm && st.timer.endsAt && <Hud st={st} />}
      {calm && <Calm key={st.round} st={st} fresh={fresh} />}
      {intro && <div className="md-big"><h1>Mayday</h1></div>}
      {st.phase === 'FINALE' && <div className="md-big"><h1>{endTitle(st).title}</h1></div>}
      <Caption e={recent.filter((e) => fxText(e)).at(-1)} />
      <Unmanned st={st} />
    </div>
  );
}
// Whoever talks on the rescue boat moves.
function Aboard() {
  const miles = useTalking('Miles Overdue');
  const clock = useTalking('The Speaking Clock');
  return <BoatCrew talking={miles ? 'Miles Overdue' : clock ? 'The Speaking Clock' : null} />;
}

// Hidden from the first frame of a calm until the reels have stopped.
function useHidden(fresh, round) {
  const [shownFor, setShownFor] = useState(null);
  const [startsFresh, setStartsFresh] = useState({ round, fresh });
  if (startsFresh.round !== round) setStartsFresh({ round, fresh });
  const on = startsFresh.fresh && shownFor !== round;
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => setShownFor(round), REEL_MS + 300);
    return () => clearTimeout(t);
  }, [on, round]);
  return on;
}

const OUTSIDE = 'M296 414 L430 486 H1290 V430 H1546 L1494 700 Q1474 850 1340 856 H620 Q480 850 420 690 Z';
const INSIDE = 'M404 524 H1480 L1446 690 Q1430 812 1330 818 H636 Q516 812 470 690 Z';
const CLOUDS = 'M-60 -20 H1980 V70 Q1890 150 1790 90 Q1700 190 1560 110 Q1440 180 1340 90 Q1240 150 1130 84 Q1010 170 890 96 Q760 160 660 84 Q540 170 420 100 Q300 180 190 96 Q60 160 -60 80 Z';
const SMOKE = [[600, 340, 74], [770, 290, 92], [980, 320, 104], [1190, 280, 96], [1370, 330, 78]];
const RAIN = Array.from({ length: 70 }, (_, i) => `M${(i * 397) % 2100} ${(i * 211) % 1240 - 260} l-26 88`).join(' ');

const Hull = () => (
  <g stroke={INK} strokeWidth="11" strokeLinejoin="round">
    {/* the cannon on the bow, aimed dead ahead */}
    <path d="M400 418 L322 380 L304 410 L388 456 Z" fill="#4B5563" /><circle cx="404" cy="462" r="26" fill="#8A5A2B" />
    <path d={OUTSIDE} fill="#C98543" />
    <path d="M352 460 L430 502 M1290 446 H1536" stroke="#E9B273" strokeWidth="9" />
    <path d={INSIDE} fill="#3B2A22" strokeWidth="9" />
    <path d="M470 690 H1446 M700 524 V818 M960 524 V818 M1220 524 V818" stroke="#54392B" strokeWidth="9" fill="none" />
  </g>
);
const Rigging = () => (
  <g stroke={INK} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round">
    <path d="M880 500 V36" strokeWidth="30" /><path d="M880 500 V36" stroke="#D89A55" strokeWidth="14" />
    <path d="M880 40 L960 64 L880 90 Z" fill={CREAM} />
    <path d="M330 420 L880 270 L1500 430" fill="none" strokeWidth="5" />
    <path d="M700 232 H1060 L1036 290 H724 Z" fill="#8A5A2B" />
    <path d="M990 500 V336 H1182 V500 Z" fill="#E8D2A6" /><path d="M974 336 H1198 L1180 308 H992 Z" fill="#5D7480" />
    <path d="M1010 356 H1162 V486 H1010 Z" fill="#2B3A44" strokeWidth="7" />
    <path d="M1160 308 V210 M1140 232 H1180 M1146 252 H1174" strokeWidth="7" fill="none" />
  </g>
);

function Person({ st, id, place, c, hidden }) {
  return <g ref={(node) => { c.g = node; }} style={{ opacity: hidden ? 0 : place.gone ? 0.35 : 1 }}><Sailor color={colorOf(st, id)} parts={c.parts} /></g>;
}
function Tag({ st, id, place, c, hidden }) {
  const name = shortName(nameIn(st, id));
  return (
    <g ref={(node) => { c.tag = node; }} style={{ opacity: hidden ? 0 : place.gone ? 0.5 : 1 }}>
      <rect x="-80" width="160" height="42" rx="11" fill={colorOf(st, id)} stroke={INK} strokeWidth="5" />
      <text className="md-name" y="22" fontSize={fit(name, 30, 144)}>{name}</text>
    </g>
  );
}
const Ring = ({ x, y, ringRef, hot, children }) => (
  <g transform={`translate(${x} ${y})`} className={`md-ring ${hot ? 'hot' : ''}`}>
    <circle r="66" fill={INK} />
    <circle ref={ringRef} r="54" pathLength="100" strokeDasharray="100" transform="rotate(-90)" fill="none" stroke="#FFC61A" strokeWidth="13" />
    {children}
  </g>
);
const SPOT_AT = { bow: [520, 680], middle: [960, 760], stern: [1390, 680] };
const Sparkle = ({ spot }) => <g transform={`translate(${SPOT_AT[spot].join(' ')})`}><path className="md-sparkle" d="M0 -84 L16 -18 L84 0 L16 18 L0 84 L-16 18 L-84 0 L-16 -18 Z" fill="#FFE27A" stroke={INK} strokeWidth="8" strokeLinejoin="round" /></g>;

// It landed, so now it may be seen.
function Landed({ e }) {
  if (e.kind === 'monster') return <g transform="translate(236 850) scale(1.35)"><g className={e.ok ? 'md-dive' : 'md-loom'}><MonsterArt /></g></g>;
  if (e.kind === 'rock') return <g transform="translate(330 900) scale(1.4)"><g className={e.ok ? 'md-pass' : 'md-bump'}><RockArt /></g></g>;
  return e.ok ? <path className="md-foam" d="M250 860 Q330 640 470 690 Q400 740 470 860 Z M1390 860 Q1450 690 1560 650 Q1680 700 1650 860 Z" />
    : <g transform={e.side === 'right' ? 'translate(1920 0) scale(-1 1)' : undefined}><g className="md-crash"><path d="M-420 1100 V420 Q100 0 700 120 Q1220 150 1330 470 Q1080 330 900 440 Q960 720 1500 760 Q1800 800 2100 1100 Z" stroke={CREAM} strokeWidth="18" /></g></g>;
}

function Caption({ e }) {
  if (!e) return null;
  const { title, sub, good } = fxText(e);
  return <div key={e.id} className={`md-caption ${good ? 'good' : ''}`}><b>{title}</b>{sub && <span>{sub}</span>}</div>;
}
function Unmanned({ st }) {
  const empty = unmanned(st);
  if (!empty.length) return null;
  const jobs = [...new Set(empty.map((s) => JOBS[jobOf(s.key)].name))];
  return <p className="md-unmanned">Nobody at the {listNames(jobs)}. {nameIn(st, st.hostId)} can tap Reassign.</p>;
}

function Hud({ st }) {
  const { secondsLeft } = useClock(st.timer);
  const water = useGame((s) => Math.round(s.mayday.water));
  const last = st.round === st.storms && secondsLeft <= 10;
  const running = !st.timer.paused;
  useLastSeconds(running && last && secondsLeft > 0, 0.6);
  useKlaxon(running && water > 80, VOL);
  useEffect(() => { if (!last && secondsLeft > 0 && secondsLeft <= 3) playTick(0.5); }, [secondsLeft]);
  return (
    <div className="md-hud">
      <div className={last ? 'late' : ''} role="timer"><span>{st.round === st.storms ? 'Rescue in' : `Storm ${st.round}`}</span><b>{secondsLeft}</b></div>
      <div className={water > 80 ? 'flood' : water > 60 ? 'late' : ''}><span><Drop />Water</span><b>{water}%</b></div>
    </div>
  );
}

function useSeaSounds({ st, fx, storm, paused }) {
  useWeather(!paused, storm ? st.round : 0);
  const last = fx.at(-1);
  const first = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === first.current) return;
    if (last.what === 'landed') {
      if (last.ok) { if (last.kind !== 'monster') playSwoosh(VOL); else playSplash(VOL); } else (last.kind === 'rock' ? playCrunch : playSplash)(0.95);
    }
    if (last.what === 'cannon') { playCannon(0.8); if (!last.hit) setTimeout(() => playPlop(0.8), 450); }
    if (last.what === 'patched') playClunk(VOL);
    if (last.what === 'wrong') playBuzz(0.4);
    if (last.what === 'doused') playSizzle(VOL);
  }, [last?.id]);
  // Something new is up. The TV may only say so in general.
  const list = st.problems.map((p) => p.n).join();
  const known = useRef(new Set(st.problems.map((p) => p.n)));
  useEffect(() => {
    for (const p of st.problems) {
      if (known.current.has(p.n)) continue;
      known.current.add(p.n);
      if (p.type === 'sea' || p.type === 'rock') playRumble(0.8);
      if (p.type === 'fire') playCrackle(VOL);
      if (p.type === 'leak') playPlop(0.7);
    }
  }, [list]);
  useEffect(() => {
    if (st.phase === 'STORM') playThunder(0.8);
    if (st.phase === 'FINALE') (st.outcome === 'rescued' ? playRescue : playSink)(0.9);
  }, [st.phase]);
}

// ---------- the calm: the slot machine ----------
const REEL_MS = 1_900;
function Calm({ st, fresh }) {
  const landed = useLanded(fresh ? REEL_MS : 0);
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => {
    if (landed) { if (fresh) playLanded(0.9); return undefined; }
    const t = setInterval(() => playReel(0.7), 90);
    return () => clearInterval(t);
  }, [landed]);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3 && !hostBusy()) playTick(0.8); }, [secondsLeft]);
  const crew = st.players.map((p) => ({ p, keys: st.stations.filter((s) => s.owner === p.id).map((s) => s.key) })).filter((c) => c.keys.length);
  const drained = st.drained ? Math.round(st.drained.from - st.water) : 0;
  return (
    <div className="md-calm">
      <div className="md-calm-head">
        <h1>{st.round === 1 ? 'Your stations' : 'All change!'}</h1>
        <p>{drained > 0 && <span><Drop />{drained}% drained</span>}<span>Storm {st.round} of {st.storms} in <b>{Math.max(1, secondsLeft ?? 1)}</b></span></p>
      </div>
      <ul style={{ '--n': crew.length }}>
        {crew.map(({ p, keys }) => (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <b style={{ fontSize: fit(shortName(p.name), 34, 196) }}>{shortName(p.name)}</b>
            <Reel keys={keys} landed={landed} />
            <span>{landed ? keys.map((k) => <i key={k}>{JOBS[jobOf(k)].name}{keys.length === 1 && sideOf(k, st.stations) && <small>{sideOf(k, st.stations)}</small>}</i>) : <i>?</i>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- the end ----------
function End({ st }) {
  const { title, sub } = endTitle(st);
  const water = Math.round(st.end?.water ?? 0);
  const crew = st.players.filter((p) => st.end?.stats?.[p.id]);
  return (
    <div className={`md-tv md-end-tv ${st.outcome === 'rescued' ? 'dawn' : 'storm3'}`}>
      <section>
        <h1>{title}</h1>
        {st.outcome === 'rescued' && <div className="md-stars" role="img" aria-label={`${st.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} on={n <= st.stars} />)}</div>}
        <p>{sub}{st.outcome === 'rescued' && ` ${water}% water on board.`}</p>
        <svg className="md-crew" viewBox={`0 0 ${Math.max(4, crew.length) * 100} 170`} aria-hidden="true">
          {crew.map((p, i) => (
            <g key={p.id} transform={`translate(${(Math.max(4, crew.length) - crew.length) * 50 + i * 100 + 50} 124)`}>
              <Sailor color={colorOf(st, p.id)} still={st.outcome === 'rescued' ? 'cheer' : 'idle'} />
              <text className="md-name light" y="28" fontSize={fit(shortName(p.name), 24, 92)}>{shortName(p.name)}</text>
            </g>
          ))}
        </svg>
      </section>
      <ul className="md-awards">
        {awardsOf(st).map((a) => (
          <li key={a.label}><span>{a.label}</span><b style={{ color: a.ids.length === 1 && playerIn(st, a.ids[0]) ? colorOf(st, a.ids[0]) : undefined, fontSize: fit(a.who, 58, 470) }}>{a.who}</b><i>{a.value}</i></li>
        ))}
      </ul>
    </div>
  );
}

// ---------- the lobby ----------
// A little ship at the dock. Whoever joins hops on deck, and the clouds close in
// as the buttons go down.
export function DockLobby({ st, pressed }) {
  const n = st.players.length;
  const step = Math.min(38, 270 / Math.max(1, n - 1));
  const gloom = n ? pressed / n : 0;
  return (
    <svg className="md-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="md-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#md-lobby-clip)">
        <rect width="470" height="200" fill="#8FB9C9" />
        <g style={{ transform: `translateY(${-46 + gloom * 46}px)`, transition: 'transform 500ms ease-out' }}><path d={CLOUDS} transform="scale(.26 .42)" fill="#3A4763" /></g>
        <path d={wavePath(160, 3, 60, 470, 200)} fill="#2E6F8E" />
        <g className="md-moored">
          <path d="M232 128 V34" stroke={INK} strokeWidth="7" /><path d="M232 36 L262 47 L232 58 Z" fill={CREAM} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          {st.players.map((p, i) => <g key={p.id} transform={`translate(${232 + (i - (n - 1) / 2) * step} 130) scale(.52)`}><g className="md-joins"><Sailor color={colorOf(st, p.id)} still="idle" /></g></g>)}
          <path d="M40 108 L78 126 H392 L426 112 L398 180 H92 Q60 168 40 108 Z" fill="#C98543" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M72 140 H404" stroke="#E9B273" strokeWidth="5" />
        </g>
        <path d={wavePath(180, 3, 48, 470, 200)} fill="#1F5672" />
        <path d="M436 130 H470 V148 H436 Z M446 148 V200" fill="#8A5A2B" stroke={INK} strokeWidth="5" />
      </g>
    </svg>
  );
}

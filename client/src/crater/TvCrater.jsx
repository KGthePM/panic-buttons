// Crater Crashers on the TV: the race. What there is gets drawn once, and one loop moves it
// on every frame (motion.js). React only draws again when something comes, goes or changes
// its looks. The heat isn't known here, and nothing on this screen may hint at it.
import { memo, useEffect, useRef, useState } from 'react';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { TeamMark, lookOf } from '../teams/teams.jsx';
import { cutName, fit, nameIn } from '../words.js';
import { DRIVE, LANES } from './drive.js';
import { ITEMS } from './items.js';
import { onRoad } from './tracks.js';
import { listenRace } from './events.js';
import { VIEW, cameraFor, clamp, drawOrder, ease, laneY, makeMotion, spread } from './motion.js';
import { Box, Buggy, CowOnRoad, Crater, INK, LINE, Meteor, Ring } from './art.jsx';
import { Backdrop, LAYERS, ROAD_EVERY, layerX, lookOfTrack } from './scenery.jsx';
import { countTimes, countTo, trackOf } from './crater-ui.js';
import { playBoing, playBox, playBump, playCrunch, playDrop, playFlag, playGo, playImpact, playMoo, playPop, playShield, playSputter, playTurbo, playWarn, playWhistle, useEngines } from './craterSounds.js';
import { End, Results } from './TvBoard.jsx';
import { Intro, Talk } from './Hosts.jsx';
import { useHost } from './useHost.js';

export default function TvCrater({ st }) {
  useHost(st);
  if (st.phase === 'INTRO') return <Intro />;
  if (st.phase === 'GAME_END') return <End st={st} />;
  if (st.phase === 'RESULTS') return <Results st={st} />;
  return <Race key={st.round} st={st} />;
}

const seatOf = (st, id) => playerIn(st, id)?.color ?? 0;
const nameTag = (st, id) => cutName(nameIn(st, id), 11);
const put = (el, x, y, more = '') => el?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${more}`);
// Whoever shares a lane is drawn a bit apart.
const apart = (seat) => ((seat % 3) - 1) * 11;

// ---------- what just happened ----------
const SAY_MS = 1_300;
const BURST_MS = 700;
const BANNER_MS = 1_900;
let count = 0;
// Bits on the road, words over a buggy, a banner and the sounds.
function useHappenings(stRef, motion) {
  const [bursts, setBursts] = useState([]); // { n, kind, x, y }
  const [says, setSays] = useState({}); // id -> { n, text }
  const [banner, setBanner] = useState(null); // { n, text, kind }
  useEffect(() => {
    const timers = new Set();
    const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    const burst = (kind, x, y) => { const n = ++count; setBursts((l) => [...l.slice(-14), { n, kind, x, y }]); later(BURST_MS, () => setBursts((l) => l.filter((b) => b.n !== n))); };
    const at = (kind, id) => { const b = motion.buggies.get(id); if (b) burst(kind, b.x, laneY(b.y)); };
    const say = (id, text) => { const n = ++count; setSays((s) => ({ ...s, [id]: { n, text } })); later(SAY_MS, () => setSays((s) => (s[id]?.n === n ? { ...s, [id]: undefined } : s))); };
    const tell = (text, kind = '') => { const n = ++count; setBanner({ n, text, kind }); later(BANNER_MS, () => setBanner((b) => (b?.n === n ? null : b))); };
    const name = (id) => cutName(nameIn(stRef.current, id), 12);
    const seat = (id) => seatOf(stRef.current, id);
    const ON = {
      jump: ({ id }) => { playBoing(0.5, seat(id)); at('dust', id); },
      stall: ({ id }) => { playSputter(0.75); say(id, 'Overheated!'); },
      box: ({ id }) => { playBox(0.7); at('sparks', id); },
      spin: ({ id, why, by }) => {
        if (why === 'cow') playMoo(0.9);
        if (why !== 'meteor') playCrunch(why === 'cow' ? 0.5 : 0.75);
        at('dust', id);
        if (by && why === 'cow') say(id, `${name(by)}’s cow!`);
      },
      pop: ({ id }) => { playPop(0.9); at('sparks', id); say(id, 'Saved!'); },
      bump: ({ id }) => { playBump(0.7); at('sparks', id); },
      turbo: ({ by }) => { playTurbo(0.8); at('dust', by); },
      cow: () => playDrop(0.8),
      bubble: () => playShield(0.8),
      meteor: ({ by, on }) => { playWhistle(0.9); tell(`${name(by)} throws a meteor at ${name(on)}!`, 'hot'); },
      land: () => playImpact(0.8), // the crash is drawn where it was: see Race
      skyCow: ({ by }) => { playMoo(0.7); tell(`${name(by)} drops a cow from the sky!`); },
      herd: () => { playWarn(0.9); playMoo(0.8); tell('Cows crossing!', 'hot'); },
      shower: () => { playWarn(0.9); tell('Meteor shower!', 'hot'); },
      finish: ({ id, place }) => { playFlag(place === 1 ? 1 : 0.6); if (place === 1) tell(`${name(id)} is home first!`, 'good'); },
    };
    const stop = listenRace((kind, e) => { if (kind === 'did') ON[e.what]?.(e); });
    return () => { stop(); timers.forEach(clearTimeout); };
  }, []);
  return { bursts, says, banner };
}

const BURSTS = {
  dust: <g className="cr-dust" fill="#e4e0ee" stroke={INK} strokeWidth="2.5"><circle cx="-34" cy="-6" r="11" /><circle cx="-6" cy="-16" r="14" /><circle cx="26" cy="-6" r="10" /></g>,
  sparks: <g className="cr-dust" stroke="#ffd25a" strokeWidth="7" strokeLinecap="round">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`translate(0 -40) rotate(${a})`} d="M40 0H62" />)}</g>,
  boom: <g className="cr-boom"><circle cy="-22" r="80" fill="#ff8a3b" stroke={INK} strokeWidth="5" /><circle cy="-22" r="50" fill="#ffd25a" />{[20, 75, 130, 200, 260, 320].map((a) => <path key={a} transform={`translate(0 -22) rotate(${a})`} d="M70 -10L112 0L70 14Z" fill="#c2552a" stroke={INK} strokeWidth="4" />)}</g>,
};

// ---------- the pieces ----------
// Everything about a buggy that isn't where it is.
const Racer = memo(({ buggy, color, seat, team, look, bubble, hold }) => (
  <g ref={hold}>
    <ellipse className="sh" rx="60" ry="9" cy="12" fill="#00000050" />
    <g className="b"><Buggy {...{ buggy, color, seat, look, bubble, team }} /></g>
  </g>
));
// On top of every buggy, or the next lane would hide it.
// beside: -1 or 1, next to it on the grid, where they stand too close for a name below.
const Tag = memo(({ color, team, name, say, hold, beside }) => (
  <g ref={hold}>
    {beside ? (
      <g transform={`translate(${beside * (beside < 0 ? 84 : 78)} -4)`}>
        {team && <TeamMark look={team} x={beside * 12} y={-9} r={13} />}
        <text className="cr-name" x={team ? beside * 32 : 0} textAnchor={beside < 0 ? 'end' : 'start'} fontSize={30} fill={color}>{name}</text>
      </g>
    ) : (
      <g transform="translate(0 41)">
        {team && <TeamMark look={team} x={-(name.length * 7.8 + 20)} y={-10} r={14} />}
        <text className="cr-name" textAnchor="middle" fontSize={30} fill={color}>{name}</text>
      </g>
    )}
    {say && <g key={say.n} className="cr-say" transform="translate(0 -138)"><path d={`M${-say.text.length * 6.6 - 16} -26H${say.text.length * 6.6 + 16}V10H${-say.text.length * 6.6 - 16}Z`} fill="#FFFDF5" {...LINE} /><text textAnchor="middle" fontSize="24" fill={INK}>{say.text}</text></g>}
  </g>
));

const Road = memo(({ track }) => {
  const look = lookOfTrack(track.id);
  const bottom = VIEW.top + LANES * VIEW.lane;
  const squares = 10;
  return (
    <g>
      <path d={`M60 ${VIEW.top}V${bottom}`} stroke="#fff" strokeWidth="10" />
      <g transform={`translate(${track.length} 0)`}>
        <path d={`M-190 ${VIEW.top}Q-120 ${VIEW.top - 52} -30 ${VIEW.top - 44}Q40 ${VIEW.top - 58} 110 ${VIEW.top - 40}Q190 ${VIEW.top - 44} 240 ${VIEW.top}Z`} fill={look.edge} {...LINE} />
        {Array.from({ length: squares * 2 }, (_, i) => <rect key={i} x={(i % 2) * 24} y={VIEW.top + Math.floor(i / 2) * ((bottom - VIEW.top) / squares)} width="24" height={(bottom - VIEW.top) / squares} fill={(i + Math.floor(i / 2)) % 2 ? INK : '#fff'} />)}
        <g transform={`translate(24 ${VIEW.top - 40})`} {...LINE}><path d="M0 0V-130" strokeWidth="9" /><g className="cr-flag"><path d="M0 -130H96V-72H0Z" fill="#fff" /><g fill={INK} stroke="none">{[[0, 0], [2, 0], [1, 1], [3, 1]].map(([x, y]) => <rect key={`${x}${y}`} x={x * 24} y={-130 + y * 29} width="24" height="29" />)}</g></g></g>
      </g>
      {track.herd && <g transform={`translate(${track.herd.at - 130} ${VIEW.top + 4})`} {...LINE}><path d="M0 0V-50" strokeWidth="7" /><path d="M0 -140L46 -94L0 -48L-46 -94Z" fill="#ffd25a" /><g transform="translate(-2 -90) scale(.72)"><CowOnRoad /></g></g>}
      {onRoad(track, 'O').map((c) => <g key={`${c.x}-${c.lane}`} transform={`translate(${c.x} ${laneY(c.lane)})`}><Crater fill={look.crater} rim={look.rim} /></g>)}
    </g>
  );
});

// 3, 2, 1, GO: before a race and after a pause.
function Count({ st }) {
  const now = useServerTime(countTimes(st.goAt));
  const n = st.timer.paused ? null : countTo(st.goAt, now);
  const was = useRef(null);
  useEffect(() => {
    if (n > 0) playTick(0.9);
    else if (n === 0 && was.current) playGo(0.9);
    was.current = n;
  }, [n]);
  return n === null ? null : <div key={n} className={`cr-count ${n ? '' : 'go'}`}>{n || 'GO!'}</div>;
}

// First place on the left. They change places while you watch.
function Places({ st, order }) {
  const ids = order.filter((id) => playerIn(st, id));
  const w = 1_860 / Math.max(1, ids.length);
  const wide = Math.min(w, 330) - 12;
  return (
    <ol className="cr-places">
      {ids.map((id, i) => {
        const home = st.home.find((h) => h.id === id);
        const name = cutName(nameIn(st, id), ids.length > 7 ? 7 : ids.length > 5 ? 11 : 16);
        return <li key={id} className={`${home ? 'home' : ''} ${playerIn(st, id).connected ? '' : 'gone'}`} style={{ '--pc': colorOf(st, id), width: wide, transform: `translateX(${i * (wide + 12)}px)` }}><b>{i + 1}</b><span style={{ fontSize: fit(name, 36, wide - 66) }}>{name}</span></li>;
      })}
    </ol>
  );
}

// ---------- the race ----------
const EMPTY = { order: [], places: [], looks: {}, cows: [], meteors: [], off: [] };
// What React has to draw: changes a few times a second, not on every frame.
const sceneOf = ({ live, buggies }, seat) => ({
  order: drawOrder(buggies, seat),
  places: live.b.map((b) => b[0]),
  looks: Object.fromEntries(live.b.map(([id, , , , look, bubble]) => [id, `${look}${bubble ? '+' : ''}`])),
  cows: live.c.map((c) => c[0]),
  meteors: live.m.map((m) => [m[0], m[4]]),
  off: live.off,
});

function Race({ st }) {
  const track = trackOf(st);
  const stRef = useRef(st);
  stRef.current = st;
  const [motion] = useState(() => { const m = makeMotion(); m.push(st.live, performance.now()); return m; });
  const els = useRef({ b: new Map(), tag: new Map(), c: new Map(), m: new Map(), dot: new Map(), edge: new Map(), layers: {} }).current;
  const cam = useRef(null);
  const at = useRef(null);
  const world = useRef(null);
  const [scene, setScene] = useState(EMPTY);
  const shown = useRef('');
  const { bursts, says, banner } = useHappenings(stRef, motion);
  const [booms, setBooms] = useState([]);

  // Every full update of the room has the positions too: for the grid, and after a pause.
  useEffect(() => { motion.push(st.live, performance.now()); }, [st.live]);
  useEffect(() => {
    const timers = new Set();
    const stop = listenRace((kind, e) => {
      if (kind === 'live') { motion.push(e, performance.now()); return; }
      if (e.what !== 'land') return;
      const m = motion.live?.m.find((q) => q[0] === e.n);
      if (!m) return;
      const x = motion.buggies.get(m[4])?.x ?? m[1];
      setBooms((l) => [...l, { n: e.n, x, y: laneY(m[2]) }]);
      const t = setTimeout(() => { timers.delete(t); setBooms((l) => l.filter((b) => b.n !== e.n)); }, BURST_MS);
      timers.add(t);
    });
    return () => { stop(); timers.forEach(clearTimeout); };
  }, []);

  useFrame(() => {
    const t = performance.now();
    const dt = clamp((t - (at.current ?? t)) / 1000, 0, 0.1);
    at.current = t;
    const { live, buggies } = motion.step(t);
    if (!live) return;
    const seat = (id) => seatOf(stRef.current, id);
    const to = cameraFor(buggies, track.length);
    cam.current = cam.current === null ? to : ease(cam.current, to, dt, 4);
    const x0 = cam.current;
    put(world.current, -x0, 0);
    for (const layer of LAYERS) put(els.layers[layer.key], layerX(x0, layer), 0);
    put(els.layers.road, -((x0 + 500) % ROAD_EVERY), 0);

    const away = [];
    for (const [id, b] of buggies) {
      const el = els.b.get(id);
      const y = laneY(b.y) + apart(seat(id));
      if (el) {
        put(el, b.x, y);
        const body = el.querySelector('.b');
        put(body, 0, -b.h * 76, ' scale(1.08)');
        el.querySelector('.sh').setAttribute('rx', (60 - b.h * 20).toFixed(1));
        el.classList.toggle('still', b.v < 25);
      }
      put(els.tag.get(id), b.x, y);
      els.dot.get(id)?.setAttribute('cx', (40 + clamp(b.x / track.length, 0, 1) * 1_520).toFixed(1));
      const sx = b.x - x0;
      if (b.look !== 'done' && (sx < -40 || sx > VIEW.w + 40)) away.push({ id, y: y - 26, left: sx < 0 });
    }
    const sides = [...spread(away.filter((a) => a.left), 46, VIEW.h - 40), ...spread(away.filter((a) => !a.left), 46, VIEW.h - 40)];
    for (const [id, el] of els.edge) {
      const a = sides.find((s) => s.id === id);
      el.style.display = a ? '' : 'none';
      if (!a) continue;
      put(el, a.left ? 14 : VIEW.w - 14, a.y);
      el.firstChild.setAttribute('transform', `scale(${a.left ? 1 : -1} 1)`);
      const text = el.lastChild;
      text.setAttribute('x', a.left ? 48 : -48);
      text.setAttribute('text-anchor', a.left ? 'start' : 'end');
    }
    for (const [n, x, y, falls] of live.c) put(els.c.get(n), x, laneY(y) - falls * 640);
    const gone = motion.since(t);
    for (const [n, mx, y, left, on] of live.m) {
      const el = els.m.get(n);
      if (!el) continue;
      const b = on && buggies.get(on);
      put(el, b ? b.x : mx, laneY(b ? b.y : y) + (b ? apart(seat(on)) : 0));
      const k = Math.max(0, left - (stRef.current.timer.paused ? 0 : gone)) / ITEMS.meteor.warn;
      put(el.lastChild, -k * 390, -14 - k * 560);
    }
    const next = sceneOf(motion, seat);
    const key = JSON.stringify(next);
    if (key !== shown.current) { shown.current = key; setScene(next); }
  });

  useEngines(() => {
    const { paused } = stRef.current.timer;
    const going = [...motion.buggies.values()].filter((b) => b.look !== 'done');
    if (paused || stRef.current.phase !== 'RACE' || !going.length) return { on: stRef.current.phase === 'GRID' && !paused ? 0.4 : 0, fast: 0 };
    return { on: going.filter((b) => b.v > 40).length / going.length, fast: clamp(going.reduce((sum, b) => sum + b.v, 0) / going.length / (DRIVE.speed * 1.4), 0, 1) };
  });

  const gridX = new Map(st.live?.b.map((b) => [b[0], b[1]]));
  const hold = (map, id) => (el) => { if (el) map.set(id, el); else map.delete(id); };
  // One each, or every racer would be drawn again with every change.
  const holds = useRef(new Map()).current;
  const keep = (map, id) => { const key = `${map}${id}`; if (!holds.has(key)) holds.set(key, hold(els[map], id)); return holds.get(key); };
  return (
    <div className="cr-tv" data-phase={st.phase} data-track={track.id}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={`The race on ${track.name}`}>
        <Still track={track.id} layers={els.layers} />
        <g ref={world}>
          <Road track={track} />
          {track.boxes.flatMap((x, row) => Array.from({ length: LANES }, (_, lane) => { const i = row * LANES + lane; return scene.off.includes(i) ? null : <g key={i} transform={`translate(${x} ${laneY(lane) - 24})`}><Box /></g>; }))}
          {scene.meteors.map(([n, on]) => <g key={n} ref={hold(els.m, n)}><Ring wide={on ? 86 : 104} /><g><Meteor /></g></g>)}
          {scene.cows.map((n) => <g key={n} ref={hold(els.c, n)} data-cow={n}><CowOnRoad /></g>)}
          {scene.order.map((id) => { const look = scene.looks[id] ?? 'go'; return <Racer key={id} hold={keep('b', id)} buggy={st.buggies[id]} color={colorOf(st, id)} seat={seatOf(st, id)} team={lookOf(st, id)} look={look.replace('+', '')} bubble={look.endsWith('+')} />; })}
          {scene.order.map((id) => <Tag key={id} hold={keep('tag', id)} color={colorOf(st, id)} team={lookOf(st, id)} name={nameTag(st, id)} say={says[id]} beside={st.phase !== 'GRID' ? 0 : gridX.get(id) < 0 ? -1 : 1} />)}
          {bursts.map((b) => <g key={b.n} transform={`translate(${b.x} ${b.y})`}>{BURSTS[b.kind]}</g>)}
          {booms.map((b) => <g key={b.n} transform={`translate(${b.x} ${b.y})`}>{BURSTS.boom}</g>)}
        </g>
        {scene.places.map((id) => <g key={id} ref={hold(els.edge, id)} className="cr-edge" style={{ display: 'none' }}><path d="M0 0L30 -22V22Z" fill={colorOf(st, id)} {...LINE} /><text y="12" fontSize="34" fill={colorOf(st, id)} className="cr-name">{nameTag(st, id)}</text></g>)}
        <g><path d="M40 84H1560" stroke="#161310" strokeWidth="16" strokeLinecap="round" /><path d="M40 84H1560" stroke="#ffffff60" strokeWidth="7" strokeLinecap="round" /><path d="M1560 96V58M1560 58h20v13h-20" fill="#fff" {...LINE} />{[...scene.places].reverse().map((id) => <circle key={id} ref={hold(els.dot, id)} cx="40" cy="84" r="12" fill={colorOf(st, id)} {...LINE} />)}</g>
      </svg>
      <Places st={st} order={scene.places} />
      {st.phase === 'GRID' && <div className="cr-title"><small>Track {st.round} of {st.tracks}</small><h1>{track.name}</h1></div>}
      <Count st={st} />
      {banner && <div key={banner.n} className={`cr-banner ${banner.kind}`}>{banner.text}</div>}
      <Talk phase="RACE" />
      {st.phase === 'RACE' && st.home.length > 0 && <Hurry st={st} />}
    </div>
  );
}
const Still = memo(({ track, layers }) => <Backdrop track={track} refs={layers} />);

// The first one is home: this is what the others have left.
function Hurry({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 5) playTick(0.7); }, [secondsLeft]);
  return secondsLeft === null ? null : <div className={`cr-hurry ${secondsLeft <= 5 ? 'late' : ''}`}><b>{secondsLeft}</b> seconds left</div>;
}

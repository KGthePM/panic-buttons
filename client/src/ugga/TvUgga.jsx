// Ugga Ugga on the TV: the tribe runs home over a small moon, and the T. rex is exactly
// as far behind them as the game says. It shows that something is up, never what it is,
// whose it is, which side a growl is on, how many hands a boulder needs, or when the
// mouth is open. Those stay on the phones.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, nameIn } from '../words.js';
import HostCaption from '../tv/HostCaption.jsx';
import { useTalking } from '../audio/useTalking.js';
import { useHost } from './useHost.js';
import { DUCKS, FLIGHT, JUMP_MS, PASS_MS, arc, freedBy, frozen, homeSteps, journey, jumpOf, leftOf, passX, placesFor, rexAt, stumbler, sunLeft } from './ugga-state.js';
import { LEG_NAMES, ROLES, awardsOf, endTitle, fxText, legOf, signFor } from './ugga-ui.js';
import { Bonk, BoulderArt, Bush, Cave, Caveman, Crater, Glyph, MOUTH, Meat, Mushroom, NigelBush, PaintedRex, Pebble, Planet, Rex, Ribs, Star, Stick, StoneRocket, Thing } from './figures.jsx';
import { playBoing, playClonk, playCrash, playDrums, playExtinct, playFlare, playGulp, playHome, playMumble, playNose, playOneIn, playPop, playRoar, playRumble, playRustle, playThrow, playTumble, useFootsteps, useMunching } from './uggaSounds.js';

const INK = '#161310';
const W = 1920;
const H = 968;
const VOL = 0.6;
const FX_MS = 1_900;
const REX = { y: 936, size: 0.95 };
const BOULDER = { x: 1_440, y: 752 };
const SPEED = 82_800; // how much ground there is on the whole way home
const FOLK = 0.94;
// Where bushes tiptoe, away from the boulder.
const BUSHES = [[1_730, 690], [1_640, 930], [1_835, 850], [1_860, 640]];

export default function TvUgga({ st }) {
  const nigel = useHost(st);
  const Screen = st.phase === 'INTRO' ? Intro : st.phase === 'GAME_END' ? (st.outcome === 'extinct' ? Museum : End) : st.phase === 'HOME' && st.outcome === 'home' ? Home : Run;
  return <><Screen st={st} nigel={nigel} /><HostCaption className="ug-host" /></>;
}
// He films from a bush, unless the hosts are off or he's in her mouth. Never during a leg:
// there a bush means danger.
function Nigel({ st, nigel, x, y = 940, k = 1.2 }) {
  const talks = useTalking('Nigel Fossil');
  if (!st.radio.djs || nigel.eaten) return null;
  return <g transform={`translate(${x} ${y}) scale(${k})`}><NigelBush talks={talks} bag={nigel.bag} /></g>;
}
// Closer to her every rest: [x, size].
const CREEPS = [[470, 0.9], [400, 1.1], [215, 1.35]];

// Before the first leg: the two of them, and where the tribe has to go.
function Intro({ st, nigel }) {
  return (
    <div className="ug-tv day intro">
      <svg className="ug-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Moon part={(name) => (name === 'planet' ? (node) => move(node, 1_900, 100, 'scale(1.02)') : none)} />
        <path className="ug-ground" d={`M-10 700 Q480 670 960 700 T1930 690 V${H + 10} H-10 Z`} stroke={INK} strokeWidth="8" />
        <g transform="translate(1130 706) scale(.8)"><Mushroom cap="#7E5BB5" /></g><g transform="translate(1790 760) scale(1.2)"><Mushroom /></g>
        <g transform="translate(860 930) scale(.86)"><Rex how="sniff" /></g>
        <Nigel st={st} nigel={nigel} x={1_440} y={900} k={2.1} />
      </svg>
    </div>
  );
}

const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;
const inside = (st, ids) => ids.filter((id) => playerIn(st, id)).map((id) => ({ id, color: colorOf(st, id), look: lookOf(st, id) }));
const shortName = (name) => { const s = name.length > 10 ? name.split(' ')[0] : name; return s.length > 10 ? `${s.slice(0, 9)}…` : s; };
const move = (el, x, y, more = '') => el?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) ${more}`);

// ---------- the moon ----------
// sky, sun and planet are always there; the rest slides by. ref names what moves.
function Moon({ part }) {
  return (
    <>
      <rect className="ug-sky" width={W} height={H} />
      <g className="ug-dots">{STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
      <circle className="ug-corona" cx="1580" cy="190" r="128" /><circle className="ug-sun" cx="1580" cy="190" r="74" stroke={INK} strokeWidth="7" />
      <g ref={part('planet')} transform="translate(1900 90)"><Planet /></g>
      <g ref={part('hills')}>{[0, W].map((x) => <path key={x} className="ug-far" transform={`translate(${x} 0)`} d={HILLS} stroke={INK} strokeWidth="7" />)}</g>
    </>
  );
}
const STARS = [[90, 120, 5], [260, 320, 4], [380, 70, 6], [560, 220, 4], [690, 380, 4], [820, 60, 5], [1010, 300, 5], [1190, 130, 6], [1330, 360, 4], [1420, 60, 5], [1760, 420, 5], [1840, 240, 4]];
const HILLS = 'M0 620 V520 Q120 430 260 500 Q380 380 520 470 Q640 520 760 470 Q900 390 1040 490 Q1180 540 1290 460 Q1420 380 1560 480 Q1700 540 1800 480 Q1880 460 1920 520 V620 Z';
const SCENERY = [[120, 'cap', 1], [520, 'ribs', 0.9], [860, 'cap2', 0.72], [1250, 'cap', 0.85], [1330, 'cap2', 0.5], [1750, 'ribs', 0.7], [2120, 'cap2', 1.05]];
const SCENERY_W = 2_400;
const CRATERS = [[160, 742, 90], [620, 826, 150], [980, 690, 70], [1_320, 900, 120], [1_700, 772, 100]];
const CRATERS_W = 1_920;
const PEBBLES = [[90, 952, 0.8], [470, 960, 1.1], [1_010, 950, 0.7], [1_390, 962, 1], [1_800, 954, 0.8]];
const Scenery = () => [0, SCENERY_W].flatMap((dx) => SCENERY.map(([x, what, k]) => <g key={x + dx} transform={`translate(${x + dx} 628) scale(${k})`}>{what === 'ribs' ? <Ribs /> : <Mushroom cap={what === 'cap' ? '#C9485B' : '#7E5BB5'} />}</g>));

// ---------- the run, and the rest before every leg ----------
function Run({ st, nigel }) {
  const fx = useGame((s) => s.ugga.fx);
  const near = useGame((s) => s.ugga.near);
  const now = useServerTime(fx.flatMap((e) => [e.at + FX_MS, e.at + (FLIGHT[e.what] ?? FX_MS)]));
  const recent = fx.filter((e) => now < e.at + FX_MS);
  // Still in the air: whoever that rock or boulder frees is in there until it lands.
  const soon = recent.filter((e) => now < e.at + (FLIGHT[e.what] ?? 0));
  const { paused } = st.timer;
  const leg = st.phase === 'LEG';
  const extinct = st.outcome === 'extinct';
  const mouth = [...new Set([...soon.flatMap(freedBy), ...st.mouth])];
  const running = st.players.filter((p) => !p.pending && p.connected && !st.mouth.includes(p.id)).map((p) => p.id);
  const hands = st.boulder?.hands.filter((id) => running.includes(id)) ?? null;
  const places = placesFor(running, st.boulder ? hands : null);
  const growl = leg && st.dangers.some((d) => d.growl);
  const seats = useSeats(st.dangers.filter((d) => !d.growl).map((d) => d.n));
  const down = Object.fromEntries(recent.map((e) => [stumbler(e, running), e]).filter(([id]) => id));
  const wet = recent.filter((e) => !soon.includes(e)).flatMap(freedBy);
  // How she feels about it.
  const hit = recent.find((e) => !soon.includes(e) && now < e.at + 1_600 && ((e.what === 'rock' && !e.freed) || (e.what === 'boulder' && e.why === 'rolled')));
  const face = st.eating ? 'love' : hit ? 'ouch' : 'grin';

  const el = useRef({});
  const part = (name) => (node) => { el.current[name] = node; };
  const at = useRef({}); // id -> where they are right now
  const from = useRef({}); // event id -> where a throw started
  const shown = useRef({ near, way: journey(st, now) });
  const stopped = useRef(null);
  const light = useRef(null);
  const lit = st.torches.filter((id) => places[id]);

  useFrame((real) => {
    const t = frozen(st, real, stopped);
    const e = el.current;
    if (!e.rex) return;
    const { near: target, fx: all } = useGame.getState().ugga;
    const live = all.filter((x) => t - x.at < FX_MS && t >= x.at);

    // The way home.
    const way = extinct ? shown.current.way : journey(st, t);
    shown.current.way = way;
    const gone = way * SPEED;
    move(e.hills, -((gone * 0.06) % W), 0);
    move(e.scenery, -((gone * 0.5) % SCENERY_W), 0);
    move(e.craters, -(gone % CRATERS_W), 0);
    move(e.pebbles, -((gone * 1.25) % W), 0);
    move(e.planet, 1_580 + sunLeft(way) * 330, 190 - sunLeft(way) * 90, 'scale(1.02)');
    move(e.cave, 1_760 - way * 130, 560, `scale(${(0.1 + way ** 2 * 0.42).toFixed(3)})`);
    if (e.runner) e.runner.style.left = `${(way * 100).toFixed(2)}%`;
    if (e.done) e.done.style.width = `${(way * 100).toFixed(2)}%`;

    // The T. rex. She lunges when she gets somebody.
    shown.current.near += (target - shown.current.near) * 0.06;
    const grab = live.findLast((x) => x.what === 'grabbed');
    const lunge = grab ? Math.sin(Math.PI * Math.min(1, (t - grab.at) / 620)) * 190 : 0;
    const hide = st.phase === 'REST' ? 250 : 0;
    const rx = (extinct ? 1_180 : rexAt(shown.current.near) - hide) + lunge;
    move(e.rex, rx, REX.y, `scale(${REX.size})`);
    move(e.eye, rx - 246 * REX.size, REX.y - 600 * REX.size);
    move(e.eatenTags, rx + MOUTH.x - 20, REX.y - 318, '');
    const jaws = { x: rx + MOUTH.x, y: REX.y + MOUTH.y * REX.size + 80 };

    // The tribe.
    for (const id of running) {
      const c = e[`p${id}`];
      const place = places[id];
      if (!c || !place) continue;
      const me = (at.current[id] ??= { x: place.x, y: place.y });
      const free = live.findLast((x) => freedBy(x).includes(id));
      const age = free ? t - free.at - FLIGHT[free.what] : Infinity;
      let lift = 0;
      let turn = 0;
      let squash = 1;
      const flown = age < 0; // still in there: the rock is on its way
      c.style.opacity = flown ? 0 : 1;
      if (e[`t${id}`]) e[`t${id}`].style.opacity = flown ? 0 : 1;
      if (flown) { me.x = jaws.x; me.y = jaws.y; } else {
        const k = age < 900 ? 0.07 : 0.1;
        me.x += (place.x - me.x) * k;
        me.y += (place.y - me.y) * k;
        if (age < 900) { lift = arc(age / 900) * 210; turn = (age / 900) * 360; }
      }
      for (const x of live) {
        const old = t - x.at;
        if (x.what === 'hit' && x.kind !== 'growl') {
          const jump = arc(jumpOf(me.x, old));
          if (DUCKS.includes(x.pic)) squash = Math.min(squash, 1 - jump * 0.42); else lift = Math.max(lift, jump * 150);
        }
        if (stumbler(x, running) === id) { const fall = Math.max(0, (old - 420) / 1_150); lift = Math.max(lift, arc(fall) * 190); turn = -Math.min(1, fall) * 360; }
      }
      move(c, me.x, me.y - lift, `scale(${FOLK} ${(FOLK * squash).toFixed(3)}) rotate(${turn.toFixed(1)} 0 -80)`);
      move(e[`t${id}`], me.x, me.y - lift * 0.8 - 204 + (1 - squash) * 140);
    }

    // The light: around whoever has the torch. It flickers when something growls,
    // the same for either side.
    const l = lit.length ? { x: lit.reduce((sum, id) => sum + (at.current[id]?.x ?? 1_000), 0) / lit.length, y: 640 } : { x: 1_000, y: 700 };
    light.current ??= l;
    light.current.x += (l.x - light.current.x) * 0.08;
    const flare = live.some((x) => x.what === 'hit' && x.kind === 'growl' && t - x.at < 500);
    const shake = growl ? Math.sin(t / 37) * 60 - 90 : Math.sin(t / 210) * 9;
    if (e.dark) { e.dark.style.setProperty('--x', `${light.current.x.toFixed(0)}px`); e.dark.style.setProperty('--r', `${((flare ? 1_300 : 700) + shake).toFixed(0)}px`); }
    move(e.growl, light.current.x, 398);

    // What's ahead, and what just turned out to be there.
    for (const d of st.dangers) {
      const left = leftOf(d, t);
      e[`ring${d.n}`]?.style.setProperty('stroke-dashoffset', 100 * (1 - left));
      const seat = BUSHES[seats[d.n] ?? 0];
      const hop = leg && !paused ? Math.abs(Math.sin(t / 110 + d.n)) * 9 : 0;
      const x = seat[0] + left ** 3 * 150;
      move(e[`bush${d.n}`], x, seat[1] - hop, 'scale(1.1)');
      move(e[`up${d.n}`], x, seat[1] - 158);
    }
    for (const x of live) {
      const old = t - x.at;
      const thing = e[`thing${x.id}`];
      if (thing) {
        const over = DUCKS.includes(x.pic);
        const stop = x.what === 'missed' && old > 420; // it hit somebody
        move(thing, passX(old), (over ? 610 : 850) - (stop ? arc((old - 420) / 900) * 260 : 0), `scale(1.05) rotate(${x.pic === 'log' || stop ? -old / 2.2 : 0})`);
        thing.style.opacity = old > PASS_MS ? 0 : 1;
      }
      const flying = e[`fly${x.id}`];
      if (flying) {
        const start = (from.current[x.id] ??= x.what === 'boulder' ? BOULDER : { x: at.current[x.by]?.x ?? 1_000, y: (at.current[x.by]?.y ?? 700) - 110 });
        const k = Math.min(1, old / FLIGHT[x.what]);
        const to = x.what === 'boulder' ? { x: rx - 160, y: 700 } : { x: rx - (x.what === 'rock' && !x.freed ? 14 : 70), y: REX.y - 505 };
        const [high, spin, size] = x.what === 'boulder' ? [470, -520, 1] : [250, -700, 1.15];
        move(flying, start.x + (to.x - start.x) * k, start.y + (to.y - start.y) * k - arc(k) * high, `rotate(${(k * spin).toFixed(0)}) scale(${size})`);
        flying.style.opacity = k < 1 ? 1 : 0;
      }
      move(e[`bang${x.id}`], rx - (x.what === 'boulder' ? 160 : 8), x.what === 'boulder' ? 640 : REX.y - 505);
    }
  });

  useRunSounds({ st, fx, leg: leg && !paused, near });
  const things = recent.filter((e) => ['hit', 'missed'].includes(e.what) && e.pic);
  const flying = recent.filter((e) => e.what === 'rock' || e.what === 'meat' || (e.what === 'boulder' && e.why === 'rolled'));
  const texts = recent.map((e) => ({ e, text: fxText(st, e) })).filter((x) => x.text);
  // A hit a moment after a grab mustn't push it off the screen.
  const big = texts.findLast((x) => ['grabbed', 'boulder', 'rock', 'meat'].includes(x.e.what)) ?? texts.at(-1);
  const going = leg && !st.boulder && !paused;
  return (
    <div className={`ug-tv ${st.legs[st.round - 1]} ${st.boulder ? 'stuck' : ''} ${paused ? 'held' : ''}`} data-near={Math.round(near)}>
      <svg className="ug-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Moon part={part} />
        <g ref={part('cave')} transform="translate(1760 560) scale(.1)"><Cave /></g>
        <path className="ug-ground" d={`M-10 604 Q480 580 960 604 T1930 600 V${H + 10} H-10 Z`} stroke={INK} strokeWidth="8" />
        <g ref={part('craters')}>{[0, CRATERS_W].flatMap((dx) => CRATERS.map(([x, y, w]) => <g key={x + dx} transform={`translate(${x + dx} ${y})`}><Crater w={w} /></g>))}</g>
        <g ref={part('scenery')}><Scenery /></g>
        {leg && st.dangers.filter((d) => !d.growl && BUSHES[seats[d.n]]?.[1] < 800).map((d) => <g key={d.n} ref={part(`bush${d.n}`)} transform="translate(2100 700)"><Bush /></g>)}
        {st.boulder && <g transform={`translate(${BOULDER.x} ${BOULDER.y})`}><g className={`ug-rock ${hands.length ? 'pushed' : ''}`}><BoulderArt /></g></g>}
        <g ref={part('rex')} transform={`translate(${rexAt(near)} ${REX.y}) scale(${REX.size})`}>
          <Rex how={st.eating ? 'munch' : extinct ? 'full-up' : going ? 'run' : st.phase === 'REST' ? 'sniff' : 'stomp'} face={face} eaten={inside(st, mouth)} nigel={nigel.eaten} />
          {extinct && inside(st, running).slice(0, 8).map((p, i) => <g key={p.id} transform={`translate(${-478 - i * 66} ${[-404, -352, -350, -372, -404, -430, -446, -448][i]})`}><Caveman {...p} how="cheer" /></g>)}
        </g>
        {st.phase === 'REST' && <g><g transform="translate(150 930) scale(1.5)"><Mushroom /></g><g transform="translate(440 960) scale(1.15)"><Mushroom cap="#7E5BB5" /></g></g>}
        {st.phase === 'REST' && <Nigel st={st} nigel={nigel} x={CREEPS[st.round - 1][0]} k={CREEPS[st.round - 1][1]} />}
        {extinct && <Nigel st={st} nigel={nigel} x={1_560} k={1.4} />}
        {!extinct && st.phase !== 'REST' && [0, 1].map((lane) => running.filter((id) => (places[id].y > 800) === !!lane).map((id) => (
          <g key={id} ref={part(`p${id}`)} transform={`translate(${places[id].x} ${places[id].y})`}>
            <Caveman color={colorOf(st, id)} look={lookOf(st, id)} dizzy={!!down[id]} has={st.torches.includes(id) ? 'torch' : null} how={hands?.includes(id) ? 'push' : going ? 'run' : 'idle'} />
            {wet.includes(id) && <Drips />}
          </g>
        )))}
        {leg && st.dangers.filter((d) => !d.growl && BUSHES[seats[d.n]]?.[1] >= 800).map((d) => <g key={d.n} ref={part(`bush${d.n}`)} transform="translate(2100 700)"><Bush /></g>)}
        {things.map((e) => <g key={e.id} ref={part(`thing${e.id}`)} transform="translate(2100 800)"><Thing pic={e.pic} /></g>)}
        {recent.filter((e) => e.what === 'boulder' && e.why === 'stamped').map((e) => <Shards key={e.id} />)}
        <g ref={part('pebbles')}>{[0, W].flatMap((dx) => PEBBLES.map(([x, y, k]) => <g key={x + dx} transform={`translate(${x + dx} ${y}) scale(${k})`}><Pebble /></g>))}</g>
      </svg>
      <div className="ug-dark" ref={part('dark')} />
      <div className={`ug-fear ${near > 75 && leg ? 'on' : ''}`} />
      <svg className="ug-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {flying.map((e) => <g key={e.id} ref={part(`fly${e.id}`)} style={{ opacity: 0 }}>{e.what === 'rock' ? <Pebble /> : e.what === 'meat' ? <Meat /> : <BoulderArt />}</g>)}
        {flying.filter((e) => e.what !== 'meat' && !e.freed?.length && now >= e.at + FLIGHT[e.what]).map((e) => <g key={e.id} ref={part(`bang${e.id}`)} transform="translate(-300 0)"><g className="ug-bang"><Bonk /></g></g>)}
        {!extinct && st.phase !== 'REST' && running.map((id) => <Tag key={id} st={st} id={id} r={part(`t${id}`)} pushing={hands?.includes(id)} />)}
        {/* what you see of her in the dark */}
        {st.round > 1 && face === 'grin' && <g ref={part('eye')} transform="translate(-300 0)"><g className="ug-eye"><circle r="25" fill="#FFE27A" stroke={INK} strokeWidth="7" /><circle cx="9" cy="4" r="10" fill={INK} /><path d="M-39 -32 L33 -17" stroke={INK} strokeWidth="13" strokeLinecap="round" /></g></g>}
        <g ref={part('eatenTags')} transform="translate(-400 0)">{mouth.map((id, i) => <g key={id} transform={`translate(0 ${i * 46})`}><Tag st={st} id={id} /></g>)}</g>
        {leg && st.dangers.filter((d) => !d.growl).map((d) => <g key={d.n} ref={part(`up${d.n}`)} transform="translate(2100 500)"><Ring r={part(`ring${d.n}`)}><text className="ug-bang-text" y="4">!</text></Ring></g>)}
        {leg && st.dangers.filter((d) => d.growl).map((d) => <g key={d.n} ref={part('growl')} transform="translate(1000 398)"><Ring r={part(`ring${d.n}`)} hot><text className="ug-grr" y="3">GRR</text></Ring></g>)}
      </svg>
      <Way st={st} runner={part('runner')} done={part('done')} />
      {st.boulder && <p className="ug-ask">How many hands? <b>Ask {nameIn(st, st.boss)}!</b></p>}
      {st.phase === 'REST' && <Wall key={st.round} st={st} />}
      {extinct && <div className="ug-big"><h1>Extinct!</h1></div>}
      <div className="ug-says" aria-live="polite">{!extinct && big && <p key={big.e.id} className={big.text.good ? 'good' : 'bad'}><b>{big.text.title}</b>{big.text.sub && <span>{big.text.sub}</span>}</p>}</div>
    </div>
  );
}

// A bush keeps its place for as long as it's there.
function useSeats(ns) {
  const seats = useRef({});
  for (const n of Object.keys(seats.current)) if (!ns.includes(Number(n))) delete seats.current[n];
  for (const n of ns) seats.current[n] ??= BUSHES.findIndex((_, i) => !Object.values(seats.current).includes(i));
  return { ...seats.current };
}
const Ring = ({ r, hot, children }) => (
  <g className={`ug-ring ${hot ? 'hot' : ''}`}>
    <circle r="62" fill={INK} /><circle ref={r} r="50" pathLength="100" strokeDasharray="100" transform="rotate(-90)" fill="none" stroke={hot ? '#FF8A3D' : '#FFC61A'} strokeWidth="13" />
    {children}
  </g>
);
function Tag({ st, id, r, pushing }) {
  const name = shortName(nameIn(st, id));
  return <g ref={r}><rect x="-61" width="122" height="38" rx="11" fill={colorOf(st, id)} stroke={pushing ? '#FFFDF5' : INK} strokeWidth="5" /><text className="ug-name" y="20" fontSize={fit(name, 27, 108)}>{name}</text></g>;
}
const Drips = () => <g className="ug-drips" fill="#8FE0F0" stroke={INK} strokeWidth="4">{[[-46, -150], [40, -176], [58, -96], [-54, -80]].map(([x, y]) => <path key={x} d={`M${x} ${y} q12 16 0 24 q-12 -8 0 -24 Z`} />)}</g>;
const Shards = () => <g transform={`translate(${BOULDER.x} ${BOULDER.y})`}>{[[-260, -210], [-90, -320], [120, -290], [270, -170], [30, -130], [-170, -60]].map(([x, y], i) => <g key={x} className="ug-shard" style={{ '--dx': `${x}px`, '--dy': `${y}px` }}><g transform={`scale(${1.3 + (i % 3) * 0.5})`}><Pebble /></g></g>)}</g>;

// How far it still is.
function Way({ st, runner, done }) {
  return (
    <div className="ug-way">
      <u ref={done} />
      {st.legs.map((l, i) => <span key={l} className={i <= st.round - 1 ? 'on' : ''}>{LEG_NAMES[l]}</span>)}
      <i ref={runner}><svg viewBox="-34 -24 68 48" aria-hidden="true"><path d="M-19 -5 A9 9 0 1 0 -30 0 A9 9 0 1 0 -19 5 H19 A9 9 0 1 0 30 0 A9 9 0 1 0 19 -5 Z" fill="#FFC61A" stroke={INK} strokeWidth="6" strokeLinejoin="round" /></svg></i>
      <b>Cave</b>
    </div>
  );
}

function useRunSounds({ st, fx, leg, near }) {
  useFootsteps(leg && !st.eating, () => useGame.getState().ugga.near, 0.9);
  useMunching(leg && !!st.eating, 0.6);
  const full = st.mouth.length > 0;
  const last = fx.at(-1);
  const first = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === first.current) return;
    const later = (ms, fn) => setTimeout(fn, ms);
    const { what } = last;
    if (what === 'hit') (last.kind === 'growl' ? playFlare : playBoing)(VOL);
    if (what === 'missed') later(last.kind === 'growl' ? 0 : 400, () => (last.kind === 'growl' ? (full ? playMumble : playRoar)(0.5) : playTumble(0.8)));
    if (what === 'wrong') playClonk(VOL);
    if (what === 'grabbed') { playRoar(0.85); later(420, () => playGulp(0.9)); }
    if (what === 'rock') { playThrow(VOL); later(FLIGHT.rock, () => (last.freed ? playPop : playNose)(0.85)); }
    if (what === 'meat') playThrow(VOL);
    if (what === 'freed') playPop(0.8);
    if (what === 'boulder' && last.why === 'rolled') { playRumble(0.9); later(FLIGHT.boulder, () => { playCrash(0.9); if (last.freed?.length) playPop(0.8); }); }
    if (what === 'boulder' && last.why === 'stamped') playCrash(1);
  }, [last?.id]);
  const list = st.dangers.filter((d) => !d.growl).map((d) => d.n);
  const known = useRef(new Set(list));
  useEffect(() => { for (const n of list) if (!known.current.has(n)) { known.current.add(n); playRustle(VOL); } }, [list.join()]);
  useEffect(() => { if (st.boulder) playRumble(0.9); }, [!!st.boulder]);
  // Now and then she says something. Try that with your mouth full.
  useEffect(() => {
    if (!leg || near < 60) return undefined;
    const t = setInterval(() => (full ? playMumble : playRoar)(0.4), 5_200);
    return () => clearInterval(t);
  }, [leg, near >= 60, full]);
  useEffect(() => { if (st.phase === 'REST') playDrums(0.8); if (st.outcome === 'extinct') { playRoar(0.9); setTimeout(() => playExtinct(0.8), 900); } }, [st.phase, st.round]);
}

// ---------- the rest: who does what, painted on a wall ----------
function Wall({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3) playTick(0.8); }, [secondsLeft]);
  const here = st.players.filter((p) => !p.pending && p.connected && !st.mouth.includes(p.id)).map((p) => p.id);
  const special = [['shaman', st.shamans], ['torch', st.torches], ['boss', st.boss ? [st.boss] : []]].filter(([, ids]) => ids.length);
  const busy = special.flatMap(([, ids]) => ids);
  const jobs = [...special, ['hunter', here.filter((id) => !busy.includes(id))]].filter(([, ids]) => ids.length);
  return (
    <section className="ug-wall">
      <header><div><h1>{legOf(st)}</h1><p>{st.round > 1 ? 'New words, new jobs!' : 'Run home! Look at your words.'}</p></div><b className="ug-go" role="timer"><small>Run in</small>{Math.max(1, secondsLeft ?? 1)}</b></header>
      <ul>
        {jobs.map(([role, ids]) => (
          <li key={role} className={ids.length > 3 ? 'many' : ''} style={{ flexGrow: ids.length > 3 ? 1.7 : 1 }}>
            <Glyph role={role} /><h2>{ROLES[role].name}</h2><p>{ROLES[role].short}</p>
            <div>{ids.map((id) => <Painted key={id} st={st} id={id} has={{ torch: 'torch', hunter: 'club' }[role]} />)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
function Painted({ st, id, how = 'idle', has = null }) {
  const name = shortName(nameIn(st, id));
  return (
    <figure><svg viewBox="-78 -204 156 252" aria-hidden="true"><Caveman color={colorOf(st, id)} look={lookOf(st, id)} how={how} has={has} /><rect x="-68" y="6" width="136" height="38" rx="11" fill={colorOf(st, id)} stroke={INK} strokeWidth="5" /><text className="ug-name" y="26" fontSize={fit(name, 27, 122)}>{name}</text></svg></figure>
  );
}

// ---------- the headcount ----------
function Home({ st, nigel }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    playDrums(0.8);
    const timers = homeSteps(st.home.length).map((ms, i) => setTimeout(() => { setN(i + 1); playOneIn(i, 0.8); }, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  const all = st.home.length + st.missing.length;
  return (
    <div className="ug-tv night home">
      <Doorstep nigel={<Nigel st={st} nigel={nigel} x={160} />} rex={{ x: 300, nigel: nigel.eaten, eaten: inside(st, st.missing), face: st.missing.length ? 'grin' : 'sulk' }}>
        {st.home.map((id, i) => <g key={id} className={`ug-runner ${i < n ? 'in' : ''}`} style={{ '--from': `${620 + (i % 2) * 40 - Math.floor(i / 2) * 30}px`, '--y': `${i % 2 ? 900 : 850}px` }}><g className="ug-shrink"><Caveman color={colorOf(st, id)} look={lookOf(st, id)} how="run" /></g></g>)}
      </Doorstep>
      <div className="ug-count-in"><b>{n}<small>of {all}</small></b><p>{n ? nameIn(st, st.home[n - 1]) : 'Quick, inside!'}</p></div>
    </div>
  );
}
const none = () => null;
const Doorstep = ({ rex, nigel, children }) => (
  <svg className="ug-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
    <Moon part={(name) => (name === 'planet' ? (node) => move(node, 1_580, 190, 'scale(1.02)') : none)} />
    <path className="ug-ground" d={`M-10 700 Q480 670 960 700 T1930 690 V${H + 10} H-10 Z`} stroke={INK} strokeWidth="8" />
    <g transform="translate(860 700) scale(.8)"><Mushroom cap="#7E5BB5" /></g>
    <g transform="translate(1390 850) scale(1.45)"><Cave /></g>
    <g transform={`translate(${rex.x} 930) scale(${rex.size ?? 0.8})`}><Rex how="sit" face={rex.face} eaten={rex.eaten} nigel={rex.nigel} bag={rex.bag} /></g>
    {nigel}
    {children}
  </svg>
);

// ---------- the end ----------
function Awards({ st }) {
  return (
    <ul className="ug-awards">
      {awardsOf(st).map((a) => <li key={a.label}><span>{a.label}</span><b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined, fontSize: fit(a.who, 52, 340) }}>{a.who}</b><i>{a.value}</i></li>)}
    </ul>
  );
}
function End({ st, nigel }) {
  const { title, sub } = endTitle(st);
  const over = st.outcome === 'home';
  useEffect(() => { if (over) playHome(0.8); }, []);
  const crowd = over ? st.home : st.players.filter((p) => !p.pending).map((p) => p.id);
  const step = Math.min(112, 560 / Math.max(1, crowd.length - 1));
  return (
    <div className="ug-tv night home end">
      <Doorstep nigel={<Nigel st={st} nigel={nigel} x={nigel.bag ? 385 : 160} y={nigel.bag ? 905 : 940} />} rex={{ x: 330, size: 0.68, nigel: nigel.eaten, bag: !nigel.bag, eaten: inside(st, st.missing), face: st.missing.length ? 'grin' : 'sulk' }}>
        {crowd.map((id, i) => <g key={id} transform={`translate(${Math.round(800 + (i - (crowd.length - 1) / 2) * step)} ${i % 2 ? 936 : 890}) scale(${crowd.length > 6 ? 0.86 : 1})`}><g className="ug-party" style={{ animationDelay: `${-i * 0.13}s` }}><Caveman color={colorOf(st, id)} look={lookOf(st, id)} how={over ? 'cheer' : 'idle'} /></g></g>)}
      </Doorstep>
      <section>
        <h1 style={{ fontSize: fit(title, 150, 1_080) }}>{title}</h1>
        {over && <div className="ug-stars" role="img" aria-label={`${st.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} on={n <= st.stars} />)}</div>}
        <p>{sub}</p>
      </section>
      <Awards st={st} />
    </div>
  );
}

// Much later. The sign has it all wrong.
function Museum({ st }) {
  const sign = signFor(st);
  const crowd = st.players.filter((p) => st.missing.includes(p.id)).map((p) => p.id);
  const step = Math.min(110, 620 / Math.max(1, crowd.length));
  return (
    <div className="ug-tv museum end">
      <section>
        <h1>Extinct!</h1><p>{endTitle(st).sub}</p>
        <svg className="ug-exhibit" viewBox="0 0 1100 420" aria-hidden="true">
          <path d="M20 30 Q200 4 420 22 Q700 0 1080 28 Q1096 200 1074 392 Q700 416 420 400 Q160 420 26 388 Q4 200 20 30 Z" fill="#D9A874" stroke={INK} strokeWidth="9" />
          <g transform="translate(290 372) scale(1.15)"><PaintedRex /></g>
          {crowd.map((id, i) => <g key={id} transform={`translate(${460 + i * step} ${i % 2 ? 380 : 340}) scale(1.5)`}><Stick color={INK} /><g className="ug-paint"><Stick color={colorOf(st, id)} /></g></g>)}
        </svg>
        <div className="ug-sign"><b>{sign.title}</b><p>{sign.text}</p></div>
      </section>
      <Awards st={st} />
    </div>
  );
}

// ---------- the lobby ----------
// A crater in the morning. That rocket won't fly again, so it's going to be a walk. The
// more people are ready, the closer something with a very small hat gets.
export function CraterLobby({ st, pressed }) {
  const n = st.players.length;
  const step = Math.min(44, 270 / Math.max(1, n - 1));
  const near = n ? pressed / n : 0;
  return (
    <svg className="ug-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="ug-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#ug-lobby-clip)" className="ug-morning">
        <rect className="ug-sky" width="470" height="200" /><circle className="ug-sun" cx="420" cy="38" r="17" stroke={INK} strokeWidth="4" />
        <path className="ug-far" d={HILLS} transform="translate(0 -30) scale(.25 .3)" stroke={INK} strokeWidth="14" />
        <g style={{ transform: `translateX(${-130 + near * 105}px)`, transition: 'transform 700ms ease-out' }}><g transform="translate(104 214) scale(.25)"><Rex how="sniff" /></g></g>
        <path className="ug-ground" d="M-6 138 Q120 122 240 136 T480 132 V210 H-6 Z" stroke={INK} strokeWidth="5" />
        <ellipse className="ug-rim" cx="290" cy="172" rx="168" ry="24" /><ellipse className="ug-pit" cx="290" cy="175" rx="146" ry="16" />
        <g transform="translate(428 172) scale(.62)"><StoneRocket /></g>
        {st.players.map((p, i) => <g key={p.id} transform={`translate(${(272 + (i - (n - 1) / 2) * step).toFixed(1)} ${i % 2 ? 190 : 178}) scale(.44)`}><g className="ug-joins"><Caveman color={colorOf(st, p.id)} look={p.color} how={p.ready ? 'cheer' : 'idle'} /></g></g>)}
      </g>
    </svg>
  );
}

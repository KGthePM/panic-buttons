// Last Rocket Out on the TV: a lake of lava seen from the shore, everyone on
// their rock, and a rocket on the far side. React says what exists; useFrame
// moves the astronauts.
import { TeamBadge, TeamMark, endTitle, lookOf } from '../teams/teams.jsx';
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { serverNow } from '../server-clock.js';
import { playTick } from '../audio/uiSounds.js';
import { hostBusy } from '../audio/host.js';
import HostCaption from '../tv/HostCaption.jsx';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, listNames, nameIn, seconds, signed } from '../words.js';
import { DRIFT, hopOf, isTaken, lavaStage, momentsOf } from './rocket-state.js';
import { launchTitle, placeOf, ranked, runTitle, tagName, winnersOf } from './rocket-ui.js';
import { useHost } from './useHost.js';
import { Astronaut, Miles, Planet, Rock, Rocket, Stars, Volcano } from './figures.jsx';
import { playBounce, playBurp, playFinal, playLand, playLeap, playPlanet, playRocket, playSlip, playSplash, playWhoomp, playWon, useRumble, useSpits } from './rocketSounds.js';

const W = 1920;
const H = 968;
const SHORE = 330; // the far shore
const NEAR = 796; // where they stand
const FAR = 462; // where the new rocks come up
const FAR_K = 0.82; // things are smaller over there
const VOL = 0.6;
const lerp = (a, b, p) => a + (b - a) * p;

export default function TvLastRocketOut({ st }) {
  useHost(st);
  const screen = {
    INTRO: () => <Intro />,
    GAME_END: () => <End st={st} />,
  }[st.phase]?.() ?? <Lake key={st.round} st={st} />;
  return <>{screen}<HostCaption className={`rk-host ${st.phase.toLowerCase()}`} /></>;
}

// The hosts talk. Then READY flies in from here.
const Space = ({ still }) => <svg className={`rk-space rk-arrive ${still ? 'still' : ''}`} viewBox="0 0 1920 968" aria-hidden="true"><Stars /><g transform="translate(960 500) scale(1.5)"><Planet /></g></svg>;
const Intro = () => <div className="rk-tv"><Space still /><div className="rk-ready"><h1>Last Rocket Out</h1></div></div>;

// ---------- the lake ----------
function Lake({ st }) {
  const s = useGame((g) => g.rocket);
  const now = useServerTime(momentsOf(s));
  const jumping = st.phase === 'JUMP' && !st.timer.paused;
  const launching = st.phase === 'LAUNCH';
  const stage = jumping ? lavaStage(s, now) : st.phase === 'JUMP' || st.phase === 'READY' ? 'churn' : 'over';
  const final = st.final || (st.phase !== 'JUMP' && !!s.calm?.final);
  const row = s.row.filter((id) => playerIn(st, id));
  const rocks = stage === 'calm' || stage === 'over' ? Object.keys(s.calm?.rocks ?? {}) : [];
  const fallen = st.result?.fallen ?? [];

  // Rows of n and of n - 1 only match if the space between depends on n alone.
  const gapOf = (n) => Math.min(280, 1740 / Math.max(1, n));
  const sizeOf = (n) => Math.min(1.75, gapOf(n) / 138);
  const xOf = (i, n) => W / 2 + (i - (n - 1) / 2) * gapOf(n);
  const n = row.length;
  const nearX = (i) => (final ? [400, 1520][i] ?? W / 2 : xOf(i, n));
  const k = final ? 2 : sizeOf(n);
  const farK = final ? 1.1 : sizeOf(Math.max(1, n - 1)) * FAR_K;
  const farX = (letter) => (final ? W / 2 : xOf(letter.charCodeAt(0) - 65, Math.max(1, n - 1)));
  const farY = final ? 740 : FAR;

  // They come over to this side when a new jump begins, but not after a pause.
  const began = useRef({ jumps: null, at: 0 });
  if (st.phase === 'JUMP' && began.current.jumps !== st.jumps) began.current = { jumps: st.jumps, at: st.jumps > 1 ? serverNow() : 0 };
  const splashed = useRef(0);
  if (st.phase === 'JUMP') splashed.current = 0;
  else if (st.phase !== 'READY' && !splashed.current) splashed.current = serverNow();

  const people = useRef({}); // id -> { g, tag, body }
  const slabs = useRef({}); // id -> the rock they stand on
  const refs = (map, id, key) => (el) => { (map.current[id] ??= {})[key] = el; };
  useFrame((t) => {
    const state = useGame.getState().rocket;
    const lava = jumping ? lavaStage(state, t) : 'churn';
    const drift = Math.min(1, Math.max(0, (t - began.current.at) / DRIFT));
    const ease = 1 - (1 - drift) ** 3;
    row.forEach((id, i) => {
      const el = people.current[id];
      if (!el?.g) return;
      const homeY = lerp(FAR, NEAR, ease);
      const homeK = final ? lerp(k * 0.7, k, ease) : lerp(k * FAR_K, k, ease);
      const hop = hopOf(state, id, t);
      let x = nearX(i);
      let y = homeY;
      let size = homeK;
      let pose = lava === 'churn' ? 'rk-crouch' : 'rk-stand';
      if (state.late[id]) pose = 'rk-slip';
      if (hop.rock) {
        // More than one on the same rock: next to each other until it's settled.
        const { jumping: up = [] } = state.calm?.rocks[hop.rock] ?? {};
        const side = up.length > 1 && up.includes(id) ? (up.indexOf(id) - (up.length - 1) / 2) * 60 * farK : 0;
        x = lerp(x, farX(hop.rock) + side, hop.p);
        y = lerp(y, farY, hop.p) - hop.up * 190;
        size = lerp(size, farK, hop.p);
        pose = hop.p < 1 ? 'rk-leap' : 'rk-stand';
      }
      let sink = 0;
      if (fallen.includes(id) && !(launching && final)) {
        sink = Math.max(0, t - splashed.current) / 700;
        pose = 'rk-leap';
      } else if (launching && fallen.includes(id)) pose = 'rk-wave';
      const inside = final && hop.rock && hop.p >= 1; // through the door
      el.g.style.display = inside || sink > 1.4 ? 'none' : '';
      el.g.setAttribute('transform', `translate(${x} ${y + 190 * sink * sink * size}) scale(${size})`);
      if (el.body.className.baseVal !== pose) el.body.setAttribute('class', pose);
      el.tag.setAttribute('transform', `translate(${x} ${y + 40 * size})`);
      el.tag.style.display = inside || sink > 0.5 ? 'none' : '';
      const slab = slabs.current[id]?.g;
      if (slab) slab.setAttribute('transform', `translate(${nearX(i)} ${homeY + ((launching && !(final && fallen.includes(id))) || st.phase === 'SPLASH' ? 200 * Math.min(1, Math.max(0, t - splashed.current - 200) / 900) ** 2 : 0)}) scale(${homeK})`);
    });
  });

  useLakeSounds({ st, s, stage, jumping });
  const shore = st.jumps <= 1; // the first jump is from solid ground
  const seated = final ? s.calm?.rocks.A?.owner ?? null : null;
  const word = !jumping ? null : { churn: 'Wait…', calm: final ? 'Go!' : 'Jump!', burp: null, over: null }[stage];
  const tag = Math.min(54, 30 * k);
  const wide = Math.min(gapOf(n) - 14, 300);
  const sunk = st.phase !== 'SPLASH' && !launching ? [] : row.map((id, i) => ({ id, x: nearX(i) })).filter((f) => fallen.includes(f.id));
  return (
    <div className={`rk-tv ${stage} ${final ? 'final' : ''}`} data-stage={stage}>
      <svg className="rk-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><clipPath id="rk-surface"><rect x="-200" y="-400" width={W + 400} height={NEAR + 432} /></clipPath><clipPath id="rk-deep"><rect x="-200" y="-400" width={W + 400} height={NEAR + 540} /></clipPath></defs>
        <rect className="rk-sky" width={W} height={SHORE + 20} />
        <g className="rk-shake"><g transform={`translate(330 ${SHORE + 6}) scale(1.05)`}><Volcano /></g></g>
        {jumping && stage === 'churn' && <Spew />}
        <path className="rk-hills" d={`M0 ${SHORE + 10} V${SHORE - 34} L640 ${SHORE - 20} L760 ${SHORE - 62} L900 ${SHORE - 24} L1180 ${SHORE - 40} L1290 ${SHORE - 14} L1700 ${SHORE - 30} L1920 ${SHORE - 90} V${SHORE + 10} Z`} />
        {!final && <g transform={`translate(1560 ${SHORE - 14}) scale(.56)`}><Rocket /></g>}
        <rect className="rk-lava" y={SHORE} width={W} height={H - SHORE} />
        <Waves />
        {stage === 'burp' && <BigBubble sent={s.burp?.sent} />}
        {final && <g transform={`translate(${W / 2} ${NEAR + 60})`}><g transform="scale(2.6 1.5)"><Rock /></g><g className={launching ? 'rk-liftoff' : ''}><g transform="translate(0 -14) scale(1.34)"><Rocket seat={seated && colorOf(st, seated)} open={stage !== 'churn' && !seated} flame={launching} /></g></g></g>}
        {!final && rocks.map((l) => <g key={`${s.calm.n}${l}`} transform={`translate(${farX(l)} ${FAR + 8})`}><g className="rk-bob"><g transform={`scale(${farK})`}><Rock letter={l} taken={isTaken(s.calm.rocks[l])} /></g></g></g>)}
        {shore ? <path className={`rk-ground ${st.phase === 'SPLASH' ? 'gone' : ''}`} d={`M-10 ${H + 10} V${NEAR - 22} L220 ${NEAR - 34} L520 ${NEAR - 24} L860 ${NEAR - 36} L1240 ${NEAR - 26} L1600 ${NEAR - 38} L1930 ${NEAR - 22} V${H + 10} Z`} />
          : <g clipPath="url(#rk-deep)">{row.map((id) => <g key={id} ref={refs(slabs, id, 'g')}><Rock taken /></g>)}</g>}
        {row.map((id) => {
          const look = lookOf(st, id);
          const name = tagName(nameIn(st, id), look ? 7 : undefined);
          const badge = look ? tag * 1.2 : 0; // room for it on the tag
          return (
            <g key={id} opacity={playerIn(st, id)?.connected ? 1 : 0.5}>
              <g clipPath="url(#rk-surface)"><g ref={refs(people, id, 'g')}><g ref={refs(people, id, 'body')} className="rk-crouch"><Astronaut color={colorOf(st, id)} /></g></g></g>
              <g ref={refs(people, id, 'tag')} className="rk-tag">
                <rect x={-wide / 2} width={wide} height={tag * 1.25} rx="12" />
                <text x={badge / 2} y={tag * 0.66} fontSize={fit(name, tag, wide - 18 - badge)} fill={colorOf(st, id)}>{name}</text>
                <TeamMark look={look} x={-wide / 2 + tag * 0.68} y={tag * 0.625 + 8} r={tag * 0.56} />
                {s.late[id] && jumping && <text className="rk-slipped" y={-24} fontSize={Math.min(60, wide * 0.28)}>Slipped!</text>}
              </g>
            </g>
          );
        })}
        {!(launching && final) && sunk.map((f) => <g key={f.id} transform={`translate(${f.x} ${NEAR + 30}) scale(${k})`}><path className="rk-crown" d="M-92 6 L-74 -50 L-52 -18 L-34 -96 L-12 -34 L8 -118 L26 -32 L50 -88 L58 -16 L82 -44 L94 6 Q0 34 -92 6 Z" /></g>)}
        {launching && final && st.radio.djs && <LateMiles />}
      </svg>
      {word && <b key={word} className="rk-shout">{word}</b>}
      {stage === 'burp' && <b className="rk-shout rk-ask">?</b>}
      {jumping && stage === 'churn' && (st.final || st.replay) && <p className="rk-line">{st.replay ? 'Nobody jumped. Once more!' : 'The last jump. One seat.'}</p>}
      {st.phase === 'SPLASH' && st.result && <Splash st={st} />}
      {st.phase === 'READY' && <Ready st={st} />}
      {launching && <Launch st={st} late={final} />}
    </div>
  );
}

// He comes running along a ledge in front, just as it leaves.
const LateMiles = () => (
  <g className="rk-ledge">
    <path className="rk-ground" d={`M-10 ${H + 10} V${H - 66} L210 ${H - 78} L470 ${H - 64} L690 ${H - 74} L742 ${H + 10} Z`} />
    <g className="rk-dash"><g transform={`translate(0 ${H - 66}) scale(1.9)`}><g className="rk-run"><Miles /></g></g></g>
  </g>
);

const WAVES = [[356, 0.5, 0], [410, 0.65, 1], [480, 0.8, 0], [566, 0.95, 1], [668, 1.15, 0], [790, 1.35, 1], [920, 1.55, 0]];
const swell = Array.from({ length: 50 }, (_, i) => `q55 ${i % 2 ? 22 : -22} 110 0`).join(' ');
const CRUSTS = [[180, 430, 0.6], [760, 450, 0.55], [1380, 420, 0.6], [420, 600, 0.9], [1120, 590, 0.95], [1700, 620, 0.9], [140, 830, 1.3], [980, 880, 1.4], [1640, 860, 1.3]];
const Waves = () => (
  <g>
    {CRUSTS.map(([x, y, k], i) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`}><path className={`rk-crust ${i % 2 ? 'back' : ''}`} d="M-130 0 Q-110 -26 -50 -20 Q0 -36 56 -18 Q120 -22 134 4 Q100 28 40 20 Q-20 34 -70 20 Q-122 24 -130 0 Z" /></g>)}
    {WAVES.map(([y, k, odd]) => <g key={y} transform={`translate(-480 ${y}) scale(${k})`}><g className="rk-flat"><path className={`rk-wave ${odd ? 'back' : ''}`} d={`M-220 0 ${swell}`} /></g></g>)}
  </g>
);
const Spew = () => (
  <g transform={`translate(327 ${SHORE - 262})`}>
    {[[-170, 0], [120, 500], [230, 250], [-60, 900], [330, 1200], [-260, 700]].map(([x, ms]) => <circle key={x} className="rk-bomb" r="15" style={{ '--x': `${x}px`, animationDelay: `-${ms}ms` }} />)}
  </g>
);
// Nobody learns who sent it.
const BigBubble = ({ sent }) => (
  <g transform={`translate(${W / 2} 590)`}>
    <g className="rk-bubble"><circle r="120" fill="#FF7A1F" stroke="#161310" strokeWidth="12" /><path d="M-70 -34 A80 80 0 0 1 -14 -84" stroke="#FFFDF5" strokeWidth="16" strokeLinecap="round" fill="none" /></g>
    {sent && <g className="rk-sent"><rect x="-240" y="-240" width="480" height="74" rx="18" /><text y="-188">Sent by a Spectator</text></g>}
  </g>
);

function useLakeSounds({ st, s, stage, jumping }) {
  useRumble(jumping && stage === 'churn', 0.3, st.final ? 12_000 : 0);
  useSpits(jumping && stage === 'churn', 0.5);
  useEffect(() => {
    if (!jumping) return;
    if (stage === 'calm') playWhoomp(0.9);
    if (stage === 'burp') playBurp(0.9);
  }, [stage]);
  const rocks = Object.values(s.calm?.rocks ?? {});
  const count = (list, fn) => {
    const seen = useRef(list);
    useEffect(() => { if (jumping && list > seen.current) fn(); seen.current = list; }, [list]);
  };
  count(Object.keys(s.leaps).length, () => playLeap(VOL));
  count(rocks.filter((k) => k.owner).length, () => playLand(VOL));
  count(Object.keys(s.backs).length, () => playBounce(VOL));
  count(Object.keys(s.late).length, () => playSlip(VOL));
  useEffect(() => { if (st.final) playFinal(VOL); }, [st.final]);
  useEffect(() => { if (st.phase === 'SPLASH' && st.result?.fallen.length) playSplash(0.9); }, [st.phase]);
}

// ---------- before and after a jump ----------
function Ready({ st }) {
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3 && !hostBusy()) playTick(0.6); }, [secondsLeft]);
  return (
    <>
      {st.round === 1 && <Space />}
      <div className="rk-ready"><h1>{runTitle(st).replace(/^r/, 'R')}</h1><p>{st.round === 1 ? 'Wait until the lava goes calm. Then tap a rock!' : 'Everybody is back in.'}</p></div>
    </>
  );
}

function Splash({ st }) {
  const { fallen, fastest, closest } = st.result;
  const names = listNames(fallen.map((id) => nameIn(st, id)));
  const quick = nameIn(st, fastest.id);
  return (
    <>
      {fallen.length > 0 && <div className="rk-splash"><b>Splash!</b><span style={{ fontSize: fit(names, 70, 1100) }}>{names}</span></div>}
      <p className="rk-line low"><span style={{ color: colorOf(st, fastest.id) }}>{quick}</span> was quickest: {seconds(fastest.ms)}, +1{closest && closest.ms <= 60 && <>. <span style={{ color: colorOf(st, closest.by) }}>{nameIn(st, closest.by)}</span> beat <span style={{ color: colorOf(st, closest.over) }}>{nameIn(st, closest.over)}</span> by {(closest.ms / 1000).toFixed(3)} s</>}</p>
    </>
  );
}

// It leaves the shore, then we're in space, the planet goes, and the points come up.
const SPACE_MS = 1_700;
const BOOM_MS = SPACE_MS + 900;
function Launch({ st, late }) {
  useEffect(() => {
    playRocket(0.9);
    const ts = [setTimeout(() => playPlanet(1), BOOM_MS), setTimeout(() => playWon(0.8), BOOM_MS + 700)];
    return () => ts.forEach(clearTimeout);
  }, []);
  const winners = winnersOf(st);
  const title = launchTitle(st);
  return (
    <div className="rk-space rk-leave" style={{ '--in': `${late ? SPACE_MS : 300}ms`, '--boom': `${BOOM_MS}ms` }}>
      <svg viewBox="0 0 1920 968" aria-hidden="true">
        <Stars />
        <g transform="translate(400 600) scale(1.25)">
          <g className="rk-planet"><Planet /></g>
          <g className="rk-boom"><path d="M0 -330 L64 -150 L230 -250 L160 -70 L350 -20 L170 60 L250 240 L70 160 L0 340 L-70 160 L-240 240 L-170 60 L-350 -10 L-160 -70 L-230 -250 L-64 -150 Z" fill="#FFC61A" stroke="#161310" strokeWidth="14" strokeLinejoin="round" /><circle r="110" fill="#FFFDF5" /></g>
        </g>
        {st.radio.djs && <g className="rk-adrift"><g transform="translate(350 650) scale(1.9)"><g className="rk-float"><g transform="scale(.7)"><Rock /></g><g className="rk-wave" transform="translate(0 -4)"><Miles /></g></g></g><g className="rk-tag" transform="translate(350 760)"><rect x="-70" width="140" height="46" rx="12" /><text y="23" fontSize="34" fill="#9FE0CF">Miles</text></g></g>}
        <g className="rk-away"><g transform="rotate(52) scale(.6)"><Rocket seat={winners[0] && colorOf(st, winners[0])} open={false} flame /></g></g>
      </svg>
      <div className="rk-board">
        <h1 style={{ fontSize: fit(title, 104, 1080), color: winners.length === 1 ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
        <Rows st={st} order={st.order} />
      </div>
    </div>
  );
}

function Rows({ st, order }) {
  const rows = ranked(st);
  return (
    <ol className="rk-rows" style={{ '--n': rows.length }}>
      {rows.map((p) => {
        const o = order?.find((x) => x.id === p.id);
        return (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span className="rk-place">{placeOf(st, p)}</span>
            <b style={{ fontSize: fit(p.name, 44, 420) }}><TeamBadge st={st} id={p.id} />{p.name}</b>
            <span className="rk-plus">{o ? signed(o.points) : ''}</span>
            <span className="rk-total">{p.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- the end ----------
function awardsOf(st) {
  const { stats = {}, closest } = st.end ?? {};
  const list = Object.entries(stats).filter(([id]) => playerIn(st, id));
  const top = (label, key, show, pick = Math.max) => {
    const has = list.filter(([, s]) => s[key]);
    if (!has.length) return null;
    const best = pick(...has.map(([, s]) => s[key]));
    return { label, ids: has.filter(([, s]) => s[key] === best).map(([id]) => id), value: show(best) };
  };
  const times = (word) => (n) => `${n} ${n === 1 ? word : `${word}s`}`;
  return [
    top('Fastest tap', 'best', seconds, Math.min),
    closest && playerIn(st, closest.by) && { label: 'Closest jump', ids: [closest.by], value: `${(closest.ms / 1000).toFixed(3)} s before ${nameIn(st, closest.over)}` },
    top('Most slips', 'slips', times('slip')),
    top('Best burper', 'burped', times('victim')),
  ].filter(Boolean);
}
function End({ st }) {
  const winners = st.end?.winners ?? [];
  useEffect(() => { if (winners.length && !endTitle(st)) playWon(0.9); }, []);
  const title = endTitle(st) ?? (winners.length ? `${listNames(winners.map((id) => nameIn(st, id)))} ${winners.length > 1 ? 'share it' : 'wins'}` : 'Game over');
  return (
    <div className="rk-tv rk-end-tv">
      <svg className="rk-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><Stars /></svg>
      <h1 style={{ fontSize: fit(title, 150, 1700), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <Rows st={st} />
      <section className="rk-awards">
        <div>
          {awardsOf(st).map((a) => (
            <div key={a.label}>
              <span>{a.label}</span>
              <b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined }}>{a.ids.length > 2 ? `${a.ids.length} players` : listNames(a.ids.map((id) => nameIn(st, id)))}</b>
              <i>{a.value}</i>
            </div>
          ))}
        </div>
        <svg viewBox="-140 -440 280 580" aria-hidden="true"><Rocket seat={winners[0] ? colorOf(st, winners[0]) : null} open={false} flame /></svg>
      </section>
    </div>
  );
}

// ---------- the lobby ----------
// The planet from space. Everyone who joins lands on it.
export function PlanetLobby({ st }) {
  return (
    <svg className="rk-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="rk-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#rk-lobby-clip)">
        <rect width="470" height="200" fill="#1C1518" />
        <g transform="scale(.245 .22)"><Stars /></g>
        <g transform="translate(235 480) scale(1.85)"><Planet /></g>
        <g transform="translate(424 128) scale(.24)"><Rocket /></g>
        {st.players.map((p, i) => {
          const x = 26 + i * 37;
          return <g key={p.id} className="rk-joins"><g transform={`translate(${x} ${480 - Math.sqrt(370 ** 2 - (x - 235) ** 2) + 10}) scale(.46)`}><g className="rk-stand"><Astronaut color={colorOf(st, p.id)} /></g></g></g>;
        })}
      </g>
    </svg>
  );
}

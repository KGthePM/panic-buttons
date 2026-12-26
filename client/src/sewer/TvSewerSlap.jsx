// Sewer Slap on the TV: the street cut open, manholes on top and pipes below.
// The street stays mounted from the intro to the end of a round. React says
// what exists; useFrame moves it.
import { TeamBadge, TeamMark, endTitle, lookOf } from '../teams/teams.jsx';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { playTick } from '../audio/uiSounds.js';
import { hostBusy, listenHost } from '../audio/host.js';
import HostCaption from '../tv/HostCaption.jsx';
import { colorOf, playerIn } from '../ui.jsx';
import { isHot, momentsOf, stageOf } from './sewer-state.js';
import { GROUND, H, TUNNEL, W, ZIP, columns, overPose, underPose } from './tv-motion.js';
import { playBonk, playClang, playFanfare, playGiggle, playKnockout, playRoar, playWhistle, playYank, useRumble } from './sewerSounds.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { fit, listNames, nameIn, seconds, signed } from '../words.js';
import { Flames, Folk, Hand, King, LidTop, Tank } from './folk.jsx';
import { useHost } from './useHost.js';
import { placeOf, ranked } from './sewer-ui.jsx';

const VOL = 0.6; // the phones should be the loud ones

export default function TvSewerSlap({ st }) {
  const tank = useHost(st);
  const screen = {
    GAME_END: () => <End st={st} tank={tank} />,
    BREAK: () => <Break key={st.round} st={st} tank={tank} />,
  }[st.phase]?.() ?? <Street st={st} />;
  return <>{screen}<HostCaption className={`sw-host ${st.phase.toLowerCase()} ${st.roundType ?? ''}`} /></>;
}

const useTalking = (who) => {
  const [talking, setTalking] = useState(false);
  useEffect(() => listenHost((line) => setTalking(line?.who === who)), []);
  return talking;
};
// He's stuck on the far side of the street, all game long, between two lids.
function StuckTank({ x, big }) {
  const talking = useTalking('Tank');
  return <g className="sw-tank" style={{ transform: `translate(${x}px, 356px) scale(${big ? 1.6 : 0.95})` }}><g className={talking ? 'sw-tank-talks' : ''}><Tank /></g></g>;
}

// ---------- the street ----------
function Street({ st }) {
  const sewer = useGame((s) => s.sewer);
  const { phase } = st;
  const intro = phase === 'INTRO';
  const ring = intro ? [] : st.ring; // the last game's
  const live = phase === 'LIVE';
  const setup = phase === 'RING' || intro;
  const paused = st.timer.paused;
  const here = st.players.filter((p) => p.connected || ring.includes(p.id));
  const total = setup ? Math.max(3, ring.length, Math.min(st.maxPlayers, here.length)) : ring.length;
  const cols = columns(ring, total);
  const pops = Object.values(sewer.pops).filter((p) => cols.x[p.id] !== undefined);
  const now = useServerTime(momentsOf(sewer.pops));
  const rumbling = live && !paused ? pops.filter((p) => stageOf(p, now) === 'rumble') : [];
  const upFor = (id) => pops.some((p) => p.id === id && stageOf(p, now) === 'open' && p.kind !== 'fake');
  const peeks = (id) => pops.some((p) => p.id === id && stageOf(p, now) === 'open' && p.kind === 'fake');
  const plays = (id) => st.roundType !== 'sudden' || st.contenders.includes(id);
  const king = sewer.king ?? st.king;
  useRumble(rumbling.length > 0, 0.35);
  useStreetSounds(st, sewer);

  const under = useRef({});
  const over = useRef({});
  useFrame((t) => {
    for (const p of pops) {
      const a = underPose(p, t, cols, ring);
      const el = under.current[p.n];
      if (el) {
        el.style.display = a ? '' : 'none';
        if (a) el.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${a.tilt}) scale(${a.scale})`);
      }
      const b = overPose(p, t);
      const el2 = over.current[p.n];
      if (el2) {
        el2.style.display = b ? '' : 'none';
        const k = cols.size / 200;
        const feet = GROUND + cols.ry * 0.55 + (1 - (b?.up ?? 0)) * cols.size * 1.2;
        if (b) el2.setAttribute('transform', `translate(${cols.x[p.id]} ${feet}) scale(${k * (1 + (1 - b.squash) * 0.35)} ${k * b.squash}) translate(0 -97)`);
      }
    }
  });

  const slots = Array.from({ length: total }, (_, i) => ({ id: ring[i] ?? null, x: ring[i] ? cols.x[ring[i]] : (total - i - 0.5) * cols.w, next: i === ring.length }));
  // The gap nearest to the left of the King. Nothing pops out during the setup.
  const gaps = Array.from({ length: total - 1 }, (_, i) => (i + 1) * cols.w);
  const tankAt = intro ? 960 : setup ? 170 : gaps.reduce((a, b) => (Math.abs(b - 500) < Math.abs(a - 500) ? b : a), gaps[0] ?? 500);
  const plate = (id) => fit(nameIn(st, id), 46, cols.w - (lookOf(st, id) ? 74 : 20));
  const scoreOf = (id) => sewer.scores[id] ?? playerIn(st, id)?.score ?? 0;
  const best = Math.max(1, ...ring.map(scoreOf));
  return (
    <div className={`sw-tv ${phase.toLowerCase()} ${paused ? 'paused' : ''}`}>
      <svg className="sw-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <pattern id="sw-brick" width="120" height="68" patternUnits="userSpaceOnUse">
            <rect width="120" height="68" fill="#6E3B34" />
            <path d="M0 2 H120 M0 36 H120 M30 2 V36 M90 36 V68" stroke="#522822" strokeWidth="5" />
          </pattern>
          {slots.map((s) => {
            const { rx, ry } = cols;
            return <clipPath key={s.x} id={`sw-hole-${Math.round(s.x)}`}><path d={`M${s.x - 400} -300 H${s.x + 400} V${GROUND} H${s.x + rx} A${rx} ${ry} 0 0 1 ${s.x - rx} ${GROUND} H${s.x - 400} Z`} /></clipPath>;
          })}
        </defs>
        <Skyline lit={!setup} />
        {king && (
          <g key={`king-${king.health}`} className={king.health === king.max ? '' : king.health ? 'sw-king-hit' : 'sw-king-down'}>
            <g className={phase === 'READY' ? 'sw-king-rise' : ''}><g transform="translate(960 226) scale(1.62)"><King beaten={!king.health} /></g></g>
          </g>
        )}
        <rect y={GROUND} width={W} height={H - GROUND} fill="url(#sw-brick)" />
        <rect x="-20" y={TUNNEL - 92} width={W + 40} height="172" fill="#1B2B33" stroke="#161310" strokeWidth="10" />
        {slots.map((s) => <rect key={s.x} x={s.x - cols.rx * 0.72} y={GROUND} width={cols.rx * 1.44} height={TUNNEL - 88 - GROUND} fill="#1B2B33" stroke="#161310" strokeWidth="10" />)}
        <rect x="-20" y={TUNNEL - 86} width={W + 40} height="162" fill="#1B2B33" />
        {setup && <Eyes x={150} y={TUNNEL} />}
        {setup && <Eyes x={1760} y={TUNNEL + 14} />}
        {pops.map((p) => <g key={p.n} ref={(el) => { if (el) under.current[p.n] = el; else delete under.current[p.n]; }} style={{ display: 'none' }}><Folk kind={p.kind} look={p.n} /></g>)}
        <path className="sw-water" d={`M-20 ${TUNNEL + 80} V${TUNNEL + 48} ${Array.from({ length: 18 }, (_, i) => `q30 ${i % 2 ? 16 : -16} 60 0 t60 0`).join(' ')} V${TUNNEL + 80} Z`} />
        <rect y={GROUND - 42} width={W} height="118" fill="#454E68" />
        <rect y={GROUND + 64} width={W} height="16" fill="#161310" />
        <rect y={GROUND - 50} width={W} height="10" fill="#161310" />
        {st.radio.djs && <StuckTank x={tankAt} big={intro} />}
        {slots.map((s) => {
          const up = s.id && upFor(s.id);
          const peek = s.id && peeks(s.id);
          const { rx, ry } = cols;
          const color = s.id ? colorOf(st, s.id) : '#39415A';
          const stuck = s.id && !setup && playerIn(st, s.id)?.connected === false;
          const shaking = rumbling.some((p) => p.id === s.id);
          return (
            <g key={s.x} opacity={s.id && !plays(s.id) ? 0.35 : 1}>
              {live && s.id && isHot(sewer, s.id) && <g transform={`translate(${s.x} ${GROUND}) scale(${rx / 98})`}><Flames /></g>}
              {up && <g transform={`translate(${s.x} ${GROUND - rx * 0.92}) scale(${rx / 98})`}><LidTop color={color} /></g>}
              <ellipse cx={s.x} cy={GROUND} rx={rx} ry={ry} fill="#161310" />
              {peek && <g transform={`translate(${s.x} ${GROUND - ry * 0.55}) scale(${rx / 118})`}><Eyes x={0} y={0} /></g>}
              {!up && (
                <g className={shaking ? 'sw-lid-shake' : s.next && setup && !intro ? 'sw-lid-next' : ''}>
                  <g transform={`translate(${s.x} ${GROUND - 3 - (peek ? ry * 2 : 0)}) scale(${rx / 98} ${ry / 98})`}><LidTop color={color} /></g>
                </g>
              )}
              {stuck && <g transform={`translate(${s.x} ${GROUND - 40})`}><path d="M-92 26 L92 -2 M-92 -2 L92 26" stroke="#161310" strokeWidth="34" /><path d="M-90 26 L90 -2 M-90 -2 L90 26" stroke="#B98046" strokeWidth="22" /><rect x="-92" y="-24" width="184" height="54" rx="8" fill="#FFC61A" stroke="#161310" strokeWidth="6" /><text className="sw-stuck" y="14">Lid stuck</text></g>}
            </g>
          );
        })}
        {pops.map((p) => (
          <g key={p.n} clipPath={`url(#sw-hole-${Math.round(cols.x[p.id])})`}>
            <g className="sw-over" data-n={p.n} ref={(el) => { if (el) over.current[p.n] = el; else delete over.current[p.n]; }} style={{ display: 'none' }}><Folk kind={p.kind} look={p.n} /></g>
          </g>
        ))}
        {pops.filter((p) => p.done?.why === 'hit' && !p.done.stolen).map((p) => (
          <g key={`hand-${p.n}`} transform={`translate(${cols.x[p.id]} ${GROUND - 120})`}><g className="sw-hand"><Hand color={colorOf(st, p.id)} /></g></g>
        ))}
      </svg>

      {slots.map((s) => s.id && (
        <div key={s.x} className={`sw-col ${plays(s.id) ? '' : 'idle'}`} style={{ left: s.x, width: cols.w, '--pc': colorOf(st, s.id) }}>
          <b className="sw-plate" style={{ fontSize: plate(s.id) }}><TeamBadge st={st} id={s.id} />{nameIn(st, s.id)}</b>
          {!setup && <span className={`sw-score ${scoreOf(s.id) === best ? 'top' : ''}`}>{scoreOf(s.id)}</span>}
        </div>
      ))}
      {live && pops.filter((p) => p.done?.why === 'hit').map((p) => <Moment key={p.n} pop={p} st={st} cols={cols} />)}
      {live && pops.filter((p) => p.done?.why === 'fooled').map((p) => <b key={p.n} className="sw-word cop" style={{ left: wordAt(cols.x[p.id]) }}>Fooled!</b>)}
      {live && <Moon timer={st.timer} />}
      {rumbling.length > 0 && rumbling.length < 3 && <p className="sw-banner">Rumble under {listNames(rumbling.map((p) => nameIn(st, p.id)))}</p>}
      {king && live && <Health king={king} />}
      {live && sewer.knockout && <div className="sw-ko"><b>Knockout!</b><span>{nameIn(st, sewer.knockout.by)} gets +3</span></div>}
      {intro && <div className="sw-ready mayhem"><h1>Sewer Slap</h1></div>}
      {setup && !intro && <Setup st={st} total={total} />}
      {phase === 'READY' && <Ready key={st.round} st={st} />}
    </div>
  );
}

const Eyes = ({ x, y }) => <g className="sw-eyes" transform={`translate(${x} ${y})`}><circle cx="-24" r="19" /><circle cx="24" r="19" /><circle className="pupil" cx="-19" cy="3" r="8" /><circle className="pupil" cx="29" cy="3" r="8" /></g>;

const HOUSES = [[0, 190, 210], [210, 130, 250], [340, 230, 170], [570, 160, 230], [730, 240, 150], [970, 150, 240], [1120, 210, 185], [1330, 140, 260], [1470, 250, 165], [1720, 200, 220]];
function Skyline({ lit }) {
  return (
    <g>
      <rect width={W} height={GROUND} fill="#22315C" />
      {HOUSES.map(([x, w, h], i) => (
        <g key={x}>
          <rect x={x} y={GROUND - 40 - h} width={w} height={h} fill={i % 2 ? '#2E3F72' : '#2A3966'} />
          {lit && [0, 1, 2].map((r) => [0, 1].map((c) => ((i * 5 + r * 3 + c) % 7 < 2 ? <rect key={`${r}${c}`} x={x + w * (0.22 + c * 0.38)} y={GROUND - 12 - h + r * 58} width="30" height="36" fill="#FFD75E" opacity="0.75" /> : null)))}
        </g>
      ))}
    </g>
  );
}

function Moon({ timer }) {
  const { secondsLeft } = useClock(timer);
  const late = secondsLeft <= 10;
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 5 && !timer.paused) playTick(0.5); }, [secondsLeft]);
  return <div className={`sw-moon ${late ? 'late' : ''}`} role="timer">{secondsLeft}</div>;
}

function Health({ king }) {
  return (
    <div className="sw-health" role="img" aria-label={`Sewer King, ${king.health} of ${king.max} health`} style={{ '--pip': `${Math.min(26, 700 / king.max - 6)}px` }}>
      {Array.from({ length: king.max }, (_, i) => <i key={i} className={i < king.health ? 'on' : ''} />)}
    </div>
  );
}

const wordAt = (x) => Math.min(W - 270, Math.max(270, x));
// STOLEN, BUSTED, a streak and the points, where they happened.
function Moment({ pop, st, cols }) {
  const { done, kind } = pop;
  const winner = cols.x[done.by];
  if (winner === undefined) return null;
  const word = kind === 'cop' ? 'Busted!' : done.stolen ? 'Stolen!' : done.bonus ? `${done.streak} in a row!` : null;
  const delay = done.stolen ? ZIP.drop + ZIP.run + ZIP.climb : 0;
  return (
    <>
      <b className={`sw-points ${kind}`} style={{ left: winner, animationDelay: `${delay}ms` }}>{signed(done.points + done.bonus)}</b>
      {word && <b className={`sw-word ${kind === 'cop' ? 'cop' : ''}`} style={{ left: wordAt(winner), '--pc': colorOf(st, done.by) }}>{word}</b>}
    </>
  );
}

function useStreetSounds(st, sewer) {
  const { last, knockout } = sewer;
  useEffect(() => {
    if (!last || st.phase !== 'LIVE') return;
    const { why, stolen } = last.done;
    if (why === 'fooled' || (why === 'escaped' && !['cop', 'fake'].includes(last.kind))) playGiggle(VOL);
    if (why !== 'hit') return;
    if (stolen) playYank(VOL); else playBonk(VOL, Math.max(0, last.done.streak - 1));
    if (last.kind === 'cop') playWhistle(VOL);
  }, [last]);
  useEffect(() => { if (knockout) playKnockout(0.9); }, [knockout]);
}

// ---------- ring setup ----------
function Setup({ st, total }) {
  const { ring } = st;
  const first = st.hostId ? nameIn(st, st.hostId) : 'Anyone';
  const line = st.ringDone ? 'Is that how you’re sitting?' : ring.length ? `Now whoever sits left of ${nameIn(st, ring.at(-1))}.` : `${first} taps first, then the player to their left.`;
  const pads = Array.from({ length: total }, (_, i) => {
    const a = Math.PI / 2 + (i / total) * Math.PI * 2; // clockwise, the host nearest to us
    return { id: ring[i], x: Math.cos(a) * 300, y: Math.sin(a) * 118, tilt: (i / total) * 360 };
  });
  return (
    <>
      <div className="sw-headline"><h1>{st.ringDone ? 'Ring ready' : 'Tap your phone, going clockwise'}</h1><p>{line}</p></div>
      <svg className="sw-table" viewBox="-480 -190 960 380" aria-hidden="true">
        <ellipse rx="400" ry="180" fill="#8A5A33" stroke="#161310" strokeWidth="10" />
        <ellipse rx="365" ry="152" fill="none" stroke="#724722" strokeWidth="6" />
        <path d="M44 34 A62 40 0 1 1 52 -22 M58 -48 L54 -18 L24 -26" fill="none" stroke="#FFD75E" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        {pads.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <rect x="-34" y="-46" width="68" height="92" rx="12" transform={`rotate(${p.tilt}) scale(${total > 6 ? 0.8 : 1})`} fill={p.id ? colorOf(st, p.id) : '#4A2F1A'} stroke="#161310" strokeWidth="7" />
            <text className="sw-pad" y="14" fill={p.id ? '#161310' : '#C99B6D'}>{i + 1}</text>
          </g>
        ))}
      </svg>
    </>
  );
}

// ---------- 3, 2, 1 ----------
function Ready({ st }) {
  const { secondsLeft } = useClock(st.timer);
  const n = Math.min(3, Math.max(1, secondsLeft ?? 3));
  const mayhem = st.roundType === 'mayhem';
  useEffect(() => { if (mayhem) playRoar(0.9); else playClang(0.6); }, []);
  useEffect(() => { if (secondsLeft > 0 && secondsLeft <= 3 && !hostBusy()) playTick(0.8); }, [secondsLeft]);
  const title = mayhem ? 'Manhole Mayhem' : st.roundType === 'sudden' ? 'Sudden death' : `Round ${st.round} of ${st.rounds}`;
  const tips = {
    hard: ['Gators take 3 slaps.', '5 in a row: +2, and your lid gets hot.'],
    extra: ['Only eyes? Hands off!', 'Gators take 3 slaps.', '5 in a row: +2, and your lid gets hot.'],
  }[st.settings?.difficulty] ?? ['Slap what pops out of your phone.'];
  const sub = {
    normal: tips[st.round - 1] ?? 'Hands ready.',
    mayhem: 'Double points. Land the last hit on the King for +3.',
    sudden: `${listNames(st.contenders?.map((id) => nameIn(st, id)) ?? [])}. Most gold wins.`,
  }[st.roundType];
  return (
    <div className={`sw-ready ${mayhem ? 'mayhem' : ''}`}>
      <h1>{title}</h1>
      <p>{sub}</p>
      <b key={n} className="sw-count">{n}</b>
    </div>
  );
}

// ---------- the break ----------
function Break({ st, tank }) {
  const { deltas = {}, best } = st.result ?? {};
  const rows = ranked(st);
  return (
    <div className="sw-tv sw-break">
      <section className="sw-replay">
        {tank ? <TankPanel bonk={tank === 'bonk'} /> : best ? <Replay st={st} best={best} /> : <p className="sw-none">Nobody hit a thing.</p>}
      </section>
      <ol className="sw-rows">
        {rows.map((p) => (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span className="sw-place">{placeOf(st, p)}</span>
            <b style={{ fontSize: fit(p.name, 46, 400) }}><TeamBadge st={st} id={p.id} />{p.name}</b>
            <span className="sw-gain">{signed(deltas[p.id] ?? 0)}</span>
            <span className="sw-total">{p.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// After the replay, when Tank has something to say. Or when Kiki slaps the wrong head.
function TankPanel({ bonk }) {
  const talking = useTalking('Tank');
  return (
    <svg className="sw-slowmo" viewBox="-300 -290 600 420" aria-hidden="true">
      <g transform="translate(0 70) scale(1.5)"><g className={bonk ? 'sw-tank-bonk' : ''}><g className={talking ? 'sw-tank-talks' : ''}><Tank ouch={bonk} /></g></g></g>
      {bonk && <g className="sw-kiki-hand"><g transform="translate(0 -262) scale(1.3)"><Hand color="#FF7FD0" /></g></g>}
    </svg>
  );
}

// The quickest good slap again, five times slower. --r is how long the dweller
// had been up when the hand came down.
function Replay({ st, best }) {
  const { by, id, kind, n, r, stolen } = best;
  return (
    <>
      <h1>{stolen ? 'Best steal' : 'Best slap'}</h1>
      <svg className={`sw-slowmo ${stolen ? 'stolen' : ''}`} viewBox="-300 -290 600 420" style={{ '--r': `${Math.min(1700, Math.max(450, r * 5))}ms` }} aria-hidden="true">
        <defs><clipPath id="sw-slow-hole"><path d="M-900 -900 H900 V60 H190 A190 54 0 0 1 -190 60 H-900 Z" /></clipPath></defs>
        <g transform="translate(0 -96) scale(1.7)"><LidTop color={colorOf(st, id)} /></g>
        <ellipse cy="60" rx="190" ry="54" fill="#161310" />
        <g clipPath="url(#sw-slow-hole)"><g className="sw-slow-pop"><g className="sw-slow-hit"><g transform="scale(1.7) translate(0 -45)"><Folk kind={kind} look={n} /></g></g></g></g>
        <g className="sw-slow-hand"><g transform={stolen ? 'translate(330 -80) rotate(90) scale(1.5)' : 'translate(0 -150) scale(1.5)'}><Hand color={colorOf(st, by)} /></g></g>
      </svg>
      <p><b style={{ color: colorOf(st, by) }}>{nameIn(st, by)}</b> {stolen && <>from <b style={{ color: colorOf(st, id) }}>{nameIn(st, id)}</b> </>}in {seconds(r)}</p>
    </>
  );
}

// ---------- the end ----------
function awardsOf(st) {
  const stats = Object.entries(st.end?.stats ?? {}).filter(([id]) => playerIn(st, id));
  const top = (val, better) => {
    const has = stats.filter(([, s]) => val(s));
    if (!has.length) return null;
    const best = has.reduce((a, b) => (better(val(b[1]), val(a[1])) ? b : a));
    return { ids: has.filter(([, s]) => val(s) === val(best[1])).map(([id]) => id), value: val(best[1]) };
  };
  const more = (a, b) => a > b;
  return [
    { label: 'Most steals', ...top((s) => s.steals, more) },
    { label: 'Most cops slapped', ...top((s) => s.cops, more) },
    { label: 'Longest streak', ...top((s) => (s.streak >= 3 ? s.streak : 0), more) },
    { label: 'Fastest slap', ...top((s) => s.fastest, (a, b) => a < b), show: seconds },
  ].filter((a) => a.ids);
}
function End({ st, tank }) {
  const talking = useTalking('Tank');
  const out = tank === 'out';
  const winners = st.end?.winners ?? [];
  useEffect(() => { if (winners.length && !endTitle(st)) playFanfare(0.9); }, []);
  const names = listNames(winners.map((id) => nameIn(st, id)));
  const title = endTitle(st) ?? (winners.length ? `${names} ${winners.length > 1 ? 'share it' : 'wins'}` : 'Game over');
  const rows = ranked(st);
  const awards = awardsOf(st);
  return (
    <div className="sw-tv sw-end-tv" style={{ '--n': rows.length }}>
      <h1 style={{ fontSize: fit(title, 170, 1700), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <ol className="sw-rows">
        {rows.map((p) => (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span className="sw-place">{placeOf(st, p)}</span>
            <b style={{ fontSize: fit(p.name, 46, 440) }}><TeamBadge st={st} id={p.id} />{p.name}</b>
            <span className="sw-gain" />
            <span className="sw-total">{p.score}</span>
          </li>
        ))}
      </ol>
      <section className="sw-awards">
        {awards.map((a) => (
          <div key={a.label}>
            <span>{a.label}</span>
            {/* a crowd that tied reads better as a count */}
            <b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined }}>{a.ids.length > 2 ? `${a.ids.length} players` : listNames(a.ids.map((id) => nameIn(st, id)))}</b>
            <i>{(a.show ?? String)(a.value)}</i>
          </div>
        ))}
        {/* Once he's out, a piece of the street comes along */}
        {st.radio.djs ? <svg viewBox="-300 -125 600 235" aria-hidden="true"><g transform="translate(-150 0)"><King /></g><g transform="translate(150 50) scale(.86)"><g className={out ? 'sw-tank-out' : talking ? 'sw-tank-talks' : ''}><Tank out={out} /></g></g></svg>
          : <svg viewBox="-150 -125 300 235" aria-hidden="true"><King /></svg>}
      </section>
    </div>
  );
}

// ---------- the lobby ----------
// A quiet street. Each button pressed rattles the lid, and something looks out.
export function SewerLobby({ pressed }) {
  return (
    <svg className="sw-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <rect width="470" height="200" rx="26" fill="#22315C" />
      <path d="M0 112 H470 V174 a26 26 0 0 1 -26 26 H26 a26 26 0 0 1 -26 -26 Z" fill="#454E68" />
      <circle cx="404" cy="46" r="24" fill="#FFF3C4" />
      <ellipse cx="235" cy="150" rx="104" ry="31" fill="#161310" />
      <g className="sw-eyes" transform="translate(235 137)"><circle cx="-24" r="19" /><circle cx="24" r="19" /><circle className="pupil" cx="-19" cy="3" r="8" /><circle className="pupil" cx="29" cy="3" r="8" /></g>
      <g key={pressed} className={pressed ? 'sw-rattle' : ''}>
        <g className="sw-peek"><g transform="translate(235 146) scale(1.04 .31)"><LidTop color="#8E97B5" /></g></g>
      </g>
    </svg>
  );
}

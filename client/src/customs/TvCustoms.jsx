// Space Customs on the TV: a checkpoint on a space station. The belt runs along the bottom
// through the gate, Officer Beep stands in front of it, and whoever's crate is up walks to
// the gate to lie about it. What's in a crate isn't known here until it's open.
import { useEffect, useRef, useState } from 'react';
import { colorOf, playerIn } from '../ui.jsx';
import { TeamBadge, endTitle } from '../teams/teams.jsx';
import { useClock } from '../useClock.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { playTick } from '../audio/uiSounds.js';
import { fit, nameIn, signed } from '../words.js';
import { itemOf } from './items.js';
import { Beep, BeepPic, CRATE, Crate, Item, ItemPic, Smuggler, SmugglerPic } from './art.jsx';
import { Pete, PeteHands, Stall, Talk } from './Hosts.jsx';
import { useHost } from './useHost.js';
import { useTalking } from '../audio/useTalking.js';
import { FATES, awardsOf, beltAt, coinWord, coinsShown, isAre, lineText, lineTimes, linesShown, shortName, namesOf, onBelt, placeOf, winTitle } from './customs-ui.js';
import { playClank, playCoins, playDrumroll, playGate, playMoo, playRattle, playScan, playSiren, playStamp, playThud, playTip, playTrombone, playWave, playWin, useHum } from './customsSounds.js';

const W = 1920;
const H = 968;
const BELT = 838; // the top of it
const GATE = 780;
const STEP = 330; // from one crate to the next
const VOL = 0.8;
const lookOf = (st, id) => playerIn(st, id)?.color ?? 0;

export default function TvCustoms({ st }) {
  useHost(st);
  if (st.phase === 'GAME_END') return <End st={st} />;
  if (st.phase === 'INTRO') return <Intro st={st} />;
  return (
    <div className={`cu-tv ${st.phase.toLowerCase()}`} data-phase={st.phase}>
      <Coins st={st} />
      {st.phase === 'REVEAL' ? <Reveal key={st.round} st={st} /> : <Checkpoint key={st.round} st={st} />}
      <Talk phase={st.phase} onStage={st.phase === 'REVEAL' ? [] : ['Dot', 'Pete']} />
    </div>
  );
}

// ---------- the intro ----------
// Everybody who works here, and everybody who's about to lie to them.
function Intro({ st }) {
  const talks = useTalking('Beep');
  const ids = st.players.filter((p) => !p.pending).map((p) => p.id);
  const spots = lineup(ids);
  return (
    <div className="cu-tv intro" data-phase="INTRO">
      <svg className="cu-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><Stripes /></defs>
        <Station jail={[]} />
        <Arch alarm="" mood="#FFD25A" />
        {ids.length > 5 && <Ledge />}
        {ids.map((id) => <g key={id} transform={`translate(${spots[id].x - (ids.length > 8 ? 50 : 0)} ${spots[id].y}) scale(${spots[id].k})`}><Smuggler color={colorOf(st, id)} seat={lookOf(st, id)} pose="innocent" /></g>)}
        <g transform="translate(780 838) scale(1.42)"><g className={talks ? 'cu-chat' : ''}><Beep /></g></g>
        <Belt runs={false} />
      </svg>
      <h1 className="cu-title">Space Customs</h1>
      <Talk phase="INTRO" onStage={['Beep', 'Dot', 'Pete']} />
    </div>
  );
}

// ---------- everybody's coins ----------
function Coins({ st }) {
  const shown = linesShown(st, useServerTime(lineTimes(st)));
  const seats = st.players.filter((p) => !p.pending);
  return (
    <ul className={`cu-coins ${seats.length > 7 ? 'many' : ''}`}>
      {seats.map((p) => (
        <li key={p.id} className={`${st.inspectors.includes(p.id) ? 'badge' : ''} ${p.connected ? '' : 'gone'}`} style={{ '--pc': colorOf(st, p.id) }}>
          <TeamBadge st={st} id={p.id} /><span>{p.name}</span><b key={coinsShown(st, p, shown)}>{coinsShown(st, p, shown)}</b>
        </li>
      ))}
    </ul>
  );
}

// ---------- the room ----------
const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 397) % 1_500, y: (i * 173) % 330, r: 1.6 + (i % 3) }));
const Station = ({ jail }) => (
  <g>
    <rect width={W} height={H} fill="#2A1C5A" />
    <g stroke="#21154A" strokeWidth="6"><path d={`M0 470H${W}M0 640H${W}M350 470V840M1130 470V840M1500 470V640M1700 640V840`} /></g>
    <g>
      <rect x="370" y="98" width="1520" height="340" rx="46" fill="#100A2C" stroke="#161310" strokeWidth="10" />
      <g transform="translate(380 104)" fill="#fff">{STARS.map((s) => <circle key={s.x} cx={s.x} cy={s.y} r={s.r} opacity={0.4 + (s.r - 1.6) * 0.25} />)}</g>
      <g transform="translate(1660 250)" stroke="#161310" strokeWidth="8"><circle r="92" fill="#FF8A6B" /><path d="M-80 -44 Q0 -14 80 -44 M-90 18 Q0 50 90 18" stroke="#D9623F" strokeWidth="14" fill="none" /><ellipse rx="156" ry="32" fill="none" stroke="#FFD25A" strokeWidth="13" transform="rotate(-14)" strokeDasharray="318 178" strokeDashoffset="-8" /></g>
      <g className="cu-ship"><g transform="translate(0 190)" stroke="#161310" strokeWidth="5"><path d="M-46 0 Q-30 -20 24 -18 L56 0 L24 14 Q-30 18 -46 0 Z" fill="#C9D3D6" /><path d="M-8 -17 Q4 -34 22 -17" fill="#6FD6E8" /><path d="M-46 -4 L-76 0 L-46 6" fill="#FFC61A" /></g></g>
      <path d="M876 98V438M1384 98V438" stroke="#161310" strokeWidth="26" /><path d="M876 98V438M1384 98V438" stroke="#5B4A9C" strokeWidth="12" />
      <rect x="370" y="98" width="1520" height="340" rx="46" fill="none" stroke="#5B4A9C" strokeWidth="16" />
    </g>
    <path d={`M0 604H${W}V${BELT}H0Z`} fill="#3B2A78" stroke="#161310" strokeWidth="7" /><path d={`M0 664H${W}M0 736H${W}`} stroke="#33246A" strokeWidth="6" />
    <Jail jail={jail} />
    <g transform={`translate(184 ${BELT - 4})`}><Stall /></g>
  </g>
);

// Space jail, for things, and for Pete. The latest ones, the newest last.
const CELLS = 9;
function Jail({ jail }) {
  const list = jail.slice(-CELLS);
  const cols = 3;
  const talks = useTalking('Pete');
  return (
    <g transform="translate(30 98)">
      <rect width="316" height="470" rx="16" fill="#1A1036" stroke="#161310" strokeWidth="10" />
      {list.map((j, i) => <g key={jail.length - list.length + i} transform={`translate(${60 + (i % cols) * 98} ${132 + Math.floor(i / cols) * 74})`}><g className="cu-jailed"><g transform="scale(.76)"><Item id={j.item} /></g></g></g>)}
      <clipPath id="cu-cell-clip"><rect x="5" y="70" width="306" height="395" rx="10" /></clipPath>
      <g clipPath="url(#cu-cell-clip)"><g transform="translate(158 500)"><Pete talks={talks} /></g></g>
      <g stroke="#161310" strokeWidth="13">{[40, 99, 158, 217, 276].map((x) => <path key={x} d={`M${x} 66V466`} />)}</g><g stroke="#9AA7D8" strokeWidth="6">{[40, 99, 158, 217, 276].map((x) => <path key={x} d={`M${x} 66V466`} />)}</g>
      <g transform="translate(158 500)"><PeteHands /></g>
      <rect width="316" height="66" rx="14" fill="#FF5D73" stroke="#161310" strokeWidth="8" /><text className="cu-text" x="158" y="48" textAnchor="middle" fontSize="42">Space jail</text>
    </g>
  );
}

const Belt = ({ runs }) => (
  <g>
    <rect x="-20" y={BELT - 6} width={W + 40} height="50" rx="24" fill="#3A3550" stroke="#161310" strokeWidth="9" />
    <path className={`cu-belt ${runs ? 'runs' : ''}`} d={`M-120 ${BELT + 19}H${W + 120}`} stroke="#6A628C" strokeWidth="26" strokeDasharray="12 48" />
    <rect x="-20" y={BELT + 40} width={W + 40} height="110" fill="#1E1440" stroke="#161310" strokeWidth="9" />
  </g>
);
const Arch = ({ alarm, mood }) => (
  <g className={`cu-arch ${alarm}`}>
    <path d={`M${GATE - 214} ${BELT - 6} V540 Q${GATE - 214} 476 ${GATE - 150} 476 H${GATE + 150} Q${GATE + 214} 476 ${GATE + 214} 540 V${BELT - 6} H${GATE + 168} V572 H${GATE - 168} V${BELT - 6} Z`} fill="url(#cu-stripes)" stroke="#161310" strokeWidth="10" strokeLinejoin="round" />
    <rect x={GATE - 128} y="462" width="256" height="78" rx="14" fill="#120C28" stroke="#161310" strokeWidth="9" />
    <circle className="cu-siren" cx={GATE} cy="446" r="23" fill={mood} stroke="#161310" strokeWidth="8" />
  </g>
);

const Stripes = () => <pattern id="cu-stripes" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="56" height="56" fill="#FFC61A" /><rect width="28" height="56" fill="#161310" /></pattern>;
// For the back row.
const Ledge = () => <path d="M1188 438H1902V462H1188Z" fill="#5B4A9C" stroke="#161310" strokeWidth="8" strokeLinejoin="round" />;

// ---------- where everybody stands ----------
const beepSpots = (n) => (n > 2 ? { k: 0.94, xs: [404, 500, 590], y: [640, 700, 640] } : n === 2 ? { k: 1.12, xs: [420, 550], y: [696, 696] } : { k: 1.36, xs: [470], y: [700] });
// The line of smugglers right of the gate: one row, or two when it gets full.
function lineup(ids) {
  const back = ids.length > 5 ? Math.floor(ids.length / 2) : 0;
  const front = ids.length - back;
  return Object.fromEntries(ids.map((id, i) => {
    const row = i < back;
    const n = row ? back : front;
    const at = row ? i : i - back;
    const step = Math.min(180, 690 / n);
    return [id, { x: 1_545 + (at - (n - 1) / 2) * step + (row && back === front ? step / 2 : 0) - (back === front && !row ? step / 4 : 0), y: row ? 436 : 636, k: back ? 0.8 : 1.02, step, row }];
  }));
}

// ---------- packing, then the belt ----------
function Checkpoint({ st }) {
  const { gate } = st;
  const belt = st.phase === 'BELT';
  const now = useServerTime(gate ? [gate.until, ...(gate.wiggle === null ? [] : [gate.at + gate.wiggle])] : []);
  const runs = belt && !st.stopped && !st.timer.paused;
  const banner = useMoments(st);
  useHum(runs);
  const inIt = gate && (gate.search || st.timer.paused || now < gate.until);
  const { fate } = gate ?? {};
  const alarm = ['caught', 'wasted'].includes(fate) ? fate : gate?.search ? 'sweat' : '';
  const spots = lineup(st.smugglers);
  const beeps = beepSpots(st.inspectors.length);
  const moodOf = (id, i) => {
    if (gate?.search?.by === id && (fate === 'caught' || fate === 'wasted')) return fate;
    return banner?.kind === 'xray' && i === st.inspectors.length - 1 ? 'xray' : 'idle';
  };
  const poseOf = (id) => {
    if (gate?.owner !== id) return 'innocent';
    if (fate === 'caught') return 'busted';
    if (fate === 'wasted') return 'away';
    return gate.search ? 'sweating' : 'innocent';
  };
  return (
    <>
      <svg className="cu-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><Stripes /></defs>
        <Station jail={st.jail} />
        {belt && <Arch alarm={alarm} mood={{ caught: '#FF3B4E', wasted: '#8A8AA0', sweat: '#FFFDF5' }[alarm] ?? (gate ? '#6CF5B0' : '#FFD25A')} />}
        {belt && gate && !gate.item && <text className="cu-kg" x={GATE} y="520" textAnchor="middle" fontSize="58">{gate.kg} kg</text>}
        {st.phase !== 'DEAL' && st.smugglers.length > 5 && <Ledge />}
        {st.smugglers.map((id) => {
          const up = belt && gate?.owner === id;
          const p = up ? { x: 1_086, y: 690, k: 1.3, step: 230 } : spots[id];
          const sealed = st.phase === 'PACK' && st.sealed.includes(id);
          return (
            <g key={id} className="cu-walk" style={{ transform: `translate(${p.x}px, ${p.y}px)` }} opacity={playerIn(st, id)?.connected ? 1 : 0.45}>
              <g transform={`scale(${p.k})`}><Smuggler color={colorOf(st, id)} seat={lookOf(st, id)} pose={poseOf(id)} /></g>
              {!up && <Name text={shortName(st, id)} color={colorOf(st, id)} y={8} size={30} width={p.step - 6} />}
              {sealed && <g transform="translate(44 -36)"><g className="cu-check"><circle r="25" fill="#6CF5B0" stroke="#161310" strokeWidth="6" /><path d="M-11 0 L-3 9 L12 -9" fill="none" stroke="#161310" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></g></g>}
            </g>
          );
        })}
        {belt && st.inspectors.map((id, i) => <g key={id} transform={`translate(${beeps.xs[i]} ${beeps.y[i]})`} opacity={playerIn(st, id)?.connected ? 1 : 0.45}><g transform={`scale(${beeps.k})`}><Beep color={colorOf(st, id)} name={shortName(st, id)} mood={moodOf(id, i)} waved={!!gate?.waved.includes(id)} /></g></g>)}
        <Belt runs={runs} />
        {belt && <Crates st={st} />}
        {gate?.item && fate === 'caught' && <g className="cu-off" transform={`translate(${GATE} 610)`}><g><Item id={gate.item} /></g></g>}
      </svg>
      {belt && gate && inIt && <Claim st={st} gate={gate} />}
      {belt && <Foot st={st} />}
      {!belt && <Prep st={st} />}
      {banner && <div key={banner.id} className={`cu-banner ${banner.kind}`}>{banner.text}</div>}
    </>
  );
}
function Name({ text, color, y, size, width }) {
  const s = fit(text, size, width - 18);
  const w = Math.max(50, Math.min(width, text.length * s * 0.6 + 24));
  return <g><rect x={-w / 2} y={y} width={w} height={size * 1.2} rx="9" fill="#161310" /><text className="cu-name" y={y + size * 0.6 + s * 0.35} textAnchor="middle" fontSize={s} fill={color}>{text}</text></g>;
}

// The crates move on every frame, by the server's clock.
function Crates({ st }) {
  const refs = useRef(new Map());
  const list = onBelt(st);
  const latest = useRef(null);
  latest.current = { st, list };
  useFrame((now) => {
    const { st: s, list: all } = latest.current;
    const p = beltAt(s, now);
    for (const { c, i } of all) {
      const el = refs.current.get(c.n);
      if (!el) continue;
      const place = i + 0.5 - p; // 0 is the middle of the gate
      const near = Math.max(0, 1 - Math.abs(place) * 1.05);
      const k = 0.78 + 0.42 * Math.min(1, near * 1.6);
      const shaking = i === 0 && !s.timer.paused && ((c.wiggle !== null && !c.search && now > c.at + c.wiggle && now < c.at + c.wiggle + 700) || (c.search && now < c.search.opens));
      el.setAttribute('transform', `translate(${(GATE + place * STEP).toFixed(1)} ${BELT}) scale(${k.toFixed(3)}) rotate(${shaking ? (Math.sin(now / 17) * 4).toFixed(1) : 0})`);
    }
  });
  return [...list].reverse().map(({ c, i }) => {
    const open = c.item !== null;
    return <g key={c.n} ref={(el) => { if (el) refs.current.set(c.n, el); else refs.current.delete(c.n); }} transform={`translate(${W + CRATE.w} ${BELT})`} data-crate={c.n}><Crate color={colorOf(st, c.owner)} name={shortName(st, c.owner)} kg={c.kg} open={open} item={i === 0 ? c.item : null} /></g>;
  });
}

function Claim({ st, gate }) {
  const name = <b style={{ color: colorOf(st, gate.owner) }}>{nameIn(st, gate.owner)}</b>;
  const { by } = gate.search ?? {};
  if (gate.fate === 'caught' || gate.fate === 'wasted') {
    const item = itemOf(gate.item);
    const what = gate.fate === 'caught' ? `Busted! ${shortName(st, by)} gets ${coinWord(item.coins)}` : `Oops! ${shortName(st, by)} pays ${shortName(st, gate.owner)}`;
    return <div className={`cu-says ${gate.fate}`}><small style={{ fontSize: fit(what, 36, 660), whiteSpace: 'nowrap' }}>{what}</small><strong>{item.name}</strong></div>;
  }
  if (by) return <div className="cu-says search"><small>{nameIn(st, by)} says</small><strong>Search it!</strong></div>;
  if (!gate.claim) return <div className="cu-says wait"><small>What’s in the crate,</small><strong style={{ fontSize: fit(`${nameIn(st, gate.owner)}?`, 80, 560) }}>{nameIn(st, gate.owner)}?</strong></div>;
  return <div className="cu-says claim" key={gate.claim}><small>{name} says</small><strong>“{itemOf(gate.claim).name}”</strong></div>;
}

function Foot({ st }) {
  const total = st.searches + [...st.past, ...(st.gate ? [st.gate] : [])].filter((c) => c.search).length;
  return (
    <div className="cu-foot">
      <span className="cu-dots">{st.searches ? 'Searches left' : 'No searches left. It all goes through!'}{st.searches > 0 && Array.from({ length: total }, (_, i) => <i key={i} className={i < st.searches ? 'on' : ''} />)}</span>
      <span>{st.toCome ? `${st.toCome} more to come` : st.gate ? 'Last crate!' : ''}</span>
    </div>
  );
}

// Who inspects, and then who's still packing.
function Prep({ st }) {
  const { secondsLeft } = useClock(st.timer);
  const packing = st.phase === 'PACK';
  useEffect(() => { if (packing && secondsLeft <= 5 && secondsLeft > 0 && !st.timer.paused) playTick(0.7); }, [packing, secondsLeft]);
  const names = namesOf(st, st.inspectors);
  return (
    <section className={`cu-prep ${packing ? 'packing' : ''}`}>
      <div className="cu-prep-beeps">{st.inspectors.map((id) => <BeepPic key={id} color={colorOf(st, id)} name={nameIn(st, id)} />)}</div>
      <div>
        <p>{packing ? `${names} ${isAre(st.inspectors)} waiting at the gate` : `Round ${st.round} of ${st.rounds}`}</p>
        <h1 style={{ fontSize: packing ? undefined : fit(names, 120, 1_020) }}>{packing ? `Pack ${st.each === 1 ? 'one crate' : `${st.each} crates`}` : names}</h1>
        <p>{packing ? `${st.sealed.length} of ${st.smugglers.length} sealed` : `${st.inspectors.length > 1 ? 'inspect together. Same gate, same searches.' : 'is the inspector. Everybody else smuggles.'}`}</p>
      </div>
      {packing && <b className={`cu-clock ${secondsLeft <= 5 ? 'late' : ''}`}>{secondsLeft}</b>}
    </section>
  );
}

// Sounds and banners for whatever has just changed.
function useMoments(st) {
  const { gate } = st;
  const [banner, setBanner] = useState(null);
  const say = (kind, text) => setBanner({ id: Math.random(), kind, text });
  useEffect(() => {
    if (!banner) return undefined;
    const t = setTimeout(() => setBanner(null), 2_200);
    return () => clearTimeout(t);
  }, [banner]);
  // A page that opens halfway starts from here.
  const was = useRef(null);
  const now = { phase: st.phase, n: gate?.n ?? 0, claim: gate?.claim, waved: gate?.waved.length ?? 0, search: !!gate?.search, fate: gate?.fate, xray: st.xrayUsed, tips: st.tips, searches: st.searches };
  useEffect(() => {
    const old = was.current;
    was.current = now;
    if (!old) { if (st.phase === 'DEAL') playGate(VOL); return; }
    if (now.phase === 'BELT' && old.phase !== 'BELT') playGate(VOL);
    if (now.n && now.n !== old.n) { playThud(VOL); if (Math.random() < 0.08) setTimeout(() => playMoo(0.35), 900); return; } // a moo means nothing
    if (now.xray && !old.xray) { playScan(VOL); say('xray', 'X-ray!'); }
    if (now.tips > old.tips) { playTip(VOL); say('tip', `Someone tipped off the ${st.inspectors.length > 1 ? 'inspectors' : 'inspector'}`); }
    if (now.search && !old.search) playDrumroll(VOL);
    if (now.waved > old.waved) playWave(VOL);
    if (now.fate === 'caught' && old.fate !== 'caught') { playSiren(VOL); setTimeout(() => (gate.item === 'cow' ? playMoo : playClank)(VOL), 1_350); }
    if (now.fate === 'wasted' && old.fate !== 'wasted') playTrombone(VOL);
  }, [now.phase, now.n, now.waved, now.search, now.fate, now.xray, now.tips]);
  useEffect(() => {
    if (!gate || gate.wiggle === null || gate.search || st.timer.paused) return undefined;
    const wait = gate.at + gate.wiggle - serverNow();
    if (wait < 0) return undefined;
    const t = setTimeout(() => playRattle(VOL), wait);
    return () => clearTimeout(t);
  }, [gate?.n, !!gate?.search, st.timer.paused]);
  return banner;
}

// ---------- what was in them ----------
function Reveal({ st }) {
  const shown = linesShown(st, useServerTime(lineTimes(st)));
  const first = useRef(true);
  useEffect(() => {
    const quiet = first.current && shown > 1; // the page was opened halfway
    first.current = false;
    const l = st.lines[shown - 1];
    if (!l || quiet) return;
    playStamp(VOL);
    if (l.crates.some((c) => c.fate === 'passed' && c.item === 'cow')) setTimeout(() => playMoo(VOL), 160);
    else if (l.coins > 0) setTimeout(() => playCoins(VOL), 160);
  }, [shown]);
  const two = st.lines.length > 5;
  return (
    <section className={`cu-reveal ${two ? 'two' : ''}`}>
      <header><h1>What was in there?</h1>
        <div>{st.inspectors.map((id) => <span key={id} className="cu-paid"><BeepPic color={colorOf(st, id)} name={nameIn(st, id)} mood={(st.coins[id] ?? 0) > 0 ? 'caught' : (st.coins[id] ?? 0) < 0 ? 'wasted' : 'idle'} /><b>{signed(st.coins[id] ?? 0)}</b></span>)}</div>
      </header>
      <ul style={{ '--rows': Math.ceil(st.lines.length / (two ? 2 : 1)) }}>
        {st.lines.map((l, i) => {
          const { text, pose } = lineText(l);
          return (
            <li key={l.id} className={i < shown ? 'on' : ''} style={{ '--pc': colorOf(st, l.id) }}>
              {i < shown && <>
                <SmugglerPic color={colorOf(st, l.id)} seat={lookOf(st, l.id)} pose={pose} />
                <p><b style={{ fontSize: fit(nameIn(st, l.id), two ? 40 : 48, two ? 240 : 400) }}>{nameIn(st, l.id)}</b>{text}</p>
                <div>{l.crates.map((c) => <span key={c.n} className={`cu-was ${c.fate} ${itemOf(c.item).legal ? '' : 'hot'}`}><ItemPic id={c.item} /><small>{FATES[c.fate]}</small></span>)}</div>
                <strong className={l.coins < 0 ? 'minus' : ''}>{signed(l.coins)}</strong>
              </>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------- the end ----------
function End({ st }) {
  const winners = st.end?.winners ?? [];
  useEffect(() => { playWin(0.9); }, []);
  const title = endTitle(st) ?? winTitle(st);
  const order = (st.end?.order ?? []).flat().filter((id) => playerIn(st, id));
  const jail = st.jail.slice(-14);
  return (
    <div className="cu-tv cu-end">
      <h1 style={{ fontSize: fit(title, 140, 1_760), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <div className="cu-end-cols">
        <div className="cu-end-who">
          <div>{winners.slice(0, 3).map((id) => <SmugglerPic key={id} color={colorOf(st, id)} seat={lookOf(st, id)} pose="away" />)}{!winners.length && <BeepPic />}</div>
          <section className="cu-cell"><h2>Space jail{st.jail.length > jail.length ? `, ${st.jail.length} in all` : ''}</h2><div>{jail.map((j, i) => <ItemPic key={i} id={j.item} />)}{!jail.length && <p>Empty. Nobody was caught.</p>}</div></section>
        </div>
        <ol className={order.length > 7 ? 'many' : ''}>{order.map((id) => <li key={id} style={{ '--pc': colorOf(st, id) }}><i>{placeOf(st, id)}</i><TeamBadge st={st} id={id} /><span>{nameIn(st, id)}</span><b>{playerIn(st, id).score}</b></li>)}</ol>
        <ul>{awardsOf(st).map((a) => <li key={a.label}><small>{a.label}</small><b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined, fontSize: fit(a.who, 44, 440) }}>{a.who}</b><span>{a.value}</span></li>)}</ul>
      </div>
      {!st.teams?.scores && <Talk phase="GAME_END" />}
    </div>
  );
}

// ---------- the lobby ----------
// The line grows as people join.
export function CheckpointLobby({ st }) {
  const step = Math.min(56, 330 / Math.max(1, st.players.length));
  return (
    <svg className="cu-lobby" viewBox="0 0 470 200" aria-hidden="true">
      <defs><clipPath id="cu-lobby-clip"><rect width="470" height="200" rx="26" /></clipPath></defs>
      <g clipPath="url(#cu-lobby-clip)">
        <rect width="470" height="200" fill="#2A1C5A" /><g fill="#fff">{STARS.slice(0, 26).map((s) => <circle key={s.x} cx={s.x * 0.32} cy={s.y * 0.35} r={s.r * 0.7} opacity=".7" />)}</g>
        <rect y="172" width="470" height="30" fill="#4A3A8A" stroke="#161310" strokeWidth="5" />
        <g transform="translate(62 180) scale(.74)"><Beep /></g>
        {st.players.map((p, i) => <g key={p.id} transform={`translate(${148 + i * step} ${i % 2 ? 176 : 188}) scale(.56)`}><g className="cu-joins"><Smuggler color={colorOf(st, p.id)} seat={p.color} pose={p.ready ? 'away' : 'innocent'} /></g></g>)}
      </g>
    </svg>
  );
}

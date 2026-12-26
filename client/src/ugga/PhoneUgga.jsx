// Ugga Ugga on the phone: a slab of rock with your job and what comes with it (the
// book, the torch, the number of hands), the dangers you have to yell, your word
// buttons, your throw, and PUSH at a boulder. Pushing hides the words, the torch and the
// throw, not the dangers: you can still yell, just not help.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { makeFinger } from '../finger.js';
import { vibrate } from '../audio/sound.js';
import { colorOf, playerIn } from '../ui.jsx';
import { fit, nameIn } from '../words.js';
import { BEAT, leftOf } from './ugga-state.js';
import { CREATURES, PICS, ROLES, SIDES, endTitle, legOf } from './ugga-ui.js';
import { Glyph, Meat, Pebble, Pic, Portrait, Star } from './figures.jsx';
import { playBonk, playExtinct, playGrowl, playGulp, playHome, playKnock, playNow, playPop, playRight, playWrong } from './uggaSounds.js';

const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
const onTap = (fn) => ({ type: 'button', onPointerDown: (e) => { if (!e.button) fn(); }, onClick: (e) => { if (e.detail === 0) fn(); } });

export default function PhoneUgga({ st, priv }) {
  const id = priv.playerId;
  let screen;
  if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (st.phase === 'INTRO') screen = <Still title="Listen to Nigel"><p>He’s on the TV, in a bush. He’s wrong about most things, not about the rules.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'HOME') screen = <Finale st={st} id={id} />;
  else if (!priv.running) screen = <Still title="They’re already running"><p>You join at the next rest. Help them yell!</p></Still>;
  // One screen for the rest and the leg, so a finger that's down early counts.
  else screen = <Running st={st} priv={priv} />;
  return <div className={`phone ug ${st.legs?.[st.round - 1] ?? 'day'} ${st.hostId === id ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}

const Still = ({ title, children }) => <div className="ug-still"><h1>{title}</h1>{children}</div>;
// At night words sound alike. The letters that make the difference stand out.
const Word = ({ word, odd }) => (odd ? <><em className="ug-odd">{word.slice(0, odd)}</em>{word.slice(odd)}</> : word);
// You, the way the TV shows you.
const Me = ({ st, id, how, has }) => <Portrait color={colorOf(st, id)} look={playerIn(st, id)?.color ?? 0} how={how} has={has} />;

function usePush(able) {
  const [view, setView] = useState({ running: false });
  const ref = useRef(null);
  ref.current ??= makeFinger({ now: serverNow, onChange: setView, send: (what) => send(what) });
  useFingerEvents(ref.current, (e) => !!e.target.closest?.('.ug-push'), BEAT);
  useEffect(() => ref.current.able(able), [able]);
  return able && view.running;
}

function Running({ st, priv }) {
  const { paused } = st.timer;
  const leg = st.phase === 'LEG' && !paused;
  const { eaten, roles } = priv;
  const pushing = usePush(leg && !!st.boulder && !eaten);
  useAlerts(priv);
  const boss = roles.some((r) => r.role === 'boss');
  const caught = st.mouth.length > 0;
  const right = boss && st.boulder && priv.need === st.boulder.hands.length;
  useEffect(() => { if (right) { playRight(0.8); vibrate(50); } }, [right]);
  return (
    <div className={`ug-board ${eaten ? 'eaten' : ''}`} data-state={paused ? 'paused' : eaten ? 'eaten' : pushing ? 'pushing' : st.phase === 'REST' ? 'rest' : 'run'}>
      {eaten && <Teeth open={!!priv.open} />}
      <header className="ug-head">
        <div>{eaten ? <b>In its mouth</b> : roles.map((r) => <b key={r.role} className={r.lent ? 'lent' : ''}><Glyph role={r.role} />{ROLES[r.role].name}</b>)}{roles.length < 2 && <span>{nameIn(st, priv.playerId)}</span>}</div>
        {leg && !eaten && !pushing && priv.throw && <Throw key={priv.throw} what={priv.throw} able={priv.throw === 'rock' ? caught : !st.eating} />}
      </header>
      {paused ? <Still title="Paused" /> : (
        <>
          <div className={`ug-cards ${priv.cards.length > 1 ? 'two' : ''}`}>
            {st.phase === 'REST' && <Job st={st} priv={priv} />}
            {priv.cards.map((d) => <Danger key={d.n} d={d} />)}
            {leg && !priv.cards.length && !priv.open && <p className="ug-quiet">{eaten ? 'A rock or a boulder gets you out. Tell them when its mouth opens!' : 'Listen for your words…'}</p>}
          </div>
          {leg && eaten && <div className={`ug-mouth ${priv.open ? 'open' : ''}`}>{priv.open ? <><b>NOW!</b><span>Its mouth is open. Yell!</span></> : <span>Not yet… its mouth is shut</span>}</div>}
          {leg && boss && st.boulder && <Count need={priv.need} on={st.boulder.hands.length} />}
          {priv.book.length > 0 && <Book book={priv.book} />}
          {priv.torch.length > 0 && <Torch torch={priv.torch} live={leg} hidden={pushing} />}
          {!eaten && <Words words={priv.words} live={leg} hidden={pushing} />}
        </>
      )}
      {/* always the same room, so nothing jumps under a finger when a boulder comes */}
      <div className="ug-foot">{leg && st.boulder && !eaten && <button type="button" className={`ug-push ${pushing ? 'on' : ''}`}>{pushing ? 'Pushing. Let go for your words' : 'Hold to push'}</button>}</div>
    </div>
  );
}

function Job({ st, priv }) {
  const { eaten, roles } = priv;
  return (
    <div className="ug-job">
      <Me st={st} id={priv.playerId} how={eaten ? 'cheer' : 'idle'} has={eaten ? null : { torch: 'torch', hunter: 'club' }[roles[0]?.role]} />
      <h1>{legOf(st)}</h1>
      {eaten ? <p>You stay in its mouth, but you still see dangers. Yell!</p> : roles.map((r) => <p key={r.role}>{ROLES[r.role].job}</p>)}
      {!eaten && priv.throw && <p className="ug-has"><Thrown what={priv.throw} />{priv.throw === 'rock' ? 'You have a rock. It frees a friend, but only while the mouth is open.' : 'You have meat. It keeps the T. rex busy for five seconds.'}</p>}
    </div>
  );
}
const Thrown = ({ what }) => <svg viewBox="-58 -58 116 116" className="ug-thing" aria-hidden="true">{what === 'rock' ? <g transform="scale(1.5)"><Pebble /></g> : <Meat />}</svg>;
// The jaws around the screen. They open when the mouth does.
const JAG = Array.from({ length: 8 }, (_, i) => `L${i * 50 + 25} 46 L${i * 50 + 50} 0`).join(' ');
const Teeth = ({ open }) => <>{['top', 'bottom'].map((side) => <svg key={side} className={`ug-teeth ${side} ${open ? 'open' : ''}`} viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 -8 L0 0 ${JAG} V-8 Z`} /></svg>)}</>;

// The word is what counts: as big as it fits, readable in half a second.
function Danger({ d }) {
  const bar = useRef(null);
  useFrame((now) => { if (bar.current) bar.current.style.transform = `scaleX(${leftOf(d, now).toFixed(3)})`; });
  const yell = d.kind === 'growl' ? SIDES[d.side] : d.kind === 'creature' ? CREATURES[d.pic] : d.word;
  const about = d.kind === 'growl' ? 'It growls at you! Yell:' : d.kind === 'creature' ? 'A creature! Ask the Shaman:' : `${PICS[d.pic]}! Yell:`;
  return (
    <div className={`ug-danger ${d.kind}`} data-word={d.word} data-pic={d.pic} data-side={d.side}>
      <small>{d.pic && <Pic pic={d.pic} />}<span>{about}</span></small>
      <strong style={{ '--fit': `${fit(yell, 24, 80).toFixed(1)}vw` }}>{d.side === 'left' && '◀ '}{d.word ? <Word word={d.word} odd={d.odd} /> : yell}{d.side === 'right' ? ' ▶' : '!'}</strong>
      <i><u ref={bar} /></i>
    </div>
  );
}

function Count({ need, on }) {
  if (need == null) return <div className="ug-count"><b>?</b><p>You’re pushing. Let go to see the number.</p></div>;
  const off = need - on;
  return <div className={`ug-count ${off ? '' : 'right'}`}><b>{need}</b><p>{need === 1 ? 'hand' : 'hands'} needed. {on} on it. <em>{off > 0 ? `${off} more!` : off < 0 ? 'Too many!' : 'Hold it!'}</em></p></div>;
}

// Which creature is which word. Always in view, also in the rest.
function Book({ book }) {
  return <dl className="ug-book">{book.map((b) => <div key={b.creature}><Pic pic={b.creature} /><dt>{CREATURES[b.creature]}</dt><dd><Word word={b.word} odd={b.odd} /></dd></div>)}</dl>;
}

function Torch({ torch, live, hidden }) {
  const now = useServerTime(torch.map((s) => s.off ?? 0));
  const tap = (s) => { if (live && !(s.off > now)) { vibrate(20); send('torch', { to: s.side }); } };
  return (
    <div className="ug-torch" style={{ visibility: hidden ? 'hidden' : undefined }}>
      {torch.map((s) => <button key={s.side} aria-disabled={!live} disabled={s.off > now} data-side={s.side} {...onTap(() => tap(s))}>{s.side === 'left' ? '◀ Torch left' : 'Torch right ▶'}</button>)}
    </div>
  );
}

// The one throw. Meat takes a second tap, so nobody loses it by accident.
const SURE_MS = 2_500;
function Throw({ what, able }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), SURE_MS);
    return () => clearTimeout(t);
  }, [sure]);
  const tap = () => {
    if (!able) return;
    vibrate(20);
    if (what === 'meat' && !sure) setSure(true);
    else send(what);
  };
  return <button className={`ug-throw ${sure ? 'sure' : ''}`} disabled={!able} data-what={what} {...onTap(tap)}><Thrown what={what} />{what === 'rock' ? 'Throw rock' : sure ? 'Tap again!' : 'Throw meat'}</button>;
}

function Words({ words, live, hidden }) {
  const now = useServerTime(words.map((w) => w.off ?? 0));
  const tap = (w) => { if (live && !(w.off > now)) { vibrate(20); send('word', { word: w.word }); } };
  return (
    <div className="ug-words" style={{ visibility: hidden ? 'hidden' : undefined }}>
      {words.map((w) => (
        <button key={w.word} className={w.lent ? 'lent' : ''} aria-disabled={!live} disabled={w.off > now} data-word={w.word} {...onTap(() => tap(w))}>
          <span style={{ fontSize: `${fit(w.word, 9, 38).toFixed(1)}vw` }}><Word word={w.word} odd={w.odd} /></span>
          {w.lent && <small>New for you</small>}
        </button>
      ))}
    </div>
  );
}

// A danger on this phone, and did my word do anything?
function useAlerts(priv) {
  const seen = useRef(new Set());
  useEffect(() => {
    const fresh = priv.cards.filter((d) => !seen.current.has(d.n));
    if (!fresh.length) return;
    for (const d of fresh) seen.current.add(d.n);
    // The growl comes out of this phone only.
    if (fresh.some((d) => d.kind === 'growl')) { playGrowl(1); vibrate([300, 60, 300]); } else { playKnock(0.9); vibrate([100, 50, 100]); }
  }, [priv.cards]);
  useEffect(() => { if (priv.open) { playNow(0.9); vibrate([80, 40, 80, 40, 200]); } }, [priv.open?.at]);
  const last = useGame((s) => s.ugga.fx.at(-1));
  const first = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === first.current) return;
    if (last.what === 'hit' && last.by === priv.playerId) { playBonk(0.9); vibrate(60); }
    if (last.what === 'wrong' && last.by === priv.playerId) { playWrong(0.9); vibrate([60, 40, 60]); }
    if (last.what === 'grabbed' && last.who === priv.playerId) { playGulp(0.9); vibrate(400); }
    if ([last.freed, last.ids].flat().includes(priv.playerId)) { playPop(0.9); vibrate([60, 40, 120]); }
  }, [last?.id]);
}

// The headcount is on the TV. Here: are you one of them?
function Finale({ st, id }) {
  const home = st.home.includes(id);
  const extinct = st.outcome === 'extinct';
  useEffect(() => { (extinct ? playExtinct : home ? playHome : playPop)(0.6); vibrate(extinct ? 600 : [100, 60, 100, 60, 250]); }, []);
  if (extinct) return <Still title="Extinct!"><Me st={st} id={id} how="cheer" /><p>It got everybody.</p></Still>;
  if (home) return <Still title="You’re home!"><Me st={st} id={id} how="cheer" /><p>Look at the TV: who else made it?</p></Still>;
  return <Still title="So close!">{st.missing.includes(id) && <><Me st={st} id={id} how="cheer" /><p>Wave to the others from its mouth.</p></>}</Still>;
}

function End({ st, id }) {
  const { title, sub } = endTitle(st);
  const s = st.end?.stats[id];
  const cards = s && [[s.calls, 'yell heard', 'yells heard'], [s.hits, 'word hit', 'words hit'], [s.wrong, 'wrong word', 'wrong words'], [s.freed, 'friend freed', 'friends freed'], [s.bonks, 'rock on the nose', 'rocks on the nose'], [s.grabbed, 'time grabbed', 'times grabbed']].filter(([n], i) => i < 2 || n > 0);
  return (
    <Still title={title}>
      {st.outcome === 'home' && <div className="ug-stars" role="img" aria-label={`${st.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} on={n <= st.stars} />)}</div>}
      {playerIn(st, id) && <Me st={st} id={id} how={st.home.includes(id) || st.missing.includes(id) ? 'cheer' : 'idle'} />}
      <p>{st.outcome === 'home' && st.missing.includes(id) ? 'You’re waving from its mouth. It only wanted company.' : `${st.home.includes(id) && st.missing.length ? 'You’re one of them. ' : ''}${sub}`}</p>
      {cards && <div className="stat-card">{cards.map(([n, one, many]) => <div key={one} className="stat"><span className="stat-num">{n}</span><span className="dim">{n === 1 ? one : many}</span></div>)}</div>}
    </Still>
  );
}

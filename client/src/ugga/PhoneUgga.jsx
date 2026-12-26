// Ugga Ugga on the phone, plain for now (Phase 2): your job and what comes with it (the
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
import { colorOf } from '../ui.jsx';
import { fit, nameIn } from '../words.js';
import { BEAT, leftOf } from './ugga-state.js';
import { CREATURES, PICS, ROLES, SIDES, endTitle, legOf } from './ugga-ui.js';
import { playBonk, playGrowl, playKnock, playWrong } from './uggaSounds.js';

const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
const onTap = (fn) => ({ type: 'button', onPointerDown: (e) => { if (!e.button) fn(); }, onClick: (e) => { if (e.detail === 0) fn(); } });

export default function PhoneUgga({ st, priv }) {
  const id = priv.playerId;
  let screen;
  if (st.phase === 'GAME_END' || st.phase === 'HOME') screen = <End st={st} id={id} />;
  else if (!priv.running) screen = <Still title="They’re already running"><p>You join at the next rest. Help them yell!</p></Still>;
  // One screen for the rest and the leg, so a finger that's down early counts.
  else screen = <Running st={st} priv={priv} />;
  return <div className={`phone ug ${st.hostId === id ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}

const Still = ({ title, children }) => <div className="ug-still"><h1>{title}</h1>{children}</div>;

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
  return (
    <div className={`ug-board ${eaten ? 'eaten' : ''}`} data-state={paused ? 'paused' : eaten ? 'eaten' : pushing ? 'pushing' : st.phase === 'REST' ? 'rest' : 'run'}>
      <header className="ug-head">
        <div>{eaten ? <b>In its mouth</b> : roles.map((r) => <b key={r.role} className={r.lent ? 'lent' : ''}>{ROLES[r.role].name}</b>)}{roles.length < 2 && <span>{nameIn(st, priv.playerId)}</span>}</div>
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
  const again = priv.eaten;
  return <div className="ug-job"><h1>{legOf(st)}</h1>{again ? <p>You stay in its mouth, but you still see dangers. Yell!</p> : priv.roles.map((r) => <p key={r.role}>{ROLES[r.role].job}</p>)}{!again && priv.throw && <p>{priv.throw === 'rock' ? 'You have a rock. It frees a friend, but only while the mouth is open.' : 'You have meat. It keeps the T. rex busy for five seconds.'}</p>}</div>;
}

// The word is what counts: as big as it fits, readable in half a second.
function Danger({ d }) {
  const bar = useRef(null);
  useFrame((now) => { if (bar.current) bar.current.style.transform = `scaleX(${leftOf(d, now).toFixed(3)})`; });
  const yell = d.kind === 'growl' ? SIDES[d.side] : d.kind === 'creature' ? CREATURES[d.pic] : d.word;
  const about = d.kind === 'growl' ? 'It growls at you! Yell:' : d.kind === 'creature' ? 'A creature! Ask the Shaman:' : `${PICS[d.pic]}! Yell:`;
  return (
    <div className={`ug-danger ${d.kind}`} data-word={d.word} data-pic={d.pic} data-side={d.side}>
      <small>{about}</small>
      <strong style={{ '--fit': `${fit(yell, 24, 80).toFixed(1)}vw` }}>{d.side === 'left' && '◀ '}{yell}{d.side === 'right' ? ' ▶' : '!'}</strong>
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
  return <dl className="ug-book">{book.map((b) => <div key={b.creature}><dt>{CREATURES[b.creature]}</dt><dd>{b.word}</dd></div>)}</dl>;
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
  return <button className={`ug-throw ${sure ? 'sure' : ''}`} disabled={!able} data-what={what} {...onTap(tap)}>{what === 'rock' ? 'Throw rock' : sure ? 'Tap again!' : 'Throw meat'}</button>;
}

function Words({ words, live, hidden }) {
  const now = useServerTime(words.map((w) => w.off ?? 0));
  const known = useRef(new Set(words.map((w) => w.word)));
  const tap = (w) => { if (live && !(w.off > now)) { vibrate(20); send('word', { word: w.word }); } };
  useEffect(() => { for (const w of words) known.current.add(w.word); }, [words]);
  return (
    <div className="ug-words" style={{ visibility: hidden ? 'hidden' : undefined }}>
      {words.map((w) => (
        <button key={w.word} className={w.lent ? 'lent' : ''} aria-disabled={!live} disabled={w.off > now} data-word={w.word} {...onTap(() => tap(w))}>
          <span style={{ fontSize: `${fit(w.word, 9, 38).toFixed(1)}vw` }}>{w.word}</span>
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
  useEffect(() => { if (priv.open) { playKnock(0.9); vibrate([80, 40, 80, 40, 200]); } }, [priv.open?.at]);
  const last = useGame((s) => s.ugga.fx.at(-1));
  const first = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === first.current) return;
    if (last.what === 'hit' && last.by === priv.playerId) { playBonk(0.9); vibrate(60); }
    if (last.what === 'wrong' && last.by === priv.playerId) { playWrong(0.9); vibrate([60, 40, 60]); }
    if (last.what === 'grabbed' && last.who === priv.playerId) vibrate(400);
  }, [last?.id]);
}

function End({ st, id }) {
  const { title, sub } = endTitle(st);
  const mine = st.end?.stats[id];
  return (
    <Still title={title}>
      {st.home.includes(id) && <p>You’re one of them.</p>}
      {st.outcome === 'home' && st.missing.includes(id) && <p>You’re waving from its mouth.</p>}
      <p>{sub}</p>
      {mine && <div className="stat-card">{[[mine.hits, 'words hit'], [mine.calls, 'yells heard'], [mine.wrong, 'wrong words'], [mine.grabbed, 'times grabbed'], [mine.freed, 'friends freed'], [mine.bonks, 'rocks on the nose']].map(([n, what]) => <div key={what} className="stat"><span className="stat-num">{n}</span><span className="dim">{what}</span></div>)}</div>}
    </Still>
  );
}

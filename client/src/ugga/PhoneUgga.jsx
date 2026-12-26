// Ugga Ugga on the phone, plain for now (Phase 1): your job, the dangers you have to
// yell, your word buttons, and PUSH at a boulder. Pushing hides the words, not the
// dangers: you can still yell, just not help.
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
import { PICS, ROLES, endTitle, legOf } from './ugga-ui.js';
import { playBonk, playKnock, playWrong } from './uggaSounds.js';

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
  const { eaten, role } = priv;
  const pushing = usePush(leg && !!st.boulder && !eaten);
  useAlerts(priv);
  const job = ROLES[role];
  return (
    <div className={`ug-board ${eaten ? 'eaten' : ''}`} data-state={paused ? 'paused' : eaten ? 'eaten' : pushing ? 'pushing' : st.phase === 'REST' ? 'rest' : 'run'}>
      <header className="ug-head"><b>{eaten ? 'In its mouth' : job?.name}</b><span>{nameIn(st, priv.playerId)}</span></header>
      {paused ? <Still title="Paused" /> : (
        <>
          <div className="ug-cards">
            {st.phase === 'REST' && <Job st={st} priv={priv} />}
            {priv.cards.map((d) => <Danger key={d.n} d={d} />)}
            {leg && !priv.cards.length && <p className="ug-quiet">{eaten ? 'You can still yell. A boulder will get you out.' : 'Listen for your words…'}</p>}
          </div>
          {leg && role === 'boss' && st.boulder && <Count need={priv.need} on={st.boulder.hands.length} />}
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
  return <div className="ug-job"><h1>{legOf(st)}</h1><p>{again ? 'You stay in its mouth, but you still see dangers. Yell!' : ROLES[priv.role]?.job}</p>{!again && <p>Your new words:</p>}</div>;
}

// The word is what counts: as big as it fits, readable in half a second.
function Danger({ d }) {
  const bar = useRef(null);
  useFrame((now) => { if (bar.current) bar.current.style.transform = `scaleX(${leftOf(d, now).toFixed(3)})`; });
  return (
    <div className="ug-danger" data-word={d.word}>
      <small>{PICS[d.pic]}! Yell:</small>
      <strong style={{ fontSize: `${fit(d.word, 24, 84).toFixed(1)}vw` }}>{d.word}!</strong>
      <i><u ref={bar} /></i>
    </div>
  );
}

function Count({ need, on }) {
  if (need == null) return <div className="ug-count"><b>?</b><p>You’re pushing. Let go to see the number.</p></div>;
  const off = need - on;
  return <div className={`ug-count ${off ? '' : 'right'}`}><b>{need}</b><p>{need === 1 ? 'hand' : 'hands'} needed. {on} on it. <em>{off > 0 ? `${off} more!` : off < 0 ? 'Too many!' : 'Hold it!'}</em></p></div>;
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
    playKnock(0.9);
    vibrate([100, 50, 100]);
  }, [priv.cards]);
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
      {mine && <div className="stat-card">{[[mine.hits, 'words hit'], [mine.calls, 'yells heard'], [mine.wrong, 'wrong words'], [mine.grabbed, 'times grabbed']].map(([n, what]) => <div key={what} className="stat"><span className="stat-num">{n}</span><span className="dim">{what}</span></div>)}</div>}
    </Still>
  );
}

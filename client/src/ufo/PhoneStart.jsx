// This UFO Will Blow on the phone, round 3: your part on top, and below it the page for
// somebody else's. You read that one out loud, and somebody reads you yours.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { useServerTime } from '../useServerTime.js';
import { vibrate } from '../audio/sound.js';
import { colorOf } from '../ui.jsx';
import { nameIn } from '../words.js';
import { PARTS } from './ufo-ui.js';
import { INK, LINE, Sign, WIRE } from './art.jsx';
import { playNope, playPlop, playReady, playTink } from './ufoSounds.js';

const SHUT_MS = 850; // after a mistake, a bit longer than on the server
const TRUST = 1_500; // how long to wait for an answer
const NOTE_MS = 2_000;

export default function PhoneStart({ st, priv, id, send }) {
  const { part, page } = priv;
  const { paused } = st.timer;
  const fx = useGame((s) => s.ufo.fx);
  const [sent, setSent] = useState(null); // { n, v, at }: waiting for the server
  const now = useServerTime([...fx.flatMap((e) => [e.at + SHUT_MS, e.at + NOTE_MS]), ...(sent ? [sent.at + TRUST] : [])]);
  const wrong = fx.filter((e) => e.what === 'wrong' && e.by === id && now - e.at < SHUT_MS).at(-1);
  const waiting = sent && sent.n === part?.n && now - sent.at < TRUST && !fx.some((e) => e.what === 'wrong' && e.by === id && e.at >= sent.at);
  const changed = fx.some((e) => e.what === 'lights' && now - e.at < NOTE_MS);
  const fixed = part?.v !== undefined;
  const off = !part || fixed || paused || !!wrong || !!waiting;
  const tryIt = (v) => { if (off) return; setSent({ n: part.n, v, at: now }); send('try', { n: part.n, v }); playTink(0.8); vibrate(25); };

  const last = fx.at(-1);
  const seen = useRef(last?.id ?? 0);
  const readTo = useRef(null); // who I was reading to when it happened
  useEffect(() => {
    for (const e of fx) {
      if (e.id <= seen.current) continue;
      if (e.what === 'wrong' && e.by === id) { vibrate([200, 60, 200]); playNope(1); }
      if (e.what === 'wrong' && e.by === readTo.current) vibrate([40, 40, 40]);
      if (e.what === 'fixed' && e.by === id) { vibrate(80); playReady(0.8); }
      if (e.what === 'fixed' && e.by === readTo.current) vibrate(40);
      if (e.what === 'lights') vibrate([80, 60, 160]);
    }
    seen.current = last?.id ?? 0;
    readTo.current = page?.to ?? null;
  }, [last?.id, page?.to]);
  const first = useRef(true);
  useEffect(() => { if (!first.current && page) { playPlop(0.8); vibrate(20); } first.current = false; }, [page?.n]);

  const by = st.start?.reader[id];
  const Part = part && KIND[part.kind];
  const say = wrong ? 'Wrong! Ask again' : changed ? 'A light changed! Look up!' : fixed ? 'Fixed!' : !part ? 'Your next part is coming…' : by === id ? 'Nobody left. Read it yourself!' : <>Listen to <b style={{ color: colorOf(st, by) }}>{by ? nameIn(st, by) : '…'}</b></>;
  return (
    <div className="uf-start">
      <header>{part ? `Your ${PARTS[part.kind].toLowerCase()}` : 'Get ready'}</header>
      <h1 aria-live="polite" className={wrong ? 'bad' : ''}>{say}</h1>
      <div className={`uf-fix ${wrong ? 'uf-shake' : ''} ${fixed ? 'ok' : ''}`} data-kind={part?.kind} data-off={off || undefined}>
        {Part && <Part key={`${part.n} ${wrong?.id ?? ''}`} part={part} v={fixed ? part.v : waiting ? sent.v : undefined} tryIt={tryIt} off={off} />}
        {fixed && <svg className="uf-tick" viewBox="0 0 160 120" aria-hidden="true"><path d="M16 62L62 106L146 14" fill="none" stroke={INK} strokeWidth="42" strokeLinecap="round" strokeLinejoin="round" /><path d="M16 62L62 106L146 14" fill="none" stroke="#6CF5B0" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </div>
      {page
        ? <section key={page.n} className="uf-page" style={{ '--pc': colorOf(st, page.to) }}><h2><span>{page.to === id ? 'Your' : `${nameIn(st, page.to)}’s`}</span> {PARTS[page.kind].toLowerCase()}</h2><p>{halves(page.text).map((t) => <span key={t}>{t}</span>)}</p><small>Read it out loud!</small></section>
        : <section className="uf-page empty"><p>Done! Your next page is coming…</p></section>}
      {paused && <div className="uf-cover"><h1>Paused</h1></div>}
    </div>
  );
}

// What to do if so, and what if not, each on a line of its own: that's how you say it.
const halves = (text) => text.split(/ (?=If not|Odd\?|None|Not dark|Then )/);

const press = (fn) => ({ type: 'button', onPointerDown: (e) => { if (!e.button) fn(); }, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });

const wave = (cut) => (cut ? 'M8 26H150M216 40H358' : 'M8 30Q96 10 183 30T358 30');
function Wires({ part, v, tryIt }) {
  return part.wires.map((c, i) => (
    <button key={c} {...press(() => tryIt(i))} data-v={i} aria-label={`Cut ${c.toLowerCase()}`}>
      <svg viewBox="0 0 366 60" preserveAspectRatio="none" aria-hidden="true"><g fill="none" strokeLinecap="round"><path d={wave(v === i)} stroke={INK} strokeWidth="38" /><path d={wave(v === i)} stroke={WIRE[c]} strokeWidth="24" /></g></svg>
      <b>{c}</b>
    </button>
  ));
}
function Dial({ part, v, tryIt, off }) {
  const [at, setAt] = useState(0);
  const turn = (by) => { if (off) return; setAt((n) => (n + by + 10) % 10); playTink(0.5); vibrate(12); };
  return (
    <>
      <div><button {...press(() => turn(-1))} aria-label="Down one">−</button><output aria-live="polite">{v ?? at}</output><button {...press(() => turn(1))} aria-label="Up one">+</button></div>
      <button className="uf-set" {...press(() => tryIt(at))}>SET</button>
    </>
  );
}
// Three taps in order, and only then it counts. Tap one again to take it back.
function Signs({ part, v, tryIt, off }) {
  const [hit, setHit] = useState([]);
  const on = v ?? hit;
  const tap = (s) => {
    if (off) return;
    const k = hit.indexOf(s);
    const next = k >= 0 ? hit.slice(0, k) : [...hit, s];
    setHit(next);
    if (next.length === 3) tryIt(next); else { playTink(0.6); vibrate(15); }
  };
  return part.keys.map((s) => (
    <button key={s} className={on.includes(s) ? 'on' : ''} {...press(() => tap(s))} data-v={s} aria-label={`Sign ${s + 1}`}>
      <svg viewBox="-40 -40 80 80" aria-hidden="true"><Sign n={s} /></svg>
      {on.includes(s) && <i>{on.indexOf(s) + 1}</i>}
    </button>
  ));
}
function Lever({ v, tryIt }) {
  const y = v === 'up' ? 44 : v === 'down' ? 216 : 130;
  return (
    <>
      <button {...press(() => tryIt('up'))} data-v="up">UP</button><button {...press(() => tryIt('down'))} data-v="down">DOWN</button>
      <svg viewBox="0 0 100 260" aria-hidden="true"><g {...LINE}><rect x="32" y="12" width="36" height="236" rx="18" fill={INK} /><path d={`M50 130V${y}`} strokeWidth="24" /><circle cx="50" cy={y} r="36" fill="#E3201B" /></g></svg>
    </>
  );
}
const KIND = { wires: Wires, dial: Dial, signs: Signs, lever: Lever };

// The rest: who reads to you, and who you read to.
export function FirstPage({ st, id }) {
  const by = st.start.reader[id];
  const to = Object.keys(st.start.reader).find((q) => st.start.reader[q] === id);
  const Name = ({ who }) => <b style={{ color: colorOf(st, who) }}>{nameIn(st, who)}</b>;
  return (
    <>
      <div className="uf-first"><p>{to && <Name who={to} />}You have their page. Read it out loud.</p></div>
      <div className="uf-first"><p>{by && <Name who={by} />}They have yours. Do what they say.</p></div>
      <p className="dim">The clues are on the TV. Look up!</p>
    </>
  );
}

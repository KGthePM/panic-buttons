// This UFO Will Blow on the phone. Round 1: your phone is a machine. The part you work on
// is in the middle, what's waiting is below it, and the other machines are across the top.
// Do your bit, then flick the part to the next one.
//
// Work happens here at once and the server checks it. Until its answer is in, the phone
// goes by what it did itself: `did` (works done) and `gone` (parts sent away).
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { serverNow } from '../server-clock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { useFingerEvents } from '../useFingerEvents.js';
import { makeFinger } from '../finger.js';
import { vibrate } from '../audio/sound.js';
import { colorOf, playerIn } from '../ui.jsx';
import { listNames, nameIn } from '../words.js';
import PhoneHands from './PhoneHands.jsx';
import PhoneStart, { FirstPage } from './PhoneStart.jsx';
import PhoneFly, { FirstSeat } from './PhoneFly.jsx';
import { Stars3 } from './TvEnd.jsx';
import { BEAT, DABS, DAB_R, PRESS, R, aim, clockText, fits, holdersOf, isDone, layout, machineFor, machinesOf, nextFor, ovenOf, pressStage, targetsFor, trayX, turn, turnsOf, works } from './ufo-state.js';
import { DO, JOBS, NAMES, awardsOf, endTitle } from './ufo-ui.js';
import { Hand, INK, Icon, LINE, Lump, Needs, Part, Person, T, doneOf } from './art.jsx';
import { playBoom, playDing, playNope, playPlop, playReady, playRuns, playTink, playWhoosh, useBomb } from './ufoSounds.js';

const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
const TRUST = 1_500; // how long the phone believes itself without an answer
const HINTS = 7; // flicks with a hint where to

export default function PhoneUfo({ st, priv }) {
  const id = priv.playerId;
  let screen;
  if (st.phase === 'INTRO') screen = <Still title="Listen to Pamela"><p>She’s the ship’s computer, on the TV. She’s very polite about it.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (st.phase === 'PRESS') screen = <Opening st={st} id={id} />;
  else if (st.phase === 'GAME_END' || st.phase === 'OVER') screen = <End st={st} id={id} />;
  else if (!priv.working) screen = <Still title="They’re already fixing it"><Me st={st} id={id} /><p>You join at the next round. Yell along!</p></Still>;
  else if (st.phase === 'REST' && st.fly) screen = <Still title="Fly it home"><FirstSeat st={st} id={id} /></Still>;
  else if (st.phase === 'FLY') screen = <PhoneFly st={st} id={id} send={send} />;
  else if (st.phase === 'REST' && st.start) screen = <Still title="Read to each other"><FirstPage st={st} id={id} /></Still>;
  else if (st.phase === 'REST' && st.hands) screen = <FirstHand st={st} id={id} />;
  else if (st.phase === 'START') screen = <PhoneStart st={st} priv={priv} id={id} send={send} />;
  else if (st.phase === 'HANDS') screen = <PhoneHands st={st} id={id} send={send} />;
  else if (st.phase === 'REST') screen = <First st={st} id={id} />;
  else screen = <Bench st={st} id={id} />;
  return <div className={`phone uf ${st.hostId === id ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>{screen}</div>;
}

const Still = ({ title, children }) => <div className="uf-still"><h1>{title}</h1>{children}</div>;
const Me = ({ st, id, how }) => <svg className="uf-me" viewBox="-80 -200 160 210" aria-hidden="true"><Person color={colorOf(st, id)} look={playerIn(st, id)?.color ?? 0} how={how} /></svg>;

// The opening. It's all on the TV: the phone only says whose finger it was, afterwards.
function Opening({ st, id }) {
  const starts = (st.timer.endsAt ?? 0) - PRESS.ms;
  const now = useServerTime([starts + PRESS.reach, starts + PRESS.down]);
  const pressed = pressStage(st, now) === 2;
  const me = st.presser === id;
  useEffect(() => { if (pressed) { vibrate(me ? 900 : [90, 70, 90, 70, 400]); if (me) playTink(1); } }, [pressed]);
  return (
    <Still title={!pressed ? 'Don’t press anything' : me ? 'That was you' : `${nameIn(st, st.presser)} pressed it!`}>
      <Me st={st} id={id} how={!pressed || me ? 'idle' : 'panic'} />
      <p>{!pressed ? 'Look at the TV.' : me ? 'It said DO NOT PRESS. You can read, right?' : 'Remember that name.'}</p>
    </Still>
  );
}

// The rest: your first machine.
function First({ st, id }) {
  const mine = machinesOf(st, id);
  return (
    <Still title={mine.length > 1 ? 'You have two machines' : `You have the ${NAMES[mine[0]]?.toLowerCase()}`}>
      {mine.map((k) => <div key={k} className="uf-first"><svg viewBox="-50 -50 100 100" aria-hidden="true"><Icon kind={k} /></svg><p>{mine.length > 1 && <b>{NAMES[k]}</b>}{JOBS[k]}</p></div>)}
      <p className="dim">Then flick the part to whoever has the next machine.</p>
    </Still>
  );
}

function FirstHand({ st, id }) {
  const side = st.hands.two ? st.hands.bays.findIndex((b) => b.crew.includes(id)) : -1;
  return (
    <Still title="Your hand is on the TV">
      <div className="uf-first"><svg viewBox="-70 -75 140 130" aria-hidden="true"><g className="uf-hand" data-how="0"><Hand look={playerIn(st, id)?.color ?? 0} /></g></svg><p>Slide your thumb to move it.</p></div>
      <div className="uf-first"><svg viewBox="-70 -75 140 130" aria-hidden="true"><g className="uf-hand" data-how="1"><Hand look={playerIn(st, id)?.color ?? 0} /></g></svg><p>Tap to grab, tap again to let go.</p></div>
      {side >= 0 && <p className="uf-side">You’re on the <b>{side ? 'right' : 'left'}</b></p>}
      <p className="dim">What glows in your color is yours. Look at the TV!</p>
    </Still>
  );
}

// ---------- the bench ----------
function Bench({ st, id }) {
  const box = useRef(null);
  const [h, setH] = useState(640);
  useLayoutEffect(() => {
    const fit = () => { const r = box.current.getBoundingClientRect(); if (r.width) setH(Math.max(480, Math.round((390 * r.height) / r.width))); };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const [, again] = useReducer((n) => n + 1, 0);
  const { paused } = st.timer;
  const OVEN = ovenOf(st);
  const vent = !paused && st.vent?.who.includes(id) ? st.vent : null;
  // grip: the finger. pos: where parts are drawn. out: parts flying off.
  const B = useRef(null);
  B.current ??= { grip: null, hits: null, heat: null, spin: null, dabs: null, did: new Map(), gone: new Map(), pos: new Map(), out: [], hitAt: 0, sent: 0, note: null };
  const b = B.current;
  const t = performance.now();
  for (const m of [b.did, b.gone]) for (const [n, x] of m) if (t - (x.at ?? x) > TRUST) m.delete(n);

  const mine = machinesOf(st, id);
  const held = st.parts.filter((p) => p.at === id && !b.gone.has(p.n)).map((p) => { const d = b.did.get(p.n); return d ? { ...p, todo: p.todo.filter((k) => !d.kinds.includes(k)) } : p; });
  // A bomb comes first, but never while there's a finger on something else.
  const first = held.find((p) => p.n === b.grip?.main) ?? held[0] ?? null;
  const rest = held.filter((p) => p !== first);
  const kind = machineFor(mine, first);
  const busy = works(kind, first);
  const targets = targetsFor(st, id);
  const L = layout(h, targets.length);
  const bomb = held.find((p) => p.bomb) ?? null;
  const now = useRef({}); // for the finger and the frames, which outlive a render
  now.current = { st, held, first, rest, kind, busy, targets, L, mine, live: !paused && !vent };

  const note = (text) => { b.note = { text, at: performance.now() }; again(); };
  const drop = () => { b.grip = null; b.heat = null; };
  const act = {
    did(p, k, more) {
      const was = b.did.get(p.n)?.kinds ?? [];
      b.did.set(p.n, { kinds: [...was, k], at: performance.now() });
      b.hits = b.spin = b.dabs = b.heat = null;
      send('work', { n: p.n, kind: k, ...more });
      playReady(0.7);
      vibrate(40);
    },
    cool() { // out of the oven, or let go: done, or not hot enough yet
      if (!b.heat) return;
      const p = now.current.held.find((q) => q.n === b.heat.n);
      const ms = performance.now() - b.heat.at;
      b.heat = null;
      if (p && ms >= OVEN.from) act.did(p, 'oven', { held: Math.round(ms) });
    },
    away(p, to) { b.gone.set(p.n, performance.now()); b.out.push({ p, from: { ...(b.pos.get(p.n) ?? { x: 195, y: L.cy }) }, to, at: performance.now() }); b.pos.delete(p.n); },
    flick(p, i) {
      const { targets: list, L: at } = now.current;
      act.away(p, at.spots[i]);
      b.sent += 1;
      send('flick', { n: p.n, to: list[i] });
      playWhoosh(0.7);
    },
    slam(p) {
      send('slam', { n: p.n });
      if (fits(now.current.st, p)) { act.away(p, { x: 195, y: now.current.L.cy + 110 }); playTink(1); vibrate(80); } else { note(isDone(p) ? 'It doesn’t fit!' : 'It isn’t finished!'); playNope(0.8); vibrate([50, 40, 50]); }
    },
    throwOut(p) { send('throw', { n: p.n }); act.away(p, { x: 195, y: now.current.L.cy, small: true }); playWhoosh(1); vibrate(80); },
  };

  // ---------- the finger ----------
  const at = (e) => { const r = box.current.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 390, y: ((e.clientY - r.top) / r.width) * 390 }; };
  const down = (e) => {
    const { live, first: p, rest: more, kind: k, busy: on, L: l } = now.current;
    if (!live || b.grip || e.button) return;
    const f = at(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const grip = { id: e.pointerId, main: p?.n, x0: f.x, y0: f.y, x: f.x, y: f.y };
    const i = more.slice(0, 4).findIndex((_, j) => Math.hypot(trayX(j) - f.x, l.tray - f.y) < 34);
    if (i >= 0) b.grip = { ...grip, n: more[i].n, how: 'tray', from: { x: trayX(i), y: l.tray } };
    else if (k === 'airlock' && p && f.x > 285 && Math.abs(f.y - l.cy) < 130) b.grip = { ...grip, n: p.n, how: 'lever' };
    else if (p && Math.hypot(f.x - l.cx, f.y - l.cy) < 125) {
      b.grip = { ...grip, n: p.n, how: on && (k === 'drill' || k === 'paint') ? k : 'press', from: { x: l.cx, y: l.cy } };
      if (on && k === 'oven') b.heat = { n: p.n, at: performance.now(), rang: false };
      if (on && k === 'paint') wipe(f, p);
    }
    again();
  };
  const wipe = (f, p) => {
    const l = now.current.L;
    if (b.dabs?.n !== p.n) b.dabs = { n: p.n, on: new Set() };
    DABS.forEach((d, i) => { if (Math.hypot(f.x - l.cx - d.x * l.k, f.y - l.cy - d.y * l.k) < DAB_R) b.dabs.on.add(i); });
    if (b.dabs.on.size >= DABS.length - 1) { b.grip.how = 'spent'; act.did(p, 'paint'); }
  };
  const move = (e) => {
    const g = b.grip;
    if (!g || g.id !== e.pointerId) return;
    const { held: all, L: l } = now.current;
    const p = all.find((q) => q.n === g.n);
    if (!p) { drop(); return; }
    Object.assign(g, at(e));
    const [dx, dy] = [g.x - g.x0, g.y - g.y0];
    if ((g.how === 'press' || g.how === 'tray') && Math.hypot(dx, dy) > (b.heat ? 26 : 14)) { act.cool(); g.how = 'drag'; }
    if (g.how === 'drag') b.pos.set(p.n, { x: g.from.x + dx, y: g.from.y + dy });
    if (g.how === 'drill') {
      if (b.spin?.n !== p.n) b.spin = { n: p.n, a: null, sum: 0 };
      b.spin = { n: p.n, ...turn(b.spin, g.x - l.cx, g.y - l.cy) };
      if (turnsOf(b.spin) >= 2) { g.how = 'spent'; act.did(p, 'drill'); }
    }
    if (g.how === 'paint') wipe(g, p);
    if (g.how === 'lever' && dy > 85) { drop(); act.throwOut(p); }
  };
  const up = (e) => {
    const g = b.grip;
    if (!g || g.id !== e.pointerId) return;
    b.grip = null;
    const { held: all, kind: k, busy: on, L: l, mine: my, first: main } = now.current;
    const p = all.find((q) => q.n === g.n);
    if (!p || e.type === 'pointercancel') { b.heat = null; again(); return; }
    if (g.how === 'tray') send('pick', { n: p.n });
    if (g.how === 'press' && b.heat) act.cool();
    else if (g.how === 'press' && on && k === 'hammer') {
      b.hits = { n: p.n, taps: (b.hits?.n === p.n ? b.hits.taps : 0) + 1 };
      b.hitAt = performance.now();
      playTink(0.9);
      vibrate(25);
      if (b.hits.taps >= 3) act.did(p, 'hammer');
    }
    if (g.how === 'drag') {
      const [dx, dy] = [g.x - g.x0, g.y - g.y0];
      if (my.includes('engine') && p === main && dy > 50 && dy > Math.abs(dx)) act.slam(p);
      else { const i = aim(g.from, { x: g.from.x + dx, y: g.from.y + dy }, l.spots); if (i >= 0) act.flick(p, i); }
    }
    again();
  };
  // A pause or a vent takes everything out of your hands.
  useEffect(() => { if (paused || vent) { drop(); again(); } }, [paused, !!vent]);

  // ---------- every frame, but only drawn when something moves ----------
  const last = useRef(0);
  useFrame(() => {
    const { held: all, first: p, L: l } = now.current;
    const ms = performance.now();
    const k = Math.min(1, ((ms - last.current) / 1000) * 14);
    last.current = ms;
    let moving = !!b.grip || !!b.heat || b.out.length > 0 || ms - b.hitAt < 200 || all.some((q) => q.bomb);
    if (b.heat) {
      const on = ms - b.heat.at;
      if (on >= OVEN.from && !b.heat.rang) { b.heat.rang = true; playDing(0.8); vibrate(30); }
      if (on > OVEN.from + OVEN.green + 100) { // the server takes it from here: a cold lump again
        send('work', { n: b.heat.n, kind: 'oven', held: Math.round(on) });
        b.did.delete(b.heat.n);
        drop();
        note('Burnt!');
        playNope(1);
        vibrate(250);
      }
    }
    b.out = b.out.filter((o) => ms - o.at < 240);
    if (b.note && ms - b.note.at > 1_300) { b.note = null; moving = true; }
    all.filter((q) => q !== p).slice(0, 4).concat(p ?? []).forEach((q, i) => {
      if (b.grip?.how === 'drag' && b.grip.n === q.n) return;
      const to = q === p ? { x: l.cx, y: l.cy } : { x: trayX(i), y: l.tray };
      const pos = b.pos.get(q.n) ?? { x: to.x, y: -60 };
      if (Math.hypot(to.x - pos.x, to.y - pos.y) < 0.5) { b.pos.set(q.n, to); return; }
      b.pos.set(q.n, { x: pos.x + (to.x - pos.x) * k, y: pos.y + (to.y - pos.y) * k });
      moving = true;
    });
    for (const n of b.pos.keys()) if (!all.some((q) => q.n === n)) b.pos.delete(n);
    if (moving) again();
  });
  useAlerts(id, held, note, st);
  const left = useRef(0);
  left.current = bomb ? Math.max(0, bomb.bomb - serverNow()) : 0;
  useBomb(!!bomb && !paused, () => left.current);

  const next = nextFor(first, targets);
  const text = b.note?.text ?? lineFor({ st, first, kind, busy, next, mine });
  const pos = (p, i) => b.pos.get(p.n) ?? { x: p === first ? L.cx : trayX(i), y: -60 };
  const heat = b.heat ? (t - b.heat.at) / OVEN.from : 0;
  return (
    <div className="uf-bench" data-machine={kind} data-paused={paused || undefined}>
      <svg ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} viewBox={`0 0 390 ${h}`} aria-label={`Your machine: ${mine.map((k) => NAMES[k]).join(' and ')}`}>
        <g key={mine.join()} className="uf-title"><rect x="0" y="0" width="390" height="50" fill="var(--me)" /><T x={195} y={37} size={34} width={360} fill={INK}>{mine.map((k) => NAMES[k]).join(' + ')}</T></g>
        {targets.map((k, i) => <Target key={k} kind={k} at={L.spots[i]} who={holdersOf(st, k, id)} st={st} hint={next.includes(k) && !busy && b.sent < HINTS} />)}
        <g transform={`translate(${L.cx} ${L.cy}) scale(${L.k})`}>
          <Machine kind={kind} st={st} p={first} busy={busy} heat={heat} spin={b.spin && b.spin.n === first?.n ? b.spin : null} pull={b.grip?.how === 'lever' ? Math.min(1, Math.max(0, (b.grip.y - b.grip.y0) / 85)) : 0} />
        </g>
        {rest.slice(0, 4).map((p, i) => { const { x, y } = pos(p, i); return <g key={p.n} transform={`translate(${x} ${y}) scale(.5)`}><Part p={p} needs={false} fuse={fuseOf(p)} /><g transform="translate(0 58)">{!p.bomb && <Needs p={p} k={0.72} />}</g></g>; })}
        {rest.length > 4 && <T x={370} y={L.tray - 34} size={22} edge={6}>+{rest.length - 4}</T>}
        {first && (() => {
          const { x, y } = pos(first, 0);
          const taps = b.hits?.n === first.n ? b.hits.taps : 0;
          return (
            <g transform={`translate(${x} ${y}) scale(${L.k * 1.12})`}>
              {first.bomb ? <Part p={first} fuse={fuseOf(first)} /> : <><Lump has={doneOf(first)} heat={heat} squash={taps / 3} dabs={b.dabs?.n === first.n ? [...b.dabs.on].map((i) => DABS[i]) : null} />{!b.grip && <Needs p={first} y={-62} k={0.86} />}</>}
            </g>
          );
        })()}
        {kind === 'hammer' && busy && b.grip?.how !== 'drag' && (() => { const k = Math.min(1, (t - b.hitAt) / 180); return <g transform={`translate(${L.cx + 52} ${L.cy - 62 + (1 - k) * 42}) rotate(${35 - (1 - k) * 35}) scale(1.2)`} pointerEvents="none"><Icon kind="hammer" /></g>; })()}
        {first && !busy && !first.bomb && next.length > 0 && !b.grip && <path className="uf-up" d={`M${L.cx - 24} ${L.cy - 92 * L.k}l24 -22l24 22`} />}
        {b.out.map((o) => { const k = (t - o.at) / 240; return <g key={o.p.n} transform={`translate(${o.from.x + (o.to.x - o.from.x) * k} ${o.from.y + (o.to.y - o.from.y) * k}) scale(${(o.to.small ? 1 - k : 1 - k * 0.55).toFixed(3)})`}><Part p={o.p} needs={false} fuse={fuseOf(o.p)} /></g>; })}
        <T x={st.hostId === id ? 226 : 195} y={L.line} size={28} width={st.hostId === id ? 300 : 370} fill={first?.bomb ? '#FF8573' : '#FFFDF5'}>{text}</T>
      </svg>
      {paused && <div className="uf-cover"><h1>Paused</h1></div>}
      <Vent vent={vent} st={st} id={id} />
    </div>
  );
}
const fuseOf = (p) => (p.bomb ? Math.max(0, Math.ceil((p.bomb - serverNow()) / 1000)) : null);
function lineFor({ st, first, kind, busy, next, mine }) {
  if (!first) return 'Wait for a part';
  if (first.bomb) return kind === 'airlock' ? DO.airlock : 'Bomb! To the airlock!';
  if (busy) return kind === 'engine' && !fits(st, first) ? 'Not yet. Hold on to it' : DO[kind];
  if (!next.length) return mine.length ? 'Nobody can take this' : 'Wait…';
  return next.length > 1 ? 'Flick it where it’s needed' : `Flick it to the ${NAMES[next[0]].toLowerCase()}`;
}

function Target({ kind, at, who, st, hint }) {
  const names = who.map((id) => nameIn(st, id)).join(' / ');
  return (
    <g transform={`translate(${at.x} ${at.y})`} data-target={kind}>
      <circle r={R} fill="#242433" stroke={hint ? '#FFC61A' : '#4A4A60'} strokeWidth={hint ? 8 : 5} className={hint ? 'uf-hint' : ''} />
      <Icon kind={kind} k={0.72} />
      <T y={R + 19} size={18} width={90}>{NAMES[kind]}</T>
      <T y={R + 36} size={16} width={88} fill={who.length === 1 ? colorOf(st, who[0]) : '#CFCFDD'}>{names}</T>
    </g>
  );
}

// The machine around the part, about 230 high with the part in the middle.
function Machine({ kind, st, p, busy, heat, spin, pull }) {
  const OVEN = ovenOf(st);
  if (kind === 'hammer') return <g {...LINE}><path d="M-100 40H100L70 66V88H92V114H-92V88H-70V66H-100Z" fill="#5A6076" /></g>;
  if (kind === 'oven') {
    const [w, all] = [208, OVEN.from + OVEN.green];
    const green = (OVEN.from / all) * w;
    return (
      <g {...LINE}>
        <rect x="-122" y="-106" width="244" height="220" rx="28" fill="#E3201B" /><rect x="-100" y="-88" width="200" height="146" rx="20" fill="#3A1410" />
        <path className="uf-fire" d="M-88 56Q-78 26 -64 40Q-52 8 -36 40Q-20 14 -2 40Q16 8 32 40Q50 14 62 40Q78 24 88 56Z" fill="#FFC61A" stroke="none" opacity={busy ? 1 : 0.4} />
        {busy && <g><rect x={-w / 2} y="72" width={w} height="28" rx="8" fill="#3A1410" /><rect x={-w / 2 + green} y="72" width={w - green} height="28" fill="#6CF5B0" /><path d={`M${-w / 2 + green + 14} 86l7 8l13 -16`} fill="none" strokeWidth="5" /><rect x={-w / 2 - 6 + Math.min(1, (heat * OVEN.from) / all) * w} y="64" width="12" height="44" rx="6" fill="#fff" /></g>}
      </g>
    );
  }
  if (kind === 'drill') {
    const a = spin?.a ?? 0; // it starts at the right: at the top the small icons are in the way
    const done = spin ? turnsOf(spin) / 2 : 0;
    return (
      <g {...LINE}>
        <rect x="-86" y="44" width="172" height="34" rx="10" fill="#5A6076" />
        {busy && <><circle r="100" fill="none" stroke="#3A3A4C" strokeWidth="24" /><circle r="100" fill="none" stroke="#6CF5B0" strokeWidth="12" strokeDasharray={`${done * 628} 700`} strokeLinecap="butt" /><circle cx={Math.cos(a) * 100} cy={Math.sin(a) * 100} r="21" fill="#FFB547" />{!spin && <path className="uf-round" transform="rotate(90)" d="M34 -94A100 100 0 0 1 94 -34M94 -34l8 -22M94 -34l-22 -8" fill="none" stroke="#FFFDF5" strokeWidth="8" />}</>}
      </g>
    );
  }
  if (kind === 'paint') return <g {...LINE}><path d="M-116 30H116L98 108H-98Z" fill="#B49CFF" /><path d="M-92 46H92L84 78H-84Z" fill="#FF8FC8" stroke="none" />{busy && <g className="uf-wipe"><g transform="translate(0 -86) scale(1.1)"><Icon kind="paint" /></g></g>}</g>;
  if (kind === 'engine') {
    const key = p && isDone(p) ? p.recipe.join() : null;
    const n = st.wants.length;
    const step = Math.min(74, 236 / Math.max(1, n));
    return (
      <g>
        <path {...LINE} d="M-126 46Q-126 34 -114 34H114Q126 34 126 46V104Q126 116 114 116H-114Q-126 116 -126 104Z" fill="#6FB6FF" />
        {st.wants.map((w, i) => <g key={i} transform={`translate(${(i - (n - 1) / 2) * step} 75)`}><rect x={-step / 2 + 4} y="-32" width={step - 8} height="64" rx="10" fill={INK} stroke={w.join() === key ? '#6CF5B0' : INK} strokeWidth="6" /><g transform={`translate(0 -9) scale(${step / 150})`}><Lump has={w} /></g><Needs p={{ recipe: w, todo: w }} y={18} k={Math.min(0.42, (step - 12) / (w.length * 46 + 10))} /></g>)}
      </g>
    );
  }
  if (kind === 'airlock') {
    const y = -62 + pull * 110;
    return (
      <g {...LINE}>
        <circle r="108" fill="#C5C9DA" /><circle r="84" fill="#1B1B3A" /><g fill="#fff" stroke="none"><circle cx="-48" cy="-36" r="4" /><circle cx="44" cy="-50" r="3" /><circle cx="54" cy="32" r="4" /><circle cx="-30" cy="58" r="3" /></g>
        <rect x="126" y="-78" width="22" height="144" rx="11" fill="#3A3A55" /><path d={`M137 0V${y}`} strokeWidth="14" /><circle className={busy ? 'uf-pull' : ''} cx="137" cy={y} r="25" fill={p ? '#E3201B' : '#8E5A58'} />
      </g>
    );
  }
  return null;
}

// Whatever lands here, and what the others think of what you sent them.
function useAlerts(id, held, note, st) {
  const seen = useRef(null);
  const list = held.map((p) => p.n).join();
  useEffect(() => {
    const fresh = held.filter((p) => seen.current && !seen.current.has(p.n));
    seen.current ??= new Set();
    for (const p of held) seen.current.add(p.n);
    if (!fresh.length) return;
    if (fresh.some((p) => p.bomb)) vibrate([120, 60, 120, 60, 120]);
    else { playPlop(0.8); vibrate(20); }
  }, [list]);
  const last = useGame((s) => s.ufo.fx.at(-1));
  const from = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === from.current) return;
    if (last.what === 'notme' && last.to === id) { seen.current = new Set(); note(`${nameIn(st, last.by)}: “Not me!”`); playNope(0.8); vibrate([40, 40, 40]); }
    if (last.what === 'swap') vibrate([80, 60, 200]);
    if (last.what === 'boom' && last.by === id) { playBoom(0.8); vibrate(500); }
    if (last.what === 'floor' && last.by === id) { note('Too many! One fell'); vibrate(120); }
  }, [last?.id]);
}

// ---------- the vent ----------
function Vent({ vent, st, id }) {
  const [view, setView] = useState({ running: false });
  const ref = useRef(null);
  ref.current ??= makeFinger({ now: serverNow, onChange: setView, send: (what, at) => send(what, { at }) });
  useFingerEvents(ref.current, (e) => !!e.target.closest?.('.uf-hold'), BEAT);
  useEffect(() => { ref.current.able(!!vent); if (vent) vibrate([200, 80, 200]); }, [!!vent]);
  if (!vent) return null;
  const others = vent.who.filter((q) => q !== id);
  const on = view.running;
  return (
    <button type="button" className={`uf-hold ${on ? 'on' : ''}`}>
      <b>{on ? (vent.since ? 'Don’t let go!' : 'Hold on…') : 'Hold!'}</b>
      <span>{vent.since ? 'Three seconds, all together' : on ? `Waiting for ${listNames(others.filter((q) => !vent.hands.includes(q)).map((q) => nameIn(st, q))) || '…'}` : `Together with ${listNames(others.map((q) => nameIn(st, q)))}`}</span>
      <i key={vent.since ?? 'none'} className={vent.since ? 'run' : ''} />
    </button>
  );
}

// ---------- it runs, or it blew ----------
function End({ st, id }) {
  const { title, sub } = endTitle(st);
  const over = st.phase === 'OVER';
  const home = st.outcome === 'home';
  const won = home || st.outcome === 'fixed';
  const mine = over ? [] : awardsOf(st).filter((a) => a.ids.includes(id));
  useEffect(() => { if (over) { (won ? playRuns : playBoom)(0.5); vibrate(won ? [80, 60, 80, 60, 240] : 700); } }, []);
  return (
    <Still title={title}>
      <Me st={st} id={id} how={won ? 'cheer' : 'float'} />
      {home && <Stars3 n={st.stars} />}
      {won && <p className="uf-left"><b>{clockText(st.left)}</b> left on the clock</p>}
      {!over && (mine.length ? mine.map((a) => <div key={a.label} className="uf-prize"><b>{a.label}</b>{a.value}</div>) : <p>{sub}</p>)}
    </Still>
  );
}

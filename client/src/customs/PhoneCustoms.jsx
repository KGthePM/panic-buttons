// Space Customs on the phone. A smuggler packs in secret, then says what's in the crate at
// the gate; this is the only screen that knows what's really in it. The inspector sees the
// crate, its weight and what was said, and decides. Buttons hide when the crate has gone.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useClock } from '../useClock.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { vibrate } from '../audio/sound.js';
import { colorOf, playerIn } from '../ui.jsx';
import { TeamBadge, endTitle, isMate } from '../teams/teams.jsx';
import { fit, nameIn, signed } from '../words.js';
import { ITEMS, classOf, itemOf } from './items.js';
import { BeepPic, ItemPic, ShapePic, SmugglerPic } from './art.jsx';
import { FATES, beltAt, coinWord, couldBe, isAre, namesOf, placeOf, shortName, tippable, winTitle } from './customs-ui.js';
import { playCoins, playScan, playSiren, playStamp, playTip, playTrombone, playWave, playWin, playYours } from './customsSounds.js';

const send = (what, payload) => { if (socket.connected) socket.emit(`player:${what}`, payload); };
const tap = (fn) => () => { vibrate(20); fn(); };
const XRAY_MS = 1_000;

export default function PhoneCustoms({ st, priv }) {
  const id = priv.playerId;
  const inspects = priv.role === 'inspector';
  let screen;
  if (st.phase === 'GAME_END') screen = <End st={st} id={id} />;
  else if (st.timer.paused) screen = <Still title="Paused" />;
  else if (st.phase === 'INTRO') screen = <Still title="Listen to Officer Beep"><BeepPic /><p>He’s on the TV. Dot sells the socks. Don’t ask her about anything else.</p>{st.hostId === id && <button type="button" className="btn" onClick={() => socket.emit('host:skip')}>Skip the intro</button>}</Still>;
  else if (!priv.role) screen = <Still title="Next round!"><p>This one has already started. Watch the TV and shout “search it!”</p></Still>;
  else if (st.phase === 'REVEAL') screen = <Result st={st} priv={priv} />;
  else if (st.phase === 'BELT') screen = inspects ? <Gate st={st} priv={priv} /> : <MyCrates st={st} priv={priv} />;
  else if (inspects) screen = <OnDuty st={st} id={id} />;
  else screen = <Pack key={priv.hand.join()} st={st} priv={priv} />; // new cards, nothing picked yet
  return (
    <div className={`phone cu ${inspects && st.phase !== 'GAME_END' ? 'duty' : ''} ${st.hostId === id ? 'host' : ''}`} style={{ '--me': colorOf(st, id) }}>
      <header className="cu-head"><TeamBadge st={st} id={id} /><b>{nameIn(st, id)}</b><span>{st.phase === 'GAME_END' ? '' : coinWord(playerIn(st, id)?.score ?? 0)}</span></header>
      {screen}
    </div>
  );
}
const Still = ({ title, children }) => <div className="cu-still"><h1>{title}</h1>{children}</div>;
const Me = ({ st, id, pose }) => <SmugglerPic color={colorOf(st, id)} seat={playerIn(st, id)?.color ?? 0} pose={pose} />;
const Robot = ({ st, id, mood }) => <BeepPic color={colorOf(st, id)} name={shortName(st, id)} mood={mood} />;

// ---------- before the belt ----------
function OnDuty({ st, id }) {
  const others = st.inspectors.filter((q) => q !== id);
  useEffect(() => { playYours(0.7); vibrate([80, 60, 80]); }, []);
  return (
    <Still title="You’re the inspector">
      <Robot st={st} id={id} />
      {others.length > 0 && <p>With {namesOf(st, others)}. You share the searches, and whoever taps first gets the coins, or pays.</p>}
      <p>{st.phase === 'PACK' ? `They’re packing. ${st.sealed.length} of ${st.smugglers.length} sealed.` : 'They’re about to pack.'} <b>Watch their faces.</b></p>
    </Still>
  );
}

function Pack({ st, priv }) {
  const { secondsLeft } = useClock(st.timer);
  const packing = st.phase === 'PACK';
  // What's picked, here first: the server hears of every change, so time running out keeps it.
  const [picks, setPicks] = useState(priv.picks);
  const full = picks.length === st.each;
  const toggle = (i) => {
    if (!packing) return;
    const next = picks.includes(i) ? picks.filter((q) => q !== i) : full ? [...picks.slice(1), i] : [...picks, i];
    setPicks(next);
    send('pack', { cards: next });
  };
  if (priv.sealed) {
    return (
      <Still title="Sealed!">
        <Me st={st} id={priv.playerId} pose="innocent" />
        <div className="cu-mine">{priv.picks.map((i) => <ItemPic key={i} id={priv.hand[i]} />)}</div>
        <p>{st.sealed.length} of {st.smugglers.length} are ready. Practice your innocent face.</p>
      </Still>
    );
  }
  return (
    <div className="cu-pack">
      <h1><span>{packing ? `Pick ${st.each} to smuggle` : `${namesOf(st, st.inspectors)} ${isAre(st.inspectors)} the inspector${st.inspectors.length > 1 ? 's' : ''}`}</span>{packing && <b className={secondsLeft <= 5 ? 'late' : ''}>{secondsLeft}</b>}</h1>
      <ul>
        {priv.hand.map((item, i) => {
          const { name, legal, coins, weight } = itemOf(item);
          const on = picks.includes(i);
          return (
            <li key={i}><button type="button" className={`${legal ? '' : 'hot'} ${on ? 'on' : ''}`} aria-pressed={on} disabled={!packing} onClick={tap(() => toggle(i))}>
              <ItemPic id={item} /><span><b>{name}</b><small>{legal ? 'Legal' : 'Contraband'}, {weight}</small></span><strong>{coins}<small>{coins === 1 ? 'coin' : 'coins'}</small></strong><i>{on ? '✓' : ''}</i>
            </button></li>
          );
        })}
      </ul>
      <footer className="cu-foot-p">
        {packing ? <button type="button" className="cu-big seal" disabled={!full} onClick={() => { playStamp(0.8); vibrate(50); send('seal', { cards: picks }); }}>{full ? `Seal ${st.each === 1 ? 'the crate' : 'the crates'}` : `${picks.length} of ${st.each} packed`}</button> : <p>Contraband pays more, if nobody looks.</p>}
      </footer>
    </div>
  );
}

// ---------- a smuggler at the belt ----------
function MyCrates({ st, priv }) {
  const { gate } = st;
  const now = useServerTime(gate ? [gate.until] : []);
  const mine = gate?.owner === priv.playerId ? priv.crates.find((c) => c.n === gate.n) : null;
  const [tipping, setTipping] = useState(false);
  useEffect(() => { if (mine && !gate.search) { setTipping(false); playYours(0.9); vibrate([120, 60, 120]); } }, [mine?.n]);
  useEffect(() => {
    if (!mine || !gate.fate || gate.fate === 'passed') return;
    (gate.fate === 'caught' ? playSiren : playCoins)(0.5);
    vibrate(gate.fate === 'caught' ? 500 : [60, 40, 60]);
  }, [mine?.n, gate?.fate]);
  if (mine && (gate.search || now < gate.until)) return <AtTheGate st={st} gate={gate} mine={mine} id={priv.playerId} />;
  const left = priv.crates.filter((c) => c.ahead !== null).length;
  if (tipping && priv.canTip && tippable(st, priv.playerId).length) return <Tip st={st} id={priv.playerId} onClose={() => setTipping(false)} />;
  return (
    <div className="cu-belt-p">
      <h1>{left ? 'Your crates' : 'All yours are past the gate'}</h1>
      <ul>{[...priv.crates].sort((a, b) => a.n - b.n).map((c) => (
        <li key={c.n} className={`${c.ahead === null ? `done ${c.fate}` : c.ahead <= 1 ? 'next' : ''}`}><ItemPic id={c.item} /><span><b>{itemOf(c.item).name}</b><small>{c.ahead === null ? FATES[c.fate] ?? 'Through' : c.ahead <= 1 ? 'Up next. Get your story straight!' : `${c.ahead - 1} before it`}</small></span></li>
      ))}</ul>
      <footer className="cu-foot-p">{priv.canTip ? <button type="button" className="cu-big tip" disabled={!tippable(st, priv.playerId).length} onClick={tap(() => setTipping(true))}>Tip off the inspector<small>Once a game. Nobody knows it was you</small></button> : <p>You’ve used your tip. Shout instead.</p>}</footer>
    </div>
  );
}

function AtTheGate({ st, gate, mine, id }) {
  const bar = useBar(st);
  if (gate.fate === 'caught') return <Still title="Busted!"><Me st={st} id={id} pose="busted" /><p>The {itemOf(mine.item).name.toLowerCase()} {['ducks', 'eggs'].includes(mine.item) ? 'go' : 'goes'} to space jail, and you pay a fine.</p></Still>;
  if (gate.fate === 'wasted') return <Still title="Ha!"><Me st={st} id={id} pose="away" /><p>Nothing to see here. They pay you for the trouble.</p></Still>;
  if (gate.search) return <Still title="They’re searching it"><Me st={st} id={id} pose="sweating" /><p>Don’t. Look. Nervous.</p></Still>;
  return (
    <div className="cu-claim">
      <div className={`cu-truth ${itemOf(mine.item).legal ? '' : 'hot'}`}><ItemPic id={mine.item} /><p><small>Really in there</small><b>{itemOf(mine.item).name}</b></p><em>{mine.kg} kg</em></div>
      <i className="cu-bar"><u ref={bar} /></i>
      {gate.claim ? <Still title="Say it out loud!"><p className="cu-said">“{itemOf(gate.claim).name}”</p><p>Look them in the visor.</p></Still> : (
        <>
          <h1>Say what’s inside</h1>
          <div className="cu-claims">{ITEMS.map((i) => <button key={i.id} type="button" className={i.id === mine.item ? 'true' : ''} onClick={tap(() => send('claim', { n: gate.n, item: i.id }))}><ItemPic id={i.id} /><span>{i.name}</span></button>)}</div>
        </>
      )}
    </div>
  );
}
// How long this crate is still at the gate.
function useBar(st) {
  const ref = useRef(null);
  const latest = useRef(st);
  latest.current = st;
  useFrame((now) => { if (ref.current) ref.current.style.transform = `scaleX(${Math.max(0, 1 - beltAt(latest.current, now) / 0.9).toFixed(3)})`; });
  return ref;
}

function Tip({ st, id, onClose }) {
  const all = tippable(st, id);
  const list = [...all.filter((q) => !isMate(st, id, q)), ...all.filter((q) => isMate(st, id, q))];
  return (
    <div className="cu-tips">
      <h1>Check whose next crate?</h1>
      <div>{list.map((q) => <button key={q} type="button" style={{ '--pc': colorOf(st, q) }} onClick={tap(() => { playTip(0.7); send('tip', { to: q }); onClose(); })}><TeamBadge st={st} id={q} />{shortName(st, q)}</button>)}</div>
      <footer className="cu-foot-p"><button type="button" className="cu-big plain" onClick={onClose}>Never mind</button></footer>
    </div>
  );
}

// ---------- the inspector ----------
function Gate({ st, priv }) {
  const { gate } = st;
  const id = priv.playerId;
  const now = useServerTime(gate ? [gate.until] : []);
  const shape = useXray(priv.xray);
  const bar = useBar(st);
  const tips = priv.tips.filter((t) => t.n >= (gate?.n ?? 0));
  const tip = tips.find((t) => t.n === gate?.n) ?? tips.at(-1);
  useEffect(() => { if (gate) vibrate(30); }, [gate?.n]);
  useEffect(() => { if (priv.tips.length) { playTip(0.8); vibrate([40, 40, 40]); } }, [priv.tips.length]);
  const by = gate?.search?.by;
  useEffect(() => {
    if (by !== id || !gate.fate) return;
    (gate.fate === 'caught' ? playCoins : playTrombone)(0.6);
    vibrate(gate.fate === 'caught' ? [60, 40, 60, 40, 200] : 400);
  }, [by, gate?.fate]);
  const open = gate && !gate.search && now < gate.until;
  const waved = !!gate?.waved.includes(id);
  const can = open && !waved;
  const others = gate?.waved.filter((q) => q !== id) ?? [];
  let body;
  if (!gate || (!gate.search && !open)) body = <div className="cu-empty"><h1>{st.toCome ? 'Next crate…' : 'That was the last one'}</h1></div>;
  else {
    const { fate } = gate;
    const item = fate && gate.item ? itemOf(gate.item) : null;
    body = (
      <div className={`cu-crate ${item ? fate : ''}`} style={{ '--pc': colorOf(st, gate.owner) }}>
        <b className="cu-owner" style={{ fontSize: `${fit(nameIn(st, gate.owner), 12, 74)}vw` }}>{nameIn(st, gate.owner)}</b>
        {item ? <><ItemPic id={gate.item} /><h1>{fate === 'caught' ? 'Got them!' : 'A waste of time'}</h1><p>{item.name}. {by === id ? (fate === 'caught' ? `+${coinWord(item.coins)} for you` : 'You pay 3 coins') : `${nameIn(st, by)} ${fate === 'caught' ? 'gets the coins' : 'pays for it'}`}</p></>
          : gate.search ? <h1>{by === id ? 'Opening it…' : `${nameIn(st, by)} is opening it…`}</h1>
            : <>
              <p className="cu-heard">{gate.claim ? <>“{itemOf(gate.claim).name}”</> : 'Hasn’t said anything yet…'}</p>
              <div className="cu-weigh"><strong>{gate.kg} kg</strong><small>That’s {classOf(gate.kg)}. It could be:</small><div>{couldBe(gate.kg).map((i) => <figure key={i.id} className={i.legal ? '' : 'hot'}><ItemPic id={i.id} /><figcaption>{i.name.replace(' in a jar', '')}</figcaption></figure>)}</div></div>
            </>}
        {shape && gate.n === priv.xray.n && !item && <div className="cu-xray"><ShapePic shape={shape} /><b>{shape}</b></div>}
      </div>
    );
  }
  return (
    <div className="cu-gate">
      <div className="cu-info"><span className="cu-dots">{st.searches ? <>{Array.from({ length: st.searches }, (_, i) => <i key={i} className="on" />)} {st.searches === 1 ? 'search' : 'searches'} left</> : 'No searches left'}</span><span>{st.toCome} to come</span></div>
      <p className={`cu-tip ${tip ? (tip.n === gate?.n ? 'now' : 'on') : ''}`}>{tip ? (tip.n === gate?.n ? 'Tip: check THIS crate!' : `Tip: check ${nameIn(st, tip.to)}’s next crate`) : others.length && open ? `${namesOf(st, others)} waved it through` : ''}</p>
      {body}
      <i className="cu-bar"><u ref={bar} style={{ visibility: open ? undefined : 'hidden' }} /></i>
      <footer className="cu-actions">
        <button type="button" className="cu-big search" disabled={!can || !st.searches} onClick={tap(() => send('search', { n: gate.n }))}>Search</button>
        <button type="button" className="cu-big xray" disabled={!can || st.xrayUsed} onClick={tap(() => send('xray', { n: gate.n }))}>X-ray<small>{st.xrayUsed ? 'Used' : 'One a round'}</small></button>
        <button type="button" className="cu-big wave" disabled={!can} onClick={tap(() => { playWave(0.6); send('wave', { n: gate.n }); })}>{waved && open ? 'Waved' : 'Wave'}<small>{waved && open ? 'On it goes' : 'Let it through'}</small></button>
      </footer>
    </div>
  );
}
// One second, and then it's up to your memory. Not again after a reload.
function useXray(xray) {
  const [on, setOn] = useState(false);
  const seen = useRef(xray?.n ?? null);
  useEffect(() => {
    if (!xray || seen.current === xray.n) return undefined;
    seen.current = xray.n;
    setOn(true);
    playScan(0.8);
    const t = setTimeout(() => setOn(false), XRAY_MS);
    return () => clearTimeout(t);
  }, [xray?.n]);
  return on ? xray?.shape : null;
}

// ---------- after the belt ----------
function Result({ st, priv }) {
  const id = priv.playerId;
  const coins = st.coins[id] ?? 0;
  if (priv.role === 'inspector') return <Still title={`${signed(coins)} ${Math.abs(coins) === 1 ? 'coin' : 'coins'}`}><Robot st={st} id={id} mood={coins > 0 ? 'caught' : coins < 0 ? 'wasted' : 'idle'} /><p>{coins > 0 ? 'Good nose, officer.' : 'Now see on the TV what you missed.'}</p></Still>;
  const smuggled = priv.crates.some((c) => c.fate === 'passed' && !itemOf(c.item).legal);
  return (
    <Still title={`${signed(coins)} ${Math.abs(coins) === 1 ? 'coin' : 'coins'}`}>
      <Me st={st} id={id} pose={smuggled ? 'away' : priv.crates.some((c) => c.fate === 'caught') ? 'busted' : 'innocent'} />
      <div className="cu-mine">{priv.crates.map((c) => <figure key={c.n} className={c.fate}><ItemPic id={c.item} /><figcaption>{FATES[c.fate]}</figcaption></figure>)}</div>
      {smuggled && <p>They never knew. Until now: it’s on the TV.</p>}
    </Still>
  );
}

function End({ st, id }) {
  const place = placeOf(st, id);
  const won = st.end?.winners.includes(id);
  const s = st.end?.stats[id];
  useEffect(() => { if (won) { playWin(0.7); vibrate([100, 60, 100, 60, 250]); } }, []);
  const cards = s && [[s.smuggled, 'smuggled in'], [s.busted, 'busted'], [s.lies, s.lies === 1 ? 'lie got through' : 'lies got through'], [s.fines, 'coins from catches']];
  return (
    <Still title={endTitle(st, id) ?? (won && st.end.winners.length === 1 ? 'You win!' : won ? 'You share it!' : winTitle(st))}>
      <Me st={st} id={id} pose={won || s?.smuggled ? 'away' : s?.busted ? 'busted' : 'innocent'} />
      {place && <p><b>{coinWord(playerIn(st, id)?.score ?? 0)}</b>, place {place}</p>}
      {cards && <div className="stat-card">{cards.map(([n, label]) => <div key={label} className="stat"><span className="stat-num">{n}</span><span className="dim">{label}</span></div>)}</div>}
    </Still>
  );
}

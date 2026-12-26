// Ugga Ugga on the TV, plain for now (Phase 2): boxes instead of art. It shows that
// something is up, never what it is, whose it is, or how many hands a boulder needs.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { useFrame, useServerTime } from '../useServerTime.js';
import { PlayerChip, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { homeSteps, journey, leftOf } from './ugga-state.js';
import { ROLES, endTitle, fxText, legOf } from './ugga-ui.js';

const FX_MS = 1_900;

export default function TvUgga({ st }) {
  if (st.phase === 'GAME_END') return <End st={st} />;
  return st.phase === 'HOME' ? <Home st={st} /> : <Run st={st} />;
}

const People = ({ st, ids }) => ids.filter((id) => playerIn(st, id)).map((id) => <PlayerChip key={id} st={st} id={id} />);

function Run({ st }) {
  const fx = useGame((s) => s.ugga.fx);
  const near = useGame((s) => s.ugga.near);
  const now = useServerTime(fx.map((e) => e.at + FX_MS));
  // A hit a moment after a grab mustn't push it off the screen.
  const texts = fx.filter((e) => now < e.at + FX_MS).map((e) => ({ e, text: fxText(st, e) })).filter((x) => x.text);
  const big = texts.findLast((x) => ['grabbed', 'boulder', 'rock', 'meat'].includes(x.e.what)) ?? texts.at(-1);
  const way = useRef(null);
  useFrame((t) => { if (way.current) way.current.style.left = `${(journey(st, t) * 100).toFixed(2)}%`; });
  const rest = st.phase === 'REST';
  const running = st.players.filter((p) => !p.pending && p.connected && !st.mouth.includes(p.id)).map((p) => p.id);
  return (
    <div className={`ug-tv ${st.legs[st.round - 1]}`}>
      <div className="ug-way">
        {st.legs.map((l) => <span key={l}>{legOf({ legs: [l], round: 1 })}</span>)}
        <i ref={way} /><b>Cave</b>
      </div>
      <div className="ug-field">
        <div className="ug-gap" data-near={Math.round(near)}>
          <div className={`ug-rex ${near > 75 ? 'close' : ''}`} style={{ left: `${near * 0.62}%` }}>
            <b>{st.eating ? 'Munching' : 'T. rex'}</b>
            {st.mouth.length > 0 && <div><small>In its mouth</small><People st={st} ids={st.mouth} /></div>}
          </div>
          <div className="ug-tribe"><b>The tribe</b><div><People st={st} ids={running} /></div></div>
        </div>
        <div className="ug-ahead">
          {rest && <Rest st={st} />}
          {!rest && st.dangers.map((d) => <Rustle key={d.n} st={st} d={d} />)}
          {st.boulder && <div className="ug-boulder"><b>Boulder!</b><span>Listen to {nameIn(st, st.boss)}</span><small>Pushing</small><div><People st={st} ids={st.boulder.hands} /></div></div>}
        </div>
      </div>
      <div className="ug-says" aria-live="polite">{big && <p key={big.e.id} className={big.text.good ? 'good' : 'bad'}><b>{big.text.title}</b>{big.text.sub && <span>{big.text.sub}</span>}</p>}</div>
    </div>
  );
}

function Rustle({ st, d }) {
  const ring = useRef(null);
  useFrame((t) => { if (ring.current && !st.timer.paused) ring.current.style.setProperty('--left', leftOf(d, t).toFixed(3)); });
  return <div className={`ug-rustle ${d.growl ? 'growl' : ''}`} ref={ring}><b>{d.growl ? 'Grr' : '!'}</b></div>;
}

function Rest({ st }) {
  return (
    <div className="ug-rest">
      <h1>{legOf(st)}</h1>
      <p>{st.round > 1 ? 'Catch your breath. New words, new jobs!' : 'Run home! Look at your words.'}</p>
      {[['shaman', st.shamans], ['torch', st.torches], ['boss', st.boss ? [st.boss] : []]].filter(([, ids]) => ids.length).map(([role, ids]) => (
        <div key={role} className="ug-role"><h2>{ROLES[role].name}</h2><div><People st={st} ids={ids} /></div></div>
      ))}
    </div>
  );
}

// One by one into the cave.
function Home({ st }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const timers = homeSteps(st.home.length).map((ms, i) => setTimeout(() => setN(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  if (st.outcome === 'extinct') return <div className="ug-tv end"><h1>Extinct!</h1><p>Its mouth was full, and it caught up.</p></div>;
  const all = st.home.length + st.missing.length;
  return <div className="ug-tv end"><p>Home</p><h1 className="ug-tally">{n} of {all}</h1><div className="ug-people"><People st={st} ids={st.home.slice(0, n)} /></div></div>;
}

function End({ st }) {
  const { title, sub } = endTitle(st);
  return (
    <div className="ug-tv end">
      <h1>{title}</h1>
      {st.outcome === 'home' && <p className="ug-stars">{st.stars} of 3 stars</p>}
      <p>{sub}</p>
      {st.home.length > 0 && <div className="ug-people"><People st={st} ids={st.home} /></div>}
      {st.outcome === 'home' && st.missing.length > 0 && <><p>Still in its mouth</p><div className="ug-people"><People st={st} ids={st.missing} /></div></>}
    </div>
  );
}

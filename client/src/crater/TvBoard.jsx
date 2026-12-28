// Crater Crashers on the TV, around the race: who's waiting in the lobby, how a track went,
// and the podium.
import { useEffect } from 'react';
import { colorOf, playerIn } from '../ui.jsx';
import { TeamBadge, endTitle, lookOf } from '../teams/teams.jsx';
import { cutName, fit, nameIn } from '../words.js';
import { Buggy, BuggyPic, INK, LINE } from './art.jsx';
import { Backdrop } from './scenery.jsx';
import { VIEW } from './motion.js';
import { Talk } from './Hosts.jsx';
import { awardsOf, clock, placeOf, standings, trackOf, winTitle } from './crater-ui.js';
import { playFlag, playWin } from './craterSounds.js';

const wheels = (st, id) => ({ buggy: st.buggies[id], color: colorOf(st, id), seat: playerIn(st, id)?.color ?? 0, team: lookOf(st, id) });
const Scene = ({ track }) => <svg className="cr-back" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true"><Backdrop track={track} /></svg>;

// ---------- after a track ----------
export function Results({ st }) {
  const track = trackOf(st);
  const list = (st.results ?? []).filter((r) => playerIn(st, r.id));
  const last = st.round === st.tracks;
  const first = list.filter((r) => r.place === 1).map((r) => r.id);
  useEffect(() => { playFlag(0.9); }, []);
  const title = first.length === 1 ? `${nameIn(st, first[0])} wins ${track.name}!` : `${track.name} is done!`;
  const total = standings(st);
  const many = list.length > 7 ? 'many' : '';
  return (
    <div className="cr-tv cr-board" data-phase="RESULTS" data-track={track.id}>
      <Scene track={track.id} />
      <h1 style={{ fontSize: fit(title, 110, 1_780), color: first.length === 1 ? colorOf(st, first[0]) : undefined }}>{title}</h1>
      <div className="cr-cols">
        <ol className={many}>{list.map((r, i) => (
          <li key={r.id} style={{ '--pc': colorOf(st, r.id), animationDelay: `${(list.length - 1 - i) * 90}ms` }}>
            <i>{r.place}</i><BuggyPic {...wheels(st, r.id)} look={r.place === 1 ? 'turbo' : 'go'} /><TeamBadge st={st} id={r.id} /><span>{nameIn(st, r.id)}</span><small>{clock(r.time)}</small><b>{r.points ? `+${r.points}` : '0'}</b>
          </li>
        ))}</ol>
        {/* After the last one the total would give the podium away. */}
        {last ? <section className="cr-drums"><h2>That was the last track.</h2><p>And the Grand Prix goes to…</p></section> : (
          <section className={many}><h2>After {st.round} of {st.tracks}</h2><ol>{total.map((r) => <li key={r.id} style={{ '--pc': colorOf(st, r.id) }}><i>{r.place}</i><span>{nameIn(st, r.id)}</span><b>{r.score}</b></li>)}</ol></section>
        )}
      </div>
      <Talk phase="RESULTS" />
    </div>
  );
}

// ---------- the end ----------
// Second on the left, first in the middle, third on the right.
const STEPS = [{ x: 480, h: 300 }, { x: 190, h: 205 }, { x: 770, h: 130 }];
function Podium({ st, ids }) {
  return (
    <svg className="cr-podium" viewBox="0 0 960 700" aria-hidden="true">
      {ids.map((id, i) => {
        const { x, h } = STEPS[i];
        const place = placeOf(st, id);
        const name = cutName(nameIn(st, id), 12);
        return (
          <g key={id} transform={`translate(${x} ${700 - h})`}>
            <path d={`M-140 0H140V${h + 10}H-140Z`} fill={place === 1 ? '#FFC61A' : place === 2 ? '#C9D3D6' : '#E39A5C'} {...LINE} strokeWidth="8" />
            <text y={h > 200 ? 122 : 88} textAnchor="middle" fontSize={h > 200 ? 110 : 80} fill={INK}>{place}</text>
            <text y="-250" className="cr-name" textAnchor="middle" fontSize={fit(name, 54, 290)} fill={colorOf(st, id)}>{name}</text>
            <g transform="translate(0 -34) scale(1.75)"><g className={place === 1 ? 'cr-hop' : ''}><Buggy {...wheels(st, id)} /></g></g>
          </g>
        );
      })}
    </svg>
  );
}
export function End({ st }) {
  useEffect(() => { playWin(0.9); }, []);
  const order = (st.end?.order ?? []).flat().filter((id) => playerIn(st, id));
  const winners = (st.end?.winners ?? []).filter((id) => playerIn(st, id));
  const title = endTitle(st) ?? winTitle(st);
  const rest = order.slice(3);
  return (
    <div className="cr-tv cr-end" data-phase="GAME_END">
      <Scene track="flats" />
      <h1 style={{ fontSize: fit(title, 130, 1_760), color: winners.length === 1 && !endTitle(st) ? colorOf(st, winners[0]) : undefined }}>{title}</h1>
      <Podium st={st} ids={order.slice(0, 3)} />
      <div className="cr-side">
        <ol className={rest.length > 4 ? 'many' : ''}>{order.map((id) => <li key={id} style={{ '--pc': colorOf(st, id) }}><i>{placeOf(st, id)}</i><TeamBadge st={st} id={id} /><span>{nameIn(st, id)}</span><b>{playerIn(st, id).score}</b></li>)}</ol>
        <ul>{awardsOf(st).map((a) => <li key={a.award}><small>{a.label}</small><b style={{ color: a.ids.length === 1 ? colorOf(st, a.ids[0]) : undefined, fontSize: fit(a.who, 40, 380) }}>{a.who}</b><span>{a.value}</span></li>)}</ul>
      </div>
      {!st.teams?.scores && <Talk phase="GAME_END" />} {/* with teams the coaches talk, and they have their own caption */}
    </div>
  );
}

// ---------- the lobby ----------
// The grid fills up, and you see it when somebody takes another buggy.
export function GridLobby({ st }) {
  const n = st.players.length;
  const row = n > 5 ? Math.ceil(n / 2) : Math.max(3, n);
  const k = n > 5 ? 0.62 : Math.min(0.9, 3 / row);
  return (
    <svg className="cr-lobby" viewBox="0 0 470 210" aria-hidden="true">
      <defs><clipPath id="cr-lobby-clip"><rect width="470" height="210" rx="26" /></clipPath></defs>
      <g clipPath="url(#cr-lobby-clip)">
        <g transform="translate(-120 -62) scale(.44)"><Backdrop track="flats" /></g>
        {st.players.map((p, i) => <g key={p.id} transform={`translate(${((i % row) + 0.5) * (470 / row)} ${n > 5 ? (i < row ? 114 : 192) : 176}) scale(${k})`}><g key={st.buggies[p.id]} className="cr-joins"><Buggy {...wheels(st, p.id)} look={p.ready ? 'turbo' : 'go'} /></g></g>)}
      </g>
    </svg>
  );
}

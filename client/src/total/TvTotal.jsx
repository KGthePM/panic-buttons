// Total Panic on the TV: setting it up, the standings between games, and the winner.
// The buttons are for whoever is at the mouse; the host's phone has them too.
import { useEffect, useRef, useState } from 'react';
import { PlayerChip, PLAYER_COLORS, RedButton, playerIn } from '../ui.jsx';
import { fit } from '../words.js';
import { BackToGames } from '../play/HostRemote.jsx';
import { playFanfare, playLamp, playSmash, playTick } from '../audio/uiSounds.js';
import HostCaption from '../tv/HostCaption.jsx';
import { useTalking } from '../audio/useTalking.js';
import { HeadPic, PersonPic, TankPic } from './figures.jsx';
import { TUCK_MS, useChampionHost, useSetupHost, useStandingsHost } from './useShowHost.js';
import { Badge, lookOf, looksOf, num, teamOf } from '../teams/teams.jsx';
import { STANDINGS_STEPS, Setup, champions, finale, gameNamed, isDown, lastWord, next, nth, points, send, useSteps } from './total-ui.jsx';

const color = (r) => PLAYER_COLORS[r.color % PLAYER_COLORS.length];

export function TvSetup({ st, join, radio }) {
  const { setup } = st.tour;
  useSetupHost(st);
  const host = playerIn(st, st.hostId);
  return (
    <div className="lobby tp-lobby">
      <HostCaption className="at-show" />
      <div className="lobby-left">{join}{radio}</div>
      <BackToGames className="tv-back">Games</BackToGames>
      <section className="tp-main">
        <h1 className="tp-logo">Total Panic</h1>
        <p className="tp-line">Every game earns you points. The last one counts double. Which {st.teams ? 'team' : 'of you'} is <b>Panic Proof</b>?</p>
        <Setup st={st} />
        <ol className="tp-worth">{setup.points.map((n, i) => <li key={i}><small>{nth(i + 1)}</small>{n}</li>)}<li><small>The rest</small>{setup.least}</li>{setup.bonus > 0 && <li className="bonus"><small>Team win</small>+{setup.bonus}</li>}</ol>
      </section>
      <section className="tp-go">
        <RedButton onPress={send('host:totalStart')} down={!!setup.blocked} label="Start Total Panic">Start</RedButton>
        <p>{setup.blocked ?? (host ? `${host.name}, it’s your call.` : 'First phone in runs the show.')}</p>
        <button className="btn tp-mouse" onClick={send('host:teams')}>{st.teams ? 'Change the teams' : 'Play in teams'}</button>
      </section>
      <div className="crew tp-crew">{[...st.players].sort((a, b) => (teamOf(st, a.id) ?? 0) - (teamOf(st, b.id) ?? 0)).map((p) => <span key={p.id} className="tp-who"><HeadPic seat={p.color} /><PlayerChip st={st} id={p.id} /></span>)}</div>
    </div>
  );
}

export function TvStandings({ st }) {
  const { tour: total } = st;
  const step = useSteps(STANDINGS_STEPS);
  useStandingsHost(st);
  useEffect(() => { if (step === 1) playTick(0.8); if (step === 2) playLamp(0.9); }, [step]);
  const up = gameNamed(st.mode);
  const word = lastWord(st);
  const teams = st.teams && total.teams;
  const most = Math.max(1, ...total.table.map((r) => r.points));
  const row = Math.min(124, Math.floor(800 / total.table.length));
  return (
    <div className="tp-stand">
      <HostCaption className="at-board" />
      <section className="tp-board">
        <h1>After {total.at === 1 ? 'one game' : `${total.at} games`}</h1>
        {teams ? <TeamBoard st={st} step={step} /> : <ul style={{ '--row': `${row}px` }}>
          {total.table.map((r, i) => (
            <li key={r.id} style={{ '--pc': color(r), transform: `translateY(${(step > 1 ? i : r.was) * row}px)` }}>
              <em>{step > 1 ? r.rank : ''}</em>
              <div className="tp-bar" style={{ '--w': (step ? r.points : r.before) / most }}><b>{r.name}</b></div>
              <PersonPic seat={r.color} pose={step === 1 && r.gained ? 'run' : step > 1 && r.rank === 1 ? 'cheer' : 'stand'} />
              <strong>{step ? r.points : r.before}</strong>
              <span className={step && r.gained ? 'on' : ''}>+{r.gained}</span>
            </li>
          ))}
        </ul>}
      </section>
      <section className="tp-next">
        {word && <p className="tp-word">{word}</p>}
        <div className={`tp-card ${total.last ? 'last' : ''}`}>
          <h2>{total.last ? 'The final game' : `Up next, game ${total.at + 1} of ${total.count}`}</h2>
          {up.icon}
          <h3>{up.name}</h3>
          <p>{total.last ? 'Everything counts double.' : up.tag}</p>
        </div>
        <button className="btn go tp-mouse" onClick={next(st)}>Go to {up.name}</button>
      </section>
    </div>
  );
}

// With teams: a bar for each team, and what everybody brought in.
function TeamBoard({ st, step }) {
  const { teams, table } = st.tour;
  const most = Math.max(1, ...teams.map((t) => t.points));
  return looksOf(st).map((look, team) => {
    const t = teams[team];
    const rows = table.filter((r) => r.team === team);
    return (
      <section key={look.name} className="tm-stand" style={{ '--tc': look.color, '--one': `${Math.min(150, Math.floor(1180 / Math.max(1, rows.length)) - 14)}px` }}>
        <h2><Badge look={look} />{look.name}{step > 1 && t.rank === 1 && teams[1 - team].rank > 1 && <small>ahead</small>}</h2>
        <div className="tm-line"><div style={{ '--w': (step ? t.points : t.before) / most }} /><strong>{num(step ? t.points : t.before)}</strong></div>
        <ul>
          {rows.map((r) => (
            <li key={r.id} style={{ '--pc': color(r) }}>
              <PersonPic seat={r.color} look={look} pose={step === 1 && r.gained ? 'run' : step > 1 && t.rank === 1 ? 'cheer' : 'stand'} />
              <b>{r.name}</b>
              <small>{step ? r.points : r.before}{step > 0 && r.gained > 0 && <i>+{r.gained}</i>}</small>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

const CONFETTI = [...Array(60).keys()].map((i) => ({ left: `${(i * 61.8) % 100}%`, background: PLAYER_COLORS[i % 8], animationDelay: `${((i * 37) % 24) / 10}s`, '--spin': `${(i % 2 ? 1 : -1) * (360 + i * 20)}deg` }));

// Tank comes in from the right, past everybody who fainted, and stays by the last one.
// { from, to, floor, tuck: when he gets to each of them, in ms }
function useWalk(row, tank) {
  const [walk, setWalk] = useState(null);
  useEffect(() => {
    if (!tank) { setWalk(null); return; }
    if (tank !== 'in' || !row.current) return;
    const ul = row.current;
    const from = ul.offsetParent.offsetWidth + 170;
    const at = [...ul.children].map((li) => (li.classList.contains('down') ? ul.offsetLeft + li.offsetLeft + li.offsetWidth / 2 : null));
    const to = Math.min(...at.filter((x) => x !== null)) + ul.lastElementChild.offsetWidth / 2;
    setWalk({ from, to, floor: ul.offsetTop + ul.offsetHeight - 140, tuck: at.map((x) => (x === null ? 0 : Math.round(Math.min(1, (from - x) / (from - to)) * TUCK_MS))) });
  }, [tank]);
  return walk;
}
function Tank({ walk, leaving }) {
  const talking = useTalking('Tank');
  const [there, setThere] = useState(false);
  useEffect(() => { const t = setTimeout(() => setThere(true), TUCK_MS); return () => clearTimeout(t); }, []);
  return (
    <div className={`tp-tank ${leaving ? 'leaving' : ''} ${there && !leaving ? 'there' : ''}`} style={{ '--from': `${walk.from}px`, '--to': `${walk.to}px`, '--walk': `${TUCK_MS}ms`, top: walk.floor }}>
      <TankPic talking={talking} />
    </div>
  );
}

// The big moment: everybody in a row, and they faint one by one.
export function TvChampion({ st }) {
  const { table, teams } = st.tour;
  const times = finale(table, st.radio.djs);
  const step = useSteps(times);
  const over = step >= times.length;
  const tank = useChampionHost(st, over);
  const row = useRef(null);
  const walk = useWalk(row, tank);
  useEffect(() => { if (!step) return; if (over) playFanfare(0.9); else playSmash(0.9); }, [step]);
  const { names, many } = champions(st);
  const wide = table.length ? Math.min(230, Math.floor((teams ? 1600 : 1700) / table.length)) : 230;
  // Winners step forward, as far as there's room: a whole team can win.
  const won = table.filter((_, i) => !isDown(table, i, times.length)).length;
  const room = Math.max(0, Math.min(24, Math.floor((1776 - wide * table.length) / 2 / Math.max(1, won))));
  return (
    <div className={`tp-champ ${over ? 'over' : ''}`}>
      {over && <div className="tp-confetti" aria-hidden="true">{CONFETTI.map((c, i) => <i key={i} style={c} />)}</div>}
      <HostCaption className="at-end" />
      <header>
        {over && <p style={{ fontSize: fit(names, teams ? 140 : 210, 1700) }}>{names}</p>}
        <h1>{over ? `${many ? 'are' : 'is'} Panic Proof!` : teams ? 'Which team is Panic Proof?' : 'Who is Panic Proof?'}</h1>
        {over && teams && st.teams && <h2 className="tm-final">{looksOf(st).map((look, i) => <span key={look.name}><Badge look={look} />{num(teams[i].points)}</span>)}</h2>}
      </header>
      <ul ref={row} style={{ '--wide': `${wide}px`, '--room': `${room}px`, '--big': Math.min(1.35, 1.12 + (2 * room) / wide) }}>
        {table.map((r, i) => {
          const down = isDown(table, i, step);
          return (
            <li key={r.id} className={down ? 'down' : over ? 'won' : ''} style={{ '--pc': color(r), '--tuck': `${walk?.tuck[i] ?? 0}ms` }}>
              <PersonPic seat={r.color} pose={down ? 'down' : over ? 'cheer' : 'panic'} look={lookOf(st, r.id)} tucked={down && !!walk} />
              <em>{!teams && (down || over) ? r.rank : ''}</em>
              <b style={{ fontSize: Math.max(22, fit(r.name, 38, wide - 14)) }}>{r.name}</b>
              <small>{down || over ? points(r.points) : '\u00a0'}</small>
            </li>
          );
        })}
      </ul>
      {walk && <Tank walk={walk} leaving={tank === 'out'} />}
      <div className="tp-again tp-mouse"><button className="btn go" onClick={send('host:total')}>Play Total Panic again</button><BackToGames /></div>
    </div>
  );
}

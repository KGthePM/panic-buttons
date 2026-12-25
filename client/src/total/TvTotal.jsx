// Total Panic on the TV: setting it up, the standings between games, and the winner.
// The buttons are for whoever is at the mouse; the host's phone has them too.
import { useEffect } from 'react';
import { PlayerChip, PLAYER_COLORS, RedButton, playerIn } from '../ui.jsx';
import { fit } from '../words.js';
import { BackToGames } from '../play/HostRemote.jsx';
import { playFanfare, playLamp, playSmash, playTick } from '../audio/uiSounds.js';
import { HeadPic, PersonPic } from './figures.jsx';
import { STANDINGS_STEPS, Setup, finale, gameNamed, isDown, lastWord, next, nth, points, send, useSteps, winnerNames, winners } from './total-ui.jsx';

const color = (r) => PLAYER_COLORS[r.color % PLAYER_COLORS.length];

export function TvSetup({ st, join, radio }) {
  const { setup } = st.tour;
  const host = playerIn(st, st.hostId);
  return (
    <div className="lobby tp-lobby">
      <div className="lobby-left">{join}{radio}</div>
      <BackToGames className="tv-back">Games</BackToGames>
      <section className="tp-main">
        <h1 className="tp-logo">Total Panic</h1>
        <p className="tp-line">Every game earns you points. The last one counts double. Which of you is <b>Panic Proof</b>?</p>
        <Setup st={st} />
        <ol className="tp-worth">{setup.points.map((n, i) => <li key={i}><small>{nth(i + 1)}</small>{n}</li>)}<li><small>The rest</small>{setup.least}</li></ol>
      </section>
      <section className="tp-go">
        <RedButton onPress={send('host:totalStart')} down={!!setup.blocked} label="Start Total Panic">Start</RedButton>
        <p>{setup.blocked ?? (host ? `${host.name}, it’s your call.` : 'First phone in runs the show.')}</p>
      </section>
      <div className="crew tp-crew">{st.players.map((p) => <span key={p.id} className="tp-who"><HeadPic seat={p.color} /><PlayerChip st={st} id={p.id} /></span>)}</div>
    </div>
  );
}

export function TvStandings({ st }) {
  const { tour: total } = st;
  const step = useSteps(STANDINGS_STEPS);
  useEffect(() => { if (step === 1) playTick(0.8); if (step === 2) playLamp(0.9); }, [step]);
  const up = gameNamed(st.mode);
  const word = lastWord(total);
  const most = Math.max(1, ...total.table.map((r) => r.points));
  const row = Math.min(124, Math.floor(800 / total.table.length));
  return (
    <div className="tp-stand">
      <section className="tp-board">
        <h1>After {total.at === 1 ? 'one game' : `${total.at} games`}</h1>
        <ul style={{ '--row': `${row}px` }}>
          {total.table.map((r, i) => (
            <li key={r.id} style={{ '--pc': color(r), transform: `translateY(${(step > 1 ? i : r.was) * row}px)` }}>
              <em>{step > 1 ? r.rank : ''}</em>
              <div className="tp-bar" style={{ '--w': (step ? r.points : r.before) / most }}><b>{r.name}</b></div>
              <PersonPic seat={r.color} pose={step === 1 && r.gained ? 'run' : step > 1 && r.rank === 1 ? 'cheer' : 'stand'} />
              <strong>{step ? r.points : r.before}</strong>
              <span className={step && r.gained ? 'on' : ''}>+{r.gained}</span>
            </li>
          ))}
        </ul>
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

const CONFETTI = [...Array(60).keys()].map((i) => ({ left: `${(i * 61.8) % 100}%`, background: PLAYER_COLORS[i % 8], animationDelay: `${((i * 37) % 24) / 10}s`, '--spin': `${(i % 2 ? 1 : -1) * (360 + i * 20)}deg` }));

// The big moment: everybody in a row, and they faint one by one.
export function TvChampion({ st }) {
  const { table } = st.tour;
  const times = finale(table);
  const step = useSteps(times);
  const over = step >= times.length;
  useEffect(() => { if (!step) return; if (over) playFanfare(0.9); else playSmash(0.9); }, [step]);
  const names = winnerNames(table);
  const many = winners(table).length > 1;
  const wide = table.length ? Math.min(230, Math.floor(1700 / table.length)) : 230;
  return (
    <div className={`tp-champ ${over ? 'over' : ''}`}>
      {over && <div className="tp-confetti" aria-hidden="true">{CONFETTI.map((c, i) => <i key={i} style={c} />)}</div>}
      <header>
        {over && <p style={{ fontSize: fit(names, 250, 1700) }}>{names}</p>}
        <h1>{over ? `${many ? 'are' : 'is'} Panic Proof!` : 'Who is Panic Proof?'}</h1>
      </header>
      <ul style={{ '--wide': `${wide}px` }}>
        {table.map((r, i) => {
          const down = isDown(table, i, step);
          return (
            <li key={r.id} className={down ? 'down' : over ? 'won' : ''} style={{ '--pc': color(r) }}>
              <PersonPic seat={r.color} pose={down ? 'down' : over ? 'cheer' : 'panic'} />
              <em>{down || over ? r.rank : ''}</em>
              <b style={{ fontSize: Math.max(22, fit(r.name, 38, wide - 14)) }}>{r.name}</b>
              <small>{down || over ? points(r.points) : '\u00a0'}</small>
            </li>
          );
        })}
      </ul>
      <div className="tp-again tp-mouse"><button className="btn go" onClick={send('host:total')}>Play Total Panic again</button><BackToGames /></div>
    </div>
  );
}

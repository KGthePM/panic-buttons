// Total Panic on the phones. The host's phone has the buttons that move it along.
import { useEffect } from 'react';
import { vibrate } from '../audio/sound.js';
import { playFanfare, playSmash } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { BackToGames, Bots } from '../play/HostRemote.jsx';
import { PersonPic } from './figures.jsx';
import { Badge, lookOf, num } from '../teams/teams.jsx';
import { STANDINGS_STEPS, Setup, champions, finale, gameNamed, isDown, lastWord, next, nth, points, send, useSteps } from './total-ui.jsx';

export function PhoneSetup({ st, me, isHost }) {
  const { setup } = st.tour;
  const host = playerIn(st, st.hostId);
  if (!isHost) {
    return (
      <div className="p-mid">
        <h1 className="p-title">Total Panic</h1>
        <PersonPic seat={playerIn(st, me.playerId)?.color} pose="panic" look={lookOf(st, me.playerId)} className="tp-me" />
        <p>This is you{lookOf(st, me.playerId) && `, on ${lookOf(st, me.playerId).name}`}. Several games, one {st.teams ? 'winning team' : 'winner'}. Every game earns you points, and the last one counts double.</p>
        <p><b>{host?.connected ? `${host.name} is setting it up.` : 'Waiting for the host.'}</b></p>
      </div>
    );
  }
  return (
    <div className="tp-host p-tools">
      <h1 className="p-title">Total Panic</h1>
      <Setup st={st} />
      <Bots st={st} />
      <button className="btn" onClick={send('host:teams')}>{st.teams ? 'Change the teams' : 'Play in teams'}</button>
      <button className="btn go tp-start" disabled={!!setup.blocked} onClick={send('host:totalStart')}>{setup.blocked ?? 'Start Total Panic'}</button>
    </div>
  );
}

export function PhoneStandings({ st, me, isHost }) {
  const { tour: total } = st;
  const step = useSteps(STANDINGS_STEPS);
  const mine = total.table.find((r) => r.id === me.playerId);
  const up = gameNamed(st.mode);
  const team = mine && total.teams?.[mine.team];
  return (
    <div className="p-mid tp-mine">
      {!mine || step < 2 ? <h1 className="p-title">Look at the TV</h1> : (
        <>
          <PersonPic seat={mine.color} pose={mine.proof ? 'cheer' : 'stand'} look={lookOf(st, me.playerId)} className="tp-me small" />
          {team ? (
            <>
              <h1 className="p-title">Your team {total.teams[0].rank === total.teams[1].rank ? 'is level' : team.rank === 1 ? 'is ahead!' : 'is behind'}</h1>
              <p className="tm-mine" style={{ '--tc': lookOf(st, me.playerId)?.color }}><Badge look={lookOf(st, me.playerId)} /><span><b>{num(team.points)}</b> against {num(total.teams[1 - mine.team].points)}</span></p>
            </>
          ) : <strong style={{ '--pc': colorOf(st, me.playerId) }}>{nth(mine.rank)}</strong>}
          <p>{team && 'You: '}<b>{points(mine.points)}</b>{mine.gained > 0 && `, ${mine.gained} from that game`}</p>
          {lastWord(st) && <p>{lastWord(st)}</p>}
        </>
      )}
      <p>{total.last ? 'Final game, double points: ' : 'Up next: '}<b>{up.name}</b></p>
      {isHost && <button className="btn go" onClick={next(st)}>Go to {up.name}</button>}
    </div>
  );
}

// You, on your own phone. You faint together with the you on the TV.
export function PhoneChampion({ st, me, isHost }) {
  const { table } = st.tour;
  const times = finale(table, st.radio.djs);
  const step = useSteps(times);
  const over = step >= times.length;
  const i = table.findIndex((r) => r.id === me.playerId);
  const mine = table[i];
  const down = !!mine && isDown(table, i, step);
  const won = !!mine && over && mine.proof;
  useEffect(() => { if (down) { playSmash(); vibrate(200); } }, [down]);
  useEffect(() => { if (won) { playFanfare(); vibrate([80, 60, 80, 60, 400]); } }, [won]);
  const { names, many } = champions(st);
  const team = st.tour.teams?.[mine?.team];
  let title = 'Still standing…';
  if (won) title = team ? 'Your team is Panic Proof!' : 'You’re Panic Proof!';
  else if (down) title = team ? 'You fainted!' : `You finished ${nth(mine.rank)}`;
  else if (!mine) title = 'Total Panic is over';
  return (
    <>
      <div className="p-mid">
        <h1 className="p-title" aria-live="polite">{title}</h1>
        {mine && <PersonPic seat={mine.color} pose={down ? 'down' : won ? 'cheer' : 'panic'} look={lookOf(st, me.playerId)} className="tp-me" />}
        <p>{over && !won ? `${names} ${many ? 'are' : 'is'} Panic Proof.` : down || won ? points(mine.points) : '\u00a0'}</p>
      </div>
      {isHost && over && <div className="bar"><button className="btn go" onClick={send('host:total')}>Play again</button><BackToGames /></div>}
    </>
  );
}

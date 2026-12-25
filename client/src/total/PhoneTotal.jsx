// Total Panic on the phones. The host's phone has the buttons that move it along.
import { useEffect } from 'react';
import { vibrate } from '../audio/sound.js';
import { playFanfare, playSmash } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { BackToGames, Bots } from '../play/HostRemote.jsx';
import { PersonPic } from './figures.jsx';
import { STANDINGS_STEPS, Setup, finale, gameNamed, isDown, lastWord, next, nth, points, send, useSteps, winnerNames, winners } from './total-ui.jsx';

export function PhoneSetup({ st, me, isHost }) {
  const { setup } = st.tour;
  const host = playerIn(st, st.hostId);
  if (!isHost) {
    return (
      <div className="p-mid">
        <h1 className="p-title">Total Panic</h1>
        <PersonPic seat={playerIn(st, me.playerId)?.color} pose="panic" className="tp-me" />
        <p>This is you. Several games, one winner. Every game earns you points, and the last one counts double.</p>
        <p><b>{host?.connected ? `${host.name} is setting it up.` : 'Waiting for the host.'}</b></p>
      </div>
    );
  }
  return (
    <div className="tp-host p-tools">
      <h1 className="p-title">Total Panic</h1>
      <Setup st={st} />
      <Bots st={st} />
      <button className="btn go tp-start" disabled={!!setup.blocked} onClick={send('host:totalStart')}>{setup.blocked ?? 'Start Total Panic'}</button>
    </div>
  );
}

export function PhoneStandings({ st, me, isHost }) {
  const { tour: total } = st;
  const step = useSteps(STANDINGS_STEPS);
  const mine = total.table.find((r) => r.id === me.playerId);
  const up = gameNamed(st.mode);
  return (
    <div className="p-mid tp-mine">
      {!mine || step < 2 ? <h1 className="p-title">Look at the TV</h1> : (
        <>
          <PersonPic seat={mine.color} pose={mine.rank === 1 ? 'cheer' : 'stand'} className="tp-me small" />
          <strong style={{ '--pc': colorOf(st, me.playerId) }}>{nth(mine.rank)}</strong>
          <p><b>{points(mine.points)}</b>{mine.gained > 0 && `, ${mine.gained} from that game`}</p>
          {lastWord(total) && <p>{lastWord(total)}</p>}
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
  const times = finale(table);
  const step = useSteps(times);
  const over = step >= times.length;
  const i = table.findIndex((r) => r.id === me.playerId);
  const mine = table[i];
  const down = !!mine && isDown(table, i, step);
  const won = !!mine && over && mine.rank === 1;
  useEffect(() => { if (down) { playSmash(); vibrate(200); } }, [down]);
  useEffect(() => { if (won) { playFanfare(); vibrate([80, 60, 80, 60, 400]); } }, [won]);
  const names = winnerNames(table);
  let title = 'Still standing…';
  if (won) title = 'You’re Panic Proof!';
  else if (down) title = `You finished ${nth(mine.rank)}`;
  else if (!mine) title = 'Total Panic is over';
  return (
    <>
      <div className="p-mid">
        <h1 className="p-title" aria-live="polite">{title}</h1>
        {mine && <PersonPic seat={mine.color} pose={down ? 'down' : won ? 'cheer' : 'panic'} className="tp-me" />}
        <p>{over && !won ? `${names} ${winners(table).length > 1 ? 'are' : 'is'} Panic Proof.` : down || won ? points(mine.points) : '\u00a0'}</p>
      </div>
      {isHost && over && <div className="bar"><button className="btn go" onClick={send('host:total')}>Play again</button><BackToGames /></div>}
    </>
  );
}

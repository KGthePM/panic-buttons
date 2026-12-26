// Team Panic on the phones: making the teams, and which one you're on.
import { useEffect } from 'react';
import { socket } from '../socket.js';
import { vibrate } from '../audio/sound.js';
import { playLamp } from '../audio/uiSounds.js';
import { colorOf, playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { Bots } from '../play/HostRemote.jsx';
import { HeadPic, PersonPic } from '../total/figures.jsx';
import { TeamLists } from './crowd.jsx';
import { TeamSettings, pickLine } from './team-setup.jsx';
import { Badge, lookOf, matesLine } from './teams.jsx';

const send = (type, payload) => () => socket.emit(type, payload);
const move = (playerId) => socket.emit('host:teamsMove', { playerId });

export function PhoneTeams({ st, me, isHost }) {
  const { teams } = st;
  const id = me.playerId;
  const myTurn = teams.turn !== null && teams.captains[teams.turn] === id;
  const look = lookOf(st, id);
  useEffect(() => { if (myTurn) { playLamp(); vibrate([80, 60, 80]); } }, [myTurn]);
  if (!isHost) {
    return (
      <div className="p-mid tm-you">
        <h1 className="p-title">{look ? look.name : 'Team Panic'}</h1>
        <PersonPic seat={playerIn(st, id)?.color} pose={look ? 'cheer' : 'panic'} look={look} className="tp-me small" />
        {myTurn ? <Waiting st={st} title="Your turn: who do you want?" event="player:teamPick" /> : (
          <>
            <p>{!look ? 'Two teams. Will somebody pick you?' : teams.captains.includes(id) && teams.turn !== null ? 'You’re a captain.' : `You’re ${matesLine(st, id)}.`}</p>
            <p><b>{pickLine(st) ?? (playerIn(st, st.hostId)?.connected ? `${nameIn(st, st.hostId)} is making the teams.` : 'Waiting for the host.')}</b></p>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="tm-host p-tools">
      <h1 className="p-title">Team Panic</h1>
      <TeamSettings st={st} />
      {teams.turn !== null && (myTurn ? <Waiting st={st} title="Your turn: who do you want?" event="player:teamPick" /> : <Waiting st={st} title={pickLine(st)} event="host:teamsMove" />)}
      <TeamLists st={st} me={id} onPick={move} />
      <Bots st={st} />
      {teams.blocked && teams.turn === null && <p className="tm-why">{teams.blocked}</p>}
      <div className="row">
        {st.tour ? <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone')}>Back to Total Panic</button> : (
          <>
            <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone')}>Pick a game</button>
            <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone', { total: true })}>Total Panic</button>
          </>
        )}
        <button className="btn" onClick={send('host:teamsDone', { on: false })}>No teams</button>
      </div>
    </div>
  );
}

// Everybody who has no team yet. The host may tap for a captain whose phone is gone.
function Waiting({ st, title, event }) {
  const waiting = st.players.filter((p) => !(p.id in st.teams.of));
  if (!title) return null;
  return (
    <div className="tm-pick">
      <h2>{title}</h2>
      <div>{waiting.map((p) => <button key={p.id} type="button" style={{ '--pc': colorOf(st, p.id) }} onClick={() => socket.emit(event, { playerId: p.id })}><HeadPic seat={p.color} /><b>{p.name}</b></button>)}</div>
    </div>
  );
}

// In the lobby, under the name of the game.
export function MyTeam({ st, id }) {
  if (st.teams?.off) return <p className="tm-mine off">Truce! Everybody is in this one together.</p>;
  const look = lookOf(st, id);
  return look && <p className="tm-mine" style={{ '--tc': look.color }}><Badge look={look} /><span><b>{look.name}</b> {matesLine(st, id)}</span></p>;
}

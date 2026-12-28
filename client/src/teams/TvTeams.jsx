// Team Panic on the TV: making the teams, the bottom of the lobby, and which team won
// a game. The buttons are for whoever is at the mouse; the host's phone has them too.
import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import { playerIn } from '../ui.jsx';
import { BackToGames, Bots } from '../play/HostRemote.jsx';
import { playFanfare, playLamp, playSmash } from '../audio/uiSounds.js';
import { Crowd, Stander } from './crowd.jsx';
import HostCaption from '../tv/HostCaption.jsx';
import { useSetupHost, useTeamHost } from '../total/useShowHost.js';
import { TeamSettings, pickLine } from './team-setup.jsx';
import { endTitle, isDecided, looksOf, num, playersOf, scoreWord } from './teams.jsx';

const move = (playerId) => socket.emit('host:teamsMove', { playerId });
const send = (type, payload) => () => socket.emit(type, payload);

export function TvTeams({ st, join, radio }) {
  const { teams } = st;
  const host = playerIn(st, st.hostId);
  const waiting = st.players.filter((p) => !(p.id in teams.of));
  const picking = teams.turn !== null;
  useSetupHost(st);
  const line = pickLine(st) ?? teams.blocked ?? (host ? `${host.name}, happy with the teams? You can still move people.` : 'First phone in runs the show.');
  const settled = Object.keys(teams.of).length;
  useEffect(() => { if (settled) playLamp(0.6); }, [settled]);
  return (
    <div className="lobby tm-lobby">
      <HostCaption className="at-show" />
      <div className="lobby-left">{join}{radio}<Bots st={st} /></div>
      <BackToGames className="tv-back">Games</BackToGames>
      <section className="tm-main">
        <h1 className="tp-logo">Team Panic</h1>
        <TeamSettings st={st} />
        {picking && <div className="tm-waiting">{waiting.map((p) => <Stander key={p.id} st={st} p={p} pose="panic" onPick={move} />)}</div>}
        <div className="tm-sides">
          {[0, 1].map((team) => (
            <Crowd key={team} st={st} team={team} wide={570} high={picking ? 210 : 370} onPick={move} className={teams.turn === team ? 'turn' : ''}
              poseOf={(p) => (teams.turn === team && teams.captains[team] === p.id ? 'cheer' : 'stand')} noteOf={(p) => (teams.captains.includes(p.id) ? 'captain' : null)} />
          ))}
        </div>
        <div className="tm-foot">
          <p>{line}</p>
          <div className="tp-mouse">
            {st.tour ? <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone')}>Back to Total Panic</button> : (
              <>
                <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone')}>Pick a game</button>
                <button className="btn go" disabled={!!teams.blocked} onClick={send('host:teamsDone', { total: true })}>Total Panic</button>
              </>
            )}
            <button className="btn" onClick={send('host:teamsDone', { on: false })}>No teams</button>
          </div>
        </div>
      </section>
    </div>
  );
}

// The bottom of the lobby, instead of the lamps: both teams, and who has pressed.
export function TeamLamps({ st }) {
  const counts = [0, 1].map((team) => playersOf(st, team).length);
  return (
    <div className="tm-lamps">
      {[0, 1].map((team) => {
        const share = Math.min(0.7, Math.max(0.3, counts[team] / Math.max(1, counts[0] + counts[1])));
        return (
          <div key={team} style={{ flexGrow: share }}>
            <Crowd st={st} team={team} wide={1690 * share} high={160} onPick={st.phase === 'LOBBY' ? move : null} poseOf={(p) => (p.ready ? 'cheer' : 'panic')}
              noteOf={(p) => (!p.connected ? 'asleep' : p.ready ? 'ready' : null)} />
          </div>
        );
      })}
    </div>
  );
}

const REVEAL_MS = 7000;
const HOST_AT = 3_200; // after the fanfare
// Right after a game: which team won, before the game's own end screen.
export function TeamReveal({ st }) {
  const [show, setShow] = useState(isDecided(st));
  const [said, setSaid] = useState(false);
  const { won, scores } = st.teams;
  const talk = useTeamHost(st, HOST_AT);
  useEffect(() => {
    const timers = [setTimeout(() => { setSaid(true); if (won !== null) { playSmash(0.9); playFanfare(0.9); } }, 1200)];
    return () => timers.forEach(clearTimeout);
  }, []);
  // It stays until the coaches are done.
  useEffect(() => { const t = setTimeout(() => setShow(false), Math.max(REVEAL_MS, talk)); return () => clearTimeout(t); }, [talk]);
  if (!show || !scores) return null;
  return (
    <div className={`tm-reveal ${said ? 'said' : ''}`}>
      <HostCaption className="at-reveal" />
      <h1>{said ? endTitle(st) : 'And the winning team is…'}</h1>
      <div className="tm-sides">
        {/* wide: a bit under what the box has inside, or the last one wraps and drops out of it */}
        {looksOf(st).map((look, team) => (
          <Crowd key={look.name} st={st} team={team} wide={740} high={440} className={said && won === team ? 'won' : ''} poseOf={() => (!said || won === null ? 'panic' : won === team ? 'cheer' : 'down')}>
            <span className="tm-got"><b>{num(scores[team])}</b> {scoreWord(st, scores[team])}</span>
          </Crowd>
        ))}
      </div>
    </div>
  );
}

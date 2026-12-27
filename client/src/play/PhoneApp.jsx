// A player's phone: join, turn sound on, smash the button, play. The host's
// phone gets the remote on top (HostRemote.jsx).
import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { syncClock } from '../server-clock.js';
import { unlockSound, unlockSoundOnGesture, vibrate } from '../audio/sound.js';
import { playSmash } from '../audio/uiSounds.js';
import { keepAwake, useKeepAwake } from '../keep-awake.js';
import { GAMES, gameOf } from '../games.jsx';
import { isBetween } from '../phases.js';
import { PhoneChampion, PhoneSetup, PhoneStandings } from '../total/PhoneTotal.jsx';
import { MyTeam, PhoneTeams } from '../teams/PhoneTeams.jsx';
import { gameCount } from '../total/total-ui.jsx';
import { Credit, DevLabel, PlayerChip, RedButton, Toasts, colorOf, playerIn } from '../ui.jsx';
import { BackToGames, HostRemote, PickList, LobbyTools, EndTools } from './HostRemote.jsx';

const KEY = 'pb_me'; // { roomCode, token, name }: this phone's seat
const urlRoom = (new URLSearchParams(window.location.search).get('room') ?? '').toUpperCase();
// Opened from the PC of a dev room to play a bot's seat. The seat lives in the
// address, so this browser's own seat (pb_me) is never read or overwritten.
const seat = /^#seat=(.+)$/.exec(window.location.hash)?.[1] ?? null;
const save = (me) => { if (!seat) localStorage.setItem(KEY, JSON.stringify(me)); };
const read = () => { if (seat) return { roomCode: urlRoom, token: seat }; try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export default function PhoneApp() {
  const { connected, st, priv, me, armed } = useGame();
  const [joining, setJoining] = useState(true); // still finding out if this phone has a seat
  const [out, setOut] = useState(null); // 'kicked' | 'left'
  useKeepAwake(armed && !seat);

  useEffect(() => {
    const game = () => useGame.getState();
    if (seat) { useGame.setState({ armed: true }); unlockSoundOnGesture(); } // no tap needed to play along
    socket.on('connect', () => {
      useGame.setState({ connected: true });
      const saved = read();
      // A QR code for another room beats the seat in the old one.
      if (saved?.token && (!urlRoom || urlRoom === saved.roomCode || game().me)) socket.emit('player:join', saved);
      else setJoining(false);
    });
    socket.on('disconnect', () => useGame.setState({ connected: false }));
    socket.on('player:joined', ({ playerId, token, name, roomCode }) => {
      save({ roomCode, token, name });
      useGame.setState({ me: { playerId, name, roomCode } });
      setJoining(false);
      setOut(null);
    });
    socket.on('player:out', ({ why }) => { forget(); setOut(why); });
    socket.on('room:state', (s) => game().setSt(s));
    socket.on('player:private', (p) => game().setPriv(p));
    socket.on('toast', ({ text, kind }) => game().toast(text, kind));
    socket.on('oops', (e) => {
      if (seat && !game().me) { setJoining(false); return; }
      // The room is gone, or someone else took the name while we were away.
      if (['ROOM_NOT_FOUND', 'NAME_TAKEN', 'ROOM_FULL'].includes(e.code)) { const had = !!game().me || !!read()?.token; forget(); setJoining(false); if (had && e.code === 'ROOM_NOT_FOUND') return; }
      game().toast(e.message, 'warn');
    });
    for (const g of GAMES) g.listen?.(socket);
    if (socket.connected) socket.listeners('connect').at(-1)();
    const stopSync = syncClock(socket);
    return () => { stopSync(); socket.off(); };
  }, []);

  if (!me && seat && !joining) return <div className="phone pack center"><h1 className="p-title">This seat is gone</h1><p>Close this window.</p></div>;
  if (!me) return <>{joining ? <Wait text="Connecting…" /> : <Join out={out} />}<Toasts /></>;
  if (!st || !priv) return <Wait text="Connecting…" />;

  const game = gameOf(st);
  const between = isBetween(st.phase);
  const TotalScreen = { TEAMS: PhoneTeams, TOTAL: PhoneSetup, STANDINGS: PhoneStandings, CHAMPION: PhoneChampion }[st.phase];
  const isHost = st.hostId === me.playerId;
  let screen;
  if (!armed) screen = <ArmGate urgent={game?.urgent?.(priv)} />;
  else if (st.phase === 'PICK') screen = <Pick st={st} me={me} isHost={isHost} />;
  else if (TotalScreen) screen = <div className="phone pack"><Head st={st} me={me} back={isHost && ['TEAMS', 'TOTAL'].includes(st.phase)} /><TotalScreen st={st} me={me} isHost={isHost} /></div>;
  else if (between) screen = <Lobby st={st} me={me} isHost={isHost} />;
  else screen = <game.Phone st={st} priv={priv} />;

  const holding = !!priv.hold && !st.timer.paused; // both hands busy: no remote in the way
  return (
    <>
      {screen}
      {armed && !between && isHost && st.phase === 'GAME_END' && <EndTools />}
      {armed && isHost && !holding && !['GAME_END', 'CHAMPION'].includes(st.phase) && <HostRemote st={st} me={me} game={game} />}
      {armed && !isHost && !holding && <Takeover st={st} />}
      {!connected && <div className="lost"><div className="spin" />Reconnecting…</div>}
      {st.dev && <DevLabel />}
      <Toasts />
    </>
  );
}

function forget() {
  const saved = read();
  save({ name: saved?.name ?? '' }); // keep the name for next time
  useGame.setState({ me: null, priv: null, st: null });
}

const Wait = ({ text }) => <div className="phone pack center"><div className="spin" /><p>{text}</p></div>;

// ---------- joining ----------
// The sound and the screen can only be switched on inside a tap.
function arm() {
  keepAwake();
  return unlockSound().then((ok) => { if (ok) useGame.setState({ armed: true }); return ok; });
}

function Join({ out }) {
  const [code, setCode] = useState(urlRoom);
  const [name, setName] = useState(read()?.name ?? '');
  const join = (e) => {
    e.preventDefault();
    arm(); // the Join tap is a tap too, so most people never see "Tap to arm"
    document.activeElement?.blur();
    socket.emit('player:join', { roomCode: code, name });
  };
  return (
    <form className="phone pack join-form" onSubmit={join}>
      <h1 className="logo">Panic<br />Buttons</h1>
      {out === 'kicked' && <p className="note">The host removed you. You can join again.</p>}
      {!urlRoom && (
        <label>Room code
          <input className="code" value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck="false" placeholder="ABCD" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
      )}
      <label>Your name
        <input value={name} maxLength={16} autoComplete="nickname" autoCorrect="off" placeholder="Type a name" onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="btn go" disabled={code.length !== 4 || !name.trim()}>Join room {code}</button>
      <Credit />
    </form>
  );
}

function ArmGate({ urgent }) {
  const tap = () => { vibrate(60); arm().then((ok) => { if (ok) playSmash(); else useGame.setState({ armed: true }); }); };
  return (
    <div className="phone pack center">
      <h1 className="p-title">{urgent ?? 'One tap and you’re in'}</h1>
      <button type="button" className="arm-tap" onClick={tap}><RedButton>Tap to arm</RedButton></button>
      <p>Turns on the sound. Volume up!</p>
    </div>
  );
}

// ---------- between games ----------
function Head({ st, me, back }) {
  return <header className="p-head">{back && <BackToGames className="small">Games</BackToGames>}<PlayerChip st={st} id={me.playerId} /><span className="p-room">{st.roomCode}</span></header>;
}

function Pick({ st, me, isHost }) {
  const host = playerIn(st, st.hostId);
  return (
    <div className="phone pack">
      <Head st={st} me={me} />
      {isHost ? <PickList /> : <div className="p-mid"><h1 className="p-title">You’re in!</h1><p>{host?.connected ? `${host.name} is picking a game.` : 'Waiting for the host.'}</p></div>}
      <Tip />
    </div>
  );
}

function Lobby({ st, me, isHost }) {
  const game = gameOf(st);
  const mine = playerIn(st, me.playerId);
  const counting = st.phase === 'COUNTDOWN';
  const here = st.players.filter((p) => p.connected);
  const smash = () => {
    playSmash();
    vibrate(40);
    socket.emit('player:ready'); // extra smashes are ignored by the server, but they feel good
  };
  return (
    <div className="phone pack" style={{ '--me': colorOf(st, me.playerId) }}>
      <Head st={st} me={me} back={isHost} />
      <div className="p-mid">
        {st.tour && <span className={`tp-count ${st.tour.last ? 'last' : ''}`}>{gameCount(st.tour)}</span>}
        <h1 className="p-title">{st.modeName}</h1>
        <MyTeam st={st} id={me.playerId} />
        <RedButton onPress={smash} down={mine?.ready} label="Smash to say you're ready">{counting ? 'Go!' : mine?.ready ? 'Ready' : 'Smash it'}</RedButton>
        {game?.LobbyPick && <game.LobbyPick st={st} id={me.playerId} />}
        <p aria-live="polite">{counting ? 'Here we go!' : mine?.ready ? st.blocked ?? `${here.filter((p) => p.ready).length} of ${here.length} pressed` : 'Smash the button when you’re ready.'}</p>
      </div>
      {isHost && !counting ? <LobbyTools st={st} /> : <Tip />}
    </div>
  );
}

const Tip = () => <p className="tip">Keep your screen on. If your phone locks itself, set auto-lock to 5 minutes.</p>;

// The host's phone died or wandered off: anyone can pick up the remote.
function Takeover({ st }) {
  const host = playerIn(st, st.hostId);
  const gone = host && !host.connected;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!gone) { setShow(false); return undefined; }
    const t = setTimeout(() => setShow(true), 8000); // not for every short wifi blip
    return () => clearTimeout(t);
  }, [gone, st.hostId]);
  if (!show) return null;
  return <div className="bar"><p>{host.name} (the host) dropped off.</p><button className="btn" onClick={() => socket.emit('player:claimHost')}>I’ll host</button></div>;
}

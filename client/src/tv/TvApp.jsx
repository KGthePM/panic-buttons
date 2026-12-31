// The TV. It shows the room, and on a PC you can host from it too: click a game,
// the radio, or the crown (PcHost.jsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { useClock } from '../useClock.js';
import { syncClock } from '../server-clock.js';
import { setLoudness, soundOn, unlockSoundOnGesture } from '../audio/sound.js';
import { playJoin, playLamp, playSiren, playTick } from '../audio/uiSounds.js';
import { stationOf } from '../audio/stations.js';
import { playRadio, setMusicVolume } from '../audio/music.js';
import { setDj } from '../audio/djs.js';
import Radio from './Radio.jsx';
import AppUpdate from './AppUpdate.jsx';
import HostCaption from './HostCaption.jsx';
import { isLobby } from './lobby-host.js';
import { useLobbyHost } from './useLobbyHost.js';
import PcHost, { BarSwitch, CampSwitch, useMouse } from './PcHost.jsx';
import { Arrow, BackToGames, Bots } from '../play/HostRemote.jsx';
import { GAMES, gameOf, gamesFor } from '../games.jsx';
import { isBetween } from '../phases.js';
import { TvChampion, TvSetup, TvStandings } from '../total/TvTotal.jsx';
import { TeamLamps, TeamReveal, TvTeams } from '../teams/TvTeams.jsx';
import { TeamScore } from '../teams/teams.jsx';
import { gameCount, next } from '../total/total-ui.jsx';
import { Credit, DevLabel, PlayerChip, RedButton, Toasts, colorOf, playerIn } from '../ui.jsx';

// A refresh goes back to the same room. Opening the page fresh always starts a
// new room on the picker, and offers the old one if people are still in it.
const KEY = 'pb_tv';
const LIVE = 'pb_tv_live'; // this tab was showing a room
const MUSIC = 'pb_music'; // was the radio on? A new room starts the same way
const DJS = 'pb_djs'; // and its DJs?
const SHUFFLE = 'pb_shuffle'; // and shuffle? Off at first
const VOLUMES = 'pb_volume'; // and how loud
const volumes = () => { try { return JSON.parse(localStorage.getItem(VOLUMES)) ?? undefined; } catch { return undefined; } };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const dev = new URLSearchParams(window.location.search).get('dev') === '1';

export default function TvApp() {
  const { connected, st, tv } = useGame();
  const [old, setOld] = useState(null); // { roomCode, players }
  const [open, setOpen] = useState(null); // the PC host's panel: 'crown' or 'radio'
  const mouse = useMouse();
  const openRadio = () => setOpen('radio');

  useEffect(() => {
    unlockSoundOnGesture();
    const saved = read();
    const refreshed = performance.getEntriesByType('navigation')[0]?.type === 'reload' && sessionStorage.getItem(LIVE) === '1';
    const create = () => socket.emit('tv:create', { dev, music: localStorage.getItem(MUSIC) !== 'off', djs: localStorage.getItem(DJS) !== 'off', shuffle: localStorage.getItem(SHUFFLE) === 'on', volume: volumes() });
    socket.on('connect', () => {
      useGame.setState({ connected: true });
      const mine = useGame.getState().tv;
      if (mine) socket.emit('tv:resume', mine);
      else if (refreshed && saved) socket.emit('tv:resume', saved);
      else { if (saved) socket.emit('tv:peek', saved); create(); }
    });
    socket.on('disconnect', () => useGame.setState({ connected: false }));
    socket.on('tv:room', (room) => {
      useGame.setState({ tv: room });
      localStorage.setItem(KEY, JSON.stringify(room));
      sessionStorage.setItem(LIVE, '1');
    });
    socket.on('tv:gone', () => { useGame.setState({ st: null }); create(); }); // the server restarted
    socket.on('tv:peeked', (o) => setOld({ ...o, saved }));
    socket.on('room:state', (s) => useGame.getState().setSt(s));
    socket.on('toast', ({ text, kind }) => useGame.getState().toast(text, kind));
    socket.on('dev:seats', (devSeats) => useGame.setState({ devSeats }));
    socket.on('oops', (e) => useGame.getState().toast(e.message, 'warn'));
    for (const g of GAMES) g.listen?.(socket);
    if (socket.connected) socket.listeners('connect').at(-1)();
    const stopSync = syncClock(socket);
    return () => { stopSync(); socket.off(); };
  }, []);

  const game = gameOf(st);
  const between = isBetween(st?.phase);
  // The old room is only on offer while this new one is still empty.
  const offer = old && st?.players.length === 0 && old.roomCode !== st.roomCode ? old : null;
  return (
    <Stage world={between || !game ? 'pack' : game.id} mouse={mouse || !!open}>
      {st && tv && (
        <>
          <Sounds st={st} />
          <Music radio={st.radio} phase={st.phase} />
          <LobbyHost st={st} />
          {st.phase === 'PICK' && <Picker st={st} tv={tv} offer={offer} onRadio={openRadio} />}
          {(st.phase === 'LOBBY' || st.phase === 'COUNTDOWN') && <Lobby st={st} tv={tv} game={game} onRadio={openRadio} />}
          {st.phase === 'TEAMS' && <TvTeams st={st} join={<JoinCard tv={tv} />} radio={<Radio radio={st.radio} onOpen={openRadio} small />} />}
          {st.phase === 'TOTAL' && <TvSetup st={st} join={<JoinCard tv={tv} />} radio={<Radio radio={st.radio} onOpen={openRadio} small />} />}
          {st.phase === 'STANDINGS' && <TvStandings st={st} />}
          {st.phase === 'CHAMPION' && <TvChampion st={st} />}
          {!between && game && (
            <>
              <TopBar st={st} tv={tv} game={game} onRadio={openRadio} />
              <main className="tv-main"><game.Tv st={st} />{st.phase === 'GAME_END' && st.teams?.scores && <TeamReveal st={st} />}</main>
              {st.timer.paused && <div className="tv-paused"><b>Paused</b><span>{hostName(st)} can start it again.</span><button className="btn go" onClick={() => socket.emit('host:resume')}>Resume</button></div>}
            </>
          )}
          {st.dev && <DevLabel />}
          <PcHost st={st} game={game} open={open} setOpen={setOpen} />
        </>
      )}
      <SoundHint />
      <Toasts />
      {!connected && <div className="tv-lost">Lost the server. Trying again…</div>}
    </Stage>
  );
}

const hostName = (st) => playerIn(st, st.hostId)?.name ?? 'The host';
// In bar mode phones come in through the tunnel, however this page was opened.
// Camping, only our own wifi's address works. Null: no network at all.
const joinOrigin = (tv) => tv.publicOrigin ?? (tv.camp?.state === 'on' || /^(localhost|127\.|\[::1\])/.test(window.location.hostname) ? tv.lanOrigin : window.location.origin);

// A fixed 1920x1080 canvas, scaled to whatever screen this is.
function Stage({ world, mouse, children }) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div className={`viewport world-${world} ${mouse ? 'mouse' : ''}`}>
      <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>{children}</div>
    </div>
  );
}

function Sounds({ st }) {
  const seen = useRef({ n: st.players.length, ready: 0, phase: st.phase });
  const n = st.players.length;
  const ready = st.players.filter((p) => p.ready && p.connected).length;
  useEffect(() => {
    const was = seen.current;
    if (n > was.n) playJoin();
    if (st.phase === 'COUNTDOWN' && was.phase !== 'COUNTDOWN') playSiren(0.8);
    else if (ready > was.ready && st.phase === 'LOBBY') playLamp(0.8);
    seen.current = { n, ready, phase: st.phase };
  }, [n, ready, st.phase]);
  return null;
}

// Lily, between games. Always here, so she knows when people come back from one.
function LobbyHost({ st }) {
  useLobbyHost(st);
  return isLobby(st.phase) ? <HostCaption className={`at-door ${st.phase === 'PICK' ? 'picking' : ''}`} /> : null;
}

const WIN_MS = 9000; // the winner's moment comes before the DJ

// The host tunes, this plays.
function Music({ radio: { on, djs, band, shuffle, tune, level, volume }, phase }) {
  useEffect(() => {
    playRadio(on ? stationOf(tune) : null, level, shuffle || band === 'am' ? () => socket.emit('tv:songOver', { tune }) : null);
    localStorage.setItem(MUSIC, on ? 'on' : 'off');
  }, [on, band, shuffle, tune, level]);
  useEffect(() => {
    setLoudness((volume.all / 10) ** 2);
    setMusicVolume(volume.music);
    localStorage.setItem(VOLUMES, JSON.stringify(volume));
  }, [volume.all, volume.music]);
  // The DJs talk while people wait: not in a game, and not over the countdown.
  // Nor over the standings and the winner of Total Panic.
  const dj = on && djs && level === 'full' && !['COUNTDOWN', 'STANDINGS', 'CHAMPION'].includes(phase) ? tune : null;
  useEffect(() => { setDj(dj, phase === 'GAME_END' ? WIN_MS : undefined); }, [dj]);
  useEffect(() => () => setDj(null), []);
  useEffect(() => { if (band === 'fm') localStorage.setItem(DJS, djs ? 'on' : 'off'); }, [djs, band]);
  useEffect(() => { if (band === 'fm') localStorage.setItem(SHUFFLE, shuffle ? 'on' : 'off'); }, [shuffle, band]);
  return null;
}

// Browsers keep a page silent until someone clicks it once.
function SoundHint() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const check = () => setOn(soundOn());
    const first = setTimeout(check, 600);
    const t = setInterval(check, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);
  return on ? null : <div className="tv-mute">Click anywhere on this screen to turn the sound on</div>;
}

function JoinCard({ tv }) {
  if (tv.bar === 'opening') return <section className="join"><div className="join-qr waiting">Opening the public address…</div><div className="join-code">{tv.roomCode}</div></section>;
  if (tv.camp?.state === 'opening') return <section className="join"><div className="join-qr waiting">Making our own wifi…</div><div className="join-code">{tv.roomCode}</div></section>;
  const origin = joinOrigin(tv);
  if (!origin) return <section className="join"><div className="join-qr waiting">{tv.camp ? 'No wifi. Join one, or turn on Camping mode.' : 'No wifi. Connect this computer to one.'}</div><div className="join-code">{tv.roomCode}</div></section>;
  if (tv.camp?.state === 'on') return <CampCard tv={tv} origin={origin} />;
  return (
    <section className="join">
      <div className="join-qr"><QRCodeSVG value={`${origin}/play?room=${tv.roomCode}`} size={300} level="M" bgColor="#ffffff" fgColor="#161310" /></div>
      <div className="join-code" aria-label={`Room code ${tv.roomCode}`}>{tv.roomCode}</div>
      <div className={`join-how ${tv.publicOrigin ? 'far' : ''}`}>Scan to join, or go to<b>{origin.replace(/^https?:\/\//, '')}</b></div>
    </section>
  );
}

// Camping: first our own wifi, then the game. In airplane mode a phone can't drift
// back to its cell data.
function CampCard({ tv, origin }) {
  const { name, password } = tv.camp;
  const code = (value) => <div className="join-qr"><QRCodeSVG value={value} size={170} level="M" bgColor="#ffffff" fgColor="#161310" /></div>;
  return (
    <section className="join camp">
      <p className="camp-tip">Airplane mode on, <b>then wifi back on</b></p>
      <div className="camp-step">{code(`WIFI:T:WPA;S:${name};P:${password};;`)}<div><h3>1. Wifi</h3>{name}<b>{password}</b></div></div>
      <div className="camp-step">{code(`${origin}/play?room=${tv.roomCode}`)}<div><h3>2. Game</h3>Room<strong>{tv.roomCode}</strong></div></div>
      <p className="camp-foot"><b>{origin.replace(/^https?:\/\//, '')}</b>“No internet”? Stay connected.</p>
    </section>
  );
}

// ---------- picking a game ----------
function Picker({ st, tv, offer, onRadio }) {
  const host = playerIn(st, st.hostId);
  const games = gamesFor(st);
  return (
    <div className={`pick ${games.length > 4 ? 'many' : ''}`}>
      <JoinCard tv={tv} />
      <section className="pick-main">
        <h1 className="logo">Panic<br />Buttons</h1>
        <p className="pick-line">
          {!host ? 'First phone in runs the show.'
            : host.connected ? <><b>{host.name}</b> is picking a game.</>
              : <><b>{host.name}</b> dropped off. Anyone can take over from their phone.</>}
        </p>
        <div className="crew">{st.players.map((p) => <PlayerChip key={p.id} st={st} id={p.id} />)}</div>
        {offer && <button className="old-room" onClick={() => socket.emit('tv:resume', offer.saved)}>Go back to room {offer.roomCode} ({offer.players} {offer.players === 1 ? 'player' : 'players'})</button>}
        <AppUpdate />
      </section>
      <Radio radio={st.radio} onOpen={onRadio} />
      <RedButton onPress={() => socket.emit('host:total')} className="tp-enter" label="Total Panic: several games, one winner">Total Panic</RedButton>
      <RedButton onPress={() => socket.emit('host:teams')} className="tm-enter" label="Team Panic: play in two teams">Team Panic{st.teams && <small>is on</small>}</RedButton>
      <div className="net-switches"><BarSwitch /><CampSwitch /></div>
      <ul className="games">
        {games.map((g) => (
          <li key={g.id} className={g.soon ? 'soon' : ''}>
            <button disabled={g.soon || st.teams?.out.includes(g.id)} onClick={() => socket.emit('host:pick', { mode: g.id })}>
              {g.icon}
              <h2>{g.name}</h2>
              <p>{g.tag}</p>
              <span>{g.soon ? 'Coming soon' : st.teams?.out.includes(g.id) ? 'Not with bots' : <>{g.range.replace(' players', '')}<em> players</em></>}</span>
            </button>
          </li>
        ))}
      </ul>
      <Credit />
    </div>
  );
}

// ---------- the big red button ----------
function Lobby({ st, tv, game, onRadio }) {
  const counting = st.phase === 'COUNTDOWN';
  const { secondsLeft } = useClock(st.timer);
  useEffect(() => { if (counting && secondsLeft > 0) playTick(0.8); }, [counting, secondsLeft]);
  const here = st.players.filter((p) => p.connected);
  const pressed = here.filter((p) => p.ready).length;
  const host = playerIn(st, st.hostId);
  const teams = st.teams && !st.teams.off;
  let line = 'Everybody smash the button on your phone.';
  if (counting) line = 'Here we go!';
  else if (st.blocked) line = st.botsAllowed && st.players.length < st.minPlayers ? `${st.blocked} Bots can fill in.` : st.blocked;
  else if (host && !host.connected) line = `${host.name} dropped off. Anyone can take over from their phone.`;
  return (
    <div className={`lobby ${counting ? 'counting' : ''} ${teams ? 'teamed' : ''}`}>
      <div className="lobby-left"><JoinCard tv={tv} /><Radio radio={st.radio} onOpen={onRadio} small /><Bots st={st} /></div>
      <BackToGames className="tv-back">Games</BackToGames>
      <section className="lobby-mid">
        <RedButton down={counting}>{counting ? <span key={secondsLeft} className="count">{Math.max(1, secondsLeft ?? 3)}</span> : <><b>{pressed}</b><small>of {here.length} pressed</small></>}</RedButton>
        <p className="lobby-line">{line}</p>
      </section>
      <section className="lobby-side">
        {st.tour && <span className={`tp-count ${st.tour.last ? 'last' : ''}`}>{gameCount(st.tour)}</span>}
        {st.teams?.off && <span className="tp-count">Truce: all in it together</span>}
        <div className="lobby-game">{game.icon}<h1>{game.name}</h1></div>
        <ol>{game.howTo(st).map((l) => <li key={l.b}><b>{l.b}</b> {l.t}</li>)}</ol>
        {game.LobbyArt && <game.LobbyArt st={st} pressed={pressed} />}
      </section>
      {teams ? <TeamLamps st={st} /> : <ul className="lamps" style={{ '--n': Math.max(5, Math.ceil(st.players.length / (st.players.length > 6 ? 2 : 1))) }}>
        {st.players.map((p) => (
          <li key={p.id} className={`${p.ready ? 'lit' : ''} ${p.connected ? '' : 'offline'}`} style={{ '--pc': colorOf(st, p.id) }}>
            <i /><span>{p.name}</span>{!p.connected && <small>asleep</small>}{p.bot && !st.tour?.at && <small>bot</small>}{st.tour?.at > 0 && p.connected && <small>{st.tour.table.find((r) => r.id === p.id)?.points ?? 0}</small>}
          </li>
        ))}
      </ul>}
    </div>
  );
}

// ---------- during a game ----------
// While the mouse is in use this sits where the name of the pack is. Stopping a
// game takes a second click; once it's over there is nothing left to stop.
function StopToGames({ over }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), 3000);
    return () => clearTimeout(t);
  }, [sure]);
  if (over) return <BackToGames className="tv-back">Games</BackToGames>;
  return <button className={`btn back tv-back ${sure ? 'danger' : ''}`} onClick={() => (sure ? socket.emit('host:picker') : setSure(true))}>{sure ? 'Stop? Click again' : <><Arrow />Games</>}</button>;
}

function TopAddress({ tv }) {
  if (tv.bar === 'opening' || tv.camp?.state === 'opening') return <span>Connecting…</span>;
  const address = joinOrigin(tv)?.replace(/^https?:\/\//, '') ?? 'No wifi';
  if (tv.camp?.state === 'on') return <span className="far">Wifi {tv.camp.name}, {tv.camp.password}<br />{address}</span>;
  return <span className={tv.publicOrigin ? 'far' : ''}>{address}</span>;
}

// At the end of a game. In Total Panic the mouse gets the button for what comes next.
function NextUp({ st }) {
  const { tour: total } = st;
  if (!total) return `${hostName(st)} can start the next one.`;
  const line = total.early ? 'Ended early, so no points.' : `${hostName(st)} ${total.last ? 'can show the winner.' : 'can open the standings.'}`;
  return <span className="tp-end"><span>{line}</span><button className="btn go tp-mouse" onClick={next(st)}>{total.last ? 'Show the winner' : 'Standings'}</button></span>;
}

function TopBar({ st, tv, game, onRadio }) {
  return (
    <header className="tv-top">
      <div className="tv-left"><div className="tv-home">{st.phase !== 'GAME_END' && <span className="tv-pack">{st.tour ? `Total Panic ${st.tour.at + 1}/${st.tour.count}` : 'Panic Buttons'}</span>}<StopToGames over={st.phase === 'GAME_END'} /></div><Radio radio={st.radio} onOpen={onRadio} small /></div>
      <span className="tv-mid">{st.phase === 'GAME_END' ? <NextUp st={st} /> : game.title?.(st) ?? `${st.modeName}, round ${st.round}`}{st.phase !== 'GAME_END' && <TeamScore st={st} />}</span>
      <span className="tv-join"><TopAddress tv={tv} /><b>{st.roomCode}</b></span>
    </header>
  );
}

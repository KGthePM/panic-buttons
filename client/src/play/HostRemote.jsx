// Running the room: pick a game, change settings, pause, skip, end, and look
// after the players. The host's phone shows it all; the PC that shows the TV page
// borrows the pieces (tv/PcHost.jsx).
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { gamesFor } from '../games.jsx';
import { colorOf } from '../ui.jsx';
import { freqText, onBand, stationOf } from '../audio/stations.js';
import { useGame } from '../store.js';
import { isBetween } from '../phases.js';
import { TeamLists } from '../teams/crowd.jsx';

const send = (type, payload) => () => socket.emit(type, payload);

// The one way back to the game list. It looks the same everywhere: arrow and all.
export const Arrow = () => <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4 6.5 12l8 8" /></svg>;
// In the middle of Total Panic it would throw away everybody's points: ask first.
export function BackToGames({ children = 'All games', className = '' }) {
  const risky = useGame(({ st }) => !!st?.tour && !['TEAMS', 'TOTAL', 'CHAMPION'].includes(st.phase));
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), 3000);
    return () => clearTimeout(t);
  }, [sure]);
  const click = () => { if (risky && !sure) setSure(true); else { setSure(false); socket.emit('host:picker'); } };
  return <button className={`btn back ${className} ${sure ? 'danger' : ''}`} onClick={click}>{sure ? 'End Total Panic?' : <><Arrow />{children}</>}</button>;
}

export function PickList() {
  const st = useGame((s) => s.st);
  const teams = st?.teams;
  return (
    <>
      <h1 className="p-title">Pick a game</h1>
      <div className="p-totals">
        <button className="p-total" onClick={send('host:total')}><span><b>Total Panic</b><small>Several games, one winner</small></span></button>
        <button className="p-total" onClick={send('host:teams')}><span><b>Team Panic</b><small>{teams ? 'It’s on. Tap to change' : 'Two teams, any game'}</small></span></button>
      </div>
      <ul className="p-games">
        {gamesFor(st).map((g) => (
          <li key={g.id}>
            <button disabled={g.soon || teams?.out.includes(g.id)} onClick={send('host:pick', { mode: g.id })}>
              {g.icon}<span><b>{g.name}</b><small>{g.soon ? 'Coming soon' : teams?.out.includes(g.id) ? 'Not with Humans vs Bots' : g.range}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// Computer players, to fill up a game. People always come first. Not every game takes them.
export function Bots({ st }) {
  if (!st.botsAllowed) return null;
  const bots = st.players.filter((p) => p.bot).length;
  const free = st.maxPlayers - st.players.length;
  const set = (count) => send('host:bots', { count });
  return (
    <div className="p-bots" role="group" aria-label="Bots">
      <button className="btn" aria-label="One bot less" disabled={!bots} onClick={set(bots - 1)}>−</button>
      <b aria-live="polite">{bots === 0 ? 'No bots' : bots === 1 ? '1 bot' : `${bots} bots`}</b>
      <button className="btn" aria-label="One bot more" disabled={free <= 0} onClick={set(bots + 1)}>+</button>
    </div>
  );
}

export function LobbyTools({ st }) {
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const here = st.players.filter((p) => p.connected);
  const waiting = here.filter((p) => !p.ready);
  return (
    <div className="p-tools">
      {!st.blocked && waiting.some((p) => p.id !== st.hostId) && waiting.length < here.length && <button className="btn" onClick={send('host:start')}>Start without waiting</button>}
      <Bots st={st} />
      <div className="row">
        {st.settingDefs.length > 0 && <button className="btn" onClick={() => setOpen(true)}>Settings</button>}
        {st.teams && !st.teams.off && <button className="btn" onClick={() => setMoving(true)}>Teams</button>}
        {st.tour && <SwapGame />}
      </div>
      {moving && <Sheet title="Tap to switch teams" onClose={() => setMoving(false)}><TeamLists st={st} me={st.hostId} onPick={(playerId) => socket.emit('host:teamsMove', { playerId })} /></Sheet>}
      {open && <Sheet title={`${st.modeName} settings`} onClose={() => setOpen(false)}><Settings st={st} /></Sheet>}
    </div>
  );
}

// In Total Panic: not this one, another game.
export const SwapGame = () => <button className="btn" onClick={send('host:totalSwap')}>Swap this game</button>;

const label = (def, v) => def.optionLabels?.[v] ?? (v === true ? 'On' : v === false ? 'Off' : v === 'auto' ? 'Auto' : String(v));
export function Settings({ st }) {
  return st.settingDefs.map((def) => (
    <fieldset key={def.key} className="setting">
      <legend>{def.label}</legend>
      <div className="seg">
        {(def.options ?? [false, true]).map((v) => (
          <button key={String(v)} className={st.settings[def.key] === v ? 'on' : ''} aria-pressed={st.settings[def.key] === v} onClick={send('host:settings', { [def.key]: v })}>{label(def, v)}</button>
        ))}
      </div>
    </fieldset>
  ));
}

export function EndTools({ className = 'bar' }) {
  const total = useGame((s) => s.st?.tour);
  if (total) {
    return (
      <div className={className}>
        <button className="btn go" onClick={send('host:totalNext', { from: 'GAME_END' })}>{total.last ? 'Show the winner' : 'Standings'}</button>
        {total.early ? <button className="btn" onClick={send('host:lobby')}>Play it again</button> : <BackToGames />}
      </div>
    );
  }
  return (
    <div className={className}>
      <button className="btn go" onClick={send('host:lobby')}>Play again</button>
      <BackToGames />
    </div>
  );
}

const Note = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3 21 1v14.5a3.5 3.5 0 1 1-3-3.46V6.6L12 7.6v10.9A3.5 3.5 0 1 1 9 15.04z" /></svg>;

const Mix = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7h4.5c5 0 6 10 11 10H21M2 17h4.5c5 0 6-10 11-10H21M18 3.5 21.5 7 18 10.5M18 13.5l3.5 3.5-3.5 3.5" /></svg>;

// The radio: it plays on the TV, this is its tuner.
export const tunedTo = ({ radio }) => (radio.on ? stationOf(radio.tune)?.name ?? 'No music' : 'Off');
export function BandSwitch({ radio }) {
  return (
    <div className="band" role="group" aria-label="AM or FM">
      {[['fm', 'FM', 'DJs'], ['am', 'AM', 'Songs']].map(([id, name, what]) => (
        <button key={id} aria-pressed={radio.on && radio.band === id} onClick={send('host:radio', { band: id })}><b>{name}</b><small>{what}</small></button>
      ))}
    </div>
  );
}

// A volume, 0 to 10: [what it's at, change it]. While it's being dragged the room is a step behind, so for
// a moment it goes by the finger.
export function useVolume(name, value) {
  const [mine, setMine] = useState(null);
  useEffect(() => { if (mine === null) return undefined; const t = setTimeout(() => setMine(null), 700); return () => clearTimeout(t); }, [mine]);
  return [mine ?? value, (e) => { const v = Number(e.target.value); setMine(v); socket.emit('host:radio', { volume: { [name]: v } }); }];
}
function Slider({ label, name, value }) {
  const [now, change] = useVolume(name, value);
  return <label><span>{label}</span><input type="range" min="0" max="10" step="1" value={now} onChange={change} /><b>{now}</b></label>;
}
export function Volume({ radio }) {
  return <div className="vols"><Slider label="Everything" name="all" value={radio.volume.all} /><Slider label="Music" name="music" value={radio.volume.music} /></div>;
}

export function Tuner({ st }) {
  const { on, djs, band, shuffle, tune, level } = st.radio;
  const am = band === 'am';
  const mixing = on && shuffle;
  return (
    <div className="tuner">
      <Volume radio={st.radio} />
      <BandSwitch radio={st.radio} />
      <button className="btn go" role="switch" aria-checked={on} onClick={send('host:radio', { on: !on })}>{on ? 'Turn music off' : 'Turn music on'}</button>
      {on && !am && <button className="btn" role="switch" aria-checked={djs} onClick={send('host:radio', { djs: !djs })}>{djs ? 'Turn DJs off' : 'Turn DJs on'}</button>}
      {on && am && <p>DJs and hosts keep quiet for the songs. A game always starts on FM.</p>}
      {on && level === 'off' && <p>Quiet right now, so you can listen. Music comes back after this.</p>}
      <ul>
        <li className="tuner-mix">
          <button aria-pressed={mixing} onClick={send('host:radio', { shuffle: !mixing })}>
            <i><Mix /></i><span><b>Shuffle</b><small>{mixing ? `Now: ${stationOf(tune)?.name}` : am ? 'The songs in any order' : 'Another station after every song'}</small></span>
          </button>
        </li>
        {onBand(band).map((s) => (
          <li key={s.id}>
            <button aria-pressed={on && !shuffle && tune === s.id} onClick={send('host:radio', { tune: s.id })}>
              <i>{freqText(s)}</i><span><b>{s.name}</b><small>{s.kind}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The small button in the corner, and the sheet behind it.
export function HostRemote({ st, me, game }) {
  const [open, setOpen] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [hint, setHint] = useState(null); // 'holding' | 'short': a tap has to say why nothing opened
  const holdTimer = useRef(null);
  const paused = st.timer.paused;
  // When the whole screen is there to be slapped, a touch must not open this:
  // the game asks for a press and hold instead.
  const hold = !!game?.holdRemote?.(st);
  const stop = () => { const was = holdTimer.current; clearTimeout(was); holdTimer.current = null; return !!was; };
  const letGo = () => { if (stop()) setHint('short'); };
  const opener = hold ? {
    onPointerDown: () => { stop(); setHint('holding'); holdTimer.current = setTimeout(() => { stop(); setHint(null); setOpen(true); }, 600); },
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onPointerLeave: letGo,
    onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => { if (e.detail === 0) setOpen(true); }, // keyboard
  } : { onClick: () => setOpen(true) };
  useEffect(() => () => { stop(); setHint(null); }, [hold, paused]);
  useEffect(() => {
    if (hint !== 'short') return undefined;
    const t = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(t);
  }, [hint]);
  const playing = !isBetween(st.phase);
  return (
    <>
      {paused && !open && <div className="bar"><p>Paused.</p><button className="btn go" onClick={send('host:resume')}>Resume</button></div>}
      {!paused && <button className="remote" aria-label="Host controls" {...opener}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v3H3z M3 6l5 4 4-7 4 7 5-4-2 10H5z" /></svg></button>}
      {!paused && hint && <span className={`remote-hint ${hint}`} role="status">{hint === 'holding' ? 'Keep holding' : 'Hold to open'}</span>}
      {/* between games there's room for the radio next to the crown; in a game it's behind it */}
      {!playing && <button className="radio-btn" onClick={() => setTuning(true)}><Note /><span>{tunedTo(st)}</span></button>}
      {tuning && <Sheet title="Radio" onClose={() => setTuning(false)}><Tuner st={st} /></Sheet>}
      {open && (
        <Sheet title="Host controls" onClose={() => setOpen(false)}>
          <Controls st={st} me={me} game={game} playing={playing} onClose={() => setOpen(false)} onRadio={() => { setOpen(false); setTuning(true); }} />
        </Sheet>
      )}
    </>
  );
}

// A bot's phone in its own window, so several fit next to each other. The key is
// behind the #, which browsers never send anywhere.
const openSeat = (st, id, token) => window.open(`/play?room=${st.roomCode}#seat=${token}`, `pb-${st.roomCode}-${id}`, 'popup,width=390,height=780');

// What's behind the crown. me: the host's seat, or null on the PC, which isn't a player.
// seats: the keys to the bots' phones, only on the PC of a dev room.
export function Controls({ st, me, game, playing, seats, onClose, onRadio }) {
  const [sure, setSure] = useState(null); // the action waiting for a second tap
  useEffect(() => setSure(null), [st.phase]);
  const paused = st.timer.paused;
  const tap = me ? 'Tap' : 'Click';
  const run = (type, payload, close = true) => () => { socket.emit(type, payload); setSure(null); if (close) onClose(); };
  const twice = (key, text, ask, type, payload, close) => (
    <button className={`btn ${sure === key ? 'danger' : ''}`} onClick={sure === key ? run(type, payload, close) : () => setSure(key)}>{sure === key ? ask : text}</button>
  );
  const others = st.players.filter((p) => p.id !== me?.playerId);
  const bots = st.players.filter((p) => p.bot).length;
  const free = st.maxPlayers - st.players.length;
  return (
    <>
      {playing && (
        <div className="stack">
          <button className="btn go" onClick={run(paused ? 'host:resume' : 'host:pause')}>{paused ? 'Resume' : 'Pause'}</button>
          {twice('skip', game?.skipLabel?.(st) ?? 'Skip ahead', `Sure? ${tap} again`, 'host:skip')}
          {twice('end', 'End this game', `End it for everyone? ${tap} again`, 'host:end')}
          {twice('games', <><Arrow />Back to all games</>, `${st.tour ? 'End Total Panic' : 'Stop this game'}? ${tap} again`, 'host:picker')}
        </div>
      )}
      {st.phase === 'STANDINGS' && <BackToGames />}
      {playing && <button className="btn" onClick={onRadio}>Radio: {tunedTo(st)}</button>}
      {others.length > 0 && <h3>Players</h3>}
      <ul className="p-people">
        {others.map((p) => (
          <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
            <span>{p.name}{p.id === st.hostId && <small>host</small>}{!p.connected && <small>asleep</small>}{p.bot && <small>{p.driven ? 'you' : 'bot'}</small>}</span>
            {seats?.[p.id] && <button className="btn" onClick={() => openSeat(st, p.id, seats[p.id])}>{p.driven ? 'Phone is open' : 'Open phone'}</button>}
            {!p.bot && p.connected && p.id !== st.hostId && twice(`give${p.id}`, 'Make host', 'Sure?', 'host:give', { playerId: p.id })}
            {twice(`kick${p.id}`, 'Remove', 'Sure?', 'host:kick', { playerId: p.id }, false)}
          </li>
        ))}
      </ul>
      {st.dev && (
        <>
          <h3>Dev mode</h3>
          {!playing && (
            <div className="row">
              <button className="btn" disabled={!bots} onClick={run('host:bots', { count: bots - 1 }, false)}>1 bot less</button>
              <button className="btn" disabled={free <= 0} onClick={run('host:bots', { count: bots + 1 }, false)}>1 bot more</button>
              {st.minPlayers > st.players.length && <button className="btn" onClick={run('host:bots', { count: bots + st.minPlayers - st.players.length }, false)}>Fill to {st.minPlayers}</button>}
              <button className="btn" disabled={free <= 0} onClick={run('host:bots', { count: bots + free }, false)}>Fill to {st.maxPlayers}</button>
              <button className="btn" disabled={!bots} onClick={run('host:bots', { count: 0 }, false)}>No bots</button>
            </div>
          )}
          <div className="row">
            <button className="btn" aria-pressed={st.botsPaused} onClick={run('host:botsPause', { on: !st.botsPaused }, false)}>Bots: {st.botsPaused ? 'paused' : 'playing'}</button>
            <button className="btn" aria-pressed={st.devFast} onClick={run('host:devFast', { on: !st.devFast }, false)}>Fast timers: {st.devFast ? 'on' : 'off'}</button>
          </div>
        </>
      )}
    </>
  );
}

export function Sheet({ title, onClose, children }) {
  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button className="btn" onClick={onClose}>Done</button></header>
        {children}
      </div>
    </div>
  );
}

// Hosting from the PC that shows the TV page: whoever is at the mouse can run the
// room, next to the host's phone. The crown is only there while the mouse is in
// use, so a TV without one looks like nothing changed.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { BackToGames, Bots, Controls, EndTools, Settings, Sheet, Tuner } from '../play/HostRemote.jsx';

const IDLE_MS = 3000;
const send = (type, payload) => () => socket.emit(type, payload);

// True while someone is using the mouse, or just did.
export function useMouse() {
  const [awake, setAwake] = useState(false);
  const at = useRef(null);
  useEffect(() => {
    let timer;
    const wake = (e) => {
      // Browsers also send a move when the page changes under a mouse lying still.
      const here = `${e.screenX},${e.screenY}`;
      if (e.type === 'pointermove' && (at.current === null || at.current === here)) { at.current = here; return; }
      at.current = here;
      setAwake(true);
      clearTimeout(timer);
      timer = setTimeout(() => setAwake(false), IDLE_MS);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    return () => { clearTimeout(timer); window.removeEventListener('pointermove', wake); window.removeEventListener('pointerdown', wake); };
  }, []);
  return awake;
}

// Bar mode: phones join over the internet, on their own cell data. Turning it off
// drops everyone who came in that way, so that takes a second click.
export function BarSwitch() {
  const bar = useGame((s) => s.tv?.bar) ?? 'off';
  const [sure, setSure] = useState(false);
  useEffect(() => { setSure(false); }, [bar]);
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const click = () => {
    if (bar === 'off') socket.emit('host:bar', { on: true });
    else if (bar === 'opening' || sure) socket.emit('host:bar', { on: false });
    else setSure(true);
  };
  return (
    <button className={`btn bar-switch ${bar === 'on' ? (sure ? 'danger' : 'go') : ''}`} onClick={click}>
      <b>{sure ? 'Turn it off?' : { off: 'Bar mode', opening: 'Opening…', on: 'Bar mode is on' }[bar]}</b>
      <span>{sure ? 'Phones on cell data drop out' : { off: 'Let phones join without wifi', opening: 'Click to cancel', on: 'Phones can join from anywhere' }[bar]}</span>
    </button>
  );
}

// open: null, 'crown' or 'radio'.
export default function PcHost({ st, game, open, setOpen }) {
  const seats = useGame((s) => s.devSeats);
  const close = () => setOpen(null);
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const lobby = st.phase === 'LOBBY';
  const ended = st.phase === 'GAME_END';
  const playing = !['PICK', 'LOBBY', 'COUNTDOWN', 'GAME_END'].includes(st.phase);
  useEffect(close, [playing]); // a game starting is worth watching
  const extras = playing ? game?.hostExtras?.(st) ?? [] : [];
  return (
    <>
      <button className="pc-crown" aria-label="Host controls" onClick={() => setOpen('crown')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v3H3z M3 6l5 4 4-7 4 7 5-4-2 10H5z" /></svg></button>
      {open === 'radio' && <Sheet title="Radio" onClose={close}><Tuner st={st} /></Sheet>}
      {open === 'crown' && (
        <Sheet title="Host controls" onClose={close}>
          {lobby && (
            <>
              <div className="row">
                {!st.blocked && <button className="btn go" onClick={send('host:start')}>Start now</button>}
                <BackToGames />
              </div>
              {!st.dev && <Bots st={st} />}
              <Settings st={st} />
            </>
          )}
          {ended && <EndTools className="row" />}
          {extras.length > 0 && <div className="row">{extras.map((x) => <button key={x.type} className="btn" onClick={() => { socket.emit(x.type); close(); }}>{x.label}</button>)}</div>}
          <Controls st={st} me={null} game={game} playing={playing} seats={st.dev ? seats : null} onClose={close} onRadio={() => setOpen('radio')} />
          <BarSwitch />
          {st.phase === 'PICK' && <button className="btn" onClick={send('host:dev', { on: !st.dev })}>{st.dev ? 'Turn dev mode off' : 'Dev mode: test with bots'}</button>}
        </Sheet>
      )}
    </>
  );
}

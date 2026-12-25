// Hosting from the PC that shows the TV page: whoever is at the mouse can run the
// room, next to the host's phone. The crown is only there while the mouse is in
// use, so a TV without one looks like nothing changed.
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { useGame } from '../store.js';
import { isBetween } from '../phases.js';
import { BackToGames, Bots, Controls, EndTools, Settings, Sheet, SwapGame, Tuner } from '../play/HostRemote.jsx';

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

// Camping mode: this computer makes its own wifi (server/camp.js). Turning it on or
// off cuts off every phone that's in, so both take a second click.
export function CampSwitch() {
  const camp = useGame((s) => s.tv?.camp?.state);
  const [sure, setSure] = useState(false);
  useEffect(() => { setSure(false); }, [camp]);
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(false), 6000); return () => clearTimeout(t); }, [sure]);
  if (!camp) return null; // only on Linux so far
  const click = () => {
    if (camp === 'opening') socket.emit('host:camp', { on: false });
    else if (sure) socket.emit('host:camp', { on: camp === 'off' });
    else setSure(true);
  };
  return (
    <button className={`btn bar-switch ${sure ? 'danger' : camp === 'on' ? 'go' : ''}`} onClick={click}>
      <b>{sure ? (camp === 'on' ? 'Turn it off?' : 'Turn it on?') : { off: 'Camping mode', opening: 'Making the wifi…', on: 'Camping mode is on' }[camp]}</b>
      <span>{sure ? (camp === 'on' ? 'Every phone drops out' : 'This computer goes offline') : { off: 'No internet? Make our own wifi', opening: 'Click to cancel', on: 'Phones join our own wifi' }[camp]}</span>
    </button>
  );
}

// Browsers only allow this from a click, so the page can't start out full screen.
function FullScreen() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const check = () => setFull(!!document.fullscreenElement); // Esc leaves it too
    document.addEventListener('fullscreenchange', check);
    return () => document.removeEventListener('fullscreenchange', check);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const click = () => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const label = full ? 'Leave full screen' : 'Full screen';
  return (
    <button className="pc-crown pc-full" aria-label={label} onClick={click}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={full ? 'M7 2h3v8H2V7h5z M14 2h3v5h5v3h-8z M2 14h8v8H7v-5H2z M14 14h8v3h-5v5h-3z' : 'M2 2h8v3H5v5H2z M14 2h8v8h-3V5h-5z M2 14h3v5h5v3H2z M19 14h3v8h-8v-3h5z'} /></svg>
      <span>{label}</span>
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
  const playing = !isBetween(st.phase) && !ended;
  useEffect(close, [playing]); // a game starting is worth watching
  const extras = playing ? game?.hostExtras?.(st) ?? [] : [];
  return (
    <>
      <FullScreen />
      <button className="pc-crown" aria-label="Settings and host controls" onClick={() => setOpen('crown')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v3H3z M3 6l5 4 4-7 4 7 5-4-2 10H5z" /></svg><span>Settings and host controls</span></button>
      {open === 'radio' && <Sheet title="Radio" onClose={close}><Tuner st={st} /></Sheet>}
      {open === 'crown' && (
        <Sheet title="Host controls" onClose={close}>
          {lobby && (
            <>
              <div className="row">
                {!st.blocked && <button className="btn go" onClick={send('host:start')}>Start now</button>}
                {st.tour && <SwapGame />}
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
          <CampSwitch />
          {st.phase === 'PICK' && <button className="btn" onClick={send('host:dev', { on: !st.dev })}>{st.dev ? 'Turn dev mode off' : 'Dev mode: test with bots'}</button>}
        </Sheet>
      )}
    </>
  );
}

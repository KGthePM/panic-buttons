// Pieces the TV and the phones share.
import { useEffect } from 'react';
import { useGame } from './store.js';
import { TeamBadge } from './teams/teams.jsx';

// Ten player colors, one per seat. The server hands them out.
export const PLAYER_COLORS = [
  '#FFB547', '#6CF5B0', '#B49CFF', '#6FB6FF', '#FF8A6B',
  '#C8F560', '#FF8FC8', '#3CD6C6', '#E8D2A6', '#E9E9F0',
];
export const playerIn = (st, id) => st?.players?.find((p) => p.id === id) ?? null;
export function colorOf(st, id) {
  const p = playerIn(st, id);
  return p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : '#A3A3B8';
}

export function PlayerChip({ st, id, children, className = '' }) {
  const p = playerIn(st, id);
  return (
    <span className={`chip ${p?.connected === false ? 'offline' : ''} ${className}`} style={{ '--pc': colorOf(st, id) }}>
      <TeamBadge st={st} id={id} />
      <span className="chip-name">{p?.name ?? '?'}</span>
      {children}
    </span>
  );
}

// Nobody should mistake a test room for a real one.
export const DevLabel = () => <div className="dev-label">Dev</div>;

// Each notice clears by itself after 3 seconds.
export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const drop = useGame((s) => s.dropToast);
  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => drop(t.id), Math.max(0, 3000 - (Date.now() - t.id))));
    return () => timers.forEach(clearTimeout);
  }, [toasts]);
  return (
    <div className="toasts" role="status">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.kind ?? ''}`}>{t.text}</div>)}
    </div>
  );
}

// The big red button: a dome on a yellow-and-black collar. On phones it's
// pressed, on the TV it's watched.
export function RedButton({ down = false, children, onPress, label, className = '' }) {
  const Tag = onPress ? 'button' : 'div';
  const press = (e) => { if (e.isPrimary !== false) onPress(e); };
  return (
    <Tag
      className={`red ${down ? 'down' : ''} ${className}`}
      {...(onPress ? { type: 'button', onPointerDown: press, onClick: (e) => { if (e.detail === 0) onPress(e); }, 'aria-label': label } : {})}
    >
      <span className="red-collar" />
      <span className="red-dome"><span className="red-text">{children}</span></span>
    </Tag>
  );
}

// Who made it, and which build this is.
export const Credit = () => <footer className="credit">Made by PineCompute · v{__APP_VERSION__}</footer>;

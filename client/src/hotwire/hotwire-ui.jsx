// Hot Wire visuals shared by the TV and the phones.
import { useEffect, useRef, useState } from 'react';

export const BOLT = 'M14 0 L2 18 H10 L7 32 L20 12 H12 Z';

// Lives, one bolt each. `popped` marks the one that was just lost.
export function Lives({ n = 0, max = 0, popped = false, className = '' }) {
  return (
    <span className={`hw-lives ${className}`} role="img" aria-label={`${n} of ${max} ${max === 1 ? 'life' : 'lives'}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 22 32" className={i < n ? 'on' : i === n && popped ? 'popped' : ''}><path d={BOLT} /></svg>
      ))}
    </span>
  );
}

const BOOM_SHOW_MS = 2_500;
// With two wires, the first boom comes while the round goes on. This is that
// boom for as long as it should be on screen, else null. A reload stays quiet.
export function useEarlyBoom(st) {
  const count = st.phase === 'LIVE' ? st.booms?.length ?? 0 : 0;
  const seen = useRef(count);
  const [shown, setShown] = useState(null);
  useEffect(() => {
    const more = count > seen.current;
    seen.current = count;
    if (!more) return undefined;
    setShown({ boom: st.booms[count - 1], key: `${st.round}-${count}` });
    const t = setTimeout(() => setShown(null), BOOM_SHOW_MS);
    return () => clearTimeout(t);
  }, [count, st.round]);
  return st.phase === 'LIVE' ? shown : null;
}

export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const nameIn = (st, id) => st.players.find((p) => p.id === id)?.name ?? 'Someone who left';
export const livesLeft = (n) => `${n} ${n === 1 ? 'life' : 'lives'} left`;

// The rules in three lines, same on every phone.
export function howToWire(easy) {
  return [
    { b: 'Got the wire?', t: easy ? 'Your phone lights up. Hit Pass.' : 'Your phone lights up. Watch the pattern, then draw it.' },
    { b: 'Get rid of it.', t: 'Pick who gets it next. Be quick.' },
    { b: 'Nobody sees the fuse.', t: 'If it blows on you, you lose a life. Last one standing wins.' },
  ];
}

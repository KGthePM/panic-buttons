// One reel of the slot machine: station icons fly by, then yours clunks in.
import { useEffect, useState } from 'react';
import { StationIcon } from './art.jsx';
import { JOBS } from './mayday-ui.js';
import { jobOf } from './mayday-state.js';

const ALL = Object.keys(JOBS);
// keys: the stations it lands on. Shown at once if ms is 0 (a reload in the middle).
export function useLanded(ms) {
  const [landed, setLanded] = useState(ms <= 0);
  useEffect(() => {
    if (ms <= 0) return undefined;
    const t = setTimeout(() => setLanded(true), ms);
    return () => clearTimeout(t);
  }, []);
  return landed;
}
export function Reel({ keys, landed }) {
  if (landed) return <div className="md-reel landed">{keys.map((k) => <StationIcon key={k} job={jobOf(k)} />)}</div>;
  return <div className="md-reel"><div className="md-strip">{[...ALL, ...ALL].map((job, i) => <StationIcon key={i} job={job} />)}</div></div>;
}

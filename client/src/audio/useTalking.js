// Is this host talking right now? For the ones who are on screen and move their mouth.
import { useEffect, useState } from 'react';
import { listenHost } from './host.js';

export function useTalking(who) {
  const [talking, setTalking] = useState(false);
  useEffect(() => listenHost((line) => setTalking(line?.who === who)), []);
  return talking;
}

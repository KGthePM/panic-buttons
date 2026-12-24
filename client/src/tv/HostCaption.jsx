// What the show host is saying, for a loud room.
import { useEffect, useState } from 'react';
import { listenHost } from '../audio/host.js';
import './host.css';

// "Sebastian", but "Other Lefty", and "Dante, in a jar".
const short = (who) => (who.startsWith('The ') ? who.slice(4) : who.split(' ')[0] + (who.split(',')[1] ? `,${who.split(',')[1]}` : ''));

export default function HostCaption({ className = '' }) {
  const [line, setLine] = useState(null);
  useEffect(() => listenHost(setLine), []);
  if (!line) return null;
  return <p className={`host-line ${className}`} data-who={line.who}><b>{short(line.who)}</b><span>{line.text}</span></p>;
}

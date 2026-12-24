// What the show host is saying, for a loud room.
import { useEffect, useState } from 'react';
import { listenHost } from '../audio/host.js';
import './host.css';

export default function HostCaption({ className = '' }) {
  const [line, setLine] = useState(null);
  useEffect(() => listenHost(setLine), []);
  if (!line) return null;
  return <p className={`host-line ${className}`} data-who={line.who}><b>{line.who.split(' ')[0]}</b><span>{line.text}</span></p>;
}

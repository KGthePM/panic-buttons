// The radio on the TV: what's on. A click opens the stations.
import { useEffect, useState } from 'react';
import { listenOnAir } from '../audio/music.js';
import { listenDj } from '../audio/djs.js';
import { DIAL, STATIONS, dialPct, stationOf } from '../audio/stations.js';

const MARKS = [];
for (let f = DIAL[0] + 2; f < DIAL[1]; f += 8) MARKS.push(f);

export default function Radio({ radio, onOpen, small = false }) {
  const [onAir, setOnAir] = useState(false);
  const [dj, setDj] = useState(null); // who's talking
  useEffect(() => listenOnAir(setOnAir), []);
  useEffect(() => listenDj(setDj), []);
  const station = radio.on ? stationOf(radio.tune) : null;
  const name = station?.name ?? (radio.on ? 'No music' : 'Radio off');
  const cls = `radio ${small ? 'small' : ''} ${onAir ? 'on-air' : ''}`;
  if (small) return <button className={cls} onClick={onOpen}><i className="radio-light" /><b>{name}</b></button>;
  return (
    <button className={cls} onClick={onOpen}>
      <div className="radio-top"><div className="radio-grille" aria-hidden="true" /><span className="radio-air">On air</span></div>
      <div className="radio-dial" aria-hidden="true">
        {MARKS.map((m) => <span key={m} style={{ left: `${dialPct(m)}%` }}>{m}</span>)}
        {STATIONS.map((s) => <i key={s.id} style={{ left: `${dialPct(s.freq)}%` }} />)}
        <em style={{ left: `${station ? dialPct(station.freq) : 1}%` }} />
      </div>
      <b className="radio-name">{name}</b>
      <p>{station ? dj ?? station.kind : 'The host has the dial.'}</p>
    </button>
  );
}

// The radio on the TV. It only shows what's on: the host tunes it.
import { useEffect, useState } from 'react';
import { listenOnAir } from '../audio/music.js';
import { DIAL, STATIONS, dialPct, stationOf } from '../audio/stations.js';

const MARKS = [];
for (let f = DIAL[0] + 2; f < DIAL[1]; f += 8) MARKS.push(f);

export default function Radio({ radio, small = false }) {
  const [onAir, setOnAir] = useState(false);
  useEffect(() => listenOnAir(setOnAir), []);
  const station = radio.on ? stationOf(radio.tune) : null;
  const name = station?.name ?? (radio.on ? 'No music' : 'Radio off');
  const cls = `radio ${small ? 'small' : ''} ${onAir ? 'on-air' : ''}`;
  if (small) return <div className={cls}><i className="radio-light" /><b>{name}</b></div>;
  return (
    <div className={cls}>
      <div className="radio-top"><div className="radio-grille" aria-hidden="true" /><span className="radio-air">On air</span></div>
      <div className="radio-dial" aria-hidden="true">
        {MARKS.map((m) => <span key={m} style={{ left: `${dialPct(m)}%` }}>{m}</span>)}
        {STATIONS.map((s) => <i key={s.id} style={{ left: `${dialPct(s.freq)}%` }} />)}
        <em style={{ left: `${station ? dialPct(station.freq) : 1}%` }} />
      </div>
      <b className="radio-name">{name}</b>
      <p>{station ? station.kind : 'The host has the dial.'}</p>
    </div>
  );
}

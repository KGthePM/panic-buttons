// The radio on the TV: what's on. Point at it with a mouse and its face turns into
// the controls, in the same place and the same size. A click opens all of it.
import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import { listenOnAir } from '../audio/music.js';
import { listenDj } from '../audio/djs.js';
import { DIALS, dialPct, nextTo, onBand, stationOf } from '../audio/stations.js';
import { BandSwitch, useVolume } from '../play/HostRemote.jsx';

const Arrow = ({ back }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={back ? 'M17 4v16L6 12z' : 'M7 4v16l11-8z'} /></svg>;
const Speaker = ({ off }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" />{off ? <path className="line" d="m16.5 9 5 6m0-6-5 6" /> : <path className="line" d="M16.5 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13" />}</svg>;

export default function Radio({ radio, onOpen, small = false }) {
  const [onAir, setOnAir] = useState(false);
  const [dj, setDj] = useState(null); // who's talking
  const [loud, setLoud] = useVolume('all', radio.volume.all);
  useEffect(() => listenOnAir(setOnAir), []);
  useEffect(() => listenDj(setDj), []);
  const { band } = radio;
  const other = band === 'fm' ? 'am' : 'fm';
  const station = radio.on ? stationOf(radio.tune) : null;
  const name = station?.name ?? (radio.on ? 'No music' : 'Radio off');
  // The controls sit on the radio, and only the rest of it opens the tuner.
  const send = (patch) => (e) => { e.stopPropagation(); socket.emit('host:radio', patch); };
  const step = (by) => <button className="radio-key" aria-label={by < 0 ? 'Previous' : 'Next'} onClick={send({ tune: nextTo(band, radio.tune, by).id })}><Arrow back={by < 0} /></button>;
  const volume = (
    <label className="radio-vol" onClick={(e) => e.stopPropagation()}>
      <Speaker off={loud === 0} /><input type="range" min="0" max="10" step="1" aria-label="Volume" value={loud} onChange={setLoud} />
    </label>
  );
  const cls = `radio ${small ? 'small' : ''} ${onAir ? 'on-air' : ''}`;
  if (small) {
    return (
      <div className={cls} onClick={onOpen}>
        <i className="radio-light" />
        <button className="radio-key" aria-label={`Switch to ${other.toUpperCase()}`} onClick={send({ band: other })}>{band.toUpperCase()}</button>
        {step(-1)}<button className="radio-name">{name}</button>{step(1)}
        {volume}
      </div>
    );
  }
  return (
    <div className={cls} onClick={onOpen}>
      <div className="radio-swap">
        <div className="radio-top"><div className="radio-grille" aria-hidden="true" /><span className="radio-band">{band.toUpperCase()}</span><span className="radio-air">On air</span></div>
        <div onClick={(e) => e.stopPropagation()}><BandSwitch radio={radio} /></div>
      </div>
      <div className="radio-dial" aria-hidden="true">
        {DIALS[band].marks.map((m) => <span key={m} style={{ left: `${dialPct(band, m)}%` }}>{m}</span>)}
        {onBand(band).map((s) => <i key={s.id} style={{ left: `${dialPct(band, s.freq)}%` }} />)}
        <em style={{ left: `${station ? dialPct(band, station.freq) : 1}%` }} />
      </div>
      <div className="radio-row">{step(-1)}<button className="radio-name">{name}</button>{step(1)}</div>
      <div className="radio-swap"><p>{station ? dj ?? station.kind : 'The host has the dial.'}</p>{volume}</div>
    </div>
  );
}

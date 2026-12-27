// Pamela, Dante and Brisket on the TV, on top of whatever is there: between the rounds and
// at the end, never while people work. Pamela is a small screen with a polite smile.
import { useEffect, useState } from 'react';
import { listenHost } from '../audio/host.js';
import { Jar } from '../highmoon/figures.jsx';
import { H, W } from './ufo-state.js';
import { Cow, INK, LINE } from './art.jsx';

const DANTE = '#FFC61A';
export const isDad = (who) => !!who?.startsWith("Nigel's dad");
// Who is talking now.
export function useSpeaker() {
  const [who, setWho] = useState(null);
  useEffect(() => listenHost((line) => setWho(line?.who ?? null)), []);
  return who;
}

// When somebody calls, their call is on her screen.
const Pamela = ({ who }) => (
  <g className={who === 'Pamela' ? 'uf-pam on' : 'uf-pam'}>
    <g {...LINE}><path d="M0 -84V-112" strokeWidth="8" /><circle className="uf-pam-lamp" cy="-120" r="11" fill="#FF8FC8" /><rect x="-124" y="-88" width="248" height="176" rx="38" fill="#F0E4C4" strokeWidth="10" /><rect x="-100" y="-66" width="200" height="124" rx="24" fill="#17352E" /></g>
    {isDad(who)
      ? <g className="uf-pam-call" fill="none" stroke="#6CF5B0" strokeWidth="12" strokeLinecap="round"><path d="M-34 -28Q-50 -8 -24 20Q6 44 26 24L10 6L-4 14Q-16 6 -20 -8L-10 -20L-26 -38Z" fill="#6CF5B0" strokeWidth="4" strokeLinejoin="round" /><path d="M14 -20Q26 -12 26 2M26 -40Q50 -24 48 6" /></g>
      : <g className="uf-pam-face" fill="none" stroke="#6CF5B0" strokeWidth="11" strokeLinecap="round"><path className="uf-pam-eyes" d="M-52 -22Q-40 -36 -28 -22M28 -22Q40 -36 52 -22" /><path className="uf-pam-smile" d="M-38 14Q0 44 38 14" /><path className="uf-pam-mouth" d="M-30 14Q0 6 30 14Q22 42 0 42Q-22 42 -30 14Z" fill="#6CF5B0" strokeWidth="4" /></g>}
    <g fill={INK}>{[-24, 0, 24].map((x) => <circle key={x} cx={x} cy="73" r="4.5" />)}</g>
  </g>
);
const Dante = ({ who, slides }) => <g className={slides ? 'uf-slides' : ''}><g className={who?.startsWith('Dante') ? 'uf-chat' : ''}><Jar color={DANTE} /></g></g>;
const Shelf = () => <g {...LINE}><path d="M-120 14V48M120 14V48" strokeWidth="10" /><rect x="-158" y="0" width="316" height="22" rx="8" fill="#8A5A33" strokeWidth="8" /><path d="M-154 0V-16M154 0V-16" strokeWidth="10" /></g>;

// Where everybody is. In the ship: on the wall, left and right of the big words.
const at = (x, y, k, a = 0) => `translate(${x} ${y}) rotate(${a}) scale(${k})`;
export default function Hosts({ st, who }) {
  const { phase, outcome } = st;
  const ends = phase === 'OVER' || phase === 'GAME_END';
  // After a round that went well there's nothing to say.
  if (!st.radio.djs || !(['INTRO', 'PRESS', 'REST'].includes(phase) || (ends && ['home', 'boom'].includes(outcome)))) return null;
  const over = phase === 'OVER';
  let cast;
  if (!ends) {
    const cow = phase === 'REST' && !st.fly; // before that she's on the floor, and later at the window
    const slides = phase === 'PRESS' || (phase === 'REST' && (st.left ?? 0) > 0 && st.left < 30_000);
    cast = (
      <>
        <g transform="translate(202 330) scale(.76)"><Shelf /><g transform={`translate(${cow ? -86 : 0} -2)`}><Dante who={who} slides={slides} /></g>{cow && <g transform="translate(76 -2) scale(.72)"><g className={who === 'Brisket' ? 'uf-chat' : ''}><Cow /></g></g>}</g>
        <g transform={at(1_752, 270, 0.74)}><Pamela who={who} /></g>
      </>
    );
  } else if (outcome === 'home') {
    // He stands on her screen when everybody has climbed out: that's the end of the story.
    cast = over
      ? <><g transform={at(1_700, 560, 0.9)}><Pamela who={who} /></g><g transform={at(1_440, 850, 1)}><Dante who={who} /></g></>
      : <g transform={at(1_330, 520, 0.7)}><path d="M0 90V240" {...LINE} strokeWidth="22" /><Pamela who={who} /><g transform="translate(-54 -90)"><Dante who={who} /></g></g>;
  } else {
    cast = <g className={over ? 'uf-late' : ''}><g transform={at(over ? 1_700 : 1_376, 170, over ? 0.8 : 0.6)}><g className="uf-float"><Pamela who={who} /></g></g><g transform={at(over ? 400 : 1_118, over ? 250 : 345, over ? 1 : 0.8)}><g className="uf-float" style={{ animationDelay: '-2.4s' }}><g transform="rotate(16) translate(0 60)"><Dante who={who} /></g></g></g></g>;
  }
  return <svg className="uf-hosts" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{cast}</svg>;
}

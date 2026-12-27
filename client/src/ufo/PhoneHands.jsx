// This UFO Will Blow on the phone, round 2: a touchpad. Slide to move your hand on the
// TV, tap to grab, tap again to let go. Nothing to aim at, so your eyes stay on the TV.
import { useEffect, useMemo, useRef } from 'react';
import { useGame } from '../store.js';
import { useServerTime } from '../useServerTime.js';
import { vibrate } from '../audio/sound.js';
import { playerIn } from '../ui.jsx';
import { nameIn } from '../words.js';
import { makePad } from './hands-state.js';
import { goalText } from './ufo-ui.js';
import { Hand } from './art.jsx';
import { playNope, playPlop, playReady } from './ufoSounds.js';

const DIZZY_MS = 1_200;

export default function PhoneHands({ st, id, send }) {
  const box = useRef(null);
  const live = useRef(false);
  live.current = !st.timer.paused;
  const pad = useMemo(() => makePad({ send, now: () => performance.now(), later: (fn, ms) => setTimeout(fn, ms) }), []);
  useEffect(() => { if (st.timer.paused) pad.drop(); }, [st.timer.paused]);
  const unit = (e) => { const { width } = box.current.getBoundingClientRect(); return [e.pointerId, (e.clientX / width) * 390, (e.clientY / width) * 390]; };
  const down = (e) => { if (!live.current || e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); pad.down(...unit(e)); };
  const move = (e) => { if (live.current) for (const p of e.nativeEvent.getCoalescedEvents?.().slice(-1) ?? [e]) pad.move(e.pointerId, ...unit(p).slice(1)); };
  const up = (e) => { if (e.type === 'pointercancel') pad.drop(); else pad.up(e.pointerId); };

  const goal = st.hands?.goals[id] ?? { code: 'wait' };
  const shut = !!st.hands?.jobs.some((j) => j.slots.some((s) => s.by === id));
  const fx = useGame((s) => s.ufo.fx);
  const now = useServerTime(fx.map((e) => e.at + DIZZY_MS));
  const dizzy = fx.some((e) => e.what === 'ouch' && e.who.includes(id) && now - e.at < DIZZY_MS);
  const last = fx.at(-1);
  const seen = useRef(last?.id ?? 0);
  useEffect(() => {
    if (!last || last.id === seen.current) return;
    for (const e of fx) {
      if (e.id <= seen.current) continue;
      if (e.what === 'ouch' && e.who.includes(id)) { vibrate([200, 60, 300]); playNope(1); }
      if (e.what === 'grab' && e.by === id) { vibrate(35); playPlop(0.7); }
      if ((e.what === 'plugged' || e.what === 'putin') && e.by === id) { vibrate(60); playReady(0.7); }
      if ((e.what === 'under' || e.what === 'slip') && e.by === id) { vibrate([40, 40, 40]); playNope(0.7); }
    }
    seen.current = last.id;
  }, [last?.id]);
  useEffect(() => { if (goal.code === 'tired') vibrate([60, 60, 60, 60, 60]); }, [goal.code]);
  return (
    <div className={`uf-pad ${shut ? 'shut' : ''} ${dizzy ? 'dizzy' : ''}`} data-goal={goal.code}>
      <h1 aria-live="polite">{dizzy ? 'Ouch!' : goalText(goal, (who) => nameIn(st, who))}</h1>
      <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg viewBox="-70 -75 140 130" aria-hidden="true"><g className="uf-hand" data-how={shut ? 1 : 0}><Hand look={playerIn(st, id)?.color ?? 0} /></g></svg>
        <p>{shut ? 'Tap to let go' : <>Slide to move<br />Tap to grab</>}</p>
        {st.timer.paused && <div className="uf-cover"><h1>Paused</h1></div>}
      </div>
    </div>
  );
}

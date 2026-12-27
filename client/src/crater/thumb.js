// Crater Crashers: what the right thumb means. A tap jumps, a swipe up or down changes lanes,
// and a longer swipe changes more than one. From the driving mockup: the owner liked how it
// feels, so be careful with these numbers. No DOM in here.
export const THUMB = {
  still: 90, // ms. A thumb that hasn't moved by then is a jump, without waiting for it to lift
  moves: 9, // px. This much is the start of a swipe
  lane: 24, // the first lane
  more: 60, // and every one after it
};

export function makeThumb({ jump, lane, later = setTimeout, never = clearTimeout }) {
  let on = null; // { id, y, moving, used, timer }
  const hop = () => { if (on && !on.used) { on.used = true; jump(); } };
  const clear = () => { if (on) never(on.timer); on = null; };
  return {
    down(id, y) {
      clear();
      on = { id, y, moving: false, used: false, timer: later(() => { if (on?.id === id && !on.moving) hop(); }, THUMB.still) };
    },
    move(id, y) {
      if (on?.id !== id || (on.used && !on.moving)) return; // it has jumped: lift it first
      const far = y - on.y;
      if (Math.abs(far) > THUMB.moves) on.moving = true;
      if (Math.abs(far) <= (on.used ? THUMB.more : THUMB.lane)) return;
      on.used = true;
      on.y = y;
      lane(Math.sign(far));
    },
    up(id) { if (on?.id === id) { hop(); clear(); } },
    clear,
  };
}

// Crater Crashers: how the buggies drive. The server drives with these numbers and the
// screens draw with them. They come from the driving mockup, which the owner liked.
// Times are in ms, places and speeds in the race's own units (a buggy is about 120 long).

export const LANES = 5;

export const DRIVE = {
  speed: 460, // a second, with a cold engine
  hot: 0.3, // this much faster just before it stalls
  pickUp: 1.5, // how quickly it gets there, a second
  coast: 0.4, // and how quickly it slows down without gas
  heatUp: 34, // a second, with gas
  cool: 26, // without
  stall: 2_000, // at 100 heat
  stallTo: 40, // the heat afterwards
  stallBrake: 2.1,
  spin: 1_000, // after a crater, a cow or a meteor
  air: 850,
  rest: 600, // on the ground before the next jump
  lane: 150, // to the next lane
  silent: 500, // no word from a phone for this long: it let go of the gas
};
// The heat bar. Red comes early on purpose: a person needs half a second to let go, and 80 to
// 100 takes only 0.6 s. At 80 whoever waited for it stalled a few times a track, simulated.
export const WARM = { yellow: 55, red: 70 };

// Help for whoever falls behind. Turn it off here: on: false.
export const HELP = { on: true, from: 450, full: 950, most: 0.35 }; // behind the leader, and how much faster
export const helpFor = (behind) => (HELP.on ? 1 + HELP.most * Math.max(0, Math.min(1, (behind - HELP.from) / (HELP.full - HELP.from))) : 1);

// A buggy that runs into the back of another one takes its speed for a moment.
export const BUMP = { from: 40, to: 90, faster: 60, again: 1_000 };
// A tap in the air or a moment too early still counts when it can.
export const KEEP = { jump: 150, lane: 500 };
export const GRID = { row: 90 }; // the second row starts this far back
export const WARN = { danger: 1_200, box: 1_400 }; // a phone hears of something this long before

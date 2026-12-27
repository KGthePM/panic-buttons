// Crater Crashers: the items, who gets which, and what they do.
export const ITEMS = {
  turbo: { name: 'Turbo', ms: 2_000, speed: 780 }, // no heat while it lasts
  cow: { name: 'Space cow', behind: 90 },
  meteor: { name: 'Meteor', warn: 1_200 },
  bubble: { name: 'Bubble' },
};
export const BOX_BACK = 3_000; // a box is back after this long

// How many of each are in the hat. First place gets cows and bubbles, the back half
// turbos and meteors.
export const ODDS = {
  first: { cow: 2, bubble: 1 },
  middle: { turbo: 1, cow: 1, meteor: 1, bubble: 1 },
  back: { turbo: 2, meteor: 2, bubble: 1 },
};
export const oddsFor = (place, racers) => ODDS[place === 1 ? 'first' : place > racers / 2 ? 'back' : 'middle'];

// From whoever has finished, once a track. ahead: of the leader still going.
export const SKY_COW = { ahead: 700, falls: 700 };

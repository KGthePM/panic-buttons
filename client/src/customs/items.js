// Everything that can be in a crate, for the server and the screens. To tune the
// game, change the numbers here; the rules are in server/modes/space-customs.js.
//   coins   what it earns if it gets through
//   copies  how many are in the deck
//   weight  what the TV gives away (WEIGHTS)
//   shape   what an X-ray gives away
export const ITEMS = [
  { id: 'socks', name: 'Clean socks', legal: true, coins: 2, weight: 'light', shape: 'flat', copies: 6 },
  { id: 'map', name: 'Star map', legal: true, coins: 3, weight: 'light', shape: 'flat', copies: 5 },
  { id: 'rocks', name: 'Moon rocks', legal: true, coins: 2, weight: 'heavy', shape: 'lumpy', copies: 6 },
  { id: 'anvil', name: 'Space anvil', legal: true, coins: 1, weight: 'heavy', shape: 'blocky', copies: 4 },
  { id: 'lamp', name: 'Lava lamp', legal: true, coins: 2, weight: 'medium', shape: 'glow', copies: 5 },
  { id: 'toaster', name: 'Space toaster', legal: true, coins: 2, weight: 'medium', shape: 'blocky', copies: 5 },
  { id: 'ducks', name: 'Laser ducks', legal: false, coins: 6, weight: 'light', shape: 'flat', copies: 5 },
  { id: 'eggs', name: 'Glowing eggs', legal: false, coins: 8, weight: 'medium', shape: 'glow', copies: 4 },
  { id: 'cow', name: 'Space cow', legal: false, coins: 10, weight: 'heavy', shape: 'lumpy', copies: 4 },
  { id: 'hole', name: 'Black hole in a jar', legal: false, coins: 14, weight: 'medium', shape: 'blocky', copies: 2 },
];
const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const itemOf = (id) => BY_ID.get(id) ?? null;

// kg. One number per class, not per item: with its own number a cow would
// sometimes weigh more than moon rocks ever can, and give itself away.
export const WEIGHTS = { light: 20, medium: 45, heavy: 90 };
export const VARIES = 0.1; // up to this much more or less
export const classOf = (kg) => Object.keys(WEIGHTS).find((w) => Math.abs(kg - WEIGHTS[w]) <= WEIGHTS[w] * VARIES + 1);

export const COINS = {
  start: 10,
  wasted: 3, // the inspector pays this for searching something legal
  fine: (item) => Math.ceil(item.coins / 2), // the owner pays this when caught
};

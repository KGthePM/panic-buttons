// Crater Crashers: the four buggies. Only looks, they all drive the same. Everybody has one
// from the start and can pick another in the lobby.
export const BUGGIES = [
  { id: 'hopper', name: 'Dune Hopper' },
  { id: 'sled', name: 'Rocket Sled' },
  { id: 'tin', name: 'Tin Can' },
  { id: 'bug', name: 'Moon Bug' },
];
export const isBuggy = (id) => BUGGIES.some((b) => b.id === id);
// Until they pick: by color, so all four are on the road, and another one in every room.
export const firstBuggy = (color, roomCode) => BUGGIES[(color + roomCode.charCodeAt(0)) % BUGGIES.length].id;

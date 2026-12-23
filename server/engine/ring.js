// Who sits next to whom. A ring is a list of player ids in seating order, going
// clockwise as seen from above, so the next player in the list is on your LEFT.
// The room keeps it between games: phones that stay put don't set up again.
const step = (ring, id, by) => {
  const i = ring.indexOf(id);
  if (i < 0 || ring.length < 2) return null;
  return ring[(i + by + ring.length) % ring.length];
};
export const leftOf = (ring, id) => step(ring, id, 1);
export const rightOf = (ring, id) => step(ring, id, -1);
// One id, not two, when only two players are left.
export const neighborsOf = (ring, id) => [...new Set([leftOf(ring, id), rightOf(ring, id)])].filter(Boolean);

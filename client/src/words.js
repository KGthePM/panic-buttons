// Small text helpers every game can use, on the TV and the phones.
export const nameIn = (st, id) => st.players.find((p) => p.id === id)?.name ?? 'Someone who left';
export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
export const seconds = (ms) => `${(ms / 1000).toFixed(2)}\u00a0s`;
export const listNames = (names) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
// The largest type that fits this text in `width`. W and M are wide.
export const fit = (text, max, width) => {
  const letters = text.length + 0.5 * (text.match(/[mw@]/gi)?.length ?? 0);
  return Math.min(max, width / (Math.max(3, letters) * 0.6));
};

// The engine's own phases, between games. Everything else belongs to a game.
// TOTAL: setting up Total Panic. STANDINGS: between two of its games. CHAMPION: its winner.
export const BETWEEN = ['PICK', 'TOTAL', 'LOBBY', 'COUNTDOWN', 'STANDINGS', 'CHAMPION'];
export const isBetween = (phase) => BETWEEN.includes(phase);

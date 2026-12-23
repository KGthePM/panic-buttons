// Every game in the pack that can be played. Add a game here and in
// client/src/games.jsx.
import { hotWireMode } from './hot-wire.js';
import { sewerSlapMode } from './sewer-slap.js';
import { dontMoveMode } from './dont-move.js';
import { maydayMode } from './mayday.js';

export const modes = { [hotWireMode.id]: hotWireMode, [sewerSlapMode.id]: sewerSlapMode, [dontMoveMode.id]: dontMoveMode, [maydayMode.id]: maydayMode };

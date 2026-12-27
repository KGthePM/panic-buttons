// Every game in the pack that can be played. Add a game here and in
// client/src/games.jsx.
import { hotWireMode } from './hot-wire.js';
import { sewerSlapMode } from './sewer-slap.js';
import { dontMoveMode } from './dont-move.js';
import { maydayMode } from './mayday.js';
import { lastRocketOutMode } from './last-rocket-out.js';
import { highMoonMode } from './high-moon.js';
import { uggaUggaMode } from './ugga-ugga.js';
import { ufoMode } from './ufo.js';
import { spaceCustomsMode } from './space-customs.js';
import { craterCrashersMode } from './crater-crashers.js';

export const modes = { [hotWireMode.id]: hotWireMode, [sewerSlapMode.id]: sewerSlapMode, [dontMoveMode.id]: dontMoveMode, [maydayMode.id]: maydayMode, [lastRocketOutMode.id]: lastRocketOutMode, [highMoonMode.id]: highMoonMode, [uggaUggaMode.id]: uggaUggaMode, [ufoMode.id]: ufoMode, [spaceCustomsMode.id]: spaceCustomsMode, [craterCrashersMode.id]: craterCrashersMode };

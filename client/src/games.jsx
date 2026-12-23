// The pack, as the TV and phones show it. To add a game: its server mode in
// server/modes/, then its screens here. `soon` games are shown but can't be picked.
import PhoneHotWire from './hotwire/PhoneHotWire.jsx';
import TvHotWire from './hotwire/TvHotWire.jsx';
import { listenHotWire } from './hotwire/events.js';
import { howToWire } from './hotwire/hotwire-ui.jsx';
import PhoneSewerSlap from './sewer/PhoneSewerSlap.jsx';
import TvSewerSlap, { SewerLobby } from './sewer/TvSewerSlap.jsx';
import { listenSewerSlap } from './sewer/events.js';
import { howToSlap, roundTitle } from './sewer/sewer-ui.jsx';
import PhoneDontMove from './dontmove/PhoneDontMove.jsx';
import TvDontMove, { StreetLobby } from './dontmove/TvDontMove.jsx';
import { listenDontMove } from './dontmove/events.js';
import { howToRun, raceTitle } from './dontmove/move-ui.js';
import PhoneMayday from './mayday/PhoneMayday.jsx';
import TvMayday, { DockLobby } from './mayday/TvMayday.jsx';
import { listenMayday } from './mayday/events.js';
import { unmanned } from './mayday/mayday-state.js';
import { howToSail, stormTitle } from './mayday/mayday-ui.js';

const icon = (d, extra) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={d} />{extra}</svg>;

export const GAMES = [
  {
    id: 'hot-wire',
    name: 'Hot Wire',
    tag: "Pass the live wire before it blows. Nobody can see the fuse.",
    range: '3 to 10 players',
    icon: icon('M37 4 L12 36 H29 L24 60 L52 25 H35 Z'),
    Phone: PhoneHotWire,
    Tv: TvHotWire,
    listen: listenHotWire,
    howTo: (st) => howToWire(st.settings?.difficulty === 'easy'),
    // After a reload the first tap turns sound on. Say so if it's urgent.
    urgent: (priv) => (priv?.hold ? 'You have the wire!' : null),
    skipLabel: (st) => (st.phase === 'LIVE' ? 'Blow it now' : 'Skip ahead'),
  },
  {
    id: 'sewer-slap', name: 'Sewer Slap', range: '3 to 8 players',
    tag: 'Your phone is a manhole. Slap whatever pops up.',
    icon: icon('M32 8 A24 24 0 1 1 31.9 8 Z', <g className="cut"><path d="M20 22 H44 M16 32 H48 M20 42 H44" /></g>),
    Phone: PhoneSewerSlap,
    Tv: TvSewerSlap,
    LobbyArt: SewerLobby,
    listen: listenSewerSlap,
    howTo: (st) => howToSlap(!!st.settings?.gentle),
    title: (st) => `Sewer Slap, ${roundTitle(st)}`,
    holdRemote: (st) => st.phase === 'LIVE',
    skipLabel: (st) => (st.phase === 'RING' ? 'Start with this ring' : 'Skip ahead'),
    // The host's own buttons in this game, for the PC (server: host:redoRing).
    hostExtras: (st) => (['RING', 'BREAK'].includes(st.phase) ? [{ type: 'host:redoRing', label: 'Redo ring' }] : []),
  },
  {
    id: 'mayday', name: 'Mayday', range: '3 to 8 players',
    tag: 'One sinking ship, one loud crew. Win or sink together.',
    icon: icon('M6 38 H58 L48 56 H16 Z M30 6 H35 V34 H30 Z M38 10 L54 32 H38 Z'),
    Phone: PhoneMayday,
    Tv: TvMayday,
    LobbyArt: DockLobby,
    listen: listenMayday,
    howTo: howToSail,
    title: (st) => `Mayday, ${stormTitle(st)}`,
    skipLabel: (st) => (st.phase === 'STORM' ? 'End this storm' : 'Skip ahead'),
    hostExtras: (st) => (unmanned(st).length && !st.timer.paused ? [{ type: 'host:reassign', label: 'Reassign empty stations' }] : []),
  },
  {
    id: 'dont-move', name: "Don't Move", range: '3 to 10 players',
    tag: 'Hold to run at the Watchman. Let go before it turns.',
    icon: icon('M4 32 Q32 4 60 32 Q32 60 4 32 Z', <circle className="hole" cx="32" cy="32" r="10" />),
    Phone: PhoneDontMove,
    Tv: TvDontMove,
    LobbyArt: StreetLobby,
    listen: listenDontMove,
    howTo: (st) => howToRun(st.settings?.difficulty),
    title: (st) => `Don't Move, ${raceTitle(st)}`,
    holdRemote: (st) => ['READY', 'LIVE'].includes(st.phase),
    skipLabel: (st) => (st.phase === 'LIVE' ? 'End this race' : 'Skip ahead'),
  },
];
export const gameOf = (st) => GAMES.find((g) => g.id === st?.mode) ?? null;

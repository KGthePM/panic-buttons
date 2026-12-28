// The pack, as the TV and phones show it. To add a game: its server mode in
// server/modes/, then its screens here. `soon` games are shown but can't be picked.
// `dev` games aren't finished: only dev rooms show them (devOnly in the server mode).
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
import PhoneLastRocketOut from './rocket/PhoneLastRocketOut.jsx';
import TvLastRocketOut, { PlanetLobby } from './rocket/TvLastRocketOut.jsx';
import { listenLastRocketOut } from './rocket/events.js';
import { howToJump, runTitle } from './rocket/rocket-ui.js';
import PhoneHighMoon from './highmoon/PhoneHighMoon.jsx';
import TvHighMoon, { TownLobby } from './highmoon/TvHighMoon.jsx';
import { listenHighMoon } from './highmoon/events.js';
import { bountyTitle, howToDraw } from './highmoon/moon-ui.js';
import PhoneUgga from './ugga/PhoneUgga.jsx';
import TvUgga, { CraterLobby } from './ugga/TvUgga.jsx';
import { listenUgga } from './ugga/events.js';
import { howToUgga, uggaTitle } from './ugga/ugga-ui.js';
import PhoneUfo from './ufo/PhoneUfo.jsx';
import TvUfo from './ufo/TvUfo.jsx';
import { SaucerLobby } from './ufo/TvPress.jsx';
import { listenUfo } from './ufo/events.js';
import { howToFix, ufoTitle } from './ufo/ufo-ui.js';
import { ROUND_PHASES } from './ufo/ufo-state.js';
import PhoneCustoms from './customs/PhoneCustoms.jsx';
import TvCustoms, { CheckpointLobby } from './customs/TvCustoms.jsx';
import { customsTitle, howToSmuggle } from './customs/customs-ui.js';
import PhoneCrater, { PickBuggy } from './crater/PhoneCrater.jsx';
import TvCrater from './crater/TvCrater.jsx';
import { GridLobby } from './crater/TvBoard.jsx';
import { listenCrater } from './crater/events.js';
import { howToRace, craterTitle } from './crater/crater-ui.js';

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
    title: (st) => (st.phase === 'INTRO' ? 'Hot Wire' : `Hot Wire, round ${st.round}`),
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
    howTo: (st) => howToSlap(st.settings?.difficulty),
    title: (st) => (st.phase === 'INTRO' ? 'Sewer Slap' : `Sewer Slap, ${roundTitle(st)}`),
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
    crew: { won: 'Rescued!', all: 'the whole crew', lost: 'The ship sank.' }, // played together: the words between games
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
    howTo: (st) => howToRun(st.settings),
    title: (st) => (st.phase === 'INTRO' ? "Don't Move" : `Don't Move, ${raceTitle(st)}`),
    holdRemote: (st) => ['READY', 'LIVE'].includes(st.phase),
    skipLabel: (st) => (st.phase === 'LIVE' ? 'End this race' : 'Skip ahead'),
  },
  {
    id: 'last-rocket-out', name: 'Last Rocket Out', range: '3 to 10 players',
    tag: 'Wait for the calm, then grab a rock. There’s one too few.',
    icon: icon('M32 3 Q46 18 45 38 L56 52 L42 49 H22 L8 52 L19 38 Q18 18 32 3 Z M26 53 H38 L32 63 Z', <circle className="hole" cx="32" cy="26" r="6.5" />),
    Phone: PhoneLastRocketOut,
    Tv: TvLastRocketOut,
    LobbyArt: PlanetLobby,
    listen: listenLastRocketOut,
    howTo: howToJump,
    title: (st) => (st.phase === 'INTRO' ? 'Last Rocket Out' : `Last Rocket Out, ${runTitle(st)}`),
    // Every tap on the screen is a jump or a slip, so the crown takes a hold.
    holdRemote: (st) => ['READY', 'JUMP', 'SPLASH'].includes(st.phase),
    skipLabel: (st) => (st.phase === 'JUMP' ? 'End the wait' : 'Skip ahead'),
  },
  {
    id: 'high-moon', name: 'High Moon', range: '3 to 10 players',
    tag: 'Wait for the bell, then zap a friend before they zap you.',
    icon: icon('M38 4 A28 28 0 1 0 60 44 A25 25 0 0 1 38 4 Z M49 10 L52 19 L61 22 L52 25 L49 34 L46 25 L37 22 L46 19 Z'),
    Phone: PhoneHighMoon,
    Tv: TvHighMoon,
    LobbyArt: TownLobby,
    listen: listenHighMoon,
    howTo: howToDraw,
    title: (st) => (st.phase === 'INTRO' ? 'High Moon' : `High Moon, ${bountyTitle(st)}`),
    // Reaching for a target mustn't open the host's menu, so the crown takes a hold.
    holdRemote: (st) => ['READY', 'DRAW', 'REPLAY'].includes(st.phase),
    skipLabel: (st) => (st.phase === 'DRAW' ? 'End the wait' : 'Skip ahead'),
  },
  {
    id: 'ugga-ugga', name: 'Ugga Ugga', range: '3 to 10 players',
    tag: 'Run from the T. rex. Yell the cave word, somebody has the button.',
    icon: icon('M14 40 A9 9 0 1 1 12 26 A9 9 0 1 1 26 14 L50 38 A9 9 0 1 1 52 52 A9 9 0 1 1 38 50 Z'),
    Phone: PhoneUgga,
    Tv: TvUgga,
    LobbyArt: CraterLobby,
    listen: listenUgga,
    howTo: howToUgga,
    crew: { won: 'Home!', all: 'the whole tribe', lost: 'Extinct.' },
    title: (st) => (st.phase === 'INTRO' ? 'Ugga Ugga' : `Ugga Ugga, ${uggaTitle(st)}`),
    skipLabel: (st) => (st.phase === 'LEG' ? 'End this leg' : 'Skip ahead'),
  },
  {
    id: 'ufo', name: 'This UFO Will Blow', range: '3 to 10 players',
    tag: 'Your phone is a machine. Fix the ship together before it blows.',
    icon: icon('M18 26 Q20 8 32 8 Q44 8 46 26 Q60 29 60 36 Q60 46 32 46 Q4 46 4 36 Q4 29 18 26 Z M14 49 L21 50 L15 61 H7 Z M29 51 H35 V62 H29 Z M43 50 L50 49 L57 61 H49 Z', <g className="cut"><path d="M20 28 Q32 33 44 28" /></g>),
    Phone: PhoneUfo,
    Tv: TvUfo,
    LobbyArt: SaucerLobby,
    listen: listenUfo,
    howTo: howToFix,
    crew: { won: 'Home!', all: 'the whole crew', lost: 'The ship blew up.' },
    title: (st) => `This UFO Will Blow, ${ufoTitle(st)}`,
    // Parts wait right next to the crown, so it takes a hold.
    holdRemote: (st) => ROUND_PHASES.includes(st.phase),
    skipLabel: (st) => (st.phase === 'FLY' ? 'Call it home' : ROUND_PHASES.includes(st.phase) ? 'Call it fixed' : 'Skip ahead'),
  },
  {
    id: 'space-customs', name: 'Space Customs', range: '3 to 10 players',
    tag: 'Sneak a space cow past your friends. Lie to their faces.',
    icon: icon('M6 24 H58 V58 H6 Z M12 10 H52 L58 20 H6 Z', <g className="cut"><path d="M32 12 V30 M18 42 H46" /></g>),
    Phone: PhoneCustoms,
    Tv: TvCustoms,
    LobbyArt: CheckpointLobby,
    howTo: howToSmuggle,
    title: (st) => (st.phase === 'INTRO' ? 'Space Customs' : `Space Customs, ${customsTitle(st)}`),
    skipLabel: (st) => (st.phase === 'BELT' ? 'Wave the rest through' : 'Skip ahead'),
  },
  {
    id: 'crater-crashers', name: 'Crater Crashers', range: '3 to 10 players',
    tag: 'Race across the moon, and meteor whoever is winning.',
    icon: icon('M4 38 Q4 22 20 22 H36 L44 10 H50 L46 22 Q60 24 60 38 Z M7 47 A9 9 0 1 1 25 47 A9 9 0 1 1 7 47 Z M39 47 A9 9 0 1 1 57 47 A9 9 0 1 1 39 47 Z'),
    Phone: PhoneCrater,
    Tv: TvCrater,
    LobbyArt: GridLobby,
    LobbyPick: PickBuggy, // on each phone, under the button
    listen: listenCrater,
    howTo: howToRace,
    title: (st) => (st.phase === 'INTRO' ? 'Crater Crashers' : `Crater Crashers, ${craterTitle(st)}`),
    // Thumbs are everywhere while you drive, so the crown takes a hold.
    holdRemote: (st) => ['GRID', 'RACE'].includes(st.phase),
    skipLabel: (st) => (st.phase === 'RACE' ? 'End this race' : 'Skip ahead'),
  },
];
export const gamesFor = (st) => GAMES.filter((g) => !g.dev || st?.dev);
export const gameOf = (st) => GAMES.find((g) => g.id === st?.mode) ?? null;

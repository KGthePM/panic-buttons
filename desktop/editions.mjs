// Which audio goes in which download. The one place that decides it.
// `leaveOut` gets a path inside client/dist, like audio/music/song.mp3.
import { onBand } from '../client/src/audio/stations.js';

const amSongs = new Set(onBand('am').map((s) => `audio/music/${s.file}`));

export const EDITIONS = {
  full: { ready: true, leaveOut: () => false },
  // Later (docs/PLAN-packaging.md, Phase 3): the rest gets smaller too, and the
  // pages have to hide AM first. Without that it plays silence.
  lite: { ready: false, leaveOut: (path) => amSongs.has(path) },
};

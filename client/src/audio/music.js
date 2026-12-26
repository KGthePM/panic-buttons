// Plays the radio's loops on the TV. Phones never play music.
//
// Each track is an <audio> element behind its own fader, and all of them go
// through the same limiter as the game sounds: a boom pushes the music down
// instead of clipping on top of it.
import { VOLUME } from './stations.js';
import { whenSound } from './sound.js';

// low sits 8 dB or more under the crackle, the slaps and the alerts (measured).
const LEVEL = { full: 0.3, low: 0.1, off: 0 };
const TALKING = 0.25; // this much is left while somebody talks
const FADE_S = 1.2;
const ENDING_S = FADE_S + 0.3; // shuffle and AM move on this long before the end, so the songs overlap

const tracks = new Map(); // file -> { el, gain, idle }, kept: a station picks up where it left off
const listeners = new Set();
let audio = null; // { ctx, out }, once the page has been clicked
let want = { file: null, level: 'off', songOver: null };
let loud = 1; // the music's own volume
let talking = false;
let over = false; // the shuffled song has ended and the next one is due
let onAir = false;

// Is music really coming out? For the ON AIR light.
export function listenOnAir(fn) {
  listeners.add(fn);
  fn(onAir);
  return () => listeners.delete(fn);
}
export const musicOnAir = () => onAir;
function report() {
  const el = tracks.get(want.file)?.el;
  const now = !!el && !el.paused && !el.error && LEVEL[want.level] * loud > 0;
  if (now !== onAir) { onAir = now; for (const fn of listeners) fn(now); }
}

// Songs always loop. So while a DJ is still talking the song just goes round
// again, and it never falls silent if the server is away.
function moveOn() {
  if (!over || talking) return;
  over = false;
  want.songOver?.();
}

function trackFor(file) {
  if (!tracks.has(file)) {
    const el = new Audio(`/audio/music/${file}`);
    el.loop = true;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0;
    audio.ctx.createMediaElementSource(el).connect(gain).connect(audio.out);
    for (const ev of ['playing', 'pause', 'error']) el.addEventListener(ev, report);
    el.addEventListener('timeupdate', () => {
      if (file !== want.file || !want.songOver || !(el.duration - el.currentTime < ENDING_S)) return;
      over = true;
      moveOn();
    });
    tracks.set(file, { el, gain, idle: null });
  }
  return tracks.get(file);
}

// setTargetAtTime starts from wherever the fader is now, so a new fade can
// always cut in on an old one.
const fade = (track, to) => track.gain.gain.setTargetAtTime(to, audio.ctx.currentTime, FADE_S / 4);

function update() {
  if (!audio) return;
  const to = want.file ? LEVEL[want.level] * loud * (talking ? TALKING : 1) : 0;
  if (to > 0) {
    const track = trackFor(want.file);
    clearTimeout(track.idle);
    track.idle = null;
    // A file that won't play leaves the radio silent, never the game broken.
    if (track.el.paused) track.el.play().catch(() => {});
    fade(track, to);
  }
  for (const [file, track] of tracks) {
    if ((to > 0 && file === want.file) || track.idle || track.el.paused) continue;
    fade(track, 0);
    track.idle = setTimeout(() => { track.idle = null; track.el.pause(); }, FADE_S * 1000 + 200);
  }
  report();
}

// station: one from stations.js, or null for none. level: full, low or off.
// songOver: on shuffle and on AM, called when the song is over; null keeps it on repeat.
export function playRadio(station, level, songOver = null) {
  const file = station?.file ?? null;
  if (file !== want.file || !songOver) over = false;
  // The next song on shuffle starts at its beginning, not where it once stopped.
  // So does a song with words.
  const next = (station?.band === 'am' || (songOver && want.file)) && file !== want.file ? tracks.get(file)?.el : null;
  if (next?.paused) next.currentTime = 0;
  want = { file, level, songOver };
  update();
}
// v: 0 to 10. The usual volume leaves room to go louder.
export function setMusicVolume(v) {
  loud = (v / VOLUME.music) ** 2;
  update();
}
// Turn the music down while somebody talks (the DJs, djs.js).
export function duckMusic(on) {
  talking = on;
  update();
  moveOn();
}

whenSound((ctx, out) => { audio = { ctx, out }; update(); });

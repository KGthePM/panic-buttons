// The radio DJs, on the TV only: recorded lines (scripts/render_djs.py) over the
// song. One when a station comes on, then now and then, at random moments.
// Never during play: TvApp says when they may talk.
import { duckMusic, musicOnAir } from './music.js';
import { playable } from './sound.js';
import { hostBusy } from './host.js';
import { drawLine } from './dj-bag.js';
import CLIPS from './dj-clips.json';

const VOICE = 0.6; // clearly over the ducked music
const HEARD = 'pb_dj_heard';
const HELLO_MS = 2500; // a station the host only flicks past says nothing
const AGAIN_MS = 60_000; // back on the same station this soon: no new hello
const GAP_MS = [45_000, 110_000]; // between lines, while people wait
const RETRY_MS = 1000;
const BREATH_MS = 6000; // some music between the host's last word and the DJ's first

const LATE_UNTIL = 5; // from midnight to 5 the DJs also have their late lines

const listeners = new Set();
const spoke = new Map(); // station -> when its DJ last talked
let station = null;
let timer = null;
let voice = null; // { src, gain } while somebody talks
let turn = 0; // goes up when a station changes, so a slow download comes too late

// Who is talking? For the name on the radio.
export function listenDj(fn) {
  listeners.add(fn);
  fn(voice?.dj ?? null);
  return () => listeners.delete(fn);
}
const tell = () => { for (const fn of listeners) fn(voice?.dj ?? null); };

const load = () => { try { return JSON.parse(localStorage.getItem(HEARD)) ?? []; } catch { return []; } };
const save = (heard) => { try { localStorage.setItem(HEARD, JSON.stringify(heard)); } catch { /* then a line may repeat */ } };
const later = (ms) => { clearTimeout(timer); timer = setTimeout(talk, ms); };
const nextGap = () => GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]);

// Is a DJ talking? The lobby's host lets them finish.
export const djBusy = () => !!voice;

function hush() {
  if (!voice) return;
  const { src, gain, ctx } = voice;
  voice = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  src.stop(ctx.currentTime + 0.3);
  duckMusic(false);
  tell();
}

async function talk() {
  const mine = turn;
  // Nobody has clicked the page yet, or the song isn't running: wait for it.
  if (!playable() || !musicOnAir()) { later(RETRY_MS); return; }
  if (hostBusy()) { later(hostBusy() + BREATH_MS); return; }
  const { clip, heard } = drawLine(CLIPS[station] ?? [], load(), new Date().getHours() < LATE_UNTIL);
  if (!clip) return;
  let buffer;
  try {
    const res = await fetch(`/audio/dj/${clip.file}`);
    if (!res.ok) throw new Error(res.status);
    buffer = await playable()?.ctx.decodeAudioData(await res.arrayBuffer());
  } catch { /* no DJ this time, the music plays on */ }
  if (mine !== turn) return;
  if (hostBusy()) { later(hostBusy() + BREATH_MS); return; } // the host was quicker
  const audio = playable();
  if (!buffer || !audio) { later(nextGap()); return; }
  const src = audio.ctx.createBufferSource();
  const gain = audio.ctx.createGain();
  src.buffer = buffer;
  gain.gain.value = VOICE;
  src.connect(gain).connect(audio.out);
  voice = { src, gain, ctx: audio.ctx, dj: clip.dj };
  src.onended = () => {
    if (voice?.src !== src) return; // cut off
    hush();
    if (clip.story) save(heard);
    spoke.set(station, Date.now());
    later(nextGap());
  };
  if (!clip.story) save(heard); // a part of a story only counts once it's finished
  spoke.set(station, Date.now());
  duckMusic(true);
  src.start(audio.ctx.currentTime + 0.5); // once the music has stepped back
  tell();
}

// id: the station whose DJ may talk now, or null for quiet. wait: ms before the
// first line, when something else should be heard first.
export function setDj(id, wait = HELLO_MS) {
  if (id === station) return;
  turn += 1;
  station = id;
  clearTimeout(timer);
  hush();
  if (id) later(Date.now() - (spoke.get(id) ?? -Infinity) < AGAIN_MS ? nextGap() : wait);
}

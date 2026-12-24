// The show host, on the TV only: a DJ's recorded lines during a game, with
// captions. What to say when is up to each game (dontmove/host.js); this draws a
// line nobody has heard lately and plays it. Without sound the captions still run.
import { duckMusic } from './music.js';
import { playable } from './sound.js';
import { drawLine } from './dj-bag.js';
import { pieces } from './captions.js';
import CLIPS from './host-clips.json';

const VOICE = 0.6; // as loud as the DJs
const HEARD = 'pb_host_heard';

const listeners = new Set();
let now = null; // { clip, startsAt, endsAt, timers, src, gain, ctx } while a line is on or about to be
let caption = null; // { who, text }

export function listenHost(fn) {
  listeners.add(fn);
  fn(caption);
  return () => listeners.delete(fn);
}
function show(turn) {
  caption = turn;
  for (const fn of listeners) fn(caption);
}
const load = () => { try { return JSON.parse(localStorage.getItem(HEARD)) ?? []; } catch { return []; } };
const save = (heard) => { try { localStorage.setItem(HEARD, JSON.stringify(heard)); } catch { /* then a line may repeat */ } };

// ms until the host is done, 0 when quiet.
export const hostBusy = () => (now ? Math.max(1, now.endsAt - Date.now()) : 0);

// The line that is on or about to be: { file, dj, s, turns }, or null.
export const hostLine = () => now?.clip ?? null;

// { who, text } while somebody can be heard, else null.
export const hostNow = () => caption;

export function hushHost() {
  if (!now) return;
  const { src, gain, ctx, timers } = now;
  now = null;
  timers.forEach(clearTimeout);
  if (src) {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    src.stop(ctx.currentTime + 0.2);
  }
  duckMusic(false);
  show(null);
}

// One line about `moment`, `delay` ms from now, no longer than `max` seconds.
// only: just this one of its lines, or a list of them. fits: (clip) => may it be this one? split: captions in pieces
// of about this many characters. Returns how long it takes in ms, delay included, or 0 if there is nothing to say.
export function sayHost(game, moment, { delay = 0, max = Infinity, only = null, fits = () => true, split = 0 } = {}) {
  const { clip, heard } = drawLine((CLIPS[game]?.[moment] ?? []).filter((c, i) => c.s <= max && (only === null || [only].flat().includes(i)) && fits(c)), load());
  if (!clip) return 0;
  save(heard);
  hushHost();
  const startsAt = Date.now() + delay;
  const mine = { clip, startsAt, endsAt: startsAt + clip.s * 1000, timers: [] };
  now = mine;
  play(mine, split);
  return mine.endsAt - Date.now();
}

async function play(mine, split) {
  const { clip } = mine;
  let buffer = null;
  try {
    const res = await fetch(`/audio/host/${clip.file}`);
    if (res.ok) buffer = await playable()?.ctx.decodeAudioData(await res.arrayBuffer());
  } catch { /* captions only */ }
  if (now !== mine) return;
  const wait = Math.max(0, mine.startsAt - Date.now());
  const at = (ms, fn) => mine.timers.push(setTimeout(fn, wait + ms));
  mine.endsAt = Date.now() + wait + clip.s * 1000;
  at(0, () => {
    const audio = playable();
    if (!buffer || !audio) return;
    const src = audio.ctx.createBufferSource();
    const gain = audio.ctx.createGain();
    src.buffer = buffer;
    gain.gain.value = VOICE;
    src.connect(gain).connect(audio.out);
    src.start();
    Object.assign(mine, { src, gain, ctx: audio.ctx });
    duckMusic(true);
  });
  // One speaker at a time, so nobody reads the punchline before it's told.
  const turns = split ? clip.turns.flatMap((t, i) => pieces(t, clip.turns[i + 1]?.at ?? clip.s, split)) : clip.turns;
  for (const t of turns) at(t.at * 1000, () => show(t));
  at(clip.s * 1000 + 150, hushHost);
}

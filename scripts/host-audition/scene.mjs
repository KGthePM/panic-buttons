// The demo round of an audition: a made-up round of Don't Move with the game's own
// sounds and a few lines, played in Chrome and recorded. Copy the last part for
// another game. Needs Node 20+, in real time (about a minute):
//   node scripts/host-audition/scene.mjs DIR     reads DIR/clips, writes DIR/scene.webm
//   ffmpeg -i DIR/scene.webm -ac 2 -q:a 4 DIR/scene.mp3
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const repo = path.resolve(import.meta.dirname, '../..');
const S = path.resolve(process.argv[2]);
const html = `<!doctype html><script type="importmap">{"imports":{"react":"data:text/javascript,export const useEffect=f=>{globalThis.undo=f()}"}}</script>`;
const type = { '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end(html); }
  const f = u.startsWith('/dj/') ? path.join(S, 'clips', path.basename(u)) : u.startsWith('/audio/music/') ? path.join(repo, 'client/public', u) : path.join(repo, 'client/src', u);
  if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', type[path.extname(f)] ?? 'text/plain'); r.end(fs.readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
const data = await p.evaluate(async () => {
  const { unlockSound, playable } = await import('/audio/sound.js');
  const m = await import('/dontmove/moveSounds.js');
  const { playTick } = await import('/audio/uiSounds.js');
  const connect = AudioNode.prototype.connect; let tap;
  AudioNode.prototype.connect = function (to, ...a) {
    if (to === this.context.destination && to instanceof AudioDestinationNode) { tap = this.context.createMediaStreamDestination(); connect.call(this, tap); }
    return connect.call(this, to, ...a);
  };
  await unlockSound(); const { ctx, out } = playable();
  const load = async (u) => ctx.decodeAudioData(await (await fetch(u)).arrayBuffer());
  const names = ['intro-1', 'caught-1', 'nobody-1', 'caught-leader-2', 'finish-1', 'between-7'];
  const clips = {}; for (const n of names) clips[n] = await load(`/dj/dont-move-${n}.mp3`);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const mus = ctx.createBufferSource(); mus.buffer = await load('/audio/music/' + 'music-h-loop.mp3'); mus.loop = true;
  const mg = ctx.createGain(); mg.gain.value = 0; mus.connect(mg).connect(out); mus.start();
  const music = (v) => mg.gain.setTargetAtTime(v, ctx.currentTime, 0.3);
  const say = (n) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clips[n]; g.gain.value = 0.6; s.connect(g).connect(out); s.start(); return wait(s.buffer.duration * 1000); };
  const run = async (ms) => { m.useFootsteps(true, 0.3); const stop = globalThis.undo; await wait(ms); stop(); };
  const turn = async (ms) => { m.playAlarm(0.6, ms); await wait(ms); m.playLook(0.6); };
  const hit = async () => { await wait(200); m.playZap(0.7); m.playThunk(0.9); setTimeout(() => m.playDragged(0.6), 750); await wait(450); };
  const rec = new MediaRecorder(tap.stream, { audioBitsPerSecond: 192000 }); const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  rec.start();
  music(0.12); await wait(1200); await say('intro-1'); await wait(500); music(0);
  await wait(900); for (let i = 0; i < 3; i++) { playTick(0.8); await wait(1000); }
  await run(3300); await turn(1000); await hit(); await say('caught-1'); await wait(1300);
  await run(2600); m.playTwitch(0.6); await run(2600); await turn(900); await wait(700); await say('nobody-1'); await wait(1000);
  await run(3600); await turn(800); await hit(); await say('caught-leader-2'); await wait(1000);
  await run(3200); m.playTappedOut(0.8); await wait(1500); await say('finish-1'); music(0.075); await wait(1500);
  await say('between-7'); music(0.1); await wait(1500); music(0); await wait(1300);
  const done = new Promise((ok) => { rec.onstop = ok; }); rec.stop(); await done;
  const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
});
fs.writeFileSync(path.join(S, 'scene.webm'), Buffer.from(data, 'base64'));
await b.close(); srv.close();

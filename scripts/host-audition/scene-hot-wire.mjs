// Hot Wire's demo: three made-up rounds, and the boom cuts off whoever is talking.
// The rest is scene.mjs. In real time (about two minutes):
//   node scripts/host-audition/scene-hot-wire.mjs DIR     reads DIR/clips, writes DIR/scene.webm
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
  const m = await import('/hotwire/wireSounds.js');
  const connect = AudioNode.prototype.connect; let tap;
  AudioNode.prototype.connect = function (to, ...a) {
    if (to === this.context.destination && to instanceof AudioDestinationNode) { tap = this.context.createMediaStreamDestination(); connect.call(this, tap); }
    return connect.call(this, to, ...a);
  };
  await unlockSound(); const { ctx, out } = playable();
  const load = async (u) => ctx.decodeAudioData(await (await fetch(u)).arrayBuffer());
  // CUT: seconds into the line where the boom comes.
  const CUT = { 'speech-2': 12.95, 'bicker-1': 4, 'speech-6': 10.05 };
  const names = ['intro-1', 'boom-7', 'interrupted-8', 'live-1', 'boom-1', 'clutch-2', 'two-left-1', 'static-3', 'boom-8', 'winner-2', ...Object.keys(CUT)];
  const clips = {}; for (const n of names) clips[n] = await load(`/dj/hot-wire-${n}.mp3`);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const mus = ctx.createBufferSource(); mus.buffer = await load('/audio/music/music-a-loop.mp3'); mus.loop = true;
  const mg = ctx.createGain(); mg.gain.value = 0; mus.connect(mg).connect(out); mus.start();
  // As in music.js: 0.3 between games, 0.1 during one, a quarter of that while somebody talks.
  let level = 0; const music = (v) => { level = v; mg.gain.setTargetAtTime(v, ctx.currentTime, 0.2); };
  let voice = null;
  const start = (n) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clips[n]; g.gain.value = 0.6; s.connect(g).connect(out); s.start(); voice = { s, g }; mg.gain.setTargetAtTime(level / 4, ctx.currentTime, 0.2); return s.buffer.duration * 1000; };
  const quiet = () => mg.gain.setTargetAtTime(level, ctx.currentTime, 0.2);
  const say = async (n) => { await wait(start(n)); quiet(); };
  const hush = () => { voice.g.gain.setTargetAtTime(0, ctx.currentTime, 0.01); voice.s.stop(ctx.currentTime + 0.08); quiet(); };
  const VOL = 0.7; // TvHotWire
  const crackle = (stage) => { m.useCrackle(true, stage, 0.55); return globalThis.undo; };
  // A round that ends `cut` seconds into `line`. Passes and speed-ups come when they
  // like: the line knows nothing about them.
  const round = async ({ before = [], line, passes, stages }) => {
    let off = crackle(0); const t0 = performance.now(); const timers = [];
    for (const at of passes) timers.push(setTimeout(() => m.playZap(VOL), at));
    stages.forEach((at, i) => timers.push(setTimeout(() => { off(); off = crackle(i + 1); }, at)));
    for (const [at, n, jam] of before) { await wait(at - (performance.now() - t0)); if (jam) { m.playStatic(VOL); await wait(450); } await say(n); }
    await wait(1200); start(line); await wait(CUT[line] * 1000);
    timers.forEach(clearTimeout); off(); hush(); m.playBoom(1);
  };
  const rec = new MediaRecorder(tap.stream, { audioBitsPerSecond: 192000 }); const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  rec.start();
  music(0.3); await wait(1200); await say('intro-1'); music(0.1); await wait(2200);
  await round({ line: 'speech-2', passes: [3200, 6500, 10400, 13300], stages: [8600, 12200] });
  await wait(1300); await say('boom-7'); await wait(900); await say('interrupted-8'); await wait(2400);
  await round({ before: [[2200, 'live-1']], line: 'bicker-1', passes: [3000, 5900, 8300], stages: [4300, 7000] });
  await wait(1300); await say('boom-1'); await wait(1000); await say('clutch-2'); await wait(700); await say('two-left-1'); await wait(2000);
  await round({ before: [[2500, 'static-3', true]], line: 'speech-6', passes: [2000, 6000, 9000, 12500, 15200], stages: [9800, 14200] });
  await wait(1300); await say('boom-8'); music(0.3); await wait(1600); await say('winner-2'); await wait(2500); music(0); await wait(900);
  const done = new Promise((ok) => { rec.onstop = ok; }); rec.stop(); await done;
  const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
});
fs.writeFileSync(path.join(S, 'scene.webm'), Buffer.from(data, 'base64'));
await b.close(); srv.close();

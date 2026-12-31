// Does the installed app start, show the TV page, and leave nothing behind?
//   node desktop/smoke.mjs <the app's program> [more for its command line]
// For GitHub's computers (.github/workflows/app.yml), on all three systems. A whole
// game is test/qa-desktop.mjs. `::error::` puts a line at the top of GitHub's page.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const APP = process.argv[2];
const HOME = process.platform === 'darwin' ? APP.slice(0, APP.indexOf('/Contents/')) : dirname(APP); // helpers live here too
const PORT = 3397;
const CDP = 9397;
const WINDOWS = process.platform === 'win32';
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(250)) { const v = await fn(); if (v) return v; } return null; };
let bad = 0;
const check = (ok, what) => { console.log(ok ? `✅ ${what}` : `::error::${process.platform}: not true: ${what}`); if (!ok) bad += 1; };
const get = (url, opts) => fetch(url, { signal: AbortSignal.timeout(3000), ...opts }).catch(() => null);
const status = () => get(`http://127.0.0.1:${PORT}/api/status`).then((r) => r?.json(), () => null).catch(() => null);
const running = () => {
  try {
    return WINDOWS
      ? execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8' }).split('\n').filter((l) => /^"Panic Buttons/i.test(l)).join('\n')
      : execFileSync('pgrep', ['-fl', `^${HOME}/`], { encoding: 'utf8' }).trim();
  } catch { return ''; }
};

// A stand-in for cloudflared: Node itself, which runs the file called "tunnel" in
// this folder because that's the first thing the game says to cloudflared.
const dir = mkdtempSync(join(tmpdir(), 'pb-smoke-'));
const pidFile = join(dir, 'tunnel.pid');
writeFileSync(join(dir, 'tunnel'), `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setInterval(() => {}, 1000);`);
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

const app = spawn(APP, [...process.argv.slice(3), '--bar', `--remote-debugging-port=${CDP}`], { cwd: dir, env: { ...process.env, PORT, CLOUDFLARED: process.execPath }, stdio: 'inherit' });
app.on('error', (e) => check(false, `it starts (${e.message})`));
const gone = new Promise((r) => { app.once('exit', () => r(true)); });

const answer = await until(status, 60_000);
check(/Panic Buttons/.test(answer?.status), '/api/status answers');
const page = await until(async () => (await get(`http://127.0.0.1:${CDP}/json`))?.json().then((l) => l.find((p) => p.type === 'page' && p.url.endsWith('/tv'))), 20_000);
check(page, 'the window shows the TV page');
check(await until(async () => (await status())?.rooms > 0, 20_000), 'the page works: it opened a room');
const music = await get(`http://127.0.0.1:${PORT}/audio/music/music-a-loop.mp3`, { headers: { range: 'bytes=0-999' } });
check(music?.status === 206, 'the music is there');
const pid = await until(() => existsSync(pidFile) && Number(readFileSync(pidFile, 'utf8')), 10_000);
check(pid && alive(pid), 'bar mode started its tunnel program');

if (page) await get(`http://127.0.0.1:${CDP}/json/close/${page.id}`);
check(await Promise.race([gone, wait(20_000).then(() => false)]), 'closing the window ends the app');
await wait(1500);
check(pid && !alive(pid), 'the tunnel program is gone');
check(!await status(), 'the server is gone');
const left = running();
check(!left, `nothing keeps running${left && `: ${left.replaceAll('\n', ' | ')}`}`);
if (left) app.kill('SIGKILL');
process.exit(bad ? 1 : 0);

// The packed app, for real: window, sound, a whole game, and nothing left behind.
//   cd desktop && npm run pack, then: xvfb-run -a node test/qa-desktop.mjs [folder for the pictures]
// Linux only. It runs without Chromium's sandbox, because that needs the installed package.
import { spawn, execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { io } from 'socket.io-client';

const APP = new URL('../desktop/out/linux-unpacked/panic-buttons', import.meta.url).pathname;
const PORT = 3397;
const CDP = 9397;
const OUT = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'pb-desktop-'));
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? '✅' : '❌'} ${what}`); if (!ok) bad += 1; };
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(200)) { const v = await fn(); if (v) return v; } return null; };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const up = () => fetch(`http://127.0.0.1:${PORT}/api/status`).then((r) => r.ok, () => false);

// A stand-in for cloudflared, so bar mode never opens anything.
const tunnelPid = join(OUT, 'tunnel.pid');
const fake = join(OUT, 'cloudflared');
writeFileSync(fake, `#!${process.execPath}\nrequire('fs').writeFileSync(${JSON.stringify(tunnelPid)}, String(process.pid)); setInterval(() => {}, 1000);\n`);
chmodSync(fake, 0o755);
const env = { ...process.env, PORT, CLOUDFLARED: fake, XDG_CONFIG_HOME: join(OUT, 'config') };
const start = (...args) => spawn(APP, ['--no-sandbox', ...args], { env, stdio: 'ignore' });
const ended = (child, ms) => Promise.race([new Promise((r) => { child.once('exit', () => r(true)); }), wait(ms).then(() => false)]);

const app = start('--bar', `--remote-debugging-port=${CDP}`);
check(await until(up, 20_000), 'the server answers');
const browser = await until(() => chromium.connectOverCDP(`http://127.0.0.1:${CDP}`).catch(() => null), 10_000);
const tv = await until(() => browser.contexts()[0].pages().find((p) => p.url().includes('/tv')), 10_000);
check(!!tv, 'the window shows the TV page');
const room = await until(() => tv.evaluate(() => document.body.innerText.match(/\b[A-Z]{4}\b/)?.[0]).catch(() => null), 10_000);
await wait(3000);
await tv.screenshot({ path: join(OUT, 'lobby.png') });
check(await tv.evaluate(() => new AudioContext().state === 'running' || new Promise((r) => { const a = new AudioContext(); a.onstatechange = () => r(a.state === 'running'); setTimeout(() => r(false), 2000); })), 'sound without a click');
const part = await fetch(`http://127.0.0.1:${PORT}/audio/music/music-a-loop.mp3`, { headers: { range: 'bytes=1000-1999' } });
check(part.status === 206 && (await part.arrayBuffer()).byteLength === 1000, 'the music streams');

const second = start();
check(await ended(second, 10_000), 'a second start steps aside');

const phone = io(`http://127.0.0.1:${PORT}`, { transports: ['websocket'] });
let state = null;
phone.on('room:state', (s) => { state = s; });
phone.on('oops', (e) => console.log('   oops', e.message));
await new Promise((r) => { phone.on('connect', r); });
const code = await until(() => tv.evaluate(() => Object.values({ ...localStorage, ...sessionStorage }).join(' ').match(/"roomCode":"([A-Z0-9]+)"/)?.[1]).catch(() => null), 5000) ?? room;
phone.emit('player:join', { roomCode: code, name: 'Sam' });
check(await until(() => state?.players?.length === 1, 5000), `a phone joins room ${code}`);
phone.emit('host:pick', { mode: 'hot-wire' });
await wait(500);
phone.emit('host:bots', { count: 4 });
await wait(500);
phone.emit('host:start', {});
check(await until(() => state && state.phase !== 'LOBBY' && state.phase !== 'GAME_END', 10_000), 'the game starts');
await wait(15_000);
await tv.screenshot({ path: join(OUT, 'game.png') });
check(await until(() => state?.phase === 'GAME_END', 420_000), 'the game gets to the end');
await wait(2000);
await tv.screenshot({ path: join(OUT, 'end.png') });
phone.close();

const pid = Number(readFileSync(tunnelPid, 'utf8'));
check(alive(pid), 'bar mode has its tunnel');
tv.close().catch(() => {});
check(await ended(app, 15_000), 'closing the window ends the app');
await wait(300);
check(!alive(pid), 'the tunnel is gone');
check(!await up(), 'the server is gone');
let left = '';
try { left = execFileSync('pgrep', ['-f', APP], { encoding: 'utf8' }).trim(); } catch { /* none */ }
check(!left, 'nothing keeps running');
check(existsSync(join(OUT, 'config', 'Panic Buttons', 'game.log')), 'there is a log');

// Another program on the port: a message, not a broken window.
const other = createServer((_q, r) => r.end('hello')).listen(PORT);
await wait(200);
const blocked = start(`--remote-debugging-port=${CDP}`);
await wait(4000);
const pages = await fetch(`http://127.0.0.1:${CDP}/json`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).catch(() => []);
check(!pages.some((p) => p.url.includes('/tv')), 'a taken port opens no TV page');
blocked.kill('SIGKILL');
other.close();
console.log(bad ? `\n${bad} wrong. Pictures: ${OUT}` : `\nAll good. Pictures: ${OUT}`);
process.exit(bad ? 1 : 0);

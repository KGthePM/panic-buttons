// Bar mode: the game plus a Cloudflare tunnel, so phones join on their own cell
// data. `npm run bar`. Ctrl+C stops both.
//
//   Nothing set                 a free quick tunnel, with a new address every start
//   TUNNEL_TOKEN + PUBLIC_URL   your own named tunnel, always the same address
//   CLOUDFLARED                 where the program is, if it's not on the PATH
import { fork, spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 3003);
const PROGRAM = process.env.CLOUDFLARED ?? 'cloudflared';
const { TUNNEL_TOKEN, PUBLIC_URL } = process.env;
const RETRY_MS = 5_000;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

if (!!TUNNEL_TOKEN !== !!PUBLIC_URL) {
  console.error('❌ For your own tunnel, set both TUNNEL_TOKEN and PUBLIC_URL.');
  process.exit(1);
}
const named = TUNNEL_TOKEN ? new URL(PUBLIC_URL).origin : null;

let tunnel = null;
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  tunnel?.kill();
  server?.kill();
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
process.on('SIGHUP', () => stop());

// The token is only for cloudflared.
const { TUNNEL_TOKEN: _token, ...serverEnv } = process.env;
const server = fork(join(dirname(fileURLToPath(import.meta.url)), '..', 'server', 'index.js'), { env: { ...serverEnv, BAR: '1' } });
server.on('exit', (code) => stop(code ?? 1));
const tell = (publicOrigin) => { if (server.connected) server.send({ publicOrigin }); };

// A new address takes a few seconds to work everywhere. Showing it too early can
// leave a phone stuck on "not found", so try it from here first.
async function announce(origin, mine) {
  let ok = false;
  for (let i = 0; i < 12 && !ok; i += 1) {
    await wait(i ? 2_000 : 4_000);
    if (tunnel !== mine) return;
    ok = await fetch(`${origin}/api/status`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.ok, () => false);
  }
  if (tunnel !== mine) return;
  if (!ok) console.warn('⚠️  Could not reach the public address from this computer. Try it on a phone.');
  console.log(`🌍 Phones, from anywhere: ${origin}`);
  tell(origin);
}

function openTunnel() {
  const args = named ? ['tunnel', '--no-autoupdate', 'run'] : ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`];
  const mine = spawn(PROGRAM, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  tunnel = mine;
  let origin = named;
  let up = false;
  let log = '';
  console.log('🌍 Opening the public address…');
  mine.stderr.on('data', (d) => {
    log = (log + d).slice(-4_000);
    origin ??= log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0] ?? null;
    if (!up && origin && log.includes('Registered tunnel connection')) { up = true; announce(origin, mine); }
  });
  mine.on('error', (e) => {
    if (e.code !== 'ENOENT') { console.error(`❌ cloudflared: ${e.message}`); return stop(1); }
    console.error('❌ cloudflared is not installed. Get it here, then run this again:\n   https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/');
    return stop(1);
  });
  // It rides out lost internet by itself. If it quits anyway, open a new one.
  mine.on('exit', async () => {
    if (stopping) return;
    tunnel = null;
    tell(null);
    console.error(`⚠️  The tunnel stopped. Trying again in ${RETRY_MS / 1000} seconds.\n${log.trim().split('\n').slice(-3).join('\n')}`);
    await wait(RETRY_MS);
    if (!stopping) openTunnel();
  });
}
openTunnel();

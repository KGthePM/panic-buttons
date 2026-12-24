// Bar mode: a Cloudflare tunnel in front of this server, so phones join on their
// own cell data. Turned on from the TV page, or at the start with `npm run bar`.
//
//   Nothing set                 a free quick tunnel, with a new address every time
//   TUNNEL_TOKEN + PUBLIC_URL   your own named tunnel, always the same address
//   CLOUDFLARED                 where the program is, if it's not on the PATH
import { spawn } from 'node:child_process';

const RETRY_MS = 5_000;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// onChange() runs whenever `state` ('off', 'opening', 'on') or `origin` changes.
// onProblem(text) is for the people at the TV.
export function makeTunnel({ port, onChange, onProblem }) {
  const { TUNNEL_TOKEN, PUBLIC_URL } = process.env;
  const program = process.env.CLOUDFLARED ?? 'cloudflared';
  const named = TUNNEL_TOKEN && PUBLIC_URL ? new URL(PUBLIC_URL).origin : null;
  const tunnel = { state: 'off', origin: null, start, stop };
  let child = null;

  const set = (state, origin = null) => { tunnel.state = state; tunnel.origin = origin; onChange(); };

  // A new address takes a few seconds to work everywhere. Showing it too early can
  // leave a phone stuck on "not found", so try it from here first.
  async function announce(origin, mine) {
    let ok = false;
    for (let i = 0; i < 12 && !ok; i += 1) {
      if (i || !named) await wait(i ? 2_000 : 4_000);
      if (child !== mine) return;
      ok = await fetch(`${origin}/api/status`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.ok, () => false);
    }
    if (child !== mine) return;
    if (!ok) console.warn('⚠️  Could not reach the public address from this computer. Try it on a phone.');
    console.log(`🌍 Bar mode is on. Phones, from anywhere: ${origin}`);
    set('on', origin);
  }

  function open() {
    const args = named ? ['tunnel', '--no-autoupdate', 'run'] : ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`];
    const mine = spawn(program, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    child = mine;
    let origin = named;
    let up = false;
    let log = '';
    mine.stderr.on('data', (d) => {
      log = (log + d).slice(-4_000);
      origin ??= log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0] ?? null;
      if (!up && origin && log.includes('Registered tunnel connection')) { up = true; announce(origin, mine); }
    });
    mine.on('error', (e) => {
      if (child !== mine) return;
      child = null;
      console.error(e.code === 'ENOENT' ? '❌ cloudflared is not installed. The README says where to get it.' : `❌ cloudflared: ${e.message}`);
      set('off');
      onProblem(e.code === 'ENOENT' ? 'Bar mode needs cloudflared on this computer. See the README.' : 'Bar mode could not start.');
    });
    // It rides out lost internet by itself. If it quits anyway, open a new one.
    mine.on('exit', async () => {
      if (child !== mine) return;
      console.error(`⚠️  The tunnel stopped. Trying again in ${RETRY_MS / 1000} seconds.\n${log.trim().split('\n').slice(-3).join('\n')}`);
      set('opening');
      await wait(RETRY_MS);
      if (child === mine) open();
    });
  }
  function start() {
    if (tunnel.state !== 'off') return;
    console.log('🌍 Opening the public address…');
    set('opening');
    open();
  }
  function stop() {
    if (tunnel.state === 'off') return;
    const old = child;
    child = null;
    old?.kill();
    console.log('🌍 Bar mode is off.');
    set('off');
  }
  return tunnel;
}

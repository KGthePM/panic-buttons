// The radio in real browser tabs: a TV, the host's phone and a guest's. Listens
// to what the TV really puts out. About 2 min.
//   PORT=3047 node server/index.js      then:
//   node test/qa-radio.mjs http://<LAN IP>:3047 /tmp/pb-radio
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-radio';
mkdirSync(OUT, { recursive: true });
const check = (ok, label) => { if (!ok) process.exitCode = 1; console.log(ok ? '  ✅' : '  ❌', label); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 12_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(80); } return false; };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] });
const problems = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${who}: ${m.text()}`); });
};
// Meters on everything that leaves the page, and on the music alone.
const ears = () => {
  const real = AudioNode.prototype.connect;
  const music = new Set();
  window.__els = [];
  const meter = (node, name) => {
    const a = node.context.createAnalyser();
    a.fftSize = 4096;
    real.call(node, a);
    (window.__meters ??= {})[name] ??= [];
    window.__meters[name].push(a);
  };
  AudioNode.prototype.connect = function connect(to, ...rest) {
    if (to instanceof AudioDestinationNode) meter(this, 'all');
    if (this instanceof MediaElementAudioSourceNode) { music.add(to); window.__els.push(this.mediaElement); }
    else if (music.has(this)) meter(this, 'music');
    return real.call(this, to, ...rest);
  };
  // Loudest and average level in dB over a while.
  window.__listen = async (name, ms) => {
    const buf = new Float32Array(4096);
    let sum = 0, n = 0, peak = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      let s = 0;
      for (const a of window.__meters?.[name] ?? []) { a.getFloatTimeDomainData(buf); let q = 0; for (const v of buf) q += v * v; s += q / buf.length; }
      sum += s; n += 1; peak = Math.max(peak, s);
      await new Promise((r) => setTimeout(r, 50));
    }
    const db = (x) => Math.round(10 * Math.log10(x + 1e-12) * 10) / 10;
    return { avg: db(sum / n), peak: db(peak) };
  };
  window.__playing = () => window.__els.filter((e) => !e.paused).map((e) => e.src.split('/').pop());
};
const listen = (name, ms = 1500) => tv.evaluate(([n, m]) => window.__listen(n, m), [name, ms]);
const playing = () => tv.evaluate(() => window.__playing().join());

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await tvCtx.addInitScript(ears);
const tv = await tvCtx.newPage();
watch(tv, 'TV');
await tv.goto(`${URL}/tv?dev=1`);
const code = await tv.textContent('.join-code');
const asked = [];
async function phone(name, size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  watch(page, name);
  page.on('request', (r) => { if (r.url().includes('/audio/music/')) asked.push(name); });
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', name);
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room');
  return page;
}
const host = await phone('Alex');
const guest = await phone('Jo', { width: 320, height: 568 });
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

console.log('Picker');
check((await tv.locator('.radio.on-air').count()) === 0, 'no ON AIR before the first click: browsers keep the page silent');
await tv.mouse.click(1300, 500);
check(await until(async () => (await playing()) === 'music-c-loop.mp3'), 'one click starts the lounge');
check(await until(() => tv.locator('.radio.on-air').isVisible()), 'ON AIR');
await wait(1500);
const full = await listen('music', 4000);
check(full.avg > -45, `music comes out (${full.avg} dB)`);
await shot(tv, '01-tv-picker'); await shot(host, '02-host-picker');
check((await guest.locator('.radio-btn').count()) === 0, 'only the host has a tuner');

await host.tap('.radio-btn');
await wait(300);
await shot(host, '03-host-tuner');
check((await host.locator('.tuner li').count()) === 10, 'shuffle and 9 stations');
await host.tap('.tuner >> text=Sunburn FM');
check(await until(async () => (await playing()) === 'music-i-loop.mp3'), 'the TV crossfades to the new station, and the old one stops');
check(await until(async () => (await tv.textContent('.radio-name')) === 'Sunburn FM'), 'the TV shows it');
await wait(900);
await shot(tv, '04-tv-sunburn');
for (const n of ['Cold Sweat', 'Night Shift', 'Heavy Boots', 'Cold Sweat', 'Last Call Lounge']) await host.tap(`.tuner >> text=${n}`);
await wait(2500);
check((await playing()) === 'music-c-loop.mp3', 'flicking through stations leaves only the last one on');
await host.tap('text=Turn music off');
check(await until(async () => (await playing()) === ''), 'off is off');
check((await listen('music')).peak < -80, 'and silent');
await shot(tv, '05-tv-off');
await tv.reload();
await tv.waitForSelector('.radio');
check((await tv.textContent('.radio-name')) === 'Radio off', 'still off after a refresh');
const tv2 = await tvCtx.newPage();
await tv2.goto(`${URL}/tv`);
await tv2.waitForSelector('.radio');
check((await tv2.textContent('.radio-name')) === 'Radio off', 'and in the next room on this TV');
await tv2.close();
await tv.mouse.click(1300, 500);
await host.tap('text=Turn music on');
check(await until(async () => (await playing()) === 'music-c-loop.mp3'), 'on again');
await host.tap('.sheet header .btn');

// ----- every game -----
await host.tap('.remote');
await host.tap('text=5 bots');
await host.tap('.sheet header .btn');
const GAMES = [['Hot Wire', 'music-a-loop.mp3', 'LIVE'], ['Sewer Slap', 'music-e-loop.mp3', 'LIVE'], ['Mayday', 'music-b-loop.mp3', 'STORM'], ["Don't Move", 'music-h-loop.mp3', 'LIVE']];
for (const [name, file] of GAMES) {
  console.log(name);
  await host.locator('.p-games button', { hasText: name }).tap();
  check(await until(async () => (await playing()) === file), `the lobby plays ${file}`);
  await wait(500);
  await shot(tv, `10-tv-lobby-${name}`); await shot(host, `11-host-lobby-${name}`);
  for (const p of [host, guest]) await p.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });
  await tv.waitForSelector('.tv-top', { timeout: 10_000 });
  if (name === "Don't Move") {
    await wait(2200);
    check((await playing()) === '', 'silent before the race');
    await wait(3000);
    const race = await listen('music', 3000);
    check((await playing()) === '' && race.peak < -80, `silent during the race (${race.peak} dB)`);
  } else {
    if (name === 'Sewer Slap') for (const p of [host, guest]) { await p.locator('.sw-ringtap').dispatchEvent('pointerdown', { isPrimary: true }).catch(() => {}); await wait(1100); }
    await wait(name === 'Mayday' ? 13_000 : 6_000);
    const [m, all] = await Promise.all([listen('music', 8000), listen('all', 8000)]);
    check(m.avg < full.avg - 5, `music steps back: ${m.avg} dB, with the game's sounds up to ${all.peak} dB`);
  }
  await shot(tv, `12-tv-live-${name}`);
  // The crown needs a hold while the whole screen is for slapping.
  for (let i = 0; i < 40 && !(await host.locator('.sheet').count()); i += 1) {
    if (await host.locator('.remote').count()) { await host.locator('.remote').dispatchEvent('pointerdown'); await wait(700); if (!(await host.locator('.sheet').count())) await host.locator('.remote').click({ timeout: 500 }).catch(() => {}); }
    await wait(250);
  }
  await shot(host, `13-host-controls-${name}`);
  await host.locator('.sheet .btn', { hasText: 'Radio:' }).click();
  check(await host.locator('.tuner').isVisible(), 'the tuner opens during the game');
  await shot(host, `14-host-tuner-${name}`);
  await host.locator('.sheet header .btn').click();
  for (let i = 0; i < 40 && !(await host.locator('.sheet').count()); i += 1) {
    if (await host.locator('.remote').count()) { await host.locator('.remote').dispatchEvent('pointerdown'); await wait(700); if (!(await host.locator('.sheet').count())) await host.locator('.remote').click({ timeout: 500 }).catch(() => {}); }
    await wait(250);
  }
  await host.locator('.sheet .btn', { hasText: 'End this game' }).click();
  await host.locator('.sheet .btn', { hasText: 'Tap again' }).click();
  check(await until(async () => (await playing()) === file), 'the end screen has music');
  await wait(1800);
  const end = await listen('music', 3000);
  check(end.avg > -45, `at full level again (${end.avg} dB)`);
  await shot(tv, `15-tv-end-${name}`);
  await host.locator('.bar .btn', { hasText: 'All games' }).tap();
  await host.waitForSelector('.p-games');
}
check(asked.length === 0, 'phones never load any music');
check(problems.length === 0, `no errors in any page ${problems.slice(0, 4).join(' | ')}`);
await browser.close();

// Plays the whole pack in real browser tabs: a TV and five phones, joined by
// the QR address, one game of Hot Wire, a locked phone, a refresh, host remote.
//   PORT=3047 node server/index.js      then:
//   node test/qa-browser.mjs http://<LAN IP>:3047 /tmp/pb-shots
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-shots';
mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, label) => { if (!ok) failed += 1; console.log(ok ? '  ✅' : '  ❌', label); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(80); } return false; };

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] });
const problems = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${who}: ${m.text()}`); });
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage();
watch(tv, 'TV');
await tv.goto(`${URL}/`);
await tv.waitForSelector('.pick .join-code');
const code = await tv.textContent('.join-code');
await wait(900);
// Everything on the TV must end above the bottom stripes.
const fits = (sel) => tv.evaluate((q) => { const k = innerHeight / 1080; return [...document.querySelectorAll(q)].every((e) => e.getBoundingClientRect().bottom <= 1052 * k + 1); }, sel);
check(await fits('.games li, .join'), 'the picker fits on the TV');
await shot(tv, '01-tv-picker-empty');
await tv.mouse.click(900, 500);

async function phone(name, size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  watch(page, name);
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', name);
  if (name === 'Alex') await shot(page, '02-phone-join');
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room');
  return { name, page, ctx };
}
const crew = [];
for (const [i, n] of ['Alex', 'Ana', 'Maximiliano Jr', 'Jo', 'Lee'].entries()) crew.push(await phone(n, i === 3 ? { width: 320, height: 568 } : undefined));
const [host, ana, max, jo, lee] = crew;
check(await host.page.locator('.p-games').isVisible(), 'the first phone in gets the game list, no extra "arm" tap');
check(!(await ana.page.locator('.p-games').count()), 'other phones do not');
await wait(500);
await shot(tv, '03-tv-picker-crew'); await shot(host.page, '04-host-picker'); await shot(ana.page, '05-phone-waiting');

await host.page.tap('.p-games button >> nth=0');
await tv.waitForSelector('.lobby');
await wait(400);
check(await fits('.lamps, .join, .lobby-line, .lobby-side'), 'the lobby fits on the TV');
await shot(tv, '06-tv-lobby'); await shot(host.page, '07-host-lobby'); await shot(jo.page, '08-small-phone-lobby');
await host.page.tap('text=Settings');
await wait(300);
await shot(host.page, '09-host-settings');
await host.page.tap('.seg button:text-is("1")');
await host.page.tap('text=Done');
for (const p of [ana, max, jo]) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });
await wait(400);
await shot(tv, '10-tv-lobby-3-of-5'); await shot(ana.page, '11-phone-pressed');
check((await tv.textContent('.red-text b')) === '3', 'the TV counts three presses');
check(await host.page.locator('text=Start without waiting').isVisible(), 'the host can start without waiting');

// Lee's phone locks in the lobby, then comes back to the same seat.
await lee.page.goto('about:blank');
check(await until(async () => (await tv.locator('.lamps .offline').count()) === 1), 'a sleeping phone shows on the TV');
await lee.page.goto(`${URL}/play?room=${code}`);
check(await until(async () => (await tv.locator('.lamps .offline').count()) === 0), 'and comes back without typing anything');
await shot(lee.page, '12-phone-arm-again');
await lee.page.tap('.arm-tap');
for (const p of [host, lee]) await p.page.locator('button.red').tap();
check(await until(async () => (await tv.locator('.lobby.counting').count()) === 1), 'all pressed: countdown');
await wait(300);
await shot(tv, '13-tv-countdown');
check(await until(async () => (await tv.locator('.hw-arena').count()) === 1), 'the game starts by itself');

// ----- play -----
const taken = new Set();
const once = async (page, name) => { if (!taken.has(name)) { taken.add(name); await shot(page, name); } };
let stop = false;
async function play(p) {
  while (!stop) {
    const { page } = p;
    try {
      if (await page.locator('.hw-lock[data-mode=show]').count()) {
        // Watch the spark like a person: the longest line seen is the pattern.
        let best = '';
        while (await page.locator('.hw-lock[data-mode=show]').count()) { const l = await page.locator('.hw-lock').getAttribute('data-lit', { timeout: 300 }); if (l.length > best.length) best = l; await wait(30); }
        await once(page, '15-phone-holding');
        for (const d of best.split(',')) await page.locator(`.hw-dot[data-dot="${d}"]`).tap({ timeout: 400 });
      } else if (await page.locator('.hw-tile').count()) {
        await wait(350);
        await once(page, '16-phone-pick');
        const tiles = page.locator('.hw-tile');
        await tiles.nth(Math.floor(Math.random() * (await tiles.count()))).tap({ timeout: 400 });
      } else if (await page.locator('.hw-jamlist .btn:not(:disabled)').count()) {
        await once(page, '19-phone-spark');
        await page.locator('.hw-jamlist .btn:not(:disabled)').first().tap({ timeout: 400 });
      } else if (await page.locator('.hw-myboom').count()) await once(page, '18-phone-boom');
    } catch { /* the wire moved on */ }
    await wait(90);
  }
}
const robots = crew.map(play);
check(await until(async () => (await tv.locator('.hw-seat.holder').count()) === 1), 'someone has the wire');
await wait(500);
await shot(tv, '14-tv-live');

// Host pauses from the phone, as soon as they aren't holding the wire.
check(await until(async () => { if (await host.page.locator('.sheet').isVisible()) return true; await host.page.locator('.remote').tap({ timeout: 200 }); return false; }, 30_000), 'the host opens the remote');
await host.page.locator('.sheet .btn.go').tap();
await host.page.locator('.bar').waitFor();
check(await until(async () => (await tv.locator('.tv-paused').count()) === 1), 'pause shows on the TV');
await wait(200);
await shot(tv, '20-tv-paused');
await host.page.locator('.bar .btn.go').tap();
check(await until(async () => (await tv.locator('.tv-paused').count()) === 0), 'resume');

// The TV refreshes mid-game and stays in the same room.
await tv.reload();
check(await until(async () => (await tv.locator('.tv-join b').textContent({ timeout: 300 })) === code), 'a TV refresh stays in the room');
if (await until(async () => (await tv.locator('.hw-arena.booming').count()) === 1, 60_000)) await shot(tv, '21-tv-boom');
if (await until(async () => (await tv.locator('.hw-board').count()) === 1, 60_000)) { await wait(500); await shot(tv, '22-tv-board'); }
check(await until(async () => (await tv.locator('.hw-endscreen').count()) === 1, 240_000), 'the game reaches the end screen');
stop = true;
await Promise.all(robots);
await wait(1200);
await shot(tv, '23-tv-end'); await shot(host.page, '24-host-end');

await host.page.tap('.bar >> text=Other games');
check(await until(async () => (await tv.locator('.pick').count()) === 1), 'back on the picker');
check((await tv.locator('.crew .chip').count()) === 5 && (await tv.textContent('.join-code')) === code, 'same room, everyone still in it');

// A fresh TV page never resumes by itself.
const tv2 = await tvCtx.newPage();
await tv2.goto(`${URL}/`);
await tv2.waitForSelector('.old-room');
check((await tv2.textContent('.join-code')) !== code, 'opening the TV page fresh starts on the picker of a new room');
await shot(tv2, '25-tv-fresh-with-offer');
await tv2.click('.old-room');
check(await until(async () => (await tv2.textContent('.join-code')) === code), 'and can go back to the old one');

// The host's phone dies: someone else takes the remote.
await host.ctx.close();
check(await until(async () => ana.page.locator('.bar >> text=I’ll host').isVisible(), 15_000), 'others can take over when the host drops');
await shot(ana.page, '26-phone-takeover');
await ana.page.tap('.bar .btn');
check(await until(async () => ana.page.locator('.p-games').isVisible()), 'and get the game list');

check(problems.length === 0, `no errors in any tab${problems.length ? `:\n     ${[...new Set(problems)].join('\n     ')}` : ''}`);
// A full table: one phone and nine bots, on fast timers.
const devTv = await tvCtx.newPage();
watch(devTv, 'TV dev');
await devTv.goto(`${URL}/tv?dev=1`);
await devTv.waitForSelector('.join-code');
const solo = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
watch(solo, 'solo');
await solo.goto(`${URL}/play?room=${await devTv.textContent('.join-code')}`);
await solo.fill('input[autocomplete=nickname]', 'Wwwwwwwwwwwwwwww');
await solo.tap('.btn.go');
await solo.tap('.remote');
await solo.tap('text=9 bots');
await solo.tap('text=Fast timers: off');
await solo.tap('text=Done');
await wait(400);
await shot(devTv, '27-tv-picker-ten');
await solo.tap('.p-games button >> nth=0');
await devTv.waitForSelector('.lamps li >> nth=9');
await wait(400);
await shot(devTv, '28-tv-lobby-ten');
await solo.tap('text=Settings');
await solo.tap('.seg button:text-is("1")');
await solo.tap('text=Done');
await solo.locator('button.red').tap();
check(await until(async () => (await devTv.locator('.hw-seat.holder').count()) === 1), 'one person and nine bots can play');
await wait(300);
await shot(devTv, '29-tv-live-ten');
check(await until(async () => (await devTv.locator('.hw-endscreen').count()) === 1, 240_000), 'and finish');
await wait(2500);
await shot(devTv, '30-tv-end-ten');
check(problems.length === 0, 'still no errors');
await browser.close();
console.log(failed ? `\n💥 ${failed} failed` : '\n🎉 all good');
process.exit(failed ? 1 : 0);

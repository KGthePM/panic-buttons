// Plays Sewer Slap in real browser tabs: a TV and five phones, from the picker
// to the winner, with a pause, a phone that drops, and a latecomer. About 4 min.
//   PORT=3047 node server/index.js      then:
//   node test/qa-sewer.mjs http://<LAN IP>:3047 /tmp/pb-sewer
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-sewer';
mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, label) => { if (!ok) { failed += 1; process.exitCode = 1; } console.log(ok ? '  ✅' : '  ❌', label); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(60); } return false; };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] });
const problems = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${who}: ${m.text()}`); });
};
const taken = new Set();
const shot = async (page, name) => { if (!taken.has(name)) { taken.add(name); await page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {}); } };

// In every page: note the moment each pop is first on screen.
const spy = () => {
  window.__seen = {};
  const look = () => {
    for (const el of document.querySelectorAll('.sw-pop, .sw-yank, .sw-over')) if (el.style.display !== 'none' && !(el.dataset.n in window.__seen)) window.__seen[el.dataset.n] = Date.now();
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
// In every phone: play like a person. Slaps most pops, some cops, some arrows.
const robot = (style) => {
  const done = new Set();
  window.__sent = { slap: 0, yank: 0 };
  setInterval(() => {
    for (const el of document.querySelectorAll('.sw-pop:not(.slapped), .sw-yank:not(.tapped)')) {
      const { n, kind } = el.dataset;
      if (done.has(n)) continue;
      done.add(n);
      const own = el.classList.contains('sw-pop');
      if (Math.random() > (own ? (kind === 'cop' ? 0.2 : 0.9) : style.yank)) continue;
      setTimeout(() => {
        if (!el.isConnected) return;
        const b = el.getBoundingClientRect();
        window.__sent[own ? 'slap' : 'yank'] += 1;
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }));
      }, 200 + Math.random() * 350);
    }
  }, 15);
};

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage();
watch(tv, 'TV');
await tv.goto(`${URL}/tv`);
const code = await tv.textContent('.join-code');
await tv.mouse.click(900, 500);
await tv.evaluate(spy);
async function phone(name, size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page, name);
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', name);
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room, .sw-still');
  await page.evaluate(spy);
  return { name, page, ctx };
}
const crew = [];
for (const [n, size] of [['Alex'], ['Ana'], ['Maximiliano Jr'], ['Jo', { width: 320, height: 568 }]]) crew.push(await phone(n, size));
const [host, ana, max, jo] = crew;

await host.page.tap('.p-games button >> nth=1');
await tv.waitForSelector('.sw-lobby');
await host.page.tap('text=Settings');
await wait(300);
await shot(host.page, '01-host-settings');
check(await host.page.locator('.seg button >> nth=1').isVisible(), 'Gentle mode is in the settings');
await host.page.tap('text=Done');
await shot(tv, '02-tv-lobby');
const fits = await tv.evaluate(() => { const k = innerHeight / 1080; return document.querySelector('.lobby-side').getBoundingClientRect().bottom < document.querySelector('.lamps').getBoundingClientRect().top + k; });
check(fits, 'the lobby fits on the TV');
for (const p of crew) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });

// ----- the ring -----
await tv.waitForSelector('.sw-table');
await ana.page.waitForSelector('.sw-ringtap');
await wait(1000);
const ringTap = (p) => p.page.locator('.sw-ringtap').dispatchEvent('pointerdown', { isPrimary: true });
await ringTap(ana);
await wait(200);
check((await tv.locator('.sw-col').count()) === 0, 'nobody can jump in before the host');
await shot(tv, '03-tv-ring-empty'); await shot(ana.page, '04-phone-ring-wait'); await shot(host.page, '05-host-ring');
await ringTap(host);
await until(async () => (await tv.locator('.sw-col').count()) === 1);
await ringTap(max);
check(await until(async () => (await tv.locator('.sw-col').count()) === 2), 'the street fills in, one manhole per tap');
await wait(200);
await shot(jo.page, '06-small-phone-ring'); await shot(tv, '07-tv-ring-2');
await host.page.tap('text=Redo ring');
check(await until(async () => (await tv.locator('.sw-col').count()) === 0), 'Redo ring starts over');
await wait(1000);
for (const p of [host, ana, max, jo]) { await ringTap(p); await wait(250); }
check(await until(async () => (await ana.page.locator('.sw-beside').count()) === 1), 'everybody sees who is beside them');
await wait(450);
await shot(tv, '08-tv-ring-ready'); await shot(ana.page, '09-phone-ring-ready');
const beside = (await ana.page.textContent('.sw-beside')).trim();
check(beside === 'Maximiliano JrAlex', `Ana: Maximiliano on the left, Alex on the right (${beside})`);

// ----- round 1 -----
await tv.waitForSelector('.sw-ready');
await wait(700);
await shot(tv, '10-tv-ready'); await shot(ana.page, '11-phone-ready');
for (const p of crew) await p.page.evaluate(robot, { yank: 0.45 });

// Watches for the moments worth a picture.
let stop = false;
const snap = async (page, sel, name, ms = 0) => { if (!taken.has(name) && (await page.locator(sel).count().catch(() => 0))) { if (ms) await wait(ms); await shot(page, name); } };
const camera = (async () => {
  while (!stop) {
    await snap(tv, '.sw-banner', '12-tv-rumble', 600);
    await snap(tv, '.sw-word:not(.cop)', '13-tv-stolen', 120);
    await snap(tv, '.sw-word.cop', '14-tv-busted', 120);
    await snap(tv, '.sw-ready.mayhem', '15-tv-mayhem', 1900);
    await snap(tv, '.sw-health', '16-tv-king', 9000);
    await snap(tv, '.sw-ko', '17-tv-knockout', 250);
    await wait(25);
  }
})();
const phoneCamera = (async () => {
  while (!stop) {
    for (const [p, tag] of [[ana.page, ''], [jo.page, '-small']]) {
      await snap(p, '.sw-play.rumbling', `20-phone-rumble${tag}`);
      await snap(p, '.sw-pop.dweller:not(.slapped)', `21-phone-dweller${tag}`);
      await snap(p, '.sw-pop.golden:not(.slapped)', `22-phone-golden${tag}`);
      await snap(p, '.sw-pop.cop:not(.slapped)', `23-phone-cop${tag}`);
      await snap(p, '.sw-yank', `24-phone-yank${tag}`);
      await snap(p, '.sw-yank + .sw-yank', `25-phone-two-yanks${tag}`);
      await snap(p, '.sw-splat', `26-phone-splat${tag}`, 90);
      await snap(p, '.sw-splat.bad', `27-phone-stolen${tag}`, 90);
      await snap(p, '.sw-play.frozen', `28-phone-frozen${tag}`);
    }
    await wait(20);
  }
})();

await wait(9000);
// The host's corner button: a tap is a slap, a hold opens the controls.
await host.page.locator('.remote').tap();
await wait(300);
check(!(await host.page.locator('.sheet').count()), 'touching the crown in play does not open the controls');
await host.page.locator('.remote').dispatchEvent('pointerdown', { isPrimary: true });
await host.page.waitForSelector('.sheet');
await host.page.locator('.sheet .btn.go').tap();
check(await until(async () => (await tv.locator('.tv-paused').count()) === 1), 'holding it does, and Pause works');
await wait(300);
check((await tv.locator('.sw-banner').count()) === 0, 'a pause calls off the rumbles');
await shot(ana.page, '29-phone-paused');
await host.page.locator('.bar .btn.go').tap();
check(await until(async () => (await tv.locator('.sw-banner').count()) > 0), 'pops come again after Resume');

// Jo's phone drops, then comes back to the same manhole.
await jo.page.goto('about:blank');
check(await until(async () => (await tv.locator('.sw-stuck').count()) === 1), 'a dropped phone has its lid stuck');
await shot(tv, '30-tv-lid-stuck');
const lee = await phone('Lee');
check(await until(async () => (await lee.page.textContent('.sw-still')).includes('between Jo and Alex')).catch(() => false), 'a latecomer is told where to sit');
await shot(lee.page, '31-phone-latecomer');
await jo.page.goto(`${URL}/play?room=${code}`);
await jo.page.tap('.arm-tap');
check(await until(async () => (await jo.page.locator('.sw-play, .sw-still').count()) === 1 && (await tv.locator('.sw-stuck').count()) === 0), 'and gets it back');
await jo.page.evaluate(spy);
await jo.page.evaluate(robot, { yank: 0.45 });

check(await until(async () => (await tv.locator('.sw-break').count()) === 1, 45_000), 'the round ends on the scoreboard');
await wait(900);
await shot(tv, '32-tv-break'); await shot(host.page, '33-host-break');
await wait(700);
await shot(tv, '34-tv-break-later');
check(await until(async () => (await tv.locator('.sw-col').count()) === 5), 'the latecomer is in from round 2');
crew.push(lee);
await lee.page.evaluate(robot, { yank: 0.45 });
check(await until(async () => (await tv.locator('.sw-ready.mayhem').count()) === 1, 150_000), 'Manhole Mayhem comes after round 4');
check(await until(async () => (await tv.locator('.sw-end-tv').count()) === 1, 60_000), 'and the game has a winner');
stop = true;
await Promise.all([camera, phoneCamera]);
await wait(800);
await shot(tv, '40-tv-end'); await shot(host.page, '41-host-end'); await shot(ana.page, '42-phone-end');
console.log('     ', await tv.textContent('.sw-end-tv h1'));

// Did the TV and the phones show each pop at the same moment?
const seenTv = await tv.evaluate(() => window.__seen);
const gaps = [];
for (const p of crew) for (const [n, t] of Object.entries(await p.page.evaluate(() => window.__seen))) if (seenTv[n]) gaps.push(Math.abs(t - seenTv[n]));
gaps.sort((a, b) => a - b);
const pc = (q) => gaps[Math.floor(gaps.length * q)];
console.log(`      ${gaps.length} pops seen on both, apart by ${pc(0.5)} ms (median), ${pc(0.9)} ms (9 in 10)`);
check(gaps.length > 40 && pc(0.5) <= 40, 'phones and TV show a pop together');
const sent = await Promise.all(crew.map((p) => p.page.evaluate(() => window.__sent)));
console.log('      taps:', JSON.stringify(sent));
check(sent.every((s) => s.slap > 5), 'every phone had pops to slap');

await host.page.tap('.bar >> text=Play again');
await tv.waitForSelector('.lobby');
for (const p of crew) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });
check(await until(async () => (await host.page.locator('.sw-beside').count()) === 1), 'the next game keeps the ring');

// A full street: one phone and seven bots.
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
for (const _ of [1, 2]) { const b = solo.locator('.p-people .btn:text-is("Remove") >> nth=0'); await b.tap(); await solo.locator('.p-people .btn.danger').tap(); await wait(150); }
await solo.tap('text=Fast timers: off');
await solo.tap('text=Done');
await solo.tap('.p-games button >> nth=1');
await solo.locator('button.red').tap();
await solo.waitForSelector('.sw-ringtap', { timeout: 10_000 });
await wait(1000);
await solo.locator('.sw-ringtap').dispatchEvent('pointerdown', { isPrimary: true });
await wait(1200);
await shot(devTv, '50-tv-ring-eight');
if (await until(async () => (await devTv.locator('.sw-over').count()) > 1)) { await wait(1500); await shot(devTv, '51-tv-live-eight'); }
if (await until(async () => (await devTv.locator('.sw-break').count()) === 1, 40_000)) { await wait(1000); await shot(devTv, '52-tv-break-eight'); }
check(await until(async () => (await devTv.locator('.sw-end-tv').count()) === 1, 150_000), 'eight players can finish too');
await wait(600);
await shot(devTv, '53-tv-end-eight');

check(problems.length === 0, `no errors in any tab${problems.length ? `:\n     ${[...new Set(problems)].join('\n     ')}` : ''}`);
console.log(failed ? `${failed} failed` : 'All good.');
await browser.close();

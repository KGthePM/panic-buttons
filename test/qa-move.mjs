// Plays Don't Move in real browser tabs: a TV and five phones, from the picker
// to the winner, with a pause, a phone that drops, and a latecomer. Then ten
// players with bots. About 8 min.
//   PORT=3047 node server/index.js      then:
//   node test/qa-move.mjs http://<LAN IP>:3047 /tmp/pb-move
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-move';
mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, label) => { if (!ok) { failed += 1; process.exitCode = 1; } console.log(ok ? '  ✅' : '  ❌', label); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(40); } return false; };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] });
const problems = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${who}: ${m.text()}`); });
};
const taken = new Set();
const shot = async (page, name) => { if (!taken.has(name)) { taken.add(name); await page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {}); } };

// In every page: note when each warning is first on screen.
const spy = () => {
  window.__seen = {};
  const look = () => {
    const el = document.querySelector('.dm-tv[data-stage], .dm-play');
    if (el && ['warn', 'fake'].includes(el.dataset.stage)) window.__seen[el.dataset.n] ??= Date.now();
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
// In every phone: play like a person. slip: how often they're too slow.
const robot = (style) => {
  let down = false;
  let busy = false;
  let last = '';
  const fire = (type) => { down = type === 'pointerdown'; document.querySelector('.dm-disc')?.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 7 })); };
  const later = (ms, fn) => { busy = true; setTimeout(() => { busy = false; if (window.__robot !== false) fn(); }, ms); };
  setInterval(() => {
    const el = document.querySelector('.dm-play');
    const stage = el?.dataset.stage ?? 'none';
    const fresh = stage !== last;
    last = stage;
    const whistle = document.querySelector('.dm-whistle:not(:disabled)');
    if (whistle && Math.random() < 0.02) whistle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }));
    if (busy || window.__robot === false) return;
    if (!el) { down = false; return; }
    if (stage === 'go' && !down) later(150 + Math.random() * 350, () => fire('pointerdown'));
    else if (down && (stage === 'warn' || (stage === 'fake' && fresh && Math.random() < 0.5))) later(Math.random() < style.slip ? 1_300 : 220 + Math.random() * 230, () => fire('pointerup'));
    else if (down && ['caught', 'look', 'paused', 'done'].includes(stage)) later(200, () => fire('pointerup'));
  }, 15);
};

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage();
watch(tv, 'TV');
await tv.goto(`${URL}/tv`);
const code = await tv.textContent('.join-code');
await tv.mouse.click(900, 500);
await tv.evaluate(spy);
await shot(tv, '00-tv-picker');
async function phone(name, size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page, name);
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', name);
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room, .dm');
  await page.evaluate(spy);
  return { name, page, ctx };
}
const crew = [];
for (const [n, size] of [['Alex'], ['Ana'], ['Maximiliano Jr'], ['Jo', { width: 320, height: 568 }]]) crew.push(await phone(n, size));
const [host, ana, max, jo] = crew;
const stageOf = (p) => p.page.locator('.dm-play').getAttribute('data-stage', { timeout: 500 });

await host.page.tap('.p-games button:has-text("Don\'t Move")');
await tv.waitForSelector('.dm-lobby');
await host.page.tap('text=Settings');
await wait(300);
check(await host.page.locator('.seg button >> nth=1').isVisible(), 'Gentle mode is in the settings');
await shot(host.page, '01-host-settings');
await host.page.tap('text=Done');
await shot(tv, '02-tv-lobby');
const fits = await tv.evaluate(() => { const k = innerHeight / 1080; return document.querySelector('.lobby-side').getBoundingClientRect().bottom < document.querySelector('.lamps').getBoundingClientRect().top + k; });
check(fits, 'the lobby fits on the TV');
for (const p of crew) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });

// ----- race 1, by hand first -----
await tv.waitForSelector('.dm-ready');
await ana.page.waitForSelector('.dm-play');
await wait(700);
await shot(tv, '03-tv-ready'); await shot(ana.page, '04-phone-ready');
const touch = (p, type, id = 1) => p.page.locator('.dm-disc').dispatchEvent(type, { isPrimary: true, pointerId: id, bubbles: true });
const isRunning = (p) => p.page.locator('.dm-play.running').count();
await touch(ana, 'pointerdown');
check(!(await isRunning(ana)), 'a finger down before Go doesn’t run yet');
check(await until(async () => (await isRunning(ana)) === 1, 5_000), 'and runs from Go');
await touch(ana, 'pointerdown', 2); await touch(ana, 'pointerup', 1);
await wait(100);
check((await isRunning(ana)) === 1, 'two fingers: one may lift');
await shot(ana.page, '05-phone-running'); await shot(host.page, '06-host-go');
await touch(ana, 'pointerup', 2);
await wait(100);
check(!(await isRunning(ana)), 'the last one stops the run');
// The host's corner button never runs, and a hold opens it.
await host.page.locator('.remote').dispatchEvent('pointerdown', { isPrimary: true, pointerId: 1 });
await wait(150);
check(!(await isRunning(host)), 'touching the crown doesn’t run');
await host.page.waitForSelector('.sheet');
await touch(max, 'pointerdown');
await wait(200);
await host.page.locator('.sheet .btn.go').tap();
check(await until(async () => (await tv.locator('.tv-paused').count()) === 1), 'holding it opens the controls, and Pause works');
await shot(max.page, '07-phone-paused');
await host.page.locator('.bar .btn.go').tap();
await until(async () => (await stageOf(max)) === 'go');
await wait(200);
check(!(await isRunning(max)), 'after a pause you have to lift and press again');
await shot(max.page, '08-phone-lift');
await touch(max, 'pointerup'); await touch(max, 'pointerdown');
await wait(100);
check((await isRunning(max)) === 1, 'and then you run');
// Max never lets go, so the guard gets them.
check(await until(async () => (await stageOf(max)) === 'caught', 30_000), 'holding on while it looks: caught');
await shot(tv, '09-tv-caught-now'); await shot(max.page, '10-phone-caught');
check(await until(async () => (await stageOf(max)) === 'go', 12_000) && !(await isRunning(max)), 'still holding when it turns away: no run');
await touch(max, 'pointerup');

// From here everybody plays by themselves, and cameras catch the good moments.
await Promise.all([[host, 0.05], [ana, 0.05], [max, 0.5], [jo, 0.45]].map(([p, slip]) => p.page.evaluate(robot, { slip })));
let stop = false;
const snap = async (page, sel, name, ms = 0) => { if (!taken.has(name) && (await page.locator(sel).count().catch(() => 0))) { if (ms) await wait(ms); await shot(page, name); } };
const camera = (async () => {
  while (!stop) {
    await snap(tv, '.dm-tv.warn', '20-tv-warn', 550);
    await snap(tv, '.dm-tv.look', '21-tv-look', 250);
    await snap(tv, '.dm-tv.fake', '22-tv-fake', 250);
    await snap(tv, '.dm-caught', '23-tv-caught', 350);
    await snap(tv, '.dm-over', '24-tv-over', 700);
    await snap(tv, '.sudden .dm-ready:not(.dm-over)', '25-tv-sudden', 1200);
    await snap(tv, '.dm-out', '26-tv-out', 1200);
    await snap(tv, '.dm-blown', '27-tv-whistle', 200);
    await snap(tv, '.sudden .dm-over', '28-tv-final-over', 700);
    await wait(25);
  }
})();
const phoneCamera = (async () => {
  while (!stop) {
    for (const [p, tag] of [[ana.page, ''], [jo.page, '-small']]) {
      for (const s of ['go', 'warn', 'look', 'fake', 'caught']) await snap(p, `.dm-play.${s}`, `30-phone-${s}${tag}`);
      await snap(p, '.dm-gain', `31-phone-result${tag}`, 100);
    }
    await snap(jo.page, '.dm-whistle', '32-phone-spotter-small', 300);
    for (const p of crew) { await snap(p.page, '.dm-whistle:disabled', '32-phone-spotter-busy', 300); await snap(p.page, '.dm-whistle:not(:disabled)', '33-phone-spotter', 100); }
    await wait(20);
  }
})();

// Jo's phone drops in the middle of the race, then comes back where it was.
await wait(6_000);
await jo.page.goto('about:blank');
check(await until(async () => (await tv.locator('.dm-scene g[opacity="0.45"]').count()) === 1), 'a dropped phone fades on the TV');
const lee = await phone('Lee');
await wait(300);
await shot(lee.page, '34-phone-latecomer');
check(/next race|Get ready/.test(await lee.page.textContent('.dm-still, .dm-head').catch(() => '')), 'a latecomer is told to wait');
await jo.page.goto(`${URL}/play?room=${code}`);
await jo.page.tap('.arm-tap');
check(await until(async () => (await jo.page.locator('.dm-play').count()) === 1), 'and is back in the race after a rejoin');
await jo.page.evaluate(spy); await jo.page.evaluate(robot, { slip: 0.45 });
await lee.page.evaluate(robot, { slip: 0.1 });
crew.push(lee);

check(await until(async () => (await tv.locator('.dm-break').count()) === 1, 110_000), 'the race ends on the scoreboard');
await wait(1500); await shot(tv, '40-tv-break');
await wait(1900); await shot(tv, '41-tv-break-later');
check(await until(async () => (await tv.locator('.dm-name').count()) === 5), 'the latecomer runs in race 2');
check(await until(async () => (await tv.locator('.sudden').count()) === 1, 420_000), 'Sudden Death comes after race 4');
check(await until(async () => (await tv.locator('.dm-end-tv').count()) === 1, 130_000), 'and the game has a winner');
stop = true;
await Promise.all([camera, phoneCamera]);
await wait(700);
await shot(tv, '50-tv-end'); await shot(host.page, '51-host-end'); await shot(ana.page, '52-phone-end');
console.log('     ', await tv.textContent('.dm-end-tv h1'));

// Did the TV and the phones show each warning at the same moment?
const seenTv = await tv.evaluate(() => window.__seen);
const gaps = [];
for (const p of crew) for (const [n, t] of Object.entries(await p.page.evaluate(() => window.__seen))) if (seenTv[n]) gaps.push(Math.abs(t - seenTv[n]));
gaps.sort((a, b) => a - b);
const pc = (q) => gaps[Math.floor(gaps.length * q)];
console.log(`      ${gaps.length} warnings seen on both, apart by ${pc(0.5)} ms (median), ${pc(0.9)} ms (9 in 10)`);
check(gaps.length > 40 && pc(0.5) <= 40, 'phones and TV show a warning together');

await host.page.tap('.bar >> text=Play again');
check(await until(async () => (await tv.locator('.dm-lobby').count()) === 1), 'Play again goes back to the lobby');

// A full street: one phone and nine bots, to the end.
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
await solo.tap('.p-games button:has-text("Don\'t Move")');
await wait(400);
await shot(devTv, '60-tv-lobby-ten');
const roomy = await devTv.evaluate(() => document.querySelector('.lamps').getBoundingClientRect().bottom <= innerHeight * (1080 - 28) / 1080);
check(roomy, 'the lobby fits ten players');
await solo.locator('button.red').tap();
await solo.waitForSelector('.dm-play', { timeout: 10_000 });
await solo.evaluate(robot, { slip: 0.3 });
if (await until(async () => (await devTv.locator('.dm-tv.look').count()) > 0, 30_000)) { await wait(500); await shot(devTv, '61-tv-look-ten'); }
if (await until(async () => (await devTv.locator('.dm-break').count()) === 1, 110_000)) { await wait(2500); await shot(devTv, '62-tv-break-ten'); }
if (await until(async () => (await devTv.locator('.dm-out').count()) > 2, 300_000)) { await wait(1500); await shot(devTv, '63-tv-out-ten'); }
check(await until(async () => (await devTv.locator('.dm-end-tv').count()) === 1, 150_000), 'ten players can finish too');
await wait(600);
await shot(devTv, '64-tv-end-ten');

check(problems.length === 0, `no errors in any tab${problems.length ? `:\n     ${[...new Set(problems)].join('\n     ')}` : ''}`);
console.log(failed ? `${failed} failed` : 'All good.');
await browser.close();

// Crater Crashers in a real browser: a whole Grand Prix with a TV and phones that only go by
// their own screen. Not part of npm test. Start a server on a spare port first:
//   PORT=3047 node server/index.js
//   node test/qa-crater.mjs [url] [folder for pictures] [phones] [bots]
// It also checks: a phone that locks mid-race, a reload, a big spread on the TV, that
// nothing sticks out of a screen, and how smooth the TV is.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-crater';
const PHONES = Number(process.argv[4] ?? 4);
const BOTS = Number(process.argv[5] ?? 0);
mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, label) => { if (!ok) { failed += 1; process.exitCode = 1; } console.log(ok ? '  ✅' : '  ❌', label); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(40); } return false; };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const problems = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${who}: ${m.text()}`); });
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {});

// In every phone: drive like a person. skill: how soon they see things, how often they don't.
const robot = ({ late, miss, hot }) => {
  const fire = (el, type, id, y = 300) => el?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: id === 1, pointerId: id, pointerType: 'touch', clientY: y }));
  const after = (ms, fn) => setTimeout(fn, ms);
  window.__log = { stalls: 0, spins: 0, jumps: 0 };
  let [down, busy, warned, item, was] = [false, false, '', '', ''];
  const tap = () => { const el = document.querySelector('.cr-jump'); fire(el, 'pointerdown', 2); after(30, () => fire(el, 'pointerup', 2)); window.__log.jumps += 1; };
  const swipe = (by) => { const el = document.querySelector('.cr-jump'); fire(el, 'pointerdown', 2, 300); fire(el, 'pointermove', 2, 300 + by * 30); fire(el, 'pointerup', 2, 300 + by * 30); };
  setInterval(() => {
    if (window.__robot === false) { down = false; return; }
    const gas = document.querySelector('.cr-gas');
    if (!gas) {
      down = false;
      const cow = document.querySelectorAll('.cr-sky button:not(:disabled)');
      if (cow.length && Math.random() < 0.01) fire(cow[Math.floor(Math.random() * cow.length)], 'pointerdown', 3);
      return;
    }
    const heat = Number(gas.dataset.heat);
    const look = ['stall', 'spin'].find((c) => gas.classList.contains(c)) ?? 'go';
    if (look !== was) { if (look === 'stall') window.__log.stalls += 1; if (look === 'spin') window.__log.spins += 1; was = look; }
    if (!busy && !down && heat < 45) { busy = true; after(late, () => { busy = false; down = true; fire(document.querySelector('.cr-gas'), 'pointerdown', 1); }); }
    if (!busy && down && heat >= hot) { busy = true; after(late + Math.random() * 150, () => { busy = false; down = false; window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, isPrimary: true, pointerType: 'touch' })); }); }
    const word = document.querySelector('.cr-jump b')?.textContent ?? '';
    if (word !== warned) {
      warned = word;
      if (/CRATER|COW|METEOR/.test(word) && Math.random() > miss) after(/METEOR/.test(word) ? 750 : 620 + Math.random() * 160, tap);
      else if (word === 'JUMP' && Math.random() < 0.12) after(200, () => swipe(Math.random() < 0.5 ? -1 : 1));
    }
    const has = document.querySelector('.cr-use.has');
    if (has && !item) { item = 'yes'; after(500 + Math.random() * 2_000, () => { fire(document.querySelector('.cr-use.has'), 'pointerdown', 4); item = ''; }); }
  }, 30);
};
const NAMES = ['Alex', 'Ana', 'Maximiliano Jr', 'Jo', 'Lee', 'Wilhelmina', 'Zed', 'Ty', 'Bo', 'Sam'];
const SIZES = [{ width: 390, height: 844 }, { width: 412, height: 915 }, { width: 360, height: 640 }, { width: 320, height: 568 }];
const SKILLS = [{ late: 250, miss: 0.05, hot: 70 }, { late: 300, miss: 0.1, hot: 70 }, { late: 420, miss: 0.35, hot: 55 }, { late: 330, miss: 0.15, hot: 55 }];

const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
watch(tv, 'TV');
await tv.goto(`${URL}/tv`);
const code = await tv.textContent('.join-code');
await tv.mouse.click(900, 500);
await tv.evaluate(() => {
  window.__frames = [];
  let last = 0;
  const f = (t) => { if (document.querySelector('.cr-tv[data-phase=RACE]') && last) window.__frames.push(t - last); last = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const crew = [];
for (let i = 0; i < PHONES; i++) {
  const ctx = await browser.newContext({ viewport: SIZES[i % 4], hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  watch(page, NAMES[i]);
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', NAMES[i]);
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room');
  crew.push({ name: NAMES[i], page, ctx, skill: SKILLS[i % 4] });
}
const host = crew[0];
for (let i = 0; i < BOTS; i++) { await tv.mouse.move(900 + i, 500); await tv.locator('button[aria-label="One bot more"]').first().click(); await wait(150); }
await shot(tv, '00-tv-picker');
await host.page.tap('.p-games button:has-text("Crater Crashers")');
await tv.waitForSelector('.cr-lobby');
await crew[1].page.locator('.cr-pick button').nth(1).tap();
await wait(400);
await shot(tv, '01-tv-lobby'); await shot(crew.at(-1).page, '01-phone-lobby');
for (const p of crew) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true });

// Nothing on a phone may stick out of its screen, and no word out of its pad.
const sticksOut = (page) => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('.cr-head *, .cr-pad, .cr-pad b, .cr-pad em, .cr-pad small, .cr-use span, .cr-still h1, .cr-still p, .cr-sky h1, .cr-sky p, .cr-sky button')) {
    const r = el.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) out.push(`${el.tagName}.${el.className} ${el.textContent.slice(0, 20)}`);
  }
  return out;
});
const loose = new Set();
let stop = false;
const patrol = (async () => { while (!stop) { for (const p of crew) for (const s of await sticksOut(p.page).catch(() => [])) loose.add(`${p.page.viewportSize().width}: ${s}`); await wait(400); } })();
const places = () => tv.locator('.cr-places li span').allTextContents();

for (const round of [1, 2, 3]) {
  check(await until(async () => (await tv.locator('.cr-tv[data-phase=GRID]').count()) === 1, 50_000), `track ${round}: the grid`); // the hosts finish first
  await wait(900);
  await shot(tv, `${round}0-tv-grid`);
  for (const p of crew) await p.page.evaluate((s) => { window.__robot = true; return window.__log ? null : s; }, p.skill).then((s) => s && p.page.evaluate(robot, s));
  await until(async () => (await tv.locator('.cr-tv[data-phase=RACE]').count()) === 1, 10_000);
  for (let i = 1; i <= 5; i++) { await wait(4_000); await shot(tv, `${round}${i}-tv-race`); if (i === 3) for (const p of crew.slice(0, 4)) await shot(p.page, `${round}${i}-phone-${p.page.viewportSize().width}`); }

  if (round === 1) { // a phone locks with the thumb on the gas, and is away for 9 seconds
    const p = crew.at(-1);
    await until(async () => (await p.page.locator('.cr-gas.on').count()) === 1);
    const cdp = await p.ctx.newCDPSession(p.page);
    await p.page.evaluate(() => { window.__robot = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
    await wait(6_000);
    await shot(tv, '16-tv-one-far-behind');
    check((await tv.locator('.cr-edge:visible').count()) >= 1, 'a locked phone: its buggy is an arrow at the edge');
    await wait(3_000);
    await cdp.send('Page.setWebLifecycleState', { state: 'active' });
    await p.page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await wait(700);
    await shot(p.page, '17-phone-unlocked');
    check((await p.page.locator('.cr-gas.on').count()) === 0 && (await p.page.locator('.cr-pads, .arm-tap').count()) >= 1, 'unlocked: the wheel is back and no gas by itself');
    if (await p.page.locator('.arm-tap').count()) await p.page.tap('.arm-tap');
    await p.page.evaluate(() => { window.__robot = true; });
    check(await until(async () => (await p.page.locator('.cr-gas.on').count()) === 1, 8_000), 'and it drives again');
  }
  if (round === 2) { // a reload
    const p = crew[1];
    await p.page.reload();
    await until(async () => (await p.page.locator('.arm-tap, .cr-pads').count()) > 0);
    if (await p.page.locator('.arm-tap').count()) await p.page.tap('.arm-tap');
    check(await until(async () => (await p.page.locator('.cr-pads').count()) === 1), 'a reload: back at the wheel');
    await p.page.evaluate(robot, p.skill);
  }
  check(await until(async () => (await tv.locator('.cr-places .home').count()) >= 1, 90_000), 'somebody is home');
  await wait(300);
  await shot(tv, `${round}8-tv-first-home`);
  console.log('      home first:', (await places())[0]);
  if (await until(async () => (await crew[0].page.locator('.cr-sky').count()) + (await crew[1].page.locator('.cr-sky').count()) > 0, 3_000)) for (const p of crew.slice(0, 2)) if (await p.page.locator('.cr-sky').count()) await shot(p.page, `${round}8-phone-sky`);
  check(await until(async () => (await tv.locator('.cr-board').count()) === 1, 20_000), 'then the results');
  await wait(1_600);
  await shot(tv, `${round}9-tv-results`); await shot(crew.at(-1).page, `${round}9-phone-result`);
}
check(await until(async () => (await tv.locator('.cr-end').count()) === 1, 15_000), 'the podium');
await wait(900);
stop = true;
await patrol;
await shot(tv, '40-tv-end'); await shot(host.page, '41-phone-end');
console.log('     ', await tv.textContent('.cr-end h1'));
for (const p of crew) console.log('     ', p.name.padEnd(15), JSON.stringify(await p.page.evaluate(() => window.__log)));
const frames = (await tv.evaluate(() => window.__frames)).sort((a, b) => a - b);
const pc = (q) => Math.round(frames[Math.floor(frames.length * q)] * 10) / 10;
console.log(`      TV frames: ${pc(0.5)} ms (median), ${pc(0.99)} ms (99 in 100)`);
check(!loose.size, `nothing sticks out on a phone ${[...loose].slice(0, 5).join('; ')}`);
check(!problems.length, `no page errors ${[...new Set(problems)].slice(0, 5).join('; ')}`);
await host.page.tap('.bar >> text=Play again').catch(() => {});
check(await until(async () => (await tv.locator('.cr-lobby').count()) === 1), 'and Play again goes back to the lobby');
await browser.close();
console.log(failed ? `${failed} failed` : 'All good');

// Plays Mayday in real browser tabs: a TV and six phones, from the picker to the
// ending. The phones only know what's on their own screen, and "yell" it to each
// other. With a pause, a phone that drops, Reassign and a latecomer. Then three
// players on small phones who let it sink, and eight with bots. About 11 min.
//   PORT=3047 node server/index.js      then:
//   node test/qa-mayday.mjs http://<LAN IP>:3047 /tmp/pb-mayday
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:3047';
const OUT = process.argv[3] ?? '/tmp/pb-mayday';
const ONLY = process.argv[4] ?? ''; // six, three or eight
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

async function openTv(query = '') {
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  watch(page, 'TV');
  await page.goto(`${URL}/tv${query}`);
  const code = await page.textContent('.join-code');
  await page.mouse.click(900, 500);
  return { page, code };
}
async function phone(code, name, size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page, name);
  await page.goto(`${URL}/play?room=${code}`);
  await page.fill('input[autocomplete=nickname]', name);
  await page.tap('.btn.go');
  await page.waitForSelector('.p-room, .md');
  return { name, page, size };
}
const tap = (p, sel, i = 0) => p.page.locator(sel).nth(i).dispatchEvent('pointerdown', { isPrimary: true, bubbles: true, pointerId: 3 }, { timeout: 400 }).catch(() => {});
const press = (p, type) => p.page.locator('.md-pump').dispatchEvent(type, { isPrimary: true, bubbles: true, pointerId: 9 }, { timeout: 400 }).catch(() => {});

// All a person could read on their own phone.
const look = (p) => p.page.evaluate(() => {
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const board = $('.md-board');
  if (!board) return { state: 'none', jobs: [] };
  return {
    state: board.dataset.state, jobs: board.dataset.stations.split(' ').filter(Boolean),
    wave: $('.md-side.wave')?.dataset.side, rock: $('.md-side.rock')?.dataset.side, monster: !!$('.md-cannon'),
    codes: all('.md-codes li').map((li) => ({ spot: li.querySelector('b').textContent, id: li.dataset.code.split(':')[0], code: [...li.dataset.code.split(':')[1]].map(Number) })),
    leaking: all('.md-spots button').map((b, i) => ({ i, spot: b.textContent, leaking: b.classList.contains('leaking'), on: b.classList.contains('on') })).filter((b) => b.leaking),
    padFree: all('.md-pad button:not(:disabled)').length, filled: all('.md-slots .md-tile').length,
    burning: !!$('.md-burning'), smoke: board.dataset.state === 'smoke',
    search: all('.md-search button:not(:disabled)').map((b) => b.dataset.station), flames: all('.md-flames button:not([hidden])').length,
    rudder: all('.md-rudder button').findIndex((b) => b.classList.contains('on')),
  };
}).catch(() => ({ state: 'none', jobs: [] }));

// The crew: look at every phone, say it out loud, do your job. lazy: only watches.
function sail(crew, { lazy = false } = {}) {
  let on = true;
  const holding = new Set();
  const seen = { patched: 0, monsters: 0, doused: 0, wrong: false };
  const done = (async () => {
    while (on) {
      const views = await Promise.all(crew.map(look));
      if (lazy) { await wait(200); continue; }
      const heard = { wave: null, rock: null, monster: false, codes: [], fire: null };
      views.forEach((v, i) => {
        if (v.state !== 'work' && !v.smoke) return;
        heard.wave ??= v.wave; heard.rock ??= v.rock; heard.monster ||= v.monster;
        heard.codes.push(...(v.codes ?? []));
        if (v.burning || v.smoke) heard.fire = v.jobs;
        if (v.smoke) crew[i].smoked = true;
      });
      const to = heard.wave ? { left: 0, right: 2 }[heard.wave] : heard.monster ? 1 : heard.rock ? { left: 2, right: 0 }[heard.rock] : null;
      await Promise.all(views.map(async (v, i) => {
        const p = crew[i];
        if (v.state === 'none') return;
        const busy = (v.jobs.includes('helm') && to !== null) || v.monster || v.wave || v.rock || v.codes?.length || v.leaking?.length || v.search?.length || v.flames || v.burning
          || (v.jobs.some((j) => ['lookout', 'lookout2'].includes(j)));
        if (busy && holding.has(i)) { holding.delete(i); await press(p, 'pointerup'); return; }
        if (!busy && v.state === 'work' && !holding.has(i)) { holding.add(i); await press(p, 'pointerdown'); return; }
        if (v.state === 'pumping') { // they peek now and then
          if (Math.random() < 0.12) { holding.delete(i); await press(p, 'pointerup'); }
          return;
        }
        if (v.state !== 'work') return;
        if (v.jobs.includes('helm') && to !== null && v.rudder !== to) await tap(p, '.md-rudder button', to);
        if (v.monster && views.some((x) => x.rudder === 1)) { seen.monsters += 1; await tap(p, '.md-cannon .red'); }
        if (v.leaking?.length) {
          const mine = v.leaking.find((b) => b.on) ?? v.leaking.find((b) => heard.codes.some((c) => c.spot === b.spot));
          const call = mine && heard.codes.find((c) => c.spot === mine.spot);
          if (mine && !mine.on) await tap(p, '.md-spots button', mine.i);
          else if (call && v.padFree) {
            // The very first code is typed wrong on purpose.
            const slip = !seen.wrong && v.filled === call.code.length - 1;
            if (slip) seen.wrong = true;
            await tap(p, '.md-pad button', slip ? (call.code[v.filled] + 1) % 4 : call.code[v.filled]);
            if (v.filled === call.code.length - 1 && !slip) seen.patched += 1;
          }
        }
        if (v.search?.length && heard.fire && !(crew.letItBurn && !views.some((x) => x.smoke))) await tap(p, `.md-search button[data-station=${heard.fire.find((k) => v.search.includes(k)) ?? v.search[0]}]`);
        if (v.flames) { seen.doused += 1; await tap(p, '.md-flames button:not([hidden])'); }
      }));
      await wait(90);
    }
  })();
  return { seen, stop: async () => { on = false; await done; } };
}
function filming(tv, crew, tag, tvShots, phoneShots) {
  let on = true;
  const done = (async () => {
    while (on) {
      for (const [sel, name, ms] of tvShots) if (!taken.has(`${tag}-tv-${name}`) && (await tv.locator(sel).count().catch(() => 0))) { await wait(ms ?? 0); await shot(tv, `${tag}-tv-${name}`); }
      for (const p of crew) for (const [sel, name] of phoneShots) { const key = `${tag}-phone${p.size.width < 350 ? '-small' : ''}-${name}`; if (!taken.has(key) && (await p.page.locator(sel).count().catch(() => 0))) await shot(p.page, key); }
      await wait(30);
    }
  })();
  return async () => { on = false; await done; };
}
const TV_SHOTS = [['.md-hump', 'sea', 1500], ['.md-leak', 'leak', 500], ['.md-smoke', 'fire', 600], ['.md-smoke.thick', 'smoke', 500], ['.md-dive', 'monster-hit', 500], ['.md-loom', 'monster', 600], ['.md-crash', 'crash', 550], ['.md-foam', 'crest', 350], ['.md-bump', 'rock-hit', 500], ['.md-pass', 'rock-dodged', 400], ['.md-sparkle', 'patched', 250], ['.storm3 .md-hud .late', 'last', 200], ['.md-hud .flood', 'flood', 100], ['.md-big', 'finale', 3200]];
const PHONE_SHOTS = [['.md-side.wave', 'wave'], ['.md-side.rock', 'rock'], ['.md-cannon', 'monster'], ['.md-codes li', 'radio'], ['.md-pad', 'pad'], ['.md-spots .leaking', 'spots'], ['.md-search', 'search'], ['.md-flames button', 'flames'], ['.md-burning', 'burning'], ['.md-still.grey', 'down'], ['.md-still.smoke', 'smoke'], ['.md-tank', 'pumping'], ['.md-board.work[data-stations=helm] .md-rudder', 'helm'], ['.md-board.work .md-quiet', 'quiet'], ['.md-panels.n2', 'two'], ['.md-still.saved, .md-still.sunk', 'finale']];
const smash = async (crew) => { for (const p of crew) await p.page.locator('button.red').dispatchEvent('pointerdown', { isPrimary: true }); };
const over = (tv) => until(async () => (await tv.locator('.md-end-tv').count()) === 1, 330_000);
// Nothing a finger needs may sit outside the screen or under something else.
const fits = (p) => p.page.evaluate(() => [...document.querySelectorAll('.md-board button, .md-foot, .md-codes li, .md-side, .md-cannon')].filter((el) => {
  if (el.closest('.md-flames') || getComputedStyle(el).visibility === 'hidden') return false;
  const r = el.getBoundingClientRect();
  const box = (el.closest('.md-foot') ? document.documentElement : document.querySelector('.md-mid')).getBoundingClientRect();
  return r.left < -1 || r.right > innerWidth + 1 || r.top < box.top - 9 || r.bottom > box.bottom + 1 || r.height < 30;
}).map((el) => el.className || el.textContent));

// ---------- six phones ----------
if (!ONLY || ONLY === 'six') {
  console.log('Six players');
  const { page: tv, code } = await openTv();
  const crew = [];
  for (const [n, size] of [['Alex'], ['Ana'], ['Maximiliano Jr'], ['Jo', { width: 320, height: 568 }], ['Bo'], ['Cy']]) crew.push(await phone(code, n, size));
  const [host] = crew;
  await host.page.tap('.p-games button:has-text("Mayday")');
  await tv.waitForSelector('.md-lobby');
  await host.page.tap('text=Settings');
  check(await until(() => host.page.locator('.seg button:has-text("Calm Seas")').isVisible()), 'the difficulty is in the settings');
  await host.page.tap('text=Done');
  await wait(400);
  await shot(tv, '6-tv-lobby');
  check(await tv.evaluate(() => document.querySelector('.lobby-side').getBoundingClientRect().bottom <= document.querySelector('.lamps').getBoundingClientRect().top + 1), 'the lobby fits on the TV');
  await smash(crew);

  await tv.waitForSelector('.md-calm');
  await wait(700);
  check(!/Lookout|Helm|Radio|Patcher|Firefighter|Navigator/.test(await host.page.textContent('.md-head')), 'the phone keeps your station a surprise while the reels spin');
  await shot(tv, '6-tv-reels'); await shot(host.page, '6-phone-reels');
  await until(async () => (await host.page.locator('.md-reveal[data-landed=true]').count()) === 1);
  await wait(500);
  await shot(tv, '6-tv-stations'); await shot(host.page, '6-phone-station'); await shot(crew[3].page, '6-phone-small-station');
  const jobs = await Promise.all(crew.map((p) => p.page.textContent('.md-reveal h1')));
  check(new Set(jobs).size === 6, `six different stations: ${jobs.join(', ')}`);

  // A finger that's down before the storm pumps as soon as it starts.
  const early = crew[1];
  await press(early, 'pointerdown');
  await wait(200);
  check((await look(early)).state === 'calm', 'no pumping during the calm');
  check(await until(async () => (await look(early)).state === 'pumping', 12_000), 'but a finger that’s down early pumps when the storm starts');
  check(await early.page.evaluate(() => getComputedStyle(document.querySelector('.md-work')).visibility === 'hidden'), 'pumping hides the station');
  await press(early, 'pointerup');
  check(await until(async () => (await look(early)).state === 'work', 1_000), 'letting go brings it back');
  await host.page.tap('.remote');
  await host.page.tap('.sheet .btn.go');
  check(await until(async () => (await tv.locator('.tv-paused').count()) === 1) && await until(async () => (await look(early)).state === 'paused'), 'Pause works, and hides the stations');
  await shot(tv, '6-tv-paused');
  await host.page.tap('.bar .btn.go');

  const stopFilm = filming(tv, crew, '6', TV_SHOTS, PHONE_SHOTS);
  const ship = sail(crew);
  crew.letItBurn = true;
  await wait(9_000);
  // One phone drops. The host hands its station to somebody else.
  const gone = crew[4];
  const [job] = (await look(gone)).jobs;
  await gone.page.goto('about:blank');
  check(await until(async () => (await host.page.locator('.md-reassign').count()) === 1), 'a dropped phone: the host gets a Reassign button');
  await shot(host.page, '6-phone-reassign'); await shot(tv, '6-tv-unmanned');
  await host.page.locator('.md-reassign .btn').click();
  check(await until(async () => (await Promise.all(crew.map(look))).some((v) => v.jobs.includes(job))), `and somebody else is the ${job} too`);
  await gone.page.goto(`${URL}/play?room=${code}`);
  await gone.page.tap('.arm-tap');
  check(await until(async () => (await look(gone)).jobs.join() === job), 'the owner gets it back');
  const lee = await phone(code, 'Lee');
  check(await until(async () => /All hands/.test(await lee.page.textContent('.md-board'))), 'a latecomer pumps until the next swap');
  await shot(lee.page, '6-phone-latecomer');
  crew.push(lee);

  let bad = [];
  const measuring = setInterval(async () => { for (const p of crew) bad.push(...(await fits(p).catch(() => [])).map((x) => `${p.name}: ${x}`)); }, 700);
  check(await until(async () => (await tv.locator('.storm2').count()) === 1, 110_000), 'storm 2 comes');
  crew.letItBurn = false;
  check((await look(lee)).jobs.length === 1, 'and the latecomer has a station now');
  await shot(tv, '6-tv-storm2');
  check(await over(tv), 'the game ends');
  clearInterval(measuring);
  bad = [...new Set(bad)];
  check(!bad.length, `everything fits on the phones${bad.length ? `: ${bad.join(' | ')}` : ''}`);
  await ship.stop(); await stopFilm();
  console.log('     ', await tv.textContent('.md-end-tv h1'), JSON.stringify(ship.seen));
  check(ship.seen.patched > 3, 'leaks were patched by what the Radio showed');
  await wait(700);
  await shot(tv, '6-tv-end'); await shot(host.page, '6-host-end'); await shot(crew[3].page, '6-phone-small-end');
  await host.page.tap('.bar >> text=Play again');
  check(await until(async () => (await tv.locator('.md-lobby').count()) === 1), 'Play again goes back to the lobby');
}

// ---------- three small phones, on Hurricane, who do nothing ----------
if (!ONLY || ONLY === 'three') {
  console.log('Three players, sinking');
  const { page: tv, code } = await openTv();
  const crew = [];
  for (const n of ['Wwwwwwwwwwwwwwww', 'Bo', 'Cy']) crew.push(await phone(code, n, { width: 320, height: 568 }));
  await crew[0].page.tap('.p-games button:has-text("Mayday")');
  await crew[0].page.tap('text=Settings');
  await crew[0].page.tap('text=Hurricane');
  await crew[0].page.tap('text=Done');
  await smash(crew);
  await tv.waitForSelector('.md-calm');
  await wait(2600);
  await shot(tv, '3-tv-stations');
  for (const p of crew) if ((await p.page.locator('.md-reveal h1').count()) === 2) await shot(p.page, '3-phone-two-stations');
  const stopFilm = filming(tv, crew, '3', TV_SHOTS, PHONE_SHOTS);
  const ship = sail(crew, { lazy: true });
  // Picking a leak shows the pad under the rudder.
  let bad = [];
  const poke = setInterval(async () => { for (const p of crew) { await tap(p, '.md-spots .leaking:not(.on)'); bad.push(...(await fits(p).catch(() => []))); } }, 900);
  check(await over(tv), 'the game ends');
  clearInterval(poke);
  await ship.stop(); await stopFilm();
  check(/Sunk/.test(await tv.textContent('.md-end-tv h1')), 'nobody works, so it sinks');
  bad = [...new Set(bad)];
  check(!bad.length, `two stations fit on a small phone${bad.length ? `: ${bad.join(' | ')}` : ''}`);
  await wait(600);
  await shot(tv, '3-tv-end'); await shot(crew[0].page, '3-phone-end');
}

// ---------- eight: one phone and seven bots ----------
if (!ONLY || ONLY === 'eight') {
  console.log('Eight players, bots');
  const { page: tv, code } = await openTv('?dev=1');
  const solo = await phone(code, 'Solo');
  await solo.page.tap('.remote');
  await solo.page.tap('text=9 bots');
  await solo.page.tap('text=Done');
  await solo.page.tap('.p-games button:has-text("Mayday")');
  check(await until(async () => /takes up to 8/.test(await tv.textContent('.lobby-line'))), 'ten players are too many, and the TV says so');
  await shot(tv, '8-tv-too-many');
  await solo.page.tap('.remote');
  for (const n of ['Gus', 'Hana']) { const b = solo.page.locator('.p-people li', { hasText: n }).locator('.btn').last(); await b.tap(); await b.tap(); }
  await solo.page.tap('text=Done');
  await solo.page.locator('button.red').tap();
  await tv.waitForSelector('.md-calm');
  await wait(2700);
  await shot(tv, '8-tv-stations');
  const stopFilm = filming(tv, [solo], '8', TV_SHOTS, PHONE_SHOTS);
  const ship = sail([solo]);
  await until(async () => (await tv.locator('.storm3').count()) === 1, 260_000);
  await wait(15_000);
  await shot(tv, '8-tv-storm3');
  check(await over(tv), 'eight can finish too');
  await ship.stop(); await stopFilm();
  await wait(600);
  await shot(tv, '8-tv-end');
}

check(problems.length === 0, `no errors in any tab${problems.length ? `:\n     ${[...new Set(problems)].join('\n     ')}` : ''}`);
console.log(failed ? `${failed} failed` : 'All good.');
await browser.close();

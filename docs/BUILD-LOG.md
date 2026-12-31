# Build log

Newest first.

## 2026-12-31: the game as an app, Phase 2

**Done:** a version tag builds the app for Windows, Mac (Apple chips) and Linux and puts them in a draft release. The app says when there's a newer one. How it works and what's left: `PLAN-packaging.md`.
- **File names without a version,** so the README and the landing page always link to the newest one. A test keeps the names in `electron-builder.yml` and `updates.mjs` equal.
- **The notice:** the page asks the app through `preload.cjs` (`window.panicApp`), only on the game list. The server knows nothing about it. No internet, no release or no file for this system and edition: nothing.
- **Fixed, from Phase 1:** the app still waited for a click before any sound. Electron allowed it, but the game itself only switched its sound on after a click. The old check made its own sound and missed it. It looks at the game's own message now.
- **Mac signing, voices and music:** looked up, in the plan. Slippery Pete's voice is for non-commercial use only.

**Checked:** `npm test` (689). `test/qa-desktop.mjs` on the packed Linux app, all of it, the taken port included. `desktop/smoke.mjs` on Linux, and that it notices something left running. The notice with a made-up newer release, and that it's gone in a lobby. No names, emails or home folders in the `.deb`.

**On GitHub's computers** (after the push): the Windows installer, the Mac app and the installed `.deb` start, answer, show the TV page and leave nothing running. The Mac's own signature is valid, and the Windows uninstaller works.

**Not checked:** a real Windows computer or Mac, so also the warnings and the firewalls. The draft release, which needs a tag. Real phones, sound by ear.

## 2026-12-31: the game as an app, Phase 1

**Done:** `desktop/` packs the whole game into an Electron app. The first build is a Linux `.deb` of 218 MB. The plan is `PLAN-packaging.md`.
- **`app/main.mjs`** is the window, **`app/server.mjs`** runs the normal server in its own process. `server/` knows nothing about Electron.
- **`stage.mjs`** puts together what goes in, **`editions.mjs`** decides which audio. `lite` is in there but refuses to build until Phase 3.
- **Its own `package.json`:** in the main one, everybody with the Git version would download Electron at their next update.
- **Quitting** sends the server a message and waits up to 12 seconds, so the tunnel and the camping wifi close.
- **The log** is `game.log` in the app's settings folder, new every start.
- **Server:** `PAGES_DIR` says where the pages are, and the page is sent with a `root`, because a hidden folder on the way there gave a 404.

**Checked:** `npm test` (685). `test/qa-desktop.mjs` on the packed app: a whole Hot Wire with bots, sound without a click, streaming music, a second start, closing with a stand-in for the tunnel, nothing left running. By hand: the message for a taken port, and a quit signal. The last part of the script (the taken port) got a time limit afterwards and hasn't run again as a whole.

**Not checked:** the installed `.deb` (that needs an admin password), real phones, a real tunnel, camping mode from the app, sound by ear, Windows and Mac.

## 2026-12-28: Crater Crashers, Phase 4: the hosts (0.24.0)

**Done:** all 73 lines are in the game, with captions. That was the last phase.
- **The idea:** a tiny sports channel that treats this race as the biggest event there is. The owner liked the first script and then asked for the feeling of the obscure sports channel in Dodgeball. The channel is ours, Moon Sports 9, "The Nueve", and no line, name or clip is from the film.
- **All three hosts are new:** Polly Clause (the anchor), Commander Buck Parker (the expert) and Udo (the field reporter, it's his field). Guests: Miles in his own buggy, Sunny and her landlord on the phone, Brisket.
- **Voices, Pocket TTS:** Eve, Bill Boerst and Juergen [default: the owner heard them on the page and didn't name any]. Everything is also recorded with two other voices per host, so a swap takes minutes.
- **"Nueve" is spoken as "Nweh-veh".** Spelled normally, the voices said "new wave".

**How it works**
- **What a moment is worth:** `client/src/crater/host.js`, pure and tested. When: `useHost.js`. The desk, the intro and the caption: `Hosts.jsx`.
- **In the race:** at most 5 lines a track, 8 seconds apart, each moment once a track. A meteor, the herd or the shower cuts them off, and nobody starts again until it's over. Quiet in the first 4 seconds, and from 6 seconds after the first one is home. The numbers are in `CALL`.
- **After a track:** something that's true about it (a photo finish, a lead lost at the flag, nobody stalled), or a line for that track. The same winner is never mentioned after the last track: it would give the podium away.
- **The stories:** one step a game, after track 1 or 2, in a fixed order (`STEPS`). The TV remembers it in `pb_crater_story`. The Commander's ending may come over the podium once his three steps are told.
- **Server:** an `INTRO`, `hostWaits` for the intro and the results, and `sky` on a crash into a cow that fell. The race never waits for anybody.
- **Smaller rows** after a track and on the podium, so there's always room for a caption.

**Checked:** `npm test` (685). Whole games with 5 and 10 bots on the TV: no caption over a list, a banner or a name bar. `test/qa-crater.mjs` with 5 phones: all good, 60 frames a second. The intro and its Skip button on a 320 wide phone. Whole games in Team Panic and Total Panic, a pause in the middle of a line, and the DJs switched off. The recordings were turned back into text and compared with the script.

**Not checked:** nobody has judged the lines over the game's own sounds. Real phones. `test/qa-crater.mjs` with bots can't find the bot button on the TV; without bots it's fine.

**To find out by playing**
- [ ] Is it too much talk in a race, or too little? `most` and `gap` in `CALL`.
- [ ] Can you hear them over the engines?
- [ ] Do people get that it's a sports channel nobody watches?

**Next:** people play it.

## 2026-12-27: Crater Crashers, Phase 3 (0.23.1)

**Done:** polish and a self-playtest, before anybody told us how it plays. No new features.

**Fixed**
- **The gas pad shrank to a 44 px spinning dot after every crash,** and pressing GAS next to it did nothing. The pack's loading circle is a class called `spin`, and so is a buggy's look. The circle is `div.spin` now. The buggies on the TV had it too.
- **Red came too late.** From 80 heat to a stall takes 0.6 s, about as long as a person needs to notice and let go. It's 70 now (`WARM.red` in `drive.js`): 0.9 s. How the buggies drive is the same as in the mockup.
- **iPhones can't buzz,** so with your eyes on the TV you never heard of red. They click once now.
- **Easier to read from the couch:** bigger names under the buggies and at the edge, long names in the places bar when there's room, and a light rim around the craters on The Dark Side.

**Tuned with the simulator,** which now has people in it too: they let go a moment after the phone turns red, and sometimes look away (`people` in `scripts/sim-crater-crashers.mjs`). How fast they react is a guess. Stalls a track, against 5 bots:

| | Red at 80 | Red at 70 |
|---|---|---|
| Waits for red | 2.6 | 1.0 |
| Waits for red, slow | 9.8 | 1.6 |

- **Whoever lets go at yellow** hardly ever stalls, also before this.
- **The help for whoever falls behind stays as it is.** Weaker or later help doesn't make the leader much safer, but with people of all kinds in one race it puts more of them off the TV.
- **Speeds and track lengths stay too:** a track is 59 to 65 s.

**Played** in Chrome, whole Grand Prix with 3, 6 and 10 phones that only go by their own screen: `test/qa-crater.mjs`, new. One phone locks mid-race for 9 seconds and one reloads. With 6 and 10 everybody was home within 5 seconds of the winner. No page errors, nothing sticks out on phones from 320 wide, and the TV ran at 60 frames a second (with 10 phones on the same PC, 1 frame in 100 took twice as long). All ten games start from the menu.

**A phone that locks:** the gas lets go, the buggy rolls out and becomes an arrow at the edge. Unlocked, the wheel is back, and nothing drives until there's a thumb on GAS.

**Not checked:** the sounds by ear, real phones and thumbs, a real lock screen (it was imitated), wifi, real people.

**Ready for game night**
- [ ] `npm run build-client`, restart the server, and look for 0.23.1 in the footer.
- [ ] Everybody turns auto-lock up. iPhones: sound on, for the click.
- [ ] Say it once: left thumb holds GAS, let go at red, right thumb taps and swipes, eyes on the TV.
- [ ] First Grand Prix without bots, from 3 people. Add bots if you're fewer.
- [ ] Watch: does anybody look at their phone the whole time? Does anybody stall again and again? Can everybody find their own buggy?
- [ ] Ask the winner and whoever came last if it felt fair.
- [ ] Afterwards, keep the ⏱ lines from the server log: stalls, heat and hits for everybody.
- [ ] **If it's off:** too many stalls, `WARM.red` down or `heatUp` down. Leading feels pointless, `HELP.most` down. All of it is in `client/src/crater/drive.js`.

**Next:** people play it. Then Phase 4, the hosts.

## 2026-12-27: Crater Crashers, Phase 2 (0.23.0)

**Done:** the screens and the sounds. It's in the game list for everybody, bots too.
- **TV:** `client/src/crater/TvCrater.jsx` (the race), `TvBoard.jsx` (after a track, the podium, the lobby), `art.jsx` (buggies, items), `scenery.jsx` (the three tracks).
- **Phone:** `PhoneCrater.jsx`. The right thumb's rules are in `thumb.js`, with the mockup's numbers.
- **Smoothing and the camera:** `motion.js`, no DOM, tested. The camera is the mockup's.
- **Sounds:** `craterSounds.js`, all synthesized. **Words:** `crater-ui.js`.

**How the TV stays smooth:** positions skip the store. One loop moves everything on every frame. It goes on from the last two updates for up to 110 ms and never backwards. React only draws when something comes, goes or changes its looks.

**Different from the spec or the art sheet**
- **Drivers sit lower, under a whole glass dome,** with their Total Panic hat on top. On the sheet the heads float above the buggies.
- **The look-ahead strip** is the short warning on the jump pad, as agreed.
- **The host's crown is at the top while driving:** both thumbs are at the bottom. It takes a hold.
- **Names** are drawn over all buggies, and next to them on the grid.

**Chosen on the way**
- **Buggy styles:** by color until you pick, so all four are always there. Kept for as long as you have your seat. Picking is `player:buggy` in the lobby, and a game can put its own thing there with `LobbyPick` in `games.jsx`.
- **After the last track** the TV doesn't show the totals: that would give the podium away.
- **On a PC** ("Open phone" in a dev room): space is gas, the arrows are lanes and jump, Enter is the item.
- **The game list** has four in a row from ten games on, and fits twelve. The cards say "3 to 10" without "players".

**Fixed while testing**
- A lost touch could swallow a jump.
- Without a word from the server buggies crept too far ahead.

**Checked:** `npm test`, 677 pass. In Chrome with phones that only go by their own screen, whole Grand Prix: 4 phones and 2 bots, 3 phones, and 5 phones and 5 bots in Team Panic with a pause and a phone that reloaded mid-race. Phones from 320x568 up. No page errors in the final runs. With one game on this PC the TV ran at 60 frames a second.

**Not checked:** the sounds by ear, real phones and thumbs, wifi, Total Panic on screen, real people.

**To try it:** build, restart the server, pick it, and add bots with the mouse on the TV.

**Next, Phase 3:** polish and a self-playtest. The prompt is in the handoff.

## 2026-12-27: Crater Crashers, Phase 1

**Done:** the whole game on the server, with bots, a simulator and tests. No screens, and no game list or dev room has it yet, so no new version number.
- **The code:** `server/modes/crater-race.js` (one race, knows nothing about rooms), `crater-crashers.js` (grid, clock, points, who sees what) and `crater-bots.js`.
- **The numbers:** `client/src/crater/`: `drive.js`, `items.js` (with the odds) and `tracks.js`, because the screens need them too. **Help for whoever falls behind is `HELP.on` in `drive.js`.**
- **Not in `server/modes/index.js` yet,** as with Space Customs: a dev room's Total Panic could draw it and there would be nothing to show. Phase 2 adds it, and drops the last test in the file.
- **To take it out:** those files, `scripts/sim-crater-crashers.mjs`, `test/crater-crashers.test.mjs`, and its name in `package.json`.

**Different from the mockup** (same numbers, rewritten)
- **The tracks are fixed,** not random. Crater Flats is 25,000 long, the other two 24,500.
- **Swipes add up:** two quick ones are two lanes, one after the other. Before, the second replaced the first.
- **A stall and a spin run at the same time.** Before, you sat out one after the other.
- **A meteor with nobody to fall on** stays in your bag.
- **Places at the flag** go by who crossed first, also within one update.

**Chosen on the way**
- **The herd:** five cows come in from a random side, over the first three lanes and back out. It sets off when the leader is 1,600 away, so two lanes are always free.
- **The shower:** three rings on the road every 2.2 s, 1.5 s before they land, near where people in that stretch will be.
- **The grid is drawn again for every track.** The second row starts 90 back.
- **After a pause: 3, 2, 1 again.** That's on top of the 15 seconds, so nobody loses any.
- **A track ends after 2.5 minutes** even if nobody gets to the flag. The host's Skip does the same: places by distance.
- **A phone that's gone** keeps its buggy, also on the next grid. **Somebody new** starts with the next track.
- **Exactly level by distance** (only when it's skipped early): they share the place and its points.
- **Ended by the host before the first track is over:** nobody wins, and no points in Total Panic.
- **What was in a box** is only on that phone. The TV sees it when it's used.
- **In teams** a meteor can hit your own first place. Bots wait with theirs until it wouldn't.
- **Music:** Sunburn FM for now, because Sunny Burns rented this moon. Last Rocket Out has it too.

**Simulated** (`node scripts/sim-crater-crashers.mjs [grand prix a line]`, 60 for each line, so 180 races. How good the bots are is a guess):

| Players | Winner | Everybody | Leader at half wins | Off the TV |
|---|---|---|---|---|
| 3 | 61 s | 61 s | 47% | 2% |
| 6 | 59 s | 60 s | 25% | 6% |
| 10 | 59 s | 60 s | 27% | 9% |

- **One driver against five normal bots** (17% is fair): brave (93 heat) wins 35%, careful (60) 9%, timid (30) 4%, never letting go 0%. If hot isn't faster, brave wins 26% and timid 13%.
- **Jumping all the time** wins 9%, and 23% without the 0.6 s wait.
- **Without the help** 32% of 6 racers are off the TV and 42% of 10.
- **All three tracks take about the same time.** A whole Grand Prix is under 4 minutes, not the 5 in the spec.
- **To watch: is leading worth enough?** With 6 or more, whoever leads at half wins only a quarter of the time, and everybody is home within a few seconds. Exciting or random? `HELP.most` is the first number to turn down.
- **Off the TV** means more than 950 behind the leader, as in the mockup's camera.

**Checked:** `npm test`, 669 pass, 39 of them new: a full Grand Prix with 3, 6 and 10 bots, every item, the herd, the shower, a phone that drops and comes back, a pause, people who leave, ties, and Total Panic with and without teams. For the heat: every message to the TV, and that only the driver's own phone changes when it does. Also once over real sockets on this PC with three phones made of code: 20 updates a second, nothing for the TV on a phone, and one that dropped and came back.

**Not checked:** real phones, wifi, real people, and how it feels at 20 updates a second.

**Next, Phase 2 (screens and sound).** What the server sends:
- Phases: GRID (3 s), RACE, RESULTS (8 s), GAME_END. The timer in RACE is hidden until the first one is home, then it's the 15 seconds.
- `room:state`: `track` (its id in `tracks.js`), `tracks` (3), `round` (which one), `goAt` (server time: 3, 2, 1 until then, also after a pause), `home` [{ id, place, time }], `results` [{ id, place, time, points }] (time null: not at the flag; the points are already in the scores), `races` (the results of every track), `live` (as below), `end` { winners, order, stats, awards: [{ award: stalls, cows, landed or streak, n, ids }] }.
- `crater:live`, only to the TV, 20 times a second: { t, b, c, m, off }.
  - `b`: the buggies, best first: [id, x, y, height 0 to 1, look, bubble]. `y` is the lane from the top, 0 to 4, with parts of one while it changes. Looks: go, turbo, stall, spin, done.
  - `c`: cows [n, x, y, still falling 1 to 0]. The herd walks from -1 or 5, so it starts next to the road.
  - `m`: meteors [n, x, y, ms left, on whom or null for a ring on the road]. `off`: boxes that are gone, by number, row by row.
  - Craters and boxes don't move: take them from `tracks.js` (`onRoad`).
- `crater:did`, only to the TV: { what, ... }. jump, stall, box { id }; spin and pop { id, why: crater, cow or meteor, by }; bump { id, on }; turbo, cow, bubble { by }; meteor { by, on }; land { n }; skyCow { by, lane }; herd { x, side, in }; shower; finish { id, place }.
- `crater:me`, only to that phone, up to 10 times a second and only when something changed: { heat, place, item, look, bubble, air, ready (can jump), warn: meteor, crater, cow, box or null, skyCow (may drop one) }. The same is in `player:private` as `me`, null outside GRID and RACE.

What phones send: `player:hold`, `player:still` every 200 ms while GAS is down, `player:letGo`, `player:jump`, `player:lane` { by: -1 up, 1 down }, `player:use`, `player:skyCow` { lane: 0 to 4 }.

## 2026-12-27: Space Customs, Phase 4: the hosts (0.22.0)

**Done:** 59 lines, all kept by the owner. That was the last phase, and all nine games have hosts now.

**The cast** (new, with Pocket TTS): **Officer Beep** (Michael), a detective from an old film who mostly finds socks; **Dot** (Fantine), who sells socks at the gate and is the smuggler he's looking for; **Slippery Pete** (Jean), in jail for a toaster that has been legal since March. Tank and Ruby drop in with their own voices.

**When they talk**
- The intro, sometimes at the start of packing (about half of the rounds), after the reveal, and at the end. **Never in the BELT phase.** When the last crate is sealed, whoever is talking stops.
- After a reveal: something that's true about that round (`whatHappened` in `host.js`), rare things first, nothing twice in a game. Now and then nobody says anything.
- **The Duchess** comes once a game, one step further each time. After three steps the ending can come, over a final ranking. The TV remembers it, also until another evening. **One guest a game at most,** in a fixed order (`GUESTS`). Neither comes after the last round.

**On screen:** Dot's stall is under the jail, and Pete is in it: the cell shows the last 9 things instead of 12. The foot of the reveal and the ranking is now free for the captions. Whoever isn't on screen gets a portrait next to the caption.

**Changed in the engine**
- A host may ask for 30 seconds, not 25: a story after a reveal with eight smugglers takes 28.
- **The reveal has a start time** (`revealAt`). It used to work that out from the end of the phase, and a phase that waits for a punchline has no fixed end: all the lines would have come in again.
- With teams the coaches talk at the end, so Beep and the others don't.

**Checked:** `npm test`. 630 pass. On the TV with a log of every line: whole games with 4 and 6 bots, and one with 10 up to the last reveal. One phone through the intro. The secret ending never came up in these games, so only the tests cover it. Every recording turned back into text.

**Not checked:** the hosts next to the game's sounds by ear in a real game, real people, and the captions in Team Panic.

## 2026-12-27: Space Customs, Phase 3 (0.21.1)

**Done:** polish and a self-playtest. No new features, no rules or numbers changed.

**Fixed**
- **The final ranking with 10 players** ran off the bottom of the TV.
- **Small phones:** the pictures of what a crate could be were cut off for the inspector when there was a tip, and long item names while packing. The small layout now starts at 700 px high, not 640.
- **The inspector's top row** fits six searches.
- **Long names:** W and M count as wide (`cutName`), and an inspector's badge shows only the start of the name, bigger. "Busted!" stays on one line.
- **Tips:** the list only has people with a crate still to come (`tippable`).
- **The lobby** is shorter, so Lily's caption doesn't cover the game's icon with 10 players.

**Left alone:** coins, belt and deck. In the simulator careful and bold smugglers win about equally often, a wasted search costs 3 of about 50 to 75 winning coins, and only never searching makes bold win everything.

**Checked:** `npm test`. In Chrome, whole games at real speed with phones that only go by their own screen: 3 players, 6 in Team Panic, and 10 (6 phones and 4 bots) again after the fixes. Phones from 320x568 up. Dropped and came back: a smuggler while packing, at the belt and in the reveal; an inspector at the deal, at the belt, and for so long that the next round had started. No errors in any tab. A game took 5 minutes with 6 and 8 with 10. With 3 also 5, but one was away for a round; the simulator says 7.

**Not checked:** sounds by ear, real phones, real people.

**Ready for game night**
- [ ] Restart the server, so it has 0.21.1 (the footer says so).
- [ ] TV sound on: the siren, the trombone and the moo do half the work.
- [ ] Say it once before you start: "Say out loud what's in your crate. You may lie." The game is in the talking.
- [ ] 5 or 6 people is a good first group. With 3 everybody inspects twice.
- [ ] Phones out of sight of the inspector: they show what's really in the crate.
- [ ] Somebody's phone falls asleep: open it again, they keep their crates and their coins.
- [ ] Afterwards: the questions under Space Customs in the handoff. The ⏱ lines in the server's log have every round.

## 2026-12-27: Space Customs, Phase 2 (0.21.0)

**Done:** the screens and sounds. The game is in the list for everybody, and bots can play.
- **The screens:** `client/src/customs/`. `TvCustoms.jsx`, `PhoneCustoms.jsx`, `art.jsx` (Beep, smugglers, items, crates), `customs-ui.js` (words and sums), `customsSounds.js`, `customs.css`. No small events: everything comes from `room:state` and `player:private`.
- **The belt** moves on every frame by the server's clock (`beltAt`). A search and a pause hold it, and it goes on from the same spot.
- **The menu** is three rows of three from nine games on (`pack.css`).
- **To take it out:** that folder, `server/modes/space-customs.js`, `scripts/sim-space-customs.mjs`, `test/space-customs.test.mjs`, `test/customs-state.test.mjs`, and its lines in `modes/index.js`, `games.jsx`, `main.jsx`, `package.json` and the README.

**Rules changed first:** the owner's answers, and inspectors as a ratio (their idea). The table is in the box at the top of the spec.

**Added, not in the spec**
- **The inspector's phone lists what a weight could be,** contraband in red. Without it nobody would know what 45 kg means.
- **Your own phone always shows what's really in the crate,** and marks the true claim in green.
- **Long names are cut** on crates and name tags.

**Chosen on the way**
- An X-ray isn't shown again after a reload.
- The score of a crate that got through moves when its line comes up in the reveal.
- A moo is random (8% of crates) and means nothing. A real cow moos when it's caught or revealed.
- Bots that take a normal risk toss a coin when they pack just one crate. Always smuggling made the last inspector rich.

**Simulated:** alone in the last round with 7 players earns 12, each of a pair 8 (was 18 and 8). **34 to 42% of crates roll past with no searches left** from 6 players on.

**Checked:** `npm test`, 624 pass. In Chrome: a whole game with 5 phones (one small) and a bot, from the menu to the ranking; two rounds with 10 players and three inspectors; a pause; ended early. No errors in the browser.

**Not checked:** sounds by ear, real phones, Team Panic on these screens, 3 players on the TV, a phone that drops in the browser, and the end screen with 10 players.

## 2026-12-26: Space Customs, Phase 1

**Done:** the whole game on the server, with bots, a simulator and tests. No screens, and no game list or dev room has it yet, so no new version number.
- **The rules:** `server/modes/space-customs.js`, numbers at the top. **Items, weights and coins:** `client/src/customs/items.js`, because the screens need them too.
- **Not in `server/modes/index.js` yet:** a dev room's Total Panic could draw it and there would be nothing to show. Phase 2 adds it.
- **To take it out:** those two files, `scripts/sim-space-customs.mjs`, `test/space-customs.test.mjs`, and its name in `package.json`.

**Different from the spec:** 2 crates each with 6 players, contraband worth more, and one weight per class. The reasons are in the box at the top of the spec.

**Chosen on the way**
- **WAVE is final for that inspector,** but the crate rolls on at its own speed. With two inspectors the other one can still search it.
- **Two inspectors tap the same crate:** the first tap to reach the server gets it.
- **SEARCH, then 1 second shut, then open for 2.** Nobody gets the contents before it opens, not even the TV.
- **Coins for crates that roll through come in the reveal,** or the score would say what was in them.
- **Coins can't go below 0,** so if somebody can't pay, the station does. The other one always gets the full amount.
- **The first claim counts.** No claim is fine too.
- **Packing ends early** when everybody has sealed. If the time runs out, what you had picked stays and the rest is random.
- **A full deck every round.** 46 cards, a third of them contraband.
- **An inspector's phone drops:** two crates roll past, then the rest goes through at once. Back before that, they go on.
- **A smuggler's phone drops:** their crates roll with random claims. Still gone at the next deal, they sit that round out.
- **Away when it's their turn:** somebody else goes first. If only they are left, the game waits only if they left less than 30 seconds ago.
- **The inspector leaves for good before the belt starts:** new cards and somebody else, in the same round.
- **Somebody new** starts with 10 coins and gets a turn as the inspector.
- **The host's Skip** on the belt lets the rest through.
- **Ended by the host before the first reveal:** nobody wins, and no points in Total Panic.
- **Bots** don't search their own team much. They only go by what a person there could see.

**Simulated** (`node scripts/sim-space-customs.mjs [games]`, how good people are is a guess):

| Players | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| Minutes | 3.5 | 6.1 | 9.3 | 10.3 | 7.1 | 7.6 | 11.0 | 12.0 |

- **Inspectors who read faces a bit,** coins in their round, with 6 players: search a lot 12, normal 16, a little 14, never 0. By the clues alone it's 8 to 10. With 3 players 3 to 5.
- **Smugglers** (1.0 is a fair share of the wins): careful 0.6 to 1.4, bold 0.7 to 1.2, whether the inspectors search a lot or a little. If nobody ever searches, bold wins nearly everything, as it should. Careful is a bit safer with 6, bold a bit better with 8.
- **An odd number:** with 7 players each of a pair earns 8, whoever is alone in the last round 18. With 9 it's 11 and 26.
- **18 to 40% of crates roll past with no searches left,** most with 8 players. To watch: is that a boring end of a round?

**Checked:** `npm test`, 618 pass, 32 of them new: full games at 3, 6, 7 and 10 with a check of every message for secrets, coins, pauses, skips, phones that drop, people who leave in every phase, and Total Panic with and without teams.

**Not checked:** real sockets, real phones, real people.

**Next, Phase 2 (screens and sound).** What the server sends:
- Phases: DEAL (5 s, who's the inspector), PACK (30 s), BELT, REVEAL (3 s + 1.2 s per smuggler), GAME_END. The timer in BELT runs to the next thing on the belt.
- `room:state`: `rounds`, `inspectors` (one or two ids), `smugglers`, `sealed` (ids), `each` (crates per smuggler), `searches` (left), `xrayUsed`, `tips` (how many), `gate`, `coming` (the next 3 crates), `toCome` (how many in all), `past`, `stopped` (the belt, for a search), `coins` { id: won or lost this round }, `lines` (REVEAL: [{ id, coins, crates: [{ n, item, claim, fate }] }]), `jail` [{ item, owner, by }], `end` { winners, order, stats, awards: [{ award: smuggler, inspector, wasted or liar, n, ids }] }.
- A crate: { n, owner, kg, claim, wiggle, at, until, waved, xrayed, search, fate, item }. `wiggle`: ms after `at`, or null. The scan zone is from `at` to `until` (server time). `waved`: ids. `search`: { by, at, opens }. `fate`: passed, caught, wasted or null. `item` is null until it's open.
- During a pause `at`, `until` and `opens` stand still. They move when the game goes on.
- `gate` is null before the first crate, and after a search until the next crate.
- In REVEAL the coins are already paid. To count up on screen, start from the score minus `lines[].coins`.
- `player:private`: `role` (smuggler, inspector, or null: sits this one out), `hand` (DEAL and PACK), `picks` (places in the hand), `sealed`, `crates` [{ n, item, kg, claim, fate, ahead }] (`ahead`: 0 is at the gate, null is over), `canTip`. Inspectors: `xray` { n, shape } and `tips` [{ n, to }]. Show the shape for a second only, it stays in the message.

What phones send: `player:pack` { cards } with every change and `player:seal` { cards } (places in the hand), `player:claim` { n, item }, `player:tip` { to }, `player:search`, `player:wave` and `player:xray` { n }. Hide the buttons at `until`: a tap that arrives up to 0.4 s later still counts.

## 2026-12-26: This UFO Will Blow, Phase 6

**Done:** the hosts, in 0.20.0. All 58 lines are in, the owner cut none. That was the last phase.
- **The cast:** Pamela, the ship's computer (Pocket TTS, Azelma, the owner's pick), Dante in his jar and Lily in their own voices, Brisket the cow with High Moon's moos, and Nigel's dad on the phone.
- **When:** an intro before the button, all four rests, the landing or the boom, and over the awards. Never during a round or while somebody creeps up to the button. A rest and the end wait for the last word.
- **What about:** `host.js`. A short clock, burnt parts, a bomb, squashed fingers or no accidents at all each come at most once a game. Otherwise the story goes on.
- **The rare ones:** from the third game in one evening Dante may ask Pamela how she is. After that, only when they get home: what the button is for, and then why he's still in the jar. After that it starts over.
- **On screen** (`Hosts.jsx`): Pamela is a screen with a polite smile, which shows a phone when somebody calls. The jar is on a shelf and slides when it's shaky. At the end he stands on top of her screen.
- **Moved for the captions:** people and names in the four rests, 46 up.

**Checked:** `npm test`, 586 pass. In Chrome with bots: driveways with 3, 5, 6 and 10 players and booms with 6 and 9, with every line and phase logged. No page errors.

**Not checked:** by ear in the game itself, with real people, and the three rare lines on screen (their order has a test).

## 2026-12-26: This UFO Will Blow, Phase 5

**Done:** the real screens and sounds. The game is in the list for everybody, as the eighth, in 0.19.0. It has no hosts yet.
- **The opening** (`PRESS`, 8 seconds, before the first rest): everybody stands around the red button, somebody's arm creeps over, and the alarm goes. The server picks who. Only the TV and phones in this phase and at the end know who it was.
- **The lobby:** everybody who joins stands in the ship in their pajamas, around the button and its sign.
- **The ship gets worse as the clock runs down:** at 50, 30 and 15 seconds it shakes more, with cracks, steam and red light (`dangerOf` in `ufo-state.js`).
- **Six real machines** in round 1 (`machines.jsx`), and new backgrounds and smoke for the flight.
- **Both endings:** the driveway with a neighbour at the window, and a boom with everybody in a bubble.
- **Awards:** at most four, and always one for whoever pressed the button. Your own is on your phone too.
- **Sounds:** the creeping arm, the press, the cow, a groaning ship, the big boom, a pop for each bubble, the stars, and engines you hear while the rockets burn.
- **Code:** `TvPress.jsx`, `TvEnd.jsx`, `Room.jsx` (shaking and damage) and `machines.jsx` in `client/src/ufo/`.

**Different from the spec:** the red button's award is called "It said DO NOT PRESS". It goes to whoever pressed it in the opening.

**The light that changes, round 3:** its test now plays 40 games instead of 12. Measured over 200 games it works out 83% of the time, before and after this phase. The small sample was just luck.

**Checked:** `npm test`, 582 pass. In Chrome with bots: whole games to the driveway with 3, 6 and 9 players, and booms with 6 and 10. No page errors. Phone screens looked at in one of them.

**Not checked:** any sound by ear, real phones, real people, a pause on the new screens, the sideways landing, the screen when the host ends it, and Cadet and Commander.

**Still wrong:** Lily's welcome at the door says "Seven games". It needs a new recording, which comes with the hosts in Phase 6.

## 2026-12-26: This UFO Will Blow, Phase 4

**Done:** round 4, fly it home, and the landing. A whole game now plays from the first part to the driveway, or to a boom. Still only in dev rooms, so no new version number.
- **Everything from section 6 of the spec:** two or four rockets, cannons, holes, three stretches with new seats, 8 gaps, and the red button for everybody at the end.
- **Section 7:** stars, difficulty (Cadet, Captain, Commander, in the lobby), and a simple landing in the driveway. **Total Panic:** 2 points a star, nothing if the host ends it.
- **Code:** `server/modes/ufo-fly.js` (the rules, numbers at the top), and in `client/src/ufo/`: `fly-state.js` (positions, the server uses it too), `TvFly.jsx`, `PhoneFly.jsx`. Difficulty is `LEVELS` in `ufo-state.js`.
- **`scripts/sim-ufo.mjs`** plays whole games with bots: how many get home, and in which round the others blow up.

**Different from the spec: the clock.** With 75 seconds and 65 more every round, bots either blew up in round 1 or got home with over 100 seconds left. Now it's 90, then 40, 40, and 55 for the flight. A clean flight takes about 45 seconds and nobody can speed it up, so with less than that some crews would be lost before they took off.

**Chosen on the way**
- **A cannon can hit any glowing rock,** and shots fly over the grey ones. One person alone on the cannons gets a rock in every other gap.
- **While the ship flies itself nothing can hit it,** and after a crash nothing hits for 1.2 seconds.
- **A hole takes over your phone,** so you can't shoot until it's closed. Letting go starts the three seconds over.
- **A rocket without a phone** does what the one next to it does, or stays level with the other side.
- **The red button** counts from when your thumb came down, so slow wifi isn't late. Before the 3 it does nothing. Your own phone says if you were early or late, the TV only says that it went wrong.
- **The host's Skip** counts as home.

**Checked:** `npm test`, 578 pass, 28 of them new. In Chrome, flights with 3, 7 and 9 players, two of them phone pages with real presses: gaps, crashes, a hole, a pause, a missed red button, home. No page errors. In the simulation a sharp or average crew nearly always gets home, a rowdy one with 5 or more players about half the time, and the booms are spread over the rounds. **The bots' skill is a guess.**

**Not checked:** real phones, real people, steering over wifi, sounds by ear, the sideways landing and the boom in this round in the browser, and a whole game from round 1 in the browser (bots play it in the tests).

## 2026-12-26: This UFO Will Blow, Phase 3

**Done:** round 3, start the ship, is playable after round 2, with 3 to 10 players. Still only in dev rooms, so no new version number.
- **Everything from section 5 of the spec:** the clue board on the TV, wires, dial, signs and lever, 19 rules, pages in a circle, and one light that changes halfway.
- **The TV** shows everybody's part and who to ask. During the rest, arrows show who reads to whom.
- **The phone:** your part on top with who to listen to, the page you read out below it.
- **Bots** play it, in dev rooms only. They know their rule even if you don't read it to them.
- **Code:** `server/modes/ufo-rules.js` (the rules, one line each), `ufo-start.js` (the round, numbers at the top), and in `client/src/ufo/`: `TvStart.jsx`, `PhoneStart.jsx`.

**Different from the spec: a new circle for every part isn't possible.** Parts get fixed one at a time, so usually only one page is free, and moving the others would swap pages while somebody is reading. Instead, people who are free at the same moment change partners. With bots, a new part came with a new reader 57% of the time with 6 players, 81% with 8 and 92% with 10, but only 10 to 29% with 3 to 5.

**Chosen on the way**
- **Rules only say "dark" or "blinking".** Is a blinking light "on"? People would argue about it.
- **A blinking light also has rays,** and all the ship's own lights stand still in this round, so nobody counts the wrong ones.
- **Signs count after the third tap.** Before that you can take one back for free.
- **After a mistake nothing works for 0.7 s,** so a double tap costs once.
- **The light that changes** is one that matters to somebody's rule, if there is one.
- **Somebody drops out:** after 3 seconds the circle closes. With two left they read to each other. Alone you get your own page, the only time that happens.

**Checked:** `npm test`, 550 pass, 24 of them new: every rule on every board, the words against the answers, no page to the TV or to the player it's for, full rounds at 3 to 10 players, dropping out and coming back. In Chrome, three phones with real taps played a whole round from each other's pages, with a mistake and a pause, and one phone with nine bots. No page errors. In a simulation bots won 40 of 40 at every size, with 34 to 41 of the 65 seconds left. **The bots' skill is a guess.**

**Not checked:** real phones, real people reading out loud, sounds by ear, the boom on this round's screens in the browser.

## 2026-12-26: This UFO Will Blow, Phase 2, and a real UFO inside

**Done:** round 2, all hands, is playable after round 1, with 3 to 10 players. Still only in dev rooms, so no new version number.
- **Everything from section 4 of the spec:** your hand on the TV and a touchpad on your phone, all five jobs, two machines from 6 players, and one long snake through both at the end.
- **The clock carries over:** the rest shows the time you saved, and the new round adds 65 seconds.
- **The inside of the ship** (the owner: it looked like any room). Now a glass dome with stars, Earth and a ringed planet, a rim of blinking lights, a curved wall with round hatches, alien signs, tubes of goo, and a round floor with a glowing hatch and a beam. It's behind every UFO screen on the TV.
- **Bots** play every job, in dev rooms only.
- **Code:** `server/modes/ufo-hands.js` (the rules, numbers at the top), `ufo-shared.js` (what the rounds share), and in `client/src/ufo/`: `hands-state.js` (positions and the touchpad, the server uses it too), `TvHands.jsx`, `PhoneHands.jsx`, `Ship.jsx` (the inside), `TvHud.jsx` (clock, lamps, banners).

**The delay, measured first:** ten phones moving at once, on this PC: from thumb to TV in 26 ms half the time, 44 ms or less in 95%, worst 320 ms. That leaves out wifi and the TV's own smoothing. The TV gets about 20 updates a second, under 5 KB/s.

**Chosen on the way**
- **Jobs are drawn at random:** two per machine from the four, then the snake. The old battery always comes before the new one.
- **About 60% of the hands are enough** for the lid, the magnet and the snake. One person who's slow or gone can't block the job.
- **If one side has only one person left,** somebody moves over from the other machine.
- **The magnet costs nothing when it drops.** You just pick it up again. It slips out of your hand if you're left behind, not if you move fast.
- **Wires:** a socket that's still blocked shows an X.
- **Arms are drawn behind the hands,** and your shoulder follows your hand a little, so names stay readable.

**Fixed while testing:** a bot kept its hand in the battery box forever, people who pull gently could never get the snake out, a quick swipe tore the magnet out of your own hand, arms covered names, and the snake's tail came off its body.

**Checked:** `npm test`, 526 pass, 30 of them new: every job at 3, 5, 6 and 10 players, a holder dropping out, a lid slamming. In Chrome, one phone with real gestures and bots as the rest, with 3, 4, 5, 7 and 10 players on four screen sizes: all five jobs, both rests, the end. No page errors. In a simulation, bots won all 20 games at every size, with 45 to 75 seconds left. **The bots' skill is a guess, and the round may be too easy.**

**Not checked:** real phones, real people, the delay over wifi or bar mode, sounds by ear, a pause and the boom on the new screens in the browser.

**To test with people:** the same as Phase 1 below. Round 2 comes by itself when the engine runs, and writes its own ⏱ line. To see only round 2, the host can skip round 1.

## 2026-12-26: This UFO Will Blow, Phase 1

**Done:** the repair line is playable from the lobby to a simple end screen, with 3 to 10 players. Only in dev rooms, so no new version number.
- **Everything from section 3 of the spec:** six machines, the table by player count, the swap halfway, bombs, the vent, and parts that each need something different.
- **The clock** (section 2) starts at 75 seconds. What's left is kept for the next round (the owner: it carries over). There's no next round yet, so the end screen shows it.
- **Bots** work every machine, in dev rooms only.
- **Somebody drops out:** after 3 seconds their machines go to the others and their parts move along.
- **Code:** `server/modes/ufo.js` (all rules, numbers at the top), `client/src/ufo/` (`ufo-state.js` is the logic without a screen).

**Chosen on the way**
- **The order of the works is free.** Hammer first or oven first, both are fine. The first three parts use every machine there is, later ones can be shorter.
- **The engine shows 2 to 4 places,** by player count. A finished part that's already waiting gets the next free place, so work is never wasted.
- **Too many waiting** means more than 4 next to the one you're on. The oldest unfinished part falls. Finished parts never fall, and nothing falls on somebody who's holding the vent.
- **New lumps keep coming,** more than needed, first to whoever has the least to do.
- **One bomb at a time,** and never first to whoever has the airlock.
- **Burnt** undoes everything on that part. Letting go too early only starts the oven over.
- **The oven is timed on the phone,** so slow wifi burns nothing.
- **Total Panic** in a dev room: 2 points each if it's fixed, 0 for a boom. Stars come in Phase 4. Station: Sugar Rush for now.
- **Older tests** counted the games in a dev room with a fixed number. They now count the list.

**Fixed after looking at it in Chrome:** the vent card stayed up over "The engine runs!", the airlock's lever was cut off, the fifth machine hid behind the oven on short phones, the drill's handle sat under the small icons, and some hints were too small to read.

**Checked:** `npm test`, 496 pass. In Chrome, a phone played with real gestures and bots as the rest, with 3, 5, 6, 7 and 10 players on five screen sizes: all six machines, a swap, bombs, the vent, a win. One loss, with the bots paused. No page errors. In a simulation an average crew of bots fixes it 95 to 100% of the time, with 21 to 42 seconds left. **The bots' skill is a guess.**

**Not checked:** real phones, real people, two real phones in one round, sounds by ear, a pause on these screens in the browser.

**To test with people:** build and restart the server (that closes open rooms). On the TV: move the mouse, crown, "Dev mode". Everybody joins, pick This UFO Will Blow, smash the button. Each round writes a ⏱ line to the server log.

## 2026-12-26: hosts for Ugga Ugga, version 0.18.0
**Why:** Phase 4 of the spec. The owner kept all of the first script, picked the voices, and wanted the third voice as Nigel's dad, calling to check on him.
**Done**
- 61 lines in the game and 18 on Primal FM, with Pocket TTS for the new characters. 10 of them are the dad's. Lily's welcome counts seven games.
- `client/src/ugga/host.js` and `useHost.js`: the intro, the two rests, the headcount and the end. An `INTRO` phase in the mode, and `hostWaits` for the three places where they talk.
- Nigel is on screen: in a bush that's closer every rest, sometimes in her mouth, and once in a while with his glasses on.
- The painted wall and the museum are a bit smaller, so the captions cover nothing.
**Checked:** `npm test` (458), and seven games with bots in Chrome, with a log of every line and phase: every rest, headcount and intro waited for the last word, and nobody spoke during a leg. Every clip was turned back into text.
**Not checked:** how the lines sound (no ears here), real phones, a room full of people.

## 2026-12-26: Primal FM, version 0.17.0

**Done:** Ugga Ugga has its own station, Primal FM (86.5), with the owner's loop. The version covers the game itself too, which had no number yet.
- **The loop:** the song had 4 seconds of silence at the start and a fade at the end. It's cut from its first beat to its last hit (122 seconds, 61 bars at 120 BPM), and the tail of that hit rings on over the start. 1.4 dB softer, so nothing clips.
- **No DJ yet:** a station without recordings just plays music. `radio.test.mjs` leaves Primal FM out of the DJ check until its lines are recorded: take that out then.
- **Phase 4:** the script for Nigel and Brenda is written, and waits for the owner. Nothing is recorded or built.

**Checked:** `npm test`, 455 pass. In Chrome: the station on the game list, once around the loop, and in a game with six bots. Not checked: the loop by ear.

## 2026-12-26: Ugga Ugga, Phase 3

**Done:** the real game. It's in the game list for everybody, on the TV and the host's phone, and Full in Total Panic now has seven games.
- **The tribe:** ten space cavemen, one look per player color. Fur over a space suit, a fishbowl with a colored rim, a bone for an antenna, a log for an air tank.
- **The T. rex:** green, in a cream space suit, with a tiny helmet worn like a hat, and a red handbag that isn't hers (a wink at Brenda's story, easy to take out). She grins, sulks, gets hit, and loves meat.
- **The TV:** day, dusk and night, with a planet sliding in front of the sun. Six dangers and eight creatures. Bushes with feet, the boulder, throws, jumps and tumbles. Jobs are painted on a cave wall.
- **Endings:** the headcount at the cave with stars and awards, or a museum with the wrong sign.
- **Phones:** your own caveman, pictures on the cards and in the book, teeth around the screen when you're in its mouth, and your stars and numbers at the end.
- **Sounds:** all made in code, like the other games. The station is Heavy Boots, because there's no loop yet.
- **Secrets on the TV:** it never shows what a danger is, the growl's side, the number of hands, or when the mouth is open. Tests cover this.

**Chosen on the way**
- **Look-alike words** (GLOLLOP and ZOLLOP) have their odd letters in red, at night on Chase and Stampede only. That's the only time they appear.
- **At most five awards,** so the end screen stays readable.
- **When one person is missing** the title is "<name> is fine".
- The dev-only test now uses a copy of the mode, since no real game is dev-only any more.
- **No new version number.** Panic Slide (0.16.0) was being worked on in the same folder and wasn't committed yet. Ugga Ugga needs its own number and changelog lines.

**Checked:** `npm test`, 455 pass on Node 22. Bot games in Chrome with 8 and 10 players, two phone sizes, no page errors. Both a home ending and an extinct one.

**Not checked:** sounds by ear, real phones, real people, pausing on the new screens, the ending where everybody gets home, the TV with 3 players, and the setting for less motion. The simulation wasn't run again, because the rules didn't change.

**Left:** hosts, station and Lily's welcome (Phase 4). Until then Lily still says "six games".

**To test:** pick Ugga Ugga with 3 or more people. Alone: crown, Dev mode, add bots, pick it.

## 2026-12-26: Ugga Ugga, Phase 2

**Done:** all the rules, still with plain screens and in dev mode only, so no new version number.
- **Jobs:** Shaman, Torchbearer, Boulder Boss, and Hunters. New every leg, and nobody gets the same one twice. If somebody is grabbed or drops out, their job is lent out like their words.
- **Creatures and growls:** a danger has a `kind` (plain, creature, growl). Three different people for a creature, two for a growl. If that stops being possible, it moves or vanishes without harm.
- **Throws:** a rock only while the mouth is open (plus 0.3 s), meat for 5 seconds. Only phones in the mouth hear when it's open. Meat takes two taps on the phone.
- **Total Panic:** `crew` gives 2 points a star. A Quick shuffle has at most one co-op game, also after a swap. The host may still pick both.
- **Team Panic:** a truce, and the texts fit both co-op games. Each game's own words are in `crew` in `games.jsx`.

**Chosen on the way**
- In a dev room the game is in Total Panic too, so it can be tried there. Normal rooms never see it.
- The TV says who has which job, and that something growls, never which side.
- By day whoever would be Torchbearer is shown as a Hunter, because that's what they are.
- The mouth opens every 4 to 6 seconds counted from the last time it opened.
- With a rock and nobody in the mouth, a tap does nothing and they keep it.
- With 3 players the boulder needs one or two hands. It was always two.
- After an extinct tribe the hosts are quiet over the standings: Lily's line is about a ship.

**Tuned with the simulation** (the numbers are in the box at the top of the spec). Bots play the tribe, and how good they are is a guess. 200 games per size, average tribe, Chase:

| Players | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| Home | 82% | 81% | 76% | 80% | 76% | 76% | 78% | 73% |
| Everybody home | 59% | 54% | 23% | 28% | 30% | 30% | 23% | 23% |
| Longest wait by day | 8.5 s | 9.9 s | 8.1 s | 8.9 s | 10.5 s | 12.1 s | 10.1 s | 12.0 s |

- **Differs from the spec:** with 3 or 4 everybody gets home more often than 1 in 4, because only one can be in the mouth. With 9 or 10, creatures are about 1 in 5 dangers overall, because there's only one at a time.
- They go extinct at night, hardly ever before. A rowdy tribe nearly always goes extinct on Chase, and gets home about 80% of the time on Stroll.

**Tested:** `npm test` (449): full games at every size from 3 to 10 with no secret getting out, phones dropping in and out while every danger stays solvable, both throws, and tournaments with this game in them. In Chrome, with two phones (one small) and bots: a rest, a night with everything at once, a boulder, a rock, meat, the torch, the mouth, pause, extinct, and the standings.
**Not tested:** with people, on real phones, a whole game on screen from start to end, and the sounds by ear, including the new growl.

**Left:** Phase 3: the art, the real sounds, the awards, the endings, and which letters differ in words that sound alike.

**Try it:** crown, "Dev mode", everybody joins, pick Ugga Ugga. Each leg writes a ⏱ line to the server log.

## 2026-12-26: Ugga Ugga, Phase 1

**Done:** the core, with plain screens and no art. Only in the game list in dev mode, so no new version number.
- **Rules:** `server/modes/ugga-ugga.js`, the words in `ugga-words.js`. Screens in `client/src/ugga/`.
- **In it:** words and dangers, the Boulder Boss, the boulder, the T. rex and its mouth, three legs with rests, difficulty, the headcount and stars.
- **`devOnly: true`** in a game's server mode keeps it out of normal rooms and out of Total Panic. The client's side is `dev: true` in `games.jsx`.
- **Seven games on the TV list:** two rows of four, so the join code stays on screen.

**Chosen on the way, where the spec was open or it differs**
- The leg clock stops at a boulder: 60 seconds of running plus the boulders.
- Everybody sees who the Boss is. Only the Boss gets the number of hands, and not while pushing. When it's right, only the Boss is told: "Hold it!"
- The number is random, from 2 (1 if only one can push) up to all free people but the Boss.
- If too few are free because people dropped out, the T. rex lets go of whoever it has had the longest.
- A word up to 150 ms late still counts, for slow wifi, as in Mayday.
- With a big group a night word can come back from the day, never from dusk.
- Already in, though listed under Phase 2: a new Boss every leg, latecomers join at the next rest, pause.

**Simulated** (`node scripts/sim-ugga-ugga.mjs [games] [stroll|chase|stampede]`, bot skill is a guess), Chase with an average tribe, 100 games per size:
- They always get home, in about 4 minutes. Everybody makes it in every game with 3 to 6, 85 to 89% with 7 or 8, and about half with 9 or 10. **Easier than the 65 to 85% in the spec,** but creatures and growls are still missing.
- Longest wait for something to do in a leg, on average: 11 to 17 s by day, 8 to 12 at dusk, 4 to 7 at night. The worst was 24 s. **The day is slower than the 10 s in the spec.**
- The numbers are still the spec's. Tuning is Phase 2, after people have played.

**Tested:** `npm test` (432), and in Chrome one full game with two phones and eight bots. Afterwards only the game list and the phone's end screen again, the latter with made-up numbers.
**Not tested:** with people, on real phones, the three sounds by ear, and pause, dropping out and being extinct on screen (only in code).

**Left:** Phase 2: Shaman and creatures, Torchbearer and growls, rocks and meat, `crew` for Total Panic and Team Panic, tuning. Phase 3 also has to show which letters differ in words that sound alike.

**Try it:** crown, "Dev mode", pick Ugga Ugga. Leave Team Panic off. Each leg writes a ⏱ line to the server log.

## 2026-12-26: hosts for Mayday

**Done:** version 0.10.0. The owner kept all 46 lines.
- **Who:** Miles Overdue is the rescue boat, the Speaking Clock is on board, and it's Lily's boat. Rules in `client/src/mayday/host.js`, talking in `useHost.js`.
- **When:** an intro, the two calms after a storm, the finale, and now and then over the crew's stats. Never during a storm. The calm and the finale wait for the punchline.
- **On screen:** Miles and the clock stand on the boat and move when they talk. After a sinking the boat arrives too late, but not if they sank in storm 1: he hadn't left yet.
- **"It was four minutes"** only plays when they sink in the last storm, "Not a drop" only with 0% water.
- **Rare:** Miles asks the clock to dinner after about 1 in 8 rescues.
- **The reels** go by `dealtAt` from the server, because a calm can now be longer than 10 seconds.

**Tested:** `npm test`, and two games with bots in a browser: a rescue with 8 (storms cut short) and a sinking with 3 on Hurricane.
**Not tested:** with people, on real phones, and the rare lines in a real game (only in code).

## 2026-12-25: hosts for Total Panic and Team Panic

**Done:** step 3 of `PLAN-total-panic.md`, version 0.9.0. The owner kept all 78 lines.
- **Who:** Lily and Ruby each coach a team, Tank is the referee. Rules in `client/src/total/show-host.js`, talking in `useShowHost.js`.
- **When:** setting up, making teams, over the standings, when a team wins, before the faints, for the winner (by hat), and Tank with his blankets. Ruby's betting slip only falls after a Full tournament.
- **Quiet:** while they faint, over the standings when a team's win was just talked about, and after two standings with talking.
- **The faints start later with the hosts on,** on the TV and the phones alike. The points decide which line comes first, so both know how long it takes (`finale`, `faintLine`).
- **Hitting a teammate** has its own lines in High Moon and Hot Wire (`own-team`).
- **Fixed:** Lily said "one more game?" between two games of a tournament.

**Tested:** `npm test`, and tournaments with bots in a browser: solo, random teams and Humans vs Bots.
**Not tested:** with people, on real phones, and the teammate lines in a real game (only in code).

## 2026-12-25: a quieter cow in High Moon

**Done:** version 0.8.1. The moo is less than half as loud and comes in five moods, never the same one twice in a row. After the first bounty she opens with a small one. The moods are in `moonSounds.js`, the volumes in `TvHighMoon.jsx`.

## 2026-12-25: Team Panic, two teams

**Done:** step 2 of `PLAN-total-panic.md`, version 0.8.0. The defaults and where the code is are in the plan.
- **Setup screen** on the TV and the host's phone: Random, Captains or Humans vs Bots, Average or Sum, and tap anybody to move them. Captains pick on their own phones.
- **Characters** wear a cape and a badge on the chest. Badges are also next to names in every game, and teammates are striped and say "Your team" where you pick a target.
- **After a game** the TV shows which team won before the game's own end screen.
- **Bots** go after the other team in every game.
- **High Moon with 7 or more:** the front row stands wider than the back row, because figures covered each other's names. Also without teams.
- **Lily's captions on the game list** moved next to the join code, off the red buttons.

**Tested:** `npm test`, with whole tournaments of bots in teams for 3, 6 and 10 players, and a look in a browser at the setup, all six games, and Total Panic to the end, with 3 phones and 5 to 7 bots.
**Not tested:** real phones, a whole game with 10 people, and Don't Move's lock out and Hot Wire's jam buttons with teams (only in code).

## 2026-12-25: Total Panic, the tournament

**Done:** the whole of step 1 in `PLAN-total-panic.md`, with the defaults chosen on the way.
- **Start:** a red button on the game list, on the TV and the host's phone. Quick or Full, Shuffle or Host's pick.
- **Between games:** bars that grow and trade places on the TV, your own place on your phone, and what's next.
- **The end:** everybody in a row, in a panic. They faint one by one from last place, on the TV and on that player's phone, until one is left.
- **Ten characters,** one for each player color. At first the players were buttons; the owner: not very fun, and it makes the game feel like it's about buttons. They wanted something like the astronauts of Last Rocket Out.
- **"All games" asks first** during a tournament, because it throws away the points.
- Lily starts over after the standings too, not only after a single game. The DJs are quiet during the standings and the winner.

**Tested:** `npm test` (358), with whole tournaments of the real games for 3, 6, 8 and 10 bots. In Chrome: three shortened games with two phones and 4 or 8 bots, and every game's lobby with ten players (eight where that's the limit).

**Not tested:** real people and real phones, a full-length tournament on screen, the new sounds by ear, and a tie for first or a Mayday rescue on screen.

## 2026-12-25: no bots in Mayday

**Feedback:** all six games played with three people and some bots: a blast. But bots make no sense in Mayday, which is all about working together. Keep them there for testing.

**Done:** `bots: false` in a game's server mode. Picking it sends the bots away with a short message, the − and + are gone, and neither the TV nor Lily suggests a bot. Dev rooms are as before.

## 2026-12-24: Kiki hosts Sewer Slap

**Feedback:** after an audition of 170 lines: maybe the best one yet, like a little soap opera. Keep them all.

**Done:** all 170 lines, an intro, quips during a round, captions, and Tank stuck in the street. How it works is under "Game hosts" in the handoff.
- **New:** phase `INTRO` and `hostWaits` in Sewer Slap.
- The scoreboard and the end screen leave room for captions at the bottom.

**Tested:** `npm test` (327). In Chrome with bots: full games with 6 (Hard) and 8 (Extra hard), a shortened one with 4, and the intro on a phone screen.

**Not tested:** real people and real phones, a second game in a row (`intro-again`), pausing in the middle of a line, and Gentle.

## 2026-12-24: Sunny hosts Last Rocket Out

**Feedback:** after an audition of 146 lines: all funny, keep them. The rumble was too loud in the game too. Miles on screen: yes.

**Done:** all 146 lines, an intro, reactions, captions, Miles missing every rocket, a quieter rumble on the TV. How it works is under "Game hosts" in the handoff.
- **New:** phase `INTRO` and `hostWaits` in Last Rocket Out, and `result.fooled`: who fell for a burp in that jump.
- The standings and the end screen leave room for captions at the bottom.

**Tested:** `npm test` (324). In Chrome with bots: a full game with 6, and most of one with 10.

**Not tested:** real people, the phone's intro screen, pausing in the middle of a line, Gentle mode, and the rumble in a real room.

## 2026-12-24: Camping mode

**Done:** the laptop makes its own wifi (Linux), with two codes on the TV. The address on the TV follows the network while the game runs. How it works is under "Camping mode" in the handoff.

**Tested:** `npm test` (320), with a stand-in for `nmcli`: on, off, cancel, failures, a nap, another wifi, quitting, a crash. The wifi profile itself was checked with `nmcli --offline`. One look in Chrome: game list, lobby, top bar.

**Not tested:** a real wifi card, real phones, firewalls, how many phones it can take.

## 2026-12-24: A launcher, updates and version numbers

**Done:** start files for Windows, Mac and Linux, a check for a new version that asks first, and `CHANGELOG.md`. Now 0.2.0. How it works is under "Versions and the launcher" in the handoff.
- `install-all` uses `npm ci`: older npm versions rewrote `client/package-lock.json`, which looks like a change of your own.

**Not tested:** Windows and Mac.

## 2026-12-24: The Leftys host Hot Wire

**Feedback:** the same treatment as Don't Move. After an audition of 146 lines: love them all, but people should crave the next one rather than wish it stopped.

**Done:** all 146 lines (two reworded because they were mumbled), an intro, talking while the wire is live that the boom cuts off, reactions on the scoreboard, the end, captions. How it works is under "Game hosts" in the handoff.
- **New:** phase `INTRO` and `hostWaits` in Hot Wire. `sayHost` takes `split` (captions in pieces) and a list in `only`. `hostNow()` says who is talking.
- The scoreboard moved up a little to make room for the captions.
- **The audition page** can say when a group of lines plays (`when.json`), and shows full names.

**Tested:** `npm test` (303). In Chrome with bots: games of 3 and 6 to the end, long parts of games with 4, 5, 8 and 10, a boom cutting off a story, and the intro on a phone.

**Not tested:** real people, how loud the hosts are over the wire in a real room, pausing in the middle of a line, Easy and Extra hard, and `qa-browser.mjs` (the intro now comes first, so it may need a skip).

## 2026-12-24: Nell hosts Don't Move

**Feedback:** an intro and quips by the DJs, Don't Move first. After an audition of 142 lines: great, fewer throwaways, more of the clever ones that play into the game.

**Done:** 134 lines, about 30 throwaways out and 20 new ones that react to the game. An intro phase, lines during looks and breaks, captions on the TV. How it works is under "Game hosts" in the handoff.
- **New:** phase `INTRO` (only with a TV and the DJs on), `intro` { again } in the room state, and `tv:hostTalks` { phase, round, ms } from the TV, which makes a phase in `hostWaits` last that long.
- `GAME-HOSTS.md`: how we did it, for the next game. `scripts/host-audition/` makes the page to listen and cut.
- The renderer saves the captions' timing in `client/src/audio/host-clips.json`.

**Tested:** `npm test` (298), and two games with bots in Chrome on Normal, one of them skipping ahead: lines, captions, waiting, skipping, Sudden Death, the end.

**Not tested:** real people and phones, the phone's intro screen, Hard and Extra hard, Handicap, pausing in the middle of a line, and `qa-move.mjs` was not repeated (the intro now comes first, so it may need a skip).

## 2026-12-24: Sewer Slap, Hard and Extra hard

**Done**
- **Difficulty** replaces the Gentle switch: Gentle, Normal, Hard, Extra hard. What each one does is in the box at the top of `SPEC-sewer-slap.md`.
- **Phone:** the Gator with the slaps left, a lid that lifts for a fake out, a burning screen and five dots for a streak. Bonks climb a scale with every hit in a row.
- **TV:** flames behind a hot lid, "5 in a row!", "Fooled!", and an award for the longest streak.
- **New events:** `sewer:chomp` { n, slaps }, `sewer:cool` { id }. `sewer:pop` also has `rumble` and `follows`, `sewer:hit` has `bonus` and `streak`, and `sewer:gone` can say `fooled`.
- `scripts/sim-sewer-slap.mjs` plays games with made-up people.

**From the simulator** (guessed reactions, 5 players): a phone pops every 4.2 s on Normal, 2.4 s on Hard, 1.6 s on Extra hard. Streaks are about a tenth of the points. Better players win more often than on Normal, because more pops leave less to luck.

**Tested:** `npm test` (291), and one quick look at Extra hard in Chrome with a TV and three phones.

**Not tested:** real phones and people, nobody has listened to the new sounds, and `qa-sewer.mjs` was not repeated.

## 2026-12-23: Bar mode, and faster reconnects

**Done**
- **Bar mode** (`server/tunnel.js`): a Cloudflare tunnel, so phones join on cell data. The TV page turns it on and off: a button under the radio on the game list, and behind the crown at any time. `npm run bar` starts with it on. Only a PC on this network can switch it, not the host's phone. The TV shows "Opening the public address…", then a code for it, even when it was opened on `localhost`. If the tunnel program quits, it opens a new one and the TVs redraw their code.
- **Dead connections** are noticed in about 10 seconds, not 45 (`pingInterval`, `pingTimeout`).
- **On wake** (`client/src/wake.js`): a phone that is unlocked or gets its signal back asks the server something, and reconnects if there is no answer in 2.5 seconds. On any network, not just bar mode.
- **Through the tunnel, no TV page:** it goes to `/play`, and `tv:create` is refused. Told apart by the `cf-connecting-ip` header.

**Good to know:** a free tunnel has a new address every start, and phones save their seat per address. If it changes mid-game, scan again and type the same name. A named tunnel (`TUNNEL_TOKEN`, `PUBLIC_URL`) keeps its address.

**Tested:** `npm test` (281), and a real quick tunnel in Chrome: joined, went offline and came back to the same seat, reloaded. Round trips of 60 to 100 ms from the PC itself.

**Not tested:** real phones on cell data, a named tunnel, the games' timing over a tunnel, and the tunnel quitting halfway.

## 2026-12-23: High Moon Phase 2, screens and sound

**Done**
- **Playable from the menu**, with Bounties and Gentle mode in the settings. Screens and sounds are in `client/src/highmoon/`. All six games can now be played.
- **Phone:** the same circle as on the TV, dark with "Hands off", then lit at the bell. "You fired at Ben", who zapped you (in their color), the jar with its Rattle button, and the big red ZAP in the duel.
- **TV:** main street at dusk, the outlaws around the space cow, two suns that creep together, and the sheriff, who is the bell. Then the replay: numbered shots, one line of text for each, shields, TOO SLOW, and jars along the top. The duel up close, the ride into the suns, points and awards.
- **Sound:** all synthesized, no files. Wind and a clock that ticks on every phone at once, then the bell.
- What the screens work out themselves is in `moon-state.js`, with tests.

**Decided while building**
- **You are the shield button.** Your own place in the circle says Shield, so there is no separate button to find.
- **The buttons keep their place for the whole bounty.** Whoever is gone leaves an empty spot.
- **The suns never quite meet until the bell,** so they give nothing away.
- **A rattle shakes all the jars,** or the TV would show who did it. The jar's +1 is only on their own phone until the points come up.
- **Grudges:** a button says "Got you last time", and the TV says "Payback!" when you get them back. A phone or TV that reloads forgets them.
- **Firing early shows once the server says so,** not at once like a slip in Last Rocket Out: on slow wifi it may not count.
- **The only change on the server:** `REPLAY` is exported, so a test can compare the timing.

**Tested in Chrome:** full games with 3 (Gentle), 6 and 10 players, two of them phones that tap by themselves and the rest bots, on a normal and a 320 px phone. With early shots, fake outs, rattles, shields, a pause, and the host's crown (a hold opens it). No errors in the last version. `npm test` (277).

**Not tested:** real phones and people, and nobody has listened to the sounds. Not seen on screen: Sundown, a tie in the duel, the sheriff getting everybody, a shared cow, "Payback!", a slip in a Gentle duel, a phone that drops, and somebody leaving halfway. The other games' browser runs were not repeated.

**How to test:** build, start, open `/tv`, pick High Moon, add bots.

**To take it out:** `client/src/highmoon/`, `server/modes/high-moon.js`, its two tests and the simulator, plus its lines in `games.jsx`, `store.js`, `main.jsx`, `server/modes/index.js` and `package.json`.

**Next:** people play both new games.

## 2026-12-23: High Moon Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/high-moon.js`): bounties, stare downs, fake outs, the bell, shots in tap order, shields, the sheriff, the duel, jars and rattles, Sundown, scoring, Gentle mode, bots with grudges.
- **Simulator** (`scripts/sim-high-moon.mjs`, add `gentle`).
- `quick-tap.js` got one small addition, `stopWait`. No changes to `Room.js`.
- The ⏱ lines leave the bots out here.

**Also fixed, Last Rocket Out:** pausing and then tapping "Skip ahead" froze the game for good.

**Changes from the spec:** "Settled while building Phase 1" in the box at the top of it.

**Simulated,** 200 games each. One bounty takes 33 s with 3 players, 49 s with 6 and 64 s with 10; a game of 3 bounties 2.0, 2.8 and 3.6 minutes. That's 2 to 4 draws per bounty.
- **Always shielding first** wins 40% with 3 players (fair is 33), 23% with 6 (17) and 14% with 10 (10). As the review said.
- **What becomes of the taps:** about 4 in 10 zap somebody, 3 in 10 are too slow, 1 in 10 hits somebody who is already gone. Sundown and shared bounties practically never happen.
- **One person against bots** wins 49% with 3 players, 21% with 6, 13% with 10.

**Tested:** `npm test` (266), with full games of 3, 6 and 10 fake players on slow wifi, and one bounty over real sockets with 3 fake phones and 2 bots.

**Not tested:** real phones and people.

**How to test:** `npm test`, or `node scripts/sim-high-moon.mjs`. It isn't on the menu: the server knows the game, `client/src/games.jsx` doesn't.

**Next, Phase 2 (screens and sound).** What the server sends:
- Phases: READY (into the circle), DRAW (stare down and bell in one), REPLAY, RIDE (off on the cow, standings), GAME_END.
- `room:state`: `bounties`, `bountiesWon`, `circle` (ids in the TV's order, the same all bounty), `alive`, `out` [{ id, place, by }] (`by` null: the sheriff), `draws`, `duel`, `sundown`, `from` (the stare down began; taps in the first second don't count), `fake`, `bell` { n, at, until, duel }, `over` (the sheriff ended this draw: ignore taps), `drawn` (who has acted), `jammed` (Gentle), `result`, `next` (REPLAY only: draw, duel or ride), `order` (RIDE: id, place, points), `end` { winners, stats, grudge, order }.
- `result` (REPLAY, RIDE): `duel`, `before` (who was in at the start of the draw), `sheriff`, `back` (the sheriff got everybody, so they're all back), `steps`, `ms`, `gone`, `fastest`, `deltas`, `sundown` (it starts now). Null if somebody just left.
- `result.steps`: { id, target, t, what, from }. `target` is an id or 'shield' (in the duel the rival's id), `t` ms after the bell, `from` ms into the replay. `what`: zap, blocked, shield, slow (TOO SLOW), gone (target already in a jar), stopped (only two left), miss (a tie in the duel).
- **Where the replay is:** `result.ms` minus the time left on the timer. True for the TV and the phones, also after a pause. In REPLAY `alive` and `out` are already the outcome: show `before` and take people out as their step comes.
- `player:private`: `jarred`, `canRattle`, `shields`, `aimed` (an id, 'shield' or null), `late` (ms, Gentle duel).
- `moon:bell` { n, at, until, duel }, 0.5 s ahead.
- `moon:fake` { at, until, kind, rattle }, 0.5 s ahead. `kind`: tumbleweed, hiccup or honk. `rattle`: a jar did it, nobody knows which.
- `moon:early` { id, out, late }: fired early. `out`: zapped by the sheriff, and they may rattle from now on. Else Gentle: `late` 0 means no action this draw, otherwise their ZAP comes that much later.
- `moon:drawn` { n, id }: acted, never at whom.
- `moon:refused` { n } (one phone): didn't count, let them tap again. Also when it came too late.
- `moon:rattleUsed` { mine } (jars only).
- A `room:state` in DRAW with `bell: null` and `over: false` means a new stare down: also after a pause or somebody leaving. Everyone in `alive` is unharmed.

What phones send:
- `player:draw` { n, target, r }. `target` is an id or 'shield', left out in the duel. `r` is ms from when this phone showed ITS buttons to the tap.
- `player:early` { at: serverNow() } for a press on a button before the bell or during a "?". Not in the first second, and not once `over` is true.
- `player:early` { n, r } for a tap while waiting for ZAP after firing early (Gentle duel). Here `r` counts from the bell.
- `player:rattle` {}. No answer means it came too late and isn't used up.

## 2026-12-23: Last Rocket Out Phase 2, screens and sound

**Done**
- **Playable from the menu**, with Runs and Gentle mode in the settings. Screens and sounds are in `client/src/rocket/`.
- **Phone:** dark with glowing cracks and WAIT, then pale with the rocks on a shuffled grid. A yellow "?" for burps, Slipped, Safe, Splash, the big red ROCKET button, and the Spectator's Burp with a small view of the lake.
- **TV:** the lake with a volcano, little astronauts, rocks that bob up with letters, leaps and bounces, SPLASH, the rocket up close for the last jump, the launch, the planet blowing up, points and awards.
- **Sound:** all synthesized, no files. A rumble that never stops until the calm, so the sudden quiet is the signal. It gets louder during the last jump.
- **The menu has room for six games:** three across from five games on, four across as before with four. The host's list on small phones is tighter.
- What the screens work out themselves is in `rocket-state.js`, with tests.

**Decided while building**
- **A rock somebody is jumping to can't be tapped any more.** You'd only lose 0.4 s in the air. Two taps at almost the same moment still both count.
- **The rocks stay on screen while you're in the air,** so you can see what's left if you bounce off.
- **The Burp button doesn't go grey when a calm is announced,** only when it's there. Otherwise Spectators would see it coming half a second early.
- **On the TV everyone stands in the order they landed,** so nobody jumps sideways between two jumps.
- **Long names are cut on the TV's name tags,** as in Mayday.

**Tested in Chrome:** one run each with 3, 6, 7 and 10 players (two phones that tap by themselves, the rest bots), with slips, burps, a Spectator's burp, a pause, and the host's crown (a hold opens it and is no slip). No errors. The menu with four, five and six games. `npm test` (238).

**Not tested:** real phones and people, a game of 3 runs in the browser, Gentle mode in the browser, a phone that drops, a shared rocket, and nobody has listened to the sounds. The other games' browser runs were not repeated; only the menu changed for them.

**How to test:** build, start, open `/tv`, pick Last Rocket Out, add bots.

**To take it out:** `client/src/rocket/`, `server/modes/last-rocket-out.js`, its two tests and the simulator, plus its lines in `games.jsx`, `store.js`, `main.jsx`, `server/modes/index.js` and `package.json`. High Moon needs `quick-tap.js`.

**Next:** High Moon, Phase 1.

## 2026-12-23: Last Rocket Out Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/last-rocket-out.js`): runs, eruptions, burps, calms, rocks, slips, Spectator burps, the final, scoring, Gentle mode, bots.
- **Shared with High Moon** (`server/engine/quick-tap.js`): the hidden wait with fakes, a player's own fake, early taps, reaction times, the 0.4 s for slow wifi, ties and the log.
- **Simulator** (`scripts/sim-last-rocket-out.mjs`, add `gentle`).
- No changes to `Room.js`.

**Changes from the spec:** "Settled while building Phase 1" in the box at the top of it.

**Simulated,** 200 games each. One run takes 25 s with 3 players, 61 s with 6 and 112 s with 10; a game of 3 runs 1.6, 3.4 and 5.9 minutes.
- **A slip** makes you fall in 59% of the time with 3 players (32% without) and 26% with 6 (16%). That's milder than the review said, because a slipper is often saved by two others hitting the same rock.
- **Bots** react in 300 to 570 ms. Slower ones lost too much: one person against nine of them won half the runs. Now it's 25% with 10 players, 35% with 6 and 49% with 3 (fair is 10, 17 and 33).
- **With Spectator bots** about 1 in 3 quiet moments is a burp, not 1 in 4.

**Tested:** `npm test` (229), with full games of 3, 6 and 10 fake players on slow wifi, and one run over real sockets with 3 fake phones and 2 bots.

**Not tested:** real phones and people.

**How to test:** `npm test`, or `node scripts/sim-last-rocket-out.mjs`. It isn't on the menu: the server knows the game, `client/src/games.jsx` doesn't.

**Next, Phase 2 (screens and sound).** What the server sends:
- Phases: READY (on the shore), JUMP (eruption and calm in one), SPLASH, LAUNCH (rocket and standings), GAME_END.
- `room:state`: `runs`, `runsWon`, `alive`, `out` [{ id, place }], `jumps`, `final`, `replay` (nobody jumped, so once more), `from` (the eruption began; taps in the first second don't count), `burp`, `calm` { n, at, until, final, rocks: { A: { owner, jumping } } }, `slipped`, `result` (SPLASH, LAUNCH: landed, fallen, rocks, fastest, closest, deltas; null if somebody just left), `order` (LAUNCH: id, place, points), `end`.
- `player:private`: `spectator`, `canBurp`, `late` (ms), `spots` (letter -> place on the grid, see `spotsFor`).
- `lava:calm` { n, at, until, final, rocks: letters }, 0.5 s ahead, and to each player still in `lava:spots` { n, spots, late }.
- `lava:burp` { at, until, sent }, 0.5 s ahead. `sent`: a Spectator did it, nobody knows who.
- `lava:slip` { id, n, late }: their rocks show up `late` ms after the calm.
- `lava:leap` { n, rock, id }: grey the rock out, they're in the air. `lava:land` { n, rock, id, bounced } 0.4 s after the tap.
- `lava:bounce` { n, rock } (one phone): too late, that rock was gone.
- `lava:burpUsed` { mine } (Spectators only).
- A `room:state` in JUMP with `calm: null` means a new eruption: also after a pause, a replay or somebody leaving. Forget slips and jumps.

What phones send:
- `player:jump` { n, rock, r }. `r` is ms from when this phone showed ITS rocks to the tap, so after a slip it starts counting later.
- `player:early` { at: serverNow() } for a tap on WAIT or "?". Show the slip at once, but not in the first second.
- `player:early` { n, r } for a tap while waiting for your rocks after a slip. Here `r` counts from the calm.
- `player:burp` {}. No answer means it came too late and isn't used up.

## 2026-12-23: radio shuffle

**Feedback:** choose between shuffle and a single station.

**Done:** a Shuffle button at the top of the stations. How it works is under "Shuffle" in the handoff. On the PC, the music and DJ switches now sit side by side, so the panel still fits without scrolling.

**Tested:** `npm test`. In Chrome: a song ending while two DJs talked (they finished, then the next station faded in and its host said hello), a refresh, a new room on the same TV, and picking a station from a phone. Not checked: a song changing during a real game, and `test/qa-radio.mjs`.

## 2026-12-23: radio DJs

**Feedback:** a GTA-style voice that introduces the songs, made with Kokoro. After three rounds of auditions: keep them all, sprinkle them in, more of it.

**Done:** 11 hosts and 53 lines, on the TV between games, with their own on/off button. How it works is under "Radio DJs" in the handoff. Vince Velour was turned down (too intense), and so was Lefty's first voice (too much like an audiobook).

**Tested:** `npm test`. Every recording was turned back into text and compared with its line. In Chrome: the first line after a click, a new host when the station changes, the off button, and the cut-off when a game starts. Not checked: the end screen, a phone's tuner, and `test/qa-radio.mjs`.

## 2026-12-23: the back button on the TV too

**Feedback:** the back button is good, put it on the TV as well.

**Done:** "‹ Games", like on the phone, on the TV's lobby and in the top bar during and after a game. It shows while the mouse is in use, like the crown. In a game it takes the place of "Panic Buttons" and needs a second click.

**Tested:** `npm test`, and both in Chrome with a mouse, plus the screens without one.

## 2026-12-23: a back button to the game list

**Feedback:** hosts on a phone didn't see a way back to the game list.

**Done:** "‹ Games" at the top left of the host's lobby, instead of "Other games" at the bottom. In a game: crown, "‹ Back to all games", with a second tap to be sure. No button on the game screen itself: it would get slapped by accident. After a game and on the PC it's "‹ All games".

**Tested:** `npm test`, and both ways back in Chrome on a small phone (320 px wide).

## 2026-12-23: bots from the TV's lobby

**Feedback:** let the TV host add bots too. The PC could already, but only behind the crown, and nobody found it.

**Done:** − and + are now on the lobby screen itself, under the radio. They show while the mouse is in use, like the crown, and hide during the countdown. Same rules as on the phone.

**Tested:** `npm test`, and a look in Chrome: adding and removing with the mouse, a full lobby, and the screen without a mouse.

## 2026-12-23: bots in normal games

**Feedback:** a blast with just one other person and the bots. Let everybody fill up a game with them.

**Done**
- The host adds and removes bots before a game, on their phone or behind the crown on the PC. No dev mode needed. All four games.
- **People come first:** whoever joins a full game takes a bot's place, also in the middle of one. A bot with the name somebody types gets another name. A game that takes fewer players sends some bots away.
- Adding a bot takes back the host's own press, or the third player would start the countdown while the host is still filling up.
- Still dev mode only: pausing the bots, fast timers and opening a bot's phone.

**Tested:** `npm test`; all four games full of bots on a virtual clock, with a person joining after 20 seconds; and the lobby in Chrome on two phone sizes, the PC and the TV.

**Not tested:** real phones. The bots play as before: "bots that play like people" is still open.

## 2026-12-23: Don't Move, items for long runs

**Feedback:** rewards for longer sprints, like shells in Mario Kart.

**Done:** Tire, Mirror and Rocket, with an on/off setting. See "Items" in the box of the spec. The simulator plays with them; `noitems` turns them off.

**Tested:** `npm test`, the simulator, and each item once in Chrome with three phones (handed out by the test, not won).

**Not tested:** real phones, the sounds, ten players, and `qa-move.mjs`.

**Seen on the way:** the Hot Wire test "400 passes raced against the boom" fails now and then when the PC is busy, also without these changes.

## 2026-12-23: Sewer Slap, no Yanks for now

**From playtesting:** hard to play as a human. Do without stealing from the neighbors for now.

**Done:** Yanks are switched off, see the top of the box in the spec. Pop speeds are unchanged.

**Simulated** with bots, 60 games per table size: how often the King falls, which is why he has less health now.

**Tested:** `npm test`, and one quick look in Chrome.

**Not tested:** real phones, and `qa-sewer.mjs` (its Yank pictures just won't be taken while Yanks are off).

## 2026-12-23: Don't Move, Extra hard

**Feedback:** Hard is far more fun than Normal.

**Done:** Extra hard, see the box of the spec. The simulator's `sharp` now has the reaction time from the games on Hard.

**Tested:** `npm test`, the simulator, and the settings on a small phone in Chrome. Not played.

## 2026-12-23: Don't Move, the handicap

**Feedback:** more fun than ever. Wanted last place to lock somebody out of the start, like a burnout in Mario Kart.

**Done:** a Handicap setting, see the box of the spec.

**Tested:** `npm test`, and one pick and one locked start in Chrome with three phones.

**Not tested:** real phones, and `qa-move.mjs`.

## 2026-12-23: Don't Move, a harder Hard, a laser, and a whistle that calls the guard

**From playtesting:** Hard should look more often, the whistle should get the guard's attention instead of making you faster, the speed fits better as a prize for the closest call, and a laser would be cool.

**Done:** all four, see "Added Dec 23" in the box of the spec. This replaces the whistled fake and its speed from the entry below.

**Simulated** with the owner's own reaction time (`sharp` in the simulator), six players: on Hard everyone is caught 0.7 to 1.9 times a race (Normal 0 to 0.3), a race takes about 87 s and 1 in 6 runs out of time. The whistle hardly makes comebacks more likely; it's there to trip up others.

**Tested:** `npm test`, and two short races on Hard in Chrome with three phones.

**Not tested:** real phones, how the laser sounds, and `qa-move.mjs`.

## 2026-12-23: Don't Move, Hard mode and a whistle for whoever gets caught

**From playtesting:** great now. Wanted a hard mode, and a way to catch up after being caught.

**Done:** see "Added Dec 23" in the box of the spec. The simulator shows comebacks now, and `nowhistle` turns the race whistles off.

**Tested:** `npm test`, the simulator, and part of a Hard race in Chrome with three phones: caught, whistle with a second finger while running, the fake, the speed.

**Not tested:** real phones, and `qa-move.mjs`.

## 2026-12-23: Hot Wire, everyone can be picked

**From playtesting:** the next player was guessable, mostly with bots, and not everyone was on the list.

**Cause:** the no-pass-back rule. The bots pick evenly (checked over 400 rounds each with 3, 4 and 5 players), but with 4 left each had only 2 choices.

**Done:** the rule is gone. Only players who are out or offline are missing from the list. The phone no longer says "The wire won't start with you", which stopped being true.

## 2026-12-23: Hot Wire, random starts and longer patterns later on

**From playtesting:** fun, but who starts should be random, and always starting on 4 dots gets boring.

**Done:** any living player can start, the last loser included. Normal starts on 4 dots, 5 from round 3 and 6 from round 5, with a longer fuse to match. Hard goes from 5 to 6 at round 3. See 15 and 16 in section 10 of the spec.

**Tested:** `npm test`.

**Not tested:** how the later rounds feel with people.

## 2026-12-23: Don't Move, buttons stuck running

**From playing on real phones:** people let go and still got caught, and then couldn't run any more.

**Cause:** the word under the finger is replaced when the warning starts, and the phone could then miss the lift. It went on reporting a finger that was gone: caught, and no new run, because that finger "had to come up first".

**Fixed** in `useFingerEvents.js` (Mayday's pump uses it too): the touched element is also asked about the lift, and a new first finger clears any lost one. In Don't Move, touches now land on the button, never on the word. The rules didn't change: caught in a race is back to the start, caught in Sudden Death is out.

**Tested:** `npm test`, and one race in Chrome with the window's lift signal thrown away. The old code got stuck just like in the game, the new code didn't.

**Not tested:** the real phones it happened on.

## 2026-12-23: the PC can host, and dev mode without a phone

**Done:** see "Done Dec 23" and "Next up 1" in `HANDOFF.md`. New: `tv/PcHost.jsx`, `test/pc-host.test.mjs` (real sockets, part of `npm test`).

**Decided while building**
- **The PC proves itself by showing the room:** it opened it, or came back with its `tvToken`. It is not a player, so host handlers get `null` as the player.
- **The keys to the bots' phones** go only to the TV page of a dev room (`dev:seats`), never to phones, and never a real player's.
- **Bots alone never start a countdown.** The PC starts it.
- **More or fewer bots** leaves the other bots in their seats. Before, all of them were replaced.
- The first click on the TV page turns the sound on and also does what you clicked.

**Tested:** `npm test`, and one quick look in Chrome: hosting a Sewer Slap game from the PC with three phones, playing a bot's seat in Hot Wire, and the first seconds of the other three games with bots only.

**Not tested:** the long browser runs, other browsers, real phones, and playing a bot's seat in the other three games.

## 2026-12-22: the music radio

**Done**
- **8 stations**, with the music from the earlier project. The host tunes from their phone, the TV plays and shows what's on. Each game brings its own station.
- **Server:** `server/engine/radio.js`, `host:radio` { tune, on }, and `radio` { on, tune, level } in `room:state`.
- **Client:** `audio/stations.js` (the list, also read by the server), `audio/music.js` (loops, crossfades, volume), `tv/Radio.jsx`, and the tuner in `play/HostRemote.jsx`.

**Decided while building**
- **8 stations, not 9.** Track d was retired in the earlier project on Dec 22 because it sounds like c, so Trench Coat is gone too.
- **No howler.** The music goes through the pack's own Web Audio limiter with the game sounds, so a boom pushes the music down instead of clipping.
- **In the snapshot a station is `tune`, not `station`.** In Mayday, `"station":` gives away who is burning, and its test looks for that word.
- On the end screen the "Panic Buttons" name leaves the top bar, to make room.

**Tested in Chrome** (`test/qa-radio.mjs`), by measuring what the TV puts out: every game's music, crossfades, off and on, a refresh, and silence in a Don't Move race. During games the music averages 8 dB or more under the crackle, the slaps and the alerts. The Hot Wire and Sewer Slap runs were repeated and still pass; the Don't Move and Mayday runs were not.

**Not tested:** real TV speakers and TV browsers, and nobody has listened to it.

**How to test:** `PORT=3047 node server/index.js`, then `node test/qa-radio.mjs http://<LAN IP>:3047 /tmp/pb-radio` (about 2 minutes, saves screenshots).

## 2026-12-22: Mayday Phase 2, screens and sound

**Done**
- **Playable from the picker**, with the difficulty in the settings. Screens and sounds are in `client/src/mayday/`. All four games can now be played.
- **Phone:** your station on top, **Hold to pump** below. Pumping hides the station; half a typed code is still there afterwards. Screens for being on fire, smoke, knocked down, Reassign (host) and latecomers.
- **TV:** the ship cut open, with the water rising inside and everyone at their station. Countdown rings, the slot-machine swap, the rescue boat coming closer, rescue or sinking, stars and crew stats.
- **Sound:** all synthesized, no files. Own sounds for the last 10 seconds and for water above 80%.
- What the screens work out themselves is in `mayday-state.js`, with tests.

**Decided while building**
- **The TV's secret:** a wave and a monster are the same dark shape, rising behind the ship. A rock is a shadow dead ahead. The side is named only once it has landed.
- **The Patcher has an Undo button.** Without it, one slip meant finishing a wrong code on purpose.
- **The Helm's phone shows a short reminder** (wave: into it, monster: Center, rock: away), but not when the Helm also patches: no room.
- **The pump makes room for the host's crown**, so reaching for one never hits the other.
- **Long names are cut on name tags.** The color says who it is.
- Don't Move's finger code (`finger.js`, `useFingerEvents.js`) moved to `client/src/`, because the pump uses it too.

**Tested in Chrome** (`test/qa-mayday.mjs`): six phones that only act on what the others can see, with a pause, a dropped phone, Reassign and a latecomer, up to a rescue; three small phones that do nothing and sink; one phone with seven bots. The Don't Move run was repeated because of the moved code, and still passes.

**Not tested:** real phones, real people, and nobody has listened to the sounds. Calm Seas was not played in the browser. The Hot Wire and Sewer Slap browser runs were not repeated; their code didn't change.

**How to test:** `PORT=3047 node server/index.js`, then `node test/qa-mayday.mjs http://<LAN IP>:3047 /tmp/pb-mayday` (about 11 minutes, saves screenshots; add `six`, `three` or `eight` for one part).

**Next:** play all four games on real phones, then polish (Phase 3 of each).

## 2026-12-22: Mayday Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/mayday.js`): stations for 2 to 8 people, waves, sea monsters and the cannon, leaks, fires and smoke, rocks, pumping, knockdowns, 3 storms, station swap, Reassign, rescue, sinking, stars, crew stats, 3 difficulties, bots.
- **Simulator** (`scripts/sim-mayday.mjs`): the bots play the real rules as a sharp, average or rowdy crew.
- No engine changes were needed.

**Changes from the spec:** the box at the top of `SPEC-mayday.md`. Added while building: a rudder tap up to 150 ms late still counts (slow wifi), and searching the wrong station for a fire costs 1.5 s.

**Tested:** 150 tests, including full games with 3, 5 and 8 fake players that only know what their phones are sent, and a check of every message for secrets. Planting a leak on purpose makes that check fail. One full game over real sockets: 5 fake phones, up to 150 ms of delay, one drop, Reassign and rejoin. 4.4 minutes, no errors.

**Balance** (made-up crews): an average crew is rescued 67-88% of the time on Rough, 95-100% on Calm Seas, 23-40% on Hurricane. A rowdy crew nearly always sinks on Rough and is rescued 18-48% of the time on Calm Seas. Storm 1 hardly raises the water for anyone but rowdy crews of 7 or 8.

**Not tested:** real phones and real people. After every storm the server logs the water, the patches and how long they took, and the hits (⏱ lines). Put those into the simulator's crews after a playtest.

**How to test:** `npm test`, or `node scripts/sim-mayday.mjs`. There is nothing to see yet: the picker still says "coming soon".

**Next, Phase 2 (screens and sound).** What the server sends:
- Phases: CALM (10 s, swap and station intro, also before storm 1), STORM (75 s), FINALE (6 s, `outcome` and `stars`), GAME_END (`end`).
- `room:state`: `storms`, `water`, `stations` [{ key, owner, by }] (`by: null` = nobody there, offer the host Reassign), `rudder`, `problems`, `pumping`, `down` { id: until }, `drained` { from }, `outcome` (rescued, sunk, or null if the host ended it), `stars`, `end`.
- `problems`: { n, type: sea, rock, leak or fire, at, end }, plus `spot` for leaks and `smoke` for fires. A monster is just "sea", and shows up later than the Lookout sees it, so its ring looks like a wave's.
- `player:private`: `stations`, `aboard` (false: a ninth player, waiting), `downUntil`, `smoke`, and per station: `seas` [{ n, kind, side, end }] and `reloadAt` (Lookout), `rocks` (Navigator), `codes` [{ n, spot, code, v }] (Radio), `spots` and `leaks` [{ n, spot, v, length }] (Patcher), `fire` { n, found, searchAt, flames } (Firefighter), `burning` { n, station, end } (whoever is on fire). All of it is missing while paused, knocked down or in smoke. One phone can have two stations.
- `mayday:water` { water, pumping }, 4 times a second.
- `mayday:landed` { n, kind, side, ok, down, water }, `mayday:cannon` { by, hit }, `mayday:patched` { n, spot, by, ms }, `mayday:wrong` { n, spot, by }, `mayday:doused` { n, station, by }, `mayday:nothing` { station } (one phone: no fire there).

What phones send: `player:hold`, `player:still` (every 200 ms while held) and `player:letGo` for the pump, `player:rudder` { to: left, center, right }, `player:cannon`, `player:patch` { n, v, code } (once the last color is tapped; clear the taps when `v` changes), `player:search` { station }, `player:douse` { n, flame }, `player:reassign` (host). Colors in a code are 0 to 3. Hiding the station while pumping is up to the phone.

## 2026-12-22: Don't Move Phase 2, screens and sound

**Done**
- **Playable from the picker**, with Gentle mode in the settings. Screens and sounds are in `client/src/dontmove/`.
- **Phone:** the whole screen is the button. Green, red, yellow and grey, each with a big word. Progress bar and place, Spotter screen with the Whistle and a small view of the race.
- **TV:** the Night Watchman (our own design), whose light sweeps down the street and reaches the start line exactly when it looks. One lane per player, CAUGHT and the drag back, the "?" twitch, Sudden Death, closest call in slow motion, winner and stats.
- **Sound:** all synthesized, no files. The street is silent except for footsteps, on purpose.
- What a finger means is in `finger.js`, positions and the guard in `move-state.js`. Both have tests.

**Decided while building**
- **The host's crown never makes you run.** In Sewer Slap a quick touch on it counts as a slap, but here opening it takes a hold, and a hold is a run.
- **A press while you're grey** starts your run when the guard turns away, like a finger that's down before Go.
- **If you already let go**, the red screen says "Don't move" instead of "Let go!".
- **The phone reports right after the look begins** if the finger is still down, so "Caught" comes sooner.
- `useServerTime.js` and the text helpers (`words.js`) moved out of `sewer/`, because both games use them.

**Tested in Chrome:** a full game with a TV and 5 phones (early finger, two fingers, pause, a catch while still holding, a dropped phone, a latecomer, Sudden Death, a winner), then 10 players with bots. Warnings show on the TV and phones about 3 ms apart (half of them; 9 in 10 within 16 ms), all on one computer. The Sewer Slap run was repeated and still passes.

**Not tested:** real phones, and nobody has listened to the sounds. Long presses are the thing to watch on iPhones. The Hot Wire browser run was not repeated; its code didn't change.

**How to test:** `PORT=3047 node server/index.js`, then `node test/qa-move.mjs http://<LAN IP>:3047 /tmp/pb-move` (about 9 minutes, saves screenshots).

**Next:** Mayday.

## 2026-12-22: Don't Move Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/dont-move.js`): 4 races, Sudden Death, the guard with real and fake turns, catches with the grace, Spotters and the Whistle, scoring, Gentle mode, bots.
- **Press and release:** phones say when the finger went down, that it's still down, and when it lifted, all in server time. The server works out distance and catches from that.
- **Simulator** (`scripts/sim-dont-move.mjs`): round length and catches with made-up reaction times.
- No engine changes were needed.

**Changes from the spec:** the box at the top of `SPEC-dont-move.md`.

**Tested:** 107 tests, including full games with fake players and with bots. One full game over real sockets: 4 fake phones, up to 150 ms of delay, one drop and rejoin. It took 6.1 minutes without errors, and catches were decided about 0.3 s after the guard turned.

**Not tested:** real phones and real people. Street length and warning times are tuned on guessed reaction times. After every round the server logs how early each phone let go and how often the grace saved it (⏱ lines).

**How to test:** `npm test`, or `node scripts/sim-dont-move.mjs`. There is nothing to see yet: the picker still says "coming soon".

**Next, Phase 2 (screens and sound).** What the server sends:
- `room:state`: `track`, `races`, `roundType` (race, sudden), `runners` { id: d, from, caught, caughtIn, out, finished }, `guard`, `whistling`, `result` (FINISH and BREAK: why, order, closest), `end`. While `from` is set, a player is at `d + runDistance(serverNow() - from)`, but never moves past `guard.face` of a real turn.
- Phases: READY, LIVE, FINISH (2.5 s, the winning moment), BREAK, GAME_END.
- `player:private`: `spotter`, `whistle` (still has it).
- `move:guard` { n, kind: turn or fake, at, face }, 0.5 s ahead. The warning runs from `at` to `face`. A fake is over at `face`.
- `move:back` { n, at }, 0.5 s ahead: the guard looks away.
- `move:run` { id, d, on, at }: someone started or stopped.
- `move:caught` { id, n, d, out }: `d` is where they were. Grey until the `move:back` with the same `n`.
- `move:whistle` {}: show the icon, nobody knows who.
- `move:stop` {} (one phone): the server ended your run, lift and press again.

What phones send: `player:hold`, `player:still` (every 200 ms while held) and `player:letGo`, each with `{ at: serverNow() }`, and `player:whistle`. Without `player:still`, a runner counts as gone and nobody is ever caught holding.

## 2026-12-22: Sewer Slap Phase 2, screens and sound

**Done**
- **Playable from the picker**, with Gentle mode in the settings. Screens and sounds are in `client/src/sewer/`.
- **Phone:** lid, rumble, pop, Yank arrows, freeze, splats. The whole screen is the target. All tap rules are in `sewer-state.js` (`readTap`), with tests.
- **TV:** lobby street, ring setup, tunnels, Stolen and Busted, the King, slow-motion replay, winner and stats. Dwellers are placed from the server's clock (`tv-motion.js`).
- **Sound:** all synthesized, no files.

**Decided while building**
- **Left is left:** your left neighbor is on your left on the TV too, so the street fills from right to left.
- **Host goes first:** other phones can't tap into the ring before the host, because people are still smashing the red button.
- **Host controls during a round:** press and hold the crown. A quick touch counts as a slap.
- **A few kind rules on the phone:** taps in the first 0.2 s of a rumble, or 0.2 s after your lid closes, do nothing. Tapping an arrow up to 0.5 s after it goes out is a late Yank and freezes you.
- **The freeze says why:** "Too soon" or "Too late".
- **The cop is blue, not red**, because red means "press me" in this pack.

**Tested in Chrome:** a full game with a TV and 5 phones (pause, a dropped phone, a latecomer, the King, a winner), 8 players on fast timers, a forced tie into sudden death, and the Hot Wire run. Pops show on the TV and phones about 25 ms apart (half of them; 9 in 10 within 60 ms), all on one computer.

**Not tested:** real phones, and nobody has listened to the sounds. A meter shows they play; whether they sound good needs ears.

**How to test:** `PORT=3047 node server/index.js`, then `node test/qa-sewer.mjs http://<LAN IP>:3047 /tmp/pb-sewer` (about 5 minutes, saves screenshots).

**Next:** Don't Move. Phase 3 (polish) waits until all the games are built and people have played them.

## 2026-12-22: Sewer Slap Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/sewer-slap.js`): ring setup, 4 rounds, slaps, Yanks, freezes, Manhole Mayhem, tie-breaks, Gentle mode, bots.
- **Engine:** seating order (`server/engine/ring.js`, `room.ring`), many small timers inside a phase (`room.after`, with `onPause`/`onResume` on a phase), and real clock sync (`client/src/server-clock.js`), which the TV and all phones now run.
- Reaction times and network delay per phone are logged after every round (lines starting with ⏱).

**Changes from the spec:** the box at the top of `SPEC-sewer-slap.md`.

**Tested:** 70 tests; a full game over real sockets with 3 fake phones; the Hot Wire browser test, because its clock changed.

**Not tested:** anything on real phones. The King's health and the pop speed are tuned with bots only.

**How to test:** `npm test`. There is nothing to see yet: the picker still says "coming soon".

**Next, Phase 2 (screens and sound).** What the server sends:
- `room:state`: `ring`, `ringDone`, `roundType` (normal, mayhem, sudden), `contenders`, `pops`, `king`, `result` (on the break), `end`.
- `player:private`: `left`, `right`, `frozenUntil`.
- `sewer:pop` { n, id, kind, at, window }, 2.2 s ahead. The rumble starts 1.2 s before `at`. `at` is server time: use `serverNow()`.
- `sewer:hit` { n, id, kind, by, r, stolen, points, king, scores } (`king.knockedOutBy` gets +3, already in `scores`), `sewer:gone` { n, id, why: escaped or stuck }, `sewer:freeze` { from, until } (one phone).

What phones send: `player:ringTap`, `player:redoRing` (host; ring setup or break), and `player:slap` / `player:yank` { n, r }. `r` is ms from when the phone showed the pop to the tap, below 0 for a slap during the rumble.

## 2026-12-22: Phase 0, the engine, with Hot Wire on it

**Done**
- **Engine** (`server/engine/Room.js`, `server/index.js`): rooms, QR join, rejoin, host on a phone, picker, big red button, countdown, pause, hidden timers, private views, late joiners, dev bots.
- **TV** (`client/src/tv`) and **phone** (`client/src/play`), in the arcade emergency look.
- **Hot Wire** (`server/modes/hot-wire.js`, `client/src/hotwire`), copied from the earlier project. Rules unchanged.
- Specs for Hot Wire and Mayday are in `docs/`. Sewer Slap and Don't Move aren't here yet; the picker shows them as coming soon.

**Changes from the plan**
- Hot Wire is the first real game, so no throwaway test game.
- No "+30 s" button: nothing in this pack needs it yet.
- Hot Wire's music stayed behind (it was a stand-in). There is no lobby music yet.

**Not tested: needs real phones**
- iPhone: does the screen stay on for a whole game? Is there sound with the silent switch on?
- Android: vibration.
- TV browsers other than Chrome.

**How to test**
```
npm run install-all && npm run build-client
npm test
PORT=3047 node server/index.js            # then, in another terminal:
node test/qa-browser.mjs http://<LAN IP>:3047 /tmp/pb-shots    # about 5 minutes, saves screenshots
```
**Playing alone:** open `/tv`, move the mouse, crown, Dev mode, add bots.

**Next:** play it on real phones, then Sewer Slap.

### Adding a game
1. Server rules in `server/modes/<game>.js`, listed in `server/modes/index.js`.
2. Screens in `client/src/<game>/`, listed in `client/src/games.jsx` (replace the `soon` entry).
3. Its music: `music` and `quietIn` in the server mode (see `server/engine/radio.js`).
4. A test that no secret reaches the TV or the wrong phone.

## 2026-12-26: Hot Wire, faster and with a second wire (0.12.0)
**Why:** the big playtest found it "a bit boring". Suggested with numbers first; the owner took the suggested pick: speed it up, then a second wire.
**Done:** spec decisions 17 and 18.
- Server: the one fuse and hold became a list of wires. One hidden engine timer runs to whatever happens next, in "round time", so pause and Skip still work.
- `wire:pass` and `wire:hold` carry the wire's id (`w`). The snapshot has `wire.list`, `two` and the round's `booms`. Clutch and points stay hidden until the round is over.
- Screens: two holders on the TV, the first boom shown while the round goes on, "You have BOTH wires!" on the phone.
- The Leftys start earlier (12.5-28 s, shrinking with the fuse). The first boom cuts them off too.
**Modelled, not measured** (average players, Normal): 6, 8 and 10 players go from about 15, 13 and 17 minutes to 7, 6 and 7. 8 players: 85% touch a wire in a round, was 77%.
**Checked:** `npm test` (395, on Node 22), and one run with a phone and 7 bots: two wires, the first boom and the scoreboard on the TV.
**Not checked:** real phones, sounds, the "BOTH wires" badge on a screen, the captions over the two names, Team Panic with two wires in a browser.
**Left for later:** return to sender, betting, wire moods.


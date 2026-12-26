# Panic Buttons: handoff

Updated Dec 26, 2026. Start here in a new chat. Update this file at the end of every session.

## Progress

| Step | Status | Spec |
|---|---|---|
| Phase 0: engine | Done | `PLAN-panic-buttons.md` |
| Hot Wire | **Needs to be faster and more fun, see below.** Playable, copied from the earlier project. The owner played it Dec 23: fun; again by Dec 26: a bit boring. Starts are now random and later rounds longer | `SPEC-hot-wire.md` (section 10 wins) |
| **Sewer Slap** | **Phase 2 done: playable.** The owner played it Dec 23: hard for a human, so Yanks are off for now. Phase 3 (polish) waits for human testing, after all games are built | `SPEC-sewer-slap.md` (the box at the top wins) |
| **Don't Move** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, after all games are built | `SPEC-dont-move.md` (the box at the top wins) |
| **Mayday** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing | `SPEC-mayday.md` (the box at the top wins) |
| **Last Rocket Out** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, together with High Moon | `SPEC-last-rocket-out.md` (the box at the top wins) |
| **High Moon** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, together with Last Rocket Out | `SPEC-high-moon.md` (the box at the top wins) |

The steps for the two new games are in `PLAN-new-games.md`. Both are built, and people have played them (Dec 25). Not every game may make the final cut.

## The big playtest (told Dec 26)
The owner: "It was a blast!!" They played all six games, some of them several times.
- **Mayday was the crowd favorite,** twice in a row. A keeper.
- **Hot Wire felt a bit boring.**
- **People dug the hosts and the radio.** Somebody made the GTA radio connection. The biggest win, they said: it helps fill the room, and it gives the party something to comment on. Probably not everybody noticed how deep the stories go on the first night, and that's fine: they reward coming back.
- Not told yet: the open questions about Total Panic and Team Panic further down.

**What's next, in the suggested order**
1. **Hosts for Mayday: done Dec 26** (0.10.0), all 46 lines kept. Miles is the rescue boat, with the Speaking Clock on board. Waits for people to play it. See the build log.
2. **Hot Wire, faster and more fun** (below).
3. **The vote** for the next game, step 4 of `PLAN-total-panic.md`.
4. **The dinosaur game,** a second co-op game (below). Spec first.

### Hot Wire: speed it up and make it more engaging
**The owner:** speed things up, and think of fun things to add.

**Why it may drag** (from the rules, ask the players):
- A fuse is 20 to 50 s, and with the pauses around it a round takes about 45 s. Each round costs one life, so 10 players with 2 lives need up to 19 rounds.
- Only whoever holds the wire has something to do. With 8 players that's one in eight, and the rest watch.

**Suggestions, nothing decided**
- **First the pace, it's cheap:** shorter fuses that get shorter every round, and shorter pauses. Try the numbers in `scripts/sim-hot-wire.mjs`. Aim for 5 minutes at any size.
- **A second wire** with 6 or more players, or once a round gets going. Twice as many people busy, and somebody can end up with both. Probably the biggest change for the fun.
- **Return to sender:** pass it straight back within a second or so and it goes back with a longer pattern. Grudges are half the fun in this pack.
- **Something to do while you wait:** secretly bet on who blows up, for a point.
- **A wire with a mood** now and then, for everybody to see: sticky (one more dot), slippery (it picks who's next), or golden (points for every second you dare to hold it).
- **Must stay true:** the fuse is a secret. Whatever everybody can see (pace, moods, a second wire) may not depend on how much is left. The Leftys' lines and their timing (`hotwire/host.js`) are tuned to today's fuse, so check those too.

### A new co-op game: dinosaurs
**The owner's idea:** co-op like Mayday, with dinosaurs. The team works together to make it back to the cave. The same energy: one person can do something, but somebody else sees what they need for it.
- **No phone motion** (the owner, Dec 26). Nobody has to move, tilt or hold still a phone. Stick to what works in this pack: reacting to a light or a sound, on the TV or on a phone. Something new is welcome if it's in that vein.

**Suggestions, nothing decided**
- **What makes it more than Mayday in fur:** Mayday is staying put and holding out. This is a journey, with the cave getting closer on the TV and something big getting closer behind.
- **Senses and hands:** one phone sees the trail, one hears what's coming, one smells which berries are safe. Others steer, hold the torch, throw the meat. Whoever knows can't do it, and whoever can doesn't know.
- **Footsteps on the phones:** the growl comes out of one phone only, and that's the side it's coming from. Whoever has it yells, and somebody else holds up the torch on that side.
- **Eyes in the dark:** the TV goes black and two eyes light up. Everybody takes their finger off the screen, together. One finger too late and it has seen you all. Fake outs: fireflies, or a very small dinosaur.
- **Pass the roar:** a sound goes round the phones, and the crew has to answer in the same order.
- **Nobody gets left behind:** somebody trips, and two others have to carry them.
- **Jobs change** at every stop, so nobody is stuck with the dull one.
- **Watch out for:** people only, like Mayday (`bots: false`), and `crew` in the mode, so Total Panic and Team Panic know about it. It needs its own name, radio station and hosts.
- **To ask the owner:** how many players, how long, and does it end like Mayday (rescued or sunk) or with how many made it?

## Still to hear: Total Panic and Team Panic
Everything agreed, and the order, is in `PLAN-total-panic.md`:
1. **Total Panic,** the tournament: **built Dec 25** (0.7.0), feedback still to come. The defaults chosen while building are in the plan.
2. **Team Panic,** teams: **built Dec 25** (0.8.0), feedback still to come. The defaults are in the plan too.
3. Host lines for both: **built Dec 25** (0.9.0), all 78 lines kept. Lily and Ruby coach a team each. See the build log.
4. A vote for the next game.

**To find out by playing Team Panic**
- [ ] Can everybody see who is with whom, on the TV and in the heat of the moment on a phone? Does anybody hit a teammate by accident?
- [ ] Is it fun that you can hit them at all?
- [ ] Captains: is picking on the phones fun or slow? Is Humans vs Bots a fair fight?
- [ ] Do games end too soon now that they stop with one team left (Hot Wire, High Moon, Last Rocket Out)?
- [ ] Total Panic with teams: is 5 extra for the winning team right?
- [ ] Hot Wire with 10 players took over 9 minutes with bots (Dec 25). Too long, mostly in a tournament? Fewer lives would be the easy fix.
- [ ] Is the truce in Mayday clear, or should it be left out with teams?

**To find out by playing Total Panic**
- [ ] Are the points fair: does first place run away with it, does the double last game decide too much?
- [ ] Are the standings on screen long enough (14 seconds, or the host moves on)?
- [ ] Is the end exciting, with everybody fainting one by one? Do the phones do it at the same time as the TV?
- [ ] Is Full too long for one evening?

## Prompt for the next chat

```
Read docs/HANDOFF.md and docs/SPEC-hot-wire.md (section 10 wins). Mayday with its hosts went like this: <feedback>. Then "Hot Wire: speed it up and make it more engaging": suggest what to do first and stop so I can choose.
```

**Still waiting:** how the backyard test of camping mode and the first night with bar mode went.

## Versions and the launcher (Dec 24)
- **At the end of a session that players would notice:** `npm version minor --no-git-tag-version` (`patch` for fixes), and a few plain lines at the top of `CHANGELOG.md`. A test checks that the two match. Players are only offered an update when the number goes up on GitHub's `main`.
- **The footer** on the TV and phones shows that number and the commit.
- **The launcher:** `Start-Windows.bat`, `Start-Mac.command` and `Start-Linux.sh` all run `scripts/start.mjs`; the update rules are in `scripts/updates.mjs`. It never updates a copy with changes, on another branch, or from another repo. A zip copy only gets a download link.
- **Not tested yet:** Windows and Mac.
- **Tests need Node 20 or newer.** On 18 about 190 fail for no real reason.
- **README pictures** (`docs/images/`) are real games with bots and an invented address. If a game is dropped, take its cell out of "The games" and check the GIF: it shows Don't Move, Sewer Slap, Last Rocket Out and High Moon.

## Done Dec 23: the PC can host
- **How it works:** move the mouse on the TV page and a crown appears bottom right. Click a game to pick it, the radio for the stations, the crown for the rest (start, settings, pause, skip, end, players). Esc closes the panel. Without a mouse the TV looks as before.
- **The host's phone works at the same time.** The last tap wins.
- **Redo ring and Reassign** are on the PC too. The server does them in the host's name.
- **The PC can remove the host.** The next phone in line takes over.
- **Code:** `tv/PcHost.jsx`, and `onHost` in `server/index.js`. A game adds its own PC buttons with `hostExtras` in `games.jsx`.

## Bots (Dec 23)
The host adds them before any game, on the phone or the PC: with the mouse in use, − and + are right on the TV's lobby, under the radio, and also behind the crown (`Bots` in `play/HostRemote.jsx`, "bots" in `server/engine/Room.js`). They make room for people. Dev mode keeps only the testing tools.

**Not in Mayday (Dec 25):** after a playtest, because it needs people who talk. A game says so with `bots: false` in its server mode; bots leave when it's picked. Dev rooms still get them.

**Add soon (Dec 23): bot personalities.** Now that bots play in normal games, they all play about the same. The full idea is under "bots that play like people" in the dev controls. New for Don't Move since then: a brave one lets go late, a nervous one stops at every fake, and one with a grudge saves its tire for whoever hit it (a tire hits whoever is just ahead, so it has to wait for the right moment). In the server log the bots' reaction times are mixed in with the people's: leave them out when tuning.

## Camping mode (built Dec 24, not tried on a real wifi card yet)
The owner's name and idea: the laptop hosts its own wifi, so people can play in a tent without internet or signal. The owner's laptop runs Linux, so Linux only for now. How to use it is in the README.
- **How it works:** "Camping mode" under Bar mode on the game list, or behind the crown. Two codes on the TV, the wifi and then the game. During a game the wifi and password are in the top bar. Bar mode and camping mode turn each other off.
- **Only from `localhost`:** any other screen would cut itself off.
- **The wifi:** `PanicButtons`, 2.4 GHz, WPA2, a random password made once and kept in `~/.config/panic-buttons/camp.json`. The profile is only in NetworkManager's memory, so a reboot clears it.
- **It goes back to the old wifi** when it's turned off or the game stops. After a crash the next start does it. After a nap (laptop lid) the wifi comes back by itself. If somebody picks another wifi on the laptop, that wins and camping mode goes off.
- **The address on the TV** now follows the network while the game runs, skips more virtual adapters, and says so when there is no wifi.
- **Code:** `server/camp.js`, `server/lan.js`, `CampSwitch` in `tv/PcHost.jsx`, `CampCard` in `tv/TvApp.jsx`. `NMCLI` points at a stand-in for testing: turning it on for real cuts off a session that runs over wifi.

**Next: the backyard test, on the laptop**
- [ ] Turn it on, off, and on again. Is the old wifi back each time? Also with Ctrl+C, by closing the window, and after closing the lid.
- [ ] An iPhone and an Android in airplane mode with wifi on: do both codes work, and do they stay connected for a whole game?
- [ ] As many phones as possible, up to 10: does the wifi card keep up, are the fast games fair?
- [ ] Can people read a laptop screen from across the tent? How long does the battery last?
- **If phones get the wifi but not the game:** the laptop's firewall (README). Fedora's firewalld blocks shared wifi by default.
- **When it works:** `npm version minor --no-git-tag-version` and lines in `CHANGELOG.md`, so players are offered it. Not done yet on purpose.
- **Later, if wanted:** Windows and Mac. A travel router already works for them.

## After that: the rest of the dev controls
**Done Dec 23:** on the PC's game list, crown, "Dev mode" (or `/tv?dev=1` as before).
- Any number of bots, fill to the minimum or maximum, pause the bots, fast timers.
- Play with bots only, no phone needed: "Start now".
- "Open phone" next to a bot opens its phone in its own window. The bot plays on when you close it. Several at once is fine, and `pb_me` stays untouched.
- Only the PC can turn it on, and only on the game list. The server refuses the rest outside a dev room. Dev rooms show a blue Dev label on the TV and phones.
- In game code, ask `room.botPlays(id)`, not `p.bot`: a person may be playing that seat.

**Suggested, not built yet**
- **Better, jump to the moment:** each game lists its own test moments, like Hot Wire's explosion, Sewer Slap's King, Don't Move's Sudden Death, a Mayday fire or storm 3, and every end screen.
- **Better, bots that play like people (human mode)** (Dec 23). Each bot gets a personality for the whole game: quick, average or tipsy, which sets its speed, mistakes and habits. `scripts/sim-dont-move.mjs` already has such numbers (`PEOPLE`), and Mayday has `botSkill`.
  - In lobbies they join one by one and smash the button after a moment. Now they are ready at once.
  - Hot Wire: now they act on a 1.5 s beat and pick anyone. Give them their own timing, slower when it's tense, and grudges: pass it back to whoever passed it to them.
  - Sewer Slap: some slap everything, some always fall for the cop.
  - Don't Move: some are brave and let go late, some stop at every fake.
  - Mayday: now they hear the caller at once. Let them mishear, answer late or forget to pump.
  - They only act on what a person in that seat could see or hear.
  - Turn it off for plain, predictable bots when hunting a bug.
- **Better, a small info panel:** phase, time left, each phone's delay, and the ⏱ lines that now only go to the server log. The TV page then shows secrets, like Hot Wire's fuse, so only when asked for and only in dev rooms.
- **Check fast timers:** Hot Wire's fuse and Sewer Slap's rounds use `raw: true`, so they stay at normal speed.

## Shuffle (done Dec 23)
Shuffle is at the top of the stations, on the phone and the PC. Off at first, and the TV remembers it.
- **On:** the song that's playing finishes, then another station comes on. All eight get a turn before one comes back. It goes on across games instead of each game's own station. Don't Move races stay silent, and games stay at the lower volume.
- **Off:** pick a station, or tap Shuffle again to stay on the current one.
- **Songs still loop,** and the next one is asked for 1.5 s before the end so they overlap. While a DJ talks the song goes round again until the line is finished. If the server is away it just keeps looping.
- **Code:** the server picks (`songOver` in `server/engine/radio.js`), the TV says when (`moveOn` in `client/src/audio/music.js`).

## Radio DJs (done Dec 23, season two Dec 25)
11 hosts and 6 callers, 157 recorded lines, made with Kokoro. The owner on the cast: "nailing the aura, randomness and fun". Nell ("perfect") is the guide for the tone: fun and provocative.
- **When:** 2.5 s after a station comes on, then every 45 to 110 s while people wait (game list, lobbies, 9 s into an end screen). Never during play, and the countdown cuts them off.
- **Random:** a station repeats nothing until all its lines are used. The TV remembers across rooms. With several hosts, never the same one twice in a row if it can be helped.
- **Stories:** `stories` in the script, one per station, 4 or 5 parts. In order, never two parts in a row, spread over the other lines. A part that gets cut off comes again. After the last line of a station everything starts over.
- **After midnight** (until 5, by the TV's clock) every DJ has one serious line: `late` in the script.
- **Callers** have `"phone": true`: a telephone sound, also within one conversation.
- **Cold Sweat has four hosts,** including two Leftys who both say they're the real one. On every station other DJs drop in for a short conversation.
- **Turn DJs off** is in the tuner, on the phone and the PC. The TV remembers it. The radio on the game list shows who is talking.
- **Add or change lines:** `scripts/dj_script.json`, then `python3 scripts/render_djs.py` (about 30 minutes, and every line comes out slightly different from the approved one), build, commit the mp3s. For a few new lines: render with `--out`, copy those mp3s in, then `--list`. Its `--out`, `--mix` and `--voices` are for trying things out first.
- **Code:** `client/src/audio/djs.js` (when they talk), `dj-bag.js` (which line), `djs` in `server/engine/radio.js`.

| Station | Host |
|---|---|
| Cold Sweat | Lefty, The Other Lefty, Roxy Fuse, Dante Sparks |
| Tick Tock FM | Miles Overdue |
| Last Call Lounge | Ruby Nightcap |
| Sugar Rush | Kiki Pop |
| Easy Does It | Sebastian Smooth |
| Heavy Boots | Tank |
| Night Shift | Nell |
| Sunburn FM | Sunny Burns |

## The music radio (done Dec 22)
- **The host tunes, the TV plays.** Between games the tuner is the button next to the crown. During a game it's behind the crown. Phones never load music.
- **Add a station:** put the loop in `client/public/audio/music/` and add one line to `client/src/audio/stations.js`.
- **Panic FM (99.0)** is the theme song (AI generated, cleared by the owner for commercial use). `solo: true` in `stations.js`: while it's on, `mayTalk` in `server/engine/radio.js` keeps DJs and hosts quiet. It's on shuffle too. Not heard in a room yet.
- **What a game plays:** `music: '<station id>'` in its server mode, or leave it out for silence. `quietIn: ['LIVE']` lists phases with no music.
- **A station the host picks** sticks to that game for as long as the room is open. On/off is for the whole room, and the TV remembers it.
- **Volume:** `LEVEL` in `client/src/audio/music.js`. Full between games, lower during them.

| Where | Station |
|---|---|
| Picker | Last Call Lounge |
| Hot Wire | Cold Sweat |
| Sewer Slap | Sugar Rush |
| Mayday | Tick Tock FM |
| Don't Move | Night Shift, silent from Ready until the race is over |
| High Moon | Heavy Boots, silent from the stare down until the replay is over |

## Game hosts (all but Mayday done Dec 24)
The lobby has one too: Lily (`client/src/tv/lobby-host.js`, "What the lobby added" in `GAME-HOSTS.md`).
A DJ introduces the game and comments on what happens, on the TV only, with captions. Don't Move has **Nell**, with **Tank** and **Sebastian Smooth** as guests. The owner wants a small cast per game, not every DJ everywhere, and likes the clever lines that react to the game most.
- **When, in Don't Move:** an intro (9 to 18 s the first time, 3 to 7 s after that), one line in every break, some of the looks, Sudden Death, the end. Never while people run.
- **What:** the situation first (won after being caught again and again, same winner, laser on a rocket, saved by the mirror, a player's color), a bit if nothing special happened. Nothing repeats until a moment's lines are used up, and the TV remembers across rooms.
- **No hints:** the TV hears of a turn half a second before it starts, so a line only stops when the siren does. Keep it that way.
- **The game waits** for the punchline in the phases in `hostWaits`. The host's Skip cuts the line off. "Turn DJs off" turns the hosts off too, and the intro.
- **Add or change lines:** `games` in `scripts/dj_script.json`, then `python3 scripts/render_djs.py --game dont-move`, build, commit the mp3s.
- **Another game:** the recipe is in `GAME-HOSTS.md`.

**Hot Wire** has **Lefty** and **The Other Lefty**, both "the real one", and **Roxy Fuse**, who has a crush on the bomb. The owner loved all 146 lines, with one rule: people should crave the next line, not wish it stopped.
- **The bomb interrupts them.** Stories and bickering while the wire is live, and the boom cuts them off mid-word. Then they complain on the scoreboard.
- **How often:** round 1 has no chatter while the wire is live. At most one reaction per boom. After one or two rounds with talking comes a silent one. Simulated: about 40% of rounds are silent, and in a long game (16 rounds) about four talks during the wire, one or two of them cut off. The numbers are at the top of `client/src/hotwire/host.js`.
- **The fuse stays secret:** when they talk is settled as the round begins, from the level and the round, never from `wire.stage`. Keep it that way.
- **Captions come in short pieces** (`client/src/audio/captions.js`), so nobody reads the end of a story the boom cuts off.

**Last Rocket Out** has **Sunny Burns**, for whom a melting planet is beach weather, **Miles Overdue**, always late for the last rocket, and **Sebastian Smooth**, a lifeguard who won't get his robe wet. The volcano is called Gary. The owner kept all 146 lines.
- **When:** the intro, one reaction to a splash (after two with talking comes a quiet one), before a run, the launch, the end. During a jump only a word right after a burp, inside its own quiet and over before the next calm. A test checks that. The numbers are in `client/src/rocket/host.js`.
- **Miles on screen:** `LateMiles` and `.rk-adrift` in `TvLastRocketOut.jsx`, at every launch. Gone when the DJs are off.
- **The rumble on the TV** went from 0.9 to 0.3 (`useLakeSounds`): it distorted and was far louder than everything else. The phones' own rumble is unchanged (0.55).

**Sewer Slap** has **Kiki Pop**, whose hosting is community service for slapping a cop (Officer Kevin), **Tank**, stuck in a manhole and friends with everything you slap, and **Nell**, who lives down there and used to date the Sewer King (Leonard). The owner kept all 170 lines and calls it a little soap opera.
- **When:** the intro, one or two quips a round about what just happened (none in sudden death, none in the last 4.5 s), the break after the replay, the King, the end. After two breaks with talking comes a quiet one. The numbers are in `client/src/sewer/host.js`.
- **Tank on screen:** `Tank` in `folk.jsx`. Between two lids all game, on the break screen when he talks, and a pink hand bonks him there (`TankPanel`). At the end he's still stuck, unless his "I'm out!" line comes up. Gone when the DJs are off.
- **Gentle has no cops,** so it has its own intros, and the lines about Kevin stay out.
- **The approved recordings** are the ones in the game. `render_djs.py --game sewer-slap` makes slightly different ones.

## What Sewer Slap added to the engine
- **Ring order:** `room.ring` and `server/engine/ring.js`.
- **Clock sync:** `serverNow()` in `client/src/server-clock.js`. Don't Move can use it as is.
- **Small timers inside a phase:** `room.after`.

## Decided
- **Keep testing light** (Dec 23). Per fix: `npm test` and one quick look at what changed. The long browser runs (`test/qa-*.mjs`) only when the owner asks, or for the one game whose core was rewritten. Say in one line what wasn't checked.
- Name Panic Buttons, port 3003, arcade emergency look.
- Order: Sewer Slap, Don't Move, Mayday. Then Last Rocket Out and High Moon (Dec 23).
- Human testing and polish come at the very end, once all the games are built (Dec 22). That includes Phase 3 of Sewer Slap and of every game after it.
- The host runs everything from their phone. The PC that shows the TV page can host too (Dec 23).
- The owner wants games kept simple: fix real gaps, don't add mechanics. Mayday's gaps and numbers are settled in the box at the top of its spec.

## Waiting on the owner
- [ ] Try hosting from the PC. Is the crown easy to find, and does it go away soon enough (3 seconds)?
All six games are built. Last Rocket Out and High Moon get their real test together:
- [ ] Play High Moon. Does everybody get that they are their own shield? Can you find your victim in time with 8 or more? Is the replay fun or too long, is out for firing early too harsh, are there enough fake outs? Is the bell loud enough on the phones, and does it ring everywhere at once? Read the ⏱ lines afterwards.
- [ ] Do High Moon and Last Rocket Out feel too much alike? Then keep the better one.
- [ ] Play Last Rocket Out. Does the sudden quiet work as a signal, on the TV and on the phones? Is a slip too harsh, are there too many burps once there are Spectators, is 3 runs the right length? Are nine rocks big enough on a small phone? Read the ⏱ lines afterwards.
- [ ] Play Sewer Slap on Hard, then Extra hard. Are three slaps on a Gator fun, do they all register? Is a hot lid a fair price for +2? Are the fake outs funny or mean, and are bursts too quick to spot the cop?
- [ ] Play Sewer Slap again without Yanks. Is it easier now, or are the pops still too quick? Is there enough to do with only your own phone? Do big slaps register, are the rumble and bonk loud enough, is 3 minutes long enough, and is the golden one too fast?
- [ ] Play Don't Move on Hard, and get caught on purpose. Is Hard hard enough now, is the whistle fun, is the boost for the closest call too much, does the laser sound right? Is Extra hard fun or too much? Items: which one is best, do they come too often, can you tap one while holding? Try the Handicap: is 3 seconds long enough, and 10 to pick?
- [x] Don't Move after the fix: two playtesters had a ball (Dec 23). Still open: buttons got stuck running, fixed Dec 23 (see the build log). Does a long hold ever get interrupted (menu, magnifier, swipe back)? Is anyone caught in the first two races, are the fakes fun, is the Whistle too mean? Read the ⏱ lines in the server log afterwards.
- [ ] Play Mayday on real phones. Is Rough too hard, is storm 1 too quiet, does anyone pump and miss everything? Can people read codes out fast enough, and do the alerts sound right? Read the ⏱ lines afterwards.
- [x] Listen to the radio. The owner: "sounds incredible" (Dec 23). Still open: does each name and game match its music?
- [ ] Play Hot Wire again: do the longer patterns from rounds 3 and 5 on Normal feel right? iPhone: does the screen stay on, and is there sound with the silent switch on? Android: does it buzz?
- [ ] Play Don't Move with Nell hosting. Does she talk too much or too little, which lines fall flat, is the intro too long, do the breaks drag when they wait for a joke? On Hard and Extra hard, does the siren cut her off too often?
- [ ] Play Hot Wire with the Leftys. Do they talk too much or too little, does the boom cut them off often enough, do they distract whoever is drawing, which lines fall flat?
- [ ] Play Last Rocket Out with Sunny hosting. Too much or too little talk, which lines fall flat, do the splashes drag when they wait for a joke? Is the quieter rumble still loud enough for the sudden quiet to work? Do people notice Miles?
- [ ] Play Sewer Slap with Kiki hosting. Can you hear the quips while you watch your own phone, or are they in the way? Is Nell loud enough at the table? Do the breaks drag when they wait for a joke?
- [ ] Hear the DJs on the TV with people in the room. Do they talk too often, or too loud over the music? Which lines fall flat?
- [ ] Radio season two: can people follow a story over an evening, or are the parts too far apart? Are the callers clear enough through the phone sound?
- [ ] Leave Shuffle on for an evening. Does any station not fit a game, now that they can land anywhere?
- [ ] Try bar mode (the button on the TV) with phones on cell data. Lock a phone mid-game, unlock it, switch it between wifi and cell. Are the fast games still fair?

## Loose ends
- When the PC is very busy, the Hot Wire test "400 passes raced against the boom" can fail: it uses real timers. Run it alone to check.
- The server doesn't restart after a reboot (no service set up).
- GitHub: `KGthePM/panic-buttons`, public. Keep keys, addresses and other private details out of commits.
- The browser runs (`qa-browser.mjs`, `qa-sewer.mjs`, `qa-move.mjs`, `qa-mayday.mjs`, `qa-radio.mjs`) have only been done in Chrome.

## Running it
```
npm run build-client                     # after any change in client/
node server/index.js                     # port 3003; a restart closes every room
npm run bar                              # builds and starts with bar mode on (or click Bar mode on the TV; needs cloudflared)
npm test                                 # 358 pass, needs Node 20+ (18 fails 160 of them)
```
- TV: `http://<PC address>:3003/tv`. Alone: crown, Dev mode, add bots, pick a game, "Start now" or "Open phone".
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

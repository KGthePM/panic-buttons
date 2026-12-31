# Panic Buttons: handoff

Updated Dec 31, 2026. Start here in a new chat. Update this file at the end of every session.

## Progress

| Step | Status | Spec |
|---|---|---|
| Phase 0: engine | Done | `PLAN-panic-buttons.md` |
| Hot Wire | **Faster, with a second wire from 6 players (Dec 26).** Waits for people to play it. Before that: fun on Dec 23, a bit boring by Dec 26 | `SPEC-hot-wire.md` (section 10 wins) |
| **Sewer Slap** | **Phase 2 done: playable.** The owner played it Dec 23: hard for a human, so Yanks are off for now. Phase 3 (polish) waits for human testing, after all games are built | `SPEC-sewer-slap.md` (the box at the top wins) |
| **Don't Move** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, after all games are built | `SPEC-dont-move.md` (the box at the top wins) |
| **Mayday** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing | `SPEC-mayday.md` (the box at the top wins) |
| **Last Rocket Out** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, together with High Moon | `SPEC-last-rocket-out.md` (the box at the top wins) |
| **High Moon** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, together with Last Rocket Out | `SPEC-high-moon.md` (the box at the top wins) |
| **Ugga Ugga** (dinosaur co-op) | **All four phases done Dec 26,** hosts and station included (0.18.0). **Waits for people to play it** | `SPEC-ugga-ugga.md` |
| **This UFO Will Blow** (co-op) | **All six phases done Dec 26,** hosts included (0.20.0). **Waits for people to play it** | `SPEC-ufo.md` |
| **Space Customs** (bluffing) | **All four phases done Dec 27,** hosts included (0.22.0), pushed. **Waits for people to play it** | `SPEC-space-customs.md` (the box at the top wins), art in `space-customs-characters.html` |
| **Crater Crashers** (racing) | **All four phases done Dec 28,** hosts included (0.24.0), pushed. **Waits for people to play it** | `SPEC-crater-crashers.md` (the box at the top wins), art in `crater-crashers-art.html` |
| **A downloadable app** (Electron, GitHub Releases) | **Phase 2 pushed Dec 31:** Windows, Mac and Linux from a version tag, and the first test build passed on all three. **Next: the owner tries them on a real Mac and Windows computer, then tag `v0.24.0`.** The music, the voices and the license are settled. The steps and a checklist are in the plan. The README and the landing page wait on their own branches | `PLAN-packaging.md` |

The steps for the two new games are in `PLAN-new-games.md`. Both are built, and people have played them (Dec 25). Not every game may make the final cut.

## The big playtest (told Dec 26)
The owner: "It was a blast!!" They played all six games, some of them several times.
- **Mayday was the crowd favorite,** twice in a row. A keeper.
- **Hot Wire felt a bit boring.**
- **People dug the hosts and the radio.** Somebody made the GTA radio connection. The biggest win, they said: it helps fill the room, and it gives the party something to comment on. Probably not everybody noticed how deep the stories go on the first night, and that's fine: they reward coming back.
- Not told yet: the open questions about Total Panic and Team Panic further down.

**What's next, in the suggested order**
1. **Hosts for Mayday: done Dec 26** (0.10.0), all 46 lines kept. Miles is the rescue boat, with the Speaking Clock on board. Waits for people to play it. See the build log.
2. **Hot Wire, faster and a second wire: done Dec 26** (0.12.0). Waits for people to play it (below).
3. **The vote** for the next game: parked Dec 26, people may never ask for it. Only build it if they do. The idea is in `PLAN-total-panic.md`.
4. **Ugga Ugga,** the dinosaur co-op game (below): all four phases built Dec 26. **Next: people play it.**
5. **The UFO game** (below): all six phases built Dec 26. **Next: people play it.**
6. **Space Customs** (below): all four phases built Dec 27. **Next: people play it.**

### Hot Wire: to find out by playing it
Built Dec 26, see spec decisions 17 and 18 and the build log.
- [ ] Is it still boring? With 6 or more, do two wires keep people busy, or is it confusing?
- [ ] Do people notice they hold both? Is that fun or unfair?
- [ ] Too fast now? A late wire is much harder to get rid of. Later rounds are the shortest.
- [ ] Do the Leftys get cut off too often, now that rounds are shorter?
- **Ideas kept for later:** return to sender, betting on who blows up, wire moods (sticky, slippery, golden).

### Ugga Ugga: the dinosaur co-op game
**Phases 1 to 3 built Dec 26, in the game list for everybody** (`SPEC-ugga-ugga.md`, section 15, and the build log). The goal: rival Mayday, the crowd favorite.
- **Space cavemen and space dinosaurs** (the owner's idea). Only the look and the jokes, the rules are the same.
- **In short:** the tribe runs home to the cave with a T. rex behind it. You see a danger and yell its cave word, and somebody else has the button. 3 to 10 players, 4 to 5 minutes, and it ends with a headcount.
- **Roles, new every leg:** Shaman (knows the words for the creatures), Torchbearer, Boulder Boss, Hunters.
- **The boulder** needs exactly the right number of hands, and only the Boss knows how many. Pushing hides your word buttons.
- **The T. rex grabs people.** They keep yelling from its mouth. Everybody has one throw per game: a rock to free a friend, or meat to buy time.
- **No phone motion, people only,** `crew` in the mode.
- **Everything is in:** hosts, rules, art, sounds, awards, all endings, Total Panic (Full is seven games) and Team Panic. The station is Primal FM.
- **To play it:** pick it like any other game. No bots, except in a dev room.
- **Versions 0.17.0 and 0.18.0** (Dec 26): the game and its station, then the hosts.
- **The art** is in `client/src/ugga/figures.jsx`. The T. rex carries a red handbag that isn't hers, for Brenda's story.
- **Not checked:** sounds by ear, real phones, a pause on the new screens, the ending where everybody gets home, the TV with 3 players.
- **The station is Primal FM,** with its own instrumental loop (`music-j-loop.mp3`), Nigel at the microphone and Brenda on the phone.
- **The hosts:** Professor Nigel Fossil and Brenda the T. rex, with Nigel's dad and Sebastian on the phone. 61 lines in the game, 18 on the radio. The voices are the owner's pick, made with **Pocket TTS** (Stuart Bell, Caro Davy and, for the dad, Peter Yearsley); Sebastian and Lily keep their Kokoro voices. **The owner kept them all,** and loves Brenda and the dad together ("too good"): more of those two if there's ever a next batch.
- **The story:** the bag is Nigel's, with his glasses, his phone and his mother's sandwich in it. He only hears roaring. With everybody home there's a small chance (`RARE`, 12%) that he gets it back, and the time after that his phone rings.
- **When they talk:** `client/src/ugga/host.js` (what a moment is worth) and `useHost.js`. Never during a leg.
- **The owner tried Phase 3 on Dec 26:** "it looks great!!" Not played with a group yet, as far as we know.

**From building Phase 2** (details in the build log)
- **Tuned with the simulation only:** an average tribe gets home 73 to 82% of the time on Chase, and nobody has played it. The bots' skill is a guess. **If people go extinct every time, play Stroll,** and then turn down `NEAR.miss` and `bite` in `server/modes/ugga-ugga.js`.
- **One miss at night costs 34 to 44%,** so two or three in a row and it grabs somebody. That's what the target asks for, but it may feel harsh.
- **The owner is worried about the boulder's *exact* number of hands.** Keep the rule for now. If it annoys people, try holding for 1 s instead of 2 first (`HOLD_MS`), then "enough hands is enough".
- **Still open:** the hosts say nothing over the standings after an extinct tribe, because Lily's line is about a ship (`standingsMoment`).

**To find out by playing it**
- [ ] Can people tell from the couch what's going on, and who is who?
- [ ] Are the sounds right, or too much with everybody yelling?
- [ ] Is yelling cave words fun for four minutes? Can people hear each other with 8 or more?
- [ ] Is the boulder funny or annoying, with *exactly* the right number of hands?
- [ ] Is it fun in the mouth, and do people keep yelling?
- [ ] Is Chase too hard for real people? Read the ⏱ lines afterwards and put the numbers into the simulation's tribes.
- [ ] Do people get the Shaman's chain, and is the torch one thing too many?
- [ ] Do people remember their throw? Does "NOW!" work for the rock?
- [ ] Do people know what to do without an explanation?

### The UFO game
**Phases 1 to 5 built Dec 26: the whole game, with its real screens and sounds, in the list for everybody since 0.19.0. The spec is `SPEC-ufo.md`, and the owner loves the rounds.** The name is the owner's: This UFO Will Blow.
- **In short:** co-op for 3 to 10. Round 1, every phone is a machine and you flick parts to each other until they fit the engine. Round 2, everybody's hand is on the TV: hold the lid while somebody reaches in. Round 3, you read somebody the rule for their part while somebody else reads you yours, with the clues on the TV. Round 4, everybody is a rocket or crew, and you fly the ship home.
- **A playable mockup** of all four rounds is in the owner's helper files, `ufo/rounds.html`. The owner: "awesome! I love them, teamwork and interactive are great".
- **Turned down:** charades with a puppet on the TV. No acting things out, and people have to get it in a few seconds.
- **The owner's own first spec** turned up on Dec 26. The best of it is in: reading pages to each other (round 3), the DO NOT PRESS button, the vent, everybody pressing on "1" at the end, the driveway. The box at the top of the spec says what was left out and why.
- **Decided Dec 26:** the clock carries over between rounds. `gameData.clock` holds what's left. All clock and difficulty numbers are in `LEVELS` in `client/src/ufo/ufo-state.js`.
- **The code:** `server/modes/ufo.js` (the game and round 1), `ufo-hands.js` (round 2), `ufo-start.js` and `ufo-rules.js` (round 3), `ufo-fly.js` (round 4), `ufo-shared.js`, and `client/src/ufo/`. A new round goes in the `ROUNDS` list in `ufo.js`. What was chosen while building is in the build log.
- **The inside of the ship** is `Ship.jsx`, behind every UFO screen on the TV. The owner asked for it on Dec 26, because it looked like any room. Not seen by them yet.
- **Hands skip the normal room updates:** they go to the TV only, as `ufo:live`, 20 times a second.
- **Add or change a rule** for round 3 in `ufo-rules.js`. A test reads the words and checks the answer, so a new kind of sentence needs a line there too (`holds` in `test/ufo-start.test.mjs`).
- **Balance:** `node scripts/sim-ufo.mjs [games] [difficulty]` plays whole games with bots.
- **The opening** is its own phase, `PRESS`, before the first rest. The times are in `PRESS` in `ufo-state.js`. A host's `INTRO` can go in front of it.
- **The end** is `TvEnd.jsx`, awards are `awardsOf` in `ufo-ui.js`, and what they count is in `gameData.stats`. Shaking and damage: `Room.jsx`, the seconds in `dangerOf`.
- **Bots are for dev rooms only.** In a normal room it needs 3 people.
- **The hosts (Phase 6, done Dec 26, 0.20.0):** Pamela the ship's computer (Pocket TTS, Azelma: "perfect", "a smoky computer voice"), Dante in his jar, Brisket the cow and Nigel's dad. All 58 lines, the owner cut none. What a moment is worth: `client/src/ufo/host.js`. When: `useHost.js`. How they look: `Hosts.jsx`. The recordings, and the script that puts them in the game, are in the owner's helper files, `hosts/audition-ufo/`.
- **Pamela and Dante's story** takes an evening: the TV remembers it in `pb_ufo_story` (localStorage).
- **Next:** people play it. Maybe later a station of their own, Crop Circle FM: the idea is at the end of the script.

**To try it:** build, restart the server and pick it. To fill up with bots, turn on "Dev mode" first (the crown on the TV). They play well: leave them out if there are enough people.

**To find out about the opening, the end and the sounds**
- [ ] Is it funny to be the one who pressed it? Is 8 seconds too long the third time?
- [ ] Do the sounds fit, and are any too loud? Nobody has heard them yet.
- [ ] Does the shaking make people nervous, or just make it hard to read?
- [ ] Do people read the awards?

**To find out by playing round 1**
- [ ] Do people get it without an explanation? Do they yell for each other's machines?
- [ ] Is it too easy? Bots fix it with 21 to 42 seconds left, and that time carries over. Read the ⏱ lines, then change `CLOCK` or the repairs needed (`needFor`).
- [ ] Does flicking hit the right person, with five or six machines at the top?
- [ ] Is the swap funny or annoying? Whoever leaves the engine keeps its finished parts and has to flick them on.
- [ ] Do bombs and the vent stand out enough, and are two machines at once too much with 3 or 4 players?
- [ ] Are the sounds right? They're on the audition page, but nobody has judged them in a game.
- [ ] Is there too much talk after a round, or do people want the next line? Do they get that Dot is the Duchess?
- [ ] Do the hosts get cut off while people pack?

**To find out by playing round 2**
- [ ] Can you find your own hand on the TV, with five on one machine?
- [ ] Does the touchpad feel right: fast enough, and does a tap always grab? How is it over wifi, and in bar mode?
- [ ] Is it too easy? Bots always win, with 45 to 75 seconds left. Read the ⏱ lines, then change the numbers at the top of `ufo-hands.js`.
- [ ] Is holding the lid fun or a chore? Do people slam it on each other on purpose?
- [ ] Do people see that the wire underneath goes first?
- [ ] With two machines, do people know which one is theirs?
- [ ] Does it look like a UFO now?

**To find out by playing round 3** (the host can skip rounds 1 and 2)
- [ ] Can people hear their own page with everybody reading at once? Is that funny or a mess?
- [ ] Do they look up at the TV, or only at their phone?
- [ ] Is it too easy? Bots win with 34 to 41 seconds left. The ⏱ line says how long a part took and which rules went wrong.
- [ ] Which rules are confusing? Too easy to guess, like the lever?
- [ ] Do people notice the light that changes?
- [ ] With 3 to 5 players you mostly keep the same reader. Does that matter?

**To find out by playing round 4 and a whole game** (the host can skip rounds 1 to 3, but skipped rounds leave a lot of time on the clock)
- [ ] Can people steer? Does the ship react fast enough to a thumb over wifi?
- [ ] With 6 or more: do the two on one side find each other?
- [ ] Is the crew busy, or bored? Can you find your own cannon with six of them?
- [ ] Is a hole on your phone clear at once?
- [ ] The red button: is 0.4 seconds around the 1 fair for a room full of people?
- [ ] **The clock:** 90 at the start, 40 more for rounds 2 and 3, 55 for the flight. Where do people blow up, and with how many seconds do they get home? The ⏱ lines say it.

### Space Customs: the bluffing game
**The owner's spec, reviewed Dec 26. All four phases are built: it's playable, with bots too.** A game night checklist is in the build log. Everybody smuggles crates past a robot inspector, and everybody gets a turn as the inspector. The pack's first bluffing game: the others are about reflexes or working together. The owner thinks it could take a top spot.
- **Agreed Dec 26:** a catch pays full value and unused searches pay nothing, 5 seconds per crate, a space toaster, and contraband in every hand.
- **Agreed Dec 27:** one inspector for every three players, all at one gate (the owner's idea), 3 players inspect twice, and a short last round for whoever is alone (7 players). The table is in the box at the top of the spec.
- **The code:** `server/modes/space-customs.js` and `client/src/customs/`. Items and coins are in `items.js` there.
- **Balance:** `node scripts/sim-space-customs.mjs [games]`. How good people are is a guess.
- **The hosts** (0.22.0, all 59 lines kept): Officer Beep, Dot and Slippery Pete, all new, with Tank and Ruby as guests. Voices: Michael, Fantine and Jean, with Pocket TTS. What they talk about is in `client/src/customs/host.js`, when in `useHost.js`, how they look in `Hosts.jsx`.
  - **They stay quiet at the gate,** and never give a crate away.
  - **The story** goes one step a game: Beep looks for the Duchess, and tells Dot all about it. The ending comes after three steps.
  - **Pocket TTS voices still free:** alba, anna, bill_boerst, charles, cosette, eponine, eve, george, jane, javert, marius, mary, paul, vera, and giovanni, lola, juergen, rafael, daan and estelle, who all speak clear English. Giovanni and Rafael say "poster" for "toaster": try somebody's key word first.
  - **The picture in the README** is from before the hosts.
- **Music:** Ruby's Last Call Lounge, and no other game has it. Still open: does this game get its own station, like Ugga Ugga did?
- **Next to it:** a strip on the landing page, maybe a promo video, and a new README picture.
- **Not committed, and not from this work:** the note in `PLAN-total-panic.md` that the vote is parked, and `assets/host-voices/` (Lily's lobby recordings, 6 MB). Ask the owner before committing either.
- **A premium pack** is a thought for later, nothing to plan for now.

**To find out by playing it**
- [ ] Is 5 seconds enough to tap a claim, say it, and get searched?
- [ ] From 6 players on, about 4 in 10 crates roll past with no searches left. Boring, or fun because everybody can brag?
- [ ] Three inspectors at one gate (9 and 10 players): do they talk, or does the fastest thumb take every search?
- [ ] 6 players take under 6 minutes. Too short?
- [ ] Is the list of what a weight could be too much help?
- [ ] Do people use the tip? Do they notice it on the TV?
- [ ] Are the sounds right? Nobody has heard them yet.

### Crater Crashers: the racing game
**All four phases are built (Dec 27 and 28): playable, polished, and with hosts.** Phase 3 was done without the owner's feedback. The game night checklist is in its build log entry. What the server sends is at the end of the Phase 1 entry in the build log, the screens are in the Phase 2 entry.
- **The code:** `server/modes/crater-race.js` (the race), `crater-crashers.js` (the game around it), `crater-bots.js`. Numbers, items, tracks and all the screens: `client/src/crater/`.
- **Help for whoever falls behind:** `HELP` in `client/src/crater/drive.js`, `on: false` turns it off. The owner hasn't been asked about this rule on its own.
- **The heat is a secret:** only that player's phone ever gets it. A test checks it.
- **Balance:** `node scripts/sim-crater-crashers.mjs [grand prix a line]`.
- **Red on the phone is at 70 heat, not the mockup's 80** (`WARM.red` in `drive.js`): there's time to let go. The owner hasn't felt it yet.
- **In a browser:** `node test/qa-crater.mjs [url] [folder] [phones] [bots]` plays a whole Grand Prix and takes pictures.
- **For the owner:** a Grand Prix is under 4 minutes, not 5. And with 6 or more, whoever leads at half wins only about a quarter of the time. Better judged by playing.
- **The hosts** (0.24.0, 73 lines): Moon Sports 9, "The Nueve", with Polly Clause, Commander Parker and Udo, all new. Voices: Eve, Bill Boerst and Juergen, with Pocket TTS. What they talk about is in `client/src/crater/host.js`, when in `useHost.js`, how they look in `Hosts.jsx`.
  - **The owner wants the feeling of the obscure sports channel in Dodgeball,** more than the pack's usual style. Nothing in it is from the film: keep it that way, this is public.
  - **The voices are a default:** the owner said to wire it in without naming any. Two others for each host are recorded, in the owner's helper files.
  - **The picture in the README** is from before the hosts.
- **Music:** Sunburn FM, shared with Last Rocket Out. Does it get its own station?
- **Next to it, later:** a strip on the landing page.

**To find out by playing it**
- [ ] Do the commentators talk too much in a race, or too little? Can you hear them over the engines?
- [ ] Can you drive without looking at your phone? Is every swipe and tap what you meant?
- [ ] Do people get that hot is faster? Do they ride the red, or hold gas until they stall?
- [ ] Can you find your own buggy, with ten of them or on the dark track?
- [ ] Is the warning on the jump pad early enough? Do people look at it at all?
- [ ] Is it fair for the leader, with the help and the meteors?
- [ ] Is the Sky cow fun, and does it hit anybody?
- [ ] Are the sounds right, or too much with ten? Nobody has heard them yet.

## Still to hear: Total Panic and Team Panic
Everything agreed, and the order, is in `PLAN-total-panic.md`:
1. **Total Panic,** the tournament: **built Dec 25** (0.7.0), feedback still to come. The defaults chosen while building are in the plan.
2. **Team Panic,** teams: **built Dec 25** (0.8.0), feedback still to come. The defaults are in the plan too.
3. Host lines for both: **built Dec 25** (0.9.0), all 78 lines kept. Lily and Ruby coach a team each. See the build log.
4. A vote for the next game: parked Dec 26.

**To find out by playing Team Panic**
- [ ] Can everybody see who is with whom, on the TV and in the heat of the moment on a phone? Does anybody hit a teammate by accident?
- [ ] Is it fun that you can hit them at all?
- [ ] Captains: is picking on the phones fun or slow? Is Humans vs Bots a fair fight?
- [ ] Do games end too soon now that they stop with one team left (Hot Wire, High Moon, Last Rocket Out)?
- [ ] Total Panic with teams: is 5 extra for the winning team right?
- [ ] Hot Wire with 10 players: over 9 minutes with bots on Dec 25. It should be much shorter since Dec 26 (two wires). Is it?
- [ ] Is the truce in Mayday clear, or should it be left out with teams?

**To find out by playing Total Panic**
- [ ] Are the points fair: does first place run away with it, does the double last game decide too much?
- [ ] Are the standings on screen long enough (14 seconds, or the host moves on)?
- [ ] Is the end exciting, with everybody fainting one by one? Do the phones do it at the same time as the TV?
- [ ] Is Full too long for one evening?

## Prompt for the next chat

**Crater Crashers, after playing it:**
```
Read docs/HANDOFF.md, the box at the top of docs/SPEC-crater-crashers.md and docs/BUILD-LOG.md (the Crater Crashers entries). We played Crater Crashers with <number> people and it went like this: <feedback>. Suggest what to tune and stop so I can choose.
```

**Space Customs, after playing it:**
```
Read docs/HANDOFF.md, docs/SPEC-space-customs.md (the box at the top wins) and docs/BUILD-LOG.md. We played Space Customs with <number> people and it went like this: <feedback>. Suggest what to tune and stop so I can choose.
```

**The UFO game, after playing it:**
```
Read docs/HANDOFF.md, docs/SPEC-ufo.md and docs/BUILD-LOG.md. We played This UFO Will Blow with <number> people and it went like this: <feedback>. These host lines fell flat: <lines, or: none>. Suggest what to tune and stop so I can choose.
```

**Ugga Ugga, after playing it:**
```
Read docs/HANDOFF.md, docs/SPEC-ugga-ugga.md and docs/BUILD-LOG.md. We played Ugga Ugga with <number> people and it went like this: <feedback>. These host lines fell flat: <lines>. Suggest what to tune and stop so I can choose.
```

**After people have played:**
```
Read docs/HANDOFF.md and docs/SPEC-hot-wire.md (section 10 wins). Hot Wire with two wires went like this: <feedback>. Mayday with its hosts went like this: <feedback>. Suggest what to do next and stop so I can choose.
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
| Primal FM | Professor Nigel Fossil, Brenda and Nigel's dad on the phone |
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
- **AM and FM (Dec 26):** `band` in `stations.js`. FM is background music with DJs. AM is songs with words (AI generated, from the owner): `mayTalk` in `server/engine/radio.js` keeps DJs and hosts quiet. AM songs follow each other in the order of the list, or shuffled. Shuffle is per band.
- **A game always starts on FM** (`gameOnFm`, when it's picked and again when it starts), so its hosts can talk. The host can still switch during a game. The picker remembers AM.
- **Volume:** `volume` in the room, 0 to 10. `all` is a knob behind the limiter (`sound.js`), `music` only the radio (`music.js`), and 7 is the old loudness. The TV remembers both. Phones' own sounds don't change.
- **On the TV the radio is its own control** (`Radio.jsx`): under the mouse its face turns into the knobs, in the same place and size. The owner turned down a separate button with a pop-up panel: it covered the games.
- **What a game plays:** `music: '<station id>'` in its server mode, or leave it out for silence. `quietIn: ['LIVE']` lists phases with no music.
- **A station the host picks** sticks to that game for as long as the room is open. On/off is for the whole room, and the TV remembers it.
- **Loudness per moment:** `LEVEL` in `client/src/audio/music.js`. Full between games, lower during them.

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
All seven games are built. Last Rocket Out and High Moon get their real test together:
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
npm test                                 # 678 pass, needs Node 20+ (18 fails 160 of them)
```
- TV: `http://<PC address>:3003/tv`. Alone: crown, Dev mode, add bots, pick a game, "Start now" or "Open phone".
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

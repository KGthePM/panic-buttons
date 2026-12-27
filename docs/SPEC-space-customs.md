# Space Customs: Build Spec

A bluffing mode for Panic Buttons. Everyone is an alien smuggler at a space station checkpoint. Each round one player is the robot inspector, the others each pack 3 crates, and the crates roll along a conveyor belt on the TV toward the gate. The inspector has only a few searches and has to tap SEARCH before a crate passes the gate.

Name: Space Customs (working title, the owner likes it). Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

Pack: Panic Buttons. Built on the Panic Buttons engine. The board game Sheriff of Nottingham also has smugglers and an inspector; the conveyor belt timer, the clues and the tip-offs are ours, and so are all items, art and words.

> **Review, Dec 26, before building (this box wins over the text below)**
>
> The owner agreed to the numbered changes on Dec 26. No mockup: straight to Phase 1. The coin numbers come from a rough simulation (6 players, a guessed deck, made-up people), so check them again with the real simulator.
>
> **Agreed changes**
> 1. **Coins (section 7).** A catch pays the inspector the item's **full value**. The owner still pays a fine of half, rounded up; the rest comes from the station. **No bonus for unused searches.** With the old rules an inspector who reads faces a bit earned about 2 coins a round, and one who never searched earned 5. Now it's about 10 against 0. A wasted search still costs 3.
> 2. **The belt (section 3).** A new crate every **5 seconds**, not 3: the owner has to tap a claim and say it, then the inspector has to decide. **The belt stops while a searched crate opens,** about 3 seconds.
> 3. **7 or more players: two inspectors at one gate,** not two gates, or two people are lying at once. Both see the crate and either can search; whoever taps gets the coins or pays. They share the searches. **2 crates per smuggler** instead of 3. In Team Panic the two come from different teams where possible, or they'd wave their own team through.
> 4. **A new legal item, the space toaster:** 2 coins, medium, blocky. Without it, medium and blocky together could only be the black hole. It isn't in the art file yet.
> 5. **Every hand has at least one contraband item.** With the guessed deck about 15% of hands had none.
>
> **Two inspectors, worked out** (searches are a third of the crates, rounded up)
>
> | Players | Rounds | Smugglers | Crates | Searches |
> |---|---|---|---|---|
> | 7 | 4 | 5 (last round 6) | 10 (12) | 4 |
> | 8 | 4 | 6 | 12 | 4 |
> | 9 | 5 | 7 (last round 8) | 14 (16) | 5 (6) |
> | 10 | 5 | 8 | 16 | 6 |
>
> With an odd number the last round has one inspector, so everybody inspects exactly once.
>
> **Defaults chosen in this review, not discussed yet**
> - The pair shares one X-ray per round and both see the result. If one inspector drops, the other carries on alone.
> - At least two legal items in every hand too, so nobody is forced to smuggle three.
>
> **To watch in Phase 1**
> - **Length.** 5 seconds per crate makes 6 players the longest game: 15 crates a round, roughly 14 minutes. If the simulator agrees, give 6 players 2 crates each as well.
> - **Heavy and blocky is always the anvil,** so an X-ray can clear a crate for certain. Probably fine, as a reward for using it.
> - **Teams with 3 to 6 players** have one inspector, who can still go easy on their own team.
>
> **Settled while building Phase 1 (Dec 26)**
> - **6 players pack 2 crates each too:** 10 crates, 4 searches, about 10 minutes. With 3 it was 13.
> - **Contraband is worth more:** laser ducks 6, glowing eggs 8, space cow 10, black hole 14. With the old values careful smugglers won far more often than bold ones.
> - **Weights are per class, not per item:** light 20 kg, medium 45, heavy 90, up to 10% more or less. With its own weight a cow would sometimes be heavier than moon rocks can be.
> - **Smaller choices** are in the build log.
>
> **Decided Dec 27, with Phase 2 (wins over the numbers above)**
> - **Inspectors are a ratio** (the owner's idea): one for every three players, all at the same gate. 3 to 5 players: 1, 6 to 8: 2, 9 and 10: 3.
> - **3 players inspect twice.** 4 and up: once.
> - **7 players:** whoever is alone in the last round gets a short one, 1 crate per smuggler. 10 players go 3, 3, 2 and 2, so nobody is alone.
> - **Crates per smuggler:** 3, but 2 with 7, 8 or 10 players. 6 went back to 3, because two inspectors halve the rounds.
>
> | Players | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
> |---|---|---|---|---|---|---|---|---|
> | Inspectors | 1 | 1 | 1 | 2 | 2 | 2 | 3 | 3 |
> | Rounds | 6 | 4 | 5 | 3 | 4 | 4 | 3 | 4 |
> | Crates, searches | 6, 2 | 9, 3 | 12, 4 | 12, 4 | 10, 4 | 12, 4 | 18, 6 | 14, 5 |
> | Minutes (simulated) | 7.0 | 6.1 | 9.3 | 5.6 | 6.5 | 7.6 | 7.5 | 9.1 |
>
> **Questions for the owner (answered above)**
> - **3 and 4 players are short:** 3.5 and 6 minutes. Everybody inspects twice?
> - **7 and 8 players take 7 to 8 minutes,** just under the goal. 3 crates each instead of 2?
> - **An odd number (7 or 9):** whoever inspects alone in the last round has all the searches, and earns more than twice as much as each of a pair. Fewer searches for them?
>
> **Look**
> - **The hats come from `HATS` in `client/src/total/figures.jsx`,** by player color. The art file has only five, and not all on the right color.
>
> **Story ideas for the hosts** (Phase 4, next; script first, then an audition, see `GAME-HOSTS.md`). Decided Dec 27: the leads are new characters with new Pocket TTS voices, so the known names below are guests, one or two of them. See the handoff.
> - **Ruby** runs the smuggling ring. She's the one who posted Dante in his jar, so this is how he got through customs.
> - **Tank** is the guard who keeps searching the wrong crate. The space cow is Brisket, his own cow.
> - **The black hole in a jar** sits next to Dante in his jar, and Officer Beep can't tell them apart.
> - **Officer Beep** is new and needs a voice.

---

## 1. Pitch

"We're all alien smugglers trying to sneak stuff through space customs. Everyone secretly packs their crates. It can be boring legal stuff, or something illegal like a space cow, which is worth way more points. One of you is the robot inspector, and the inspector only gets a few searches. Catch someone with contraband and they go to space jail. Search a crate that's just socks and you pay them for wasting your time. Everyone takes a turn as the inspector."

- **Players:** 3-10. Bots allowed.
- **Length:** about 8-12 minutes. Each player is the inspector once.
- **Feel:** lying to your friends' faces, the whole room shouting "search it!", groans at a wasted search, a cheer when the cow gets through.
- **Scoring:** coins. Most coins at the end wins.

## 2. How the phones and TV are used

| Feature | Use | Notes |
|---|---|---|
| Touch | Smugglers: pick items, seal crates, tap a claim, one tip-off per game. Inspector: SEARCH, WAVE, one X-ray per round. | No typing, no motion, no mic. |
| Screen (phone) | Smugglers see their own hand and crates. The inspector sees the crate in the scan zone, scans left, the X-ray and any tips. | Never shows anyone else's crate contents. |
| TV | The belt, the gate, crate names, weights, claims, wiggles, space jail, coins. | Never shows what's in a crate until it is searched or the round ends. |
| Sound | Belt hum, crate thud, buzzer on a catch, sad trombone on a wasted search, a moo now and then. | All on the TV. |

## 3. Core loop (one round)

1. **Deal (5 s):** each smuggler gets 5 item cards from the deck (section 4) on their phone. The inspector's phone shows "You're the inspector. Watch their faces."
2. **Pack (30 s) [default]:** each smuggler puts 1 item in each of their 3 crates and taps SEAL. Leftover cards go back to the deck. Anyone who runs out of time gets random items packed for them.
3. **Belt:** all crates are shuffled into one line and roll toward the gate. A new crate enters the scan zone every 3 s [default]. The belt never pauses.
4. **At the gate:** while a crate is in the scan zone (2.5 s [default]), its owner's phone shows "Say what's inside" with claim buttons (section 6). The owner taps one and says it out loud. The TV shows "Sam says: clean socks". The inspector taps SEARCH or WAVE, or does nothing (counts as WAVE).
5. **Results:** a searched crate opens on the TV right away. Unsearched crates open in a quick reveal at the end of the round, one line per player: "Sam got a space cow through."
6. **Coins** are paid (section 7), then the next inspector.

**Crates and searches** [default]: each smuggler packs 3 crates. The inspector gets searches for about a third of the crates, rounded up:

| Players | Smugglers | Crates | Searches |
|---|---|---|---|
| 3 | 2 | 6 | 2 |
| 4 | 3 | 9 | 3 |
| 6 | 5 | 15 | 5 |
| 8 | 7 | 21 | 7 |
| 10 | 9 | 27 | 9 |

**Large groups** [default]: with 7 or more players, two inspectors work at once, each with their own gate and half the belt, so a game has half as many rounds. Each inspector still sees only crates heading to their gate.

## 4. Items (v1)

The deck has several copies of each. Legal items are more common than contraband.

| Item | Kind | Coins if it gets through | Weight | X-ray shape |
|---|---|---|---|---|
| Clean socks | Legal | 2 | Light | Flat |
| Star map | Legal | 3 | Light | Flat |
| Moon rocks | Legal | 2 | Heavy | Lumpy |
| Space anvil | Legal | 1 | Heavy | Blocky |
| Lava lamp | Legal | 2 | Medium | Glow |
| Laser ducks | Contraband | 5 | Light | Flat |
| Glowing eggs | Contraband | 6 | Medium | Glow |
| Space cow | Contraband | 8 | Heavy | Lumpy |
| Black hole in a jar | Contraband (rare) | 10 | Medium | Blocky |

Every X-ray shape and every weight class has at least one legal item and one contraband item, so no single clue gives the answer.

## 5. The three clues

**Claim out loud:** see step 4. Lying is allowed and expected. The claim buttons list every item name, so a smuggler can claim anything.

**X-ray peek:** once per round [default], the inspector can tap X-RAY on the crate in the scan zone. Their phone alone shows a blurry 1-second silhouette of its shape (Flat, Lumpy, Blocky, Glow). It doesn't use a search. The TV shows "X-RAY!" so everyone knows it happened, but not the result.

**Weight:** the TV shows each crate's weight as it rolls by, like "42 kg". Each item has a base weight and the shown number varies by about 10% [default], so two crates of the same item don't match exactly. Heavy legal items (moon rocks, space anvil) are there to bait searches.

**Wiggles:** any crate can wiggle or rattle for a moment, at random, about 1 crate in 5 [default]. Contraband and legal crates wiggle equally. It proves nothing; it's there to start arguments.

## 6. Tip-offs

Once per game, each smuggler can send a tip from their phone during the belt: pick another player's name, and the inspector's phone shows "Tip: check Sam's next crate." Tips are anonymous and can be lies. The TV shows "Someone tipped off the inspector" so the room knows. A player can't tip about themselves.

## 7. Coins [default]

Everyone starts with 10 coins.
- **Not searched:** the owner gets the item's coins.
- **Searched, contraband:** the item goes to space jail on the TV. The owner gets nothing for it and pays the inspector a fine of half its value, rounded up.
- **Searched, legal:** the inspector pays the owner 3 coins for wasting their time. The owner also gets the item's coins.
- **Inspector bonus:** 1 coin for each search left unused at the end of the round (rewards confidence).
- Coins can't go below 0. A player at 0 still plays.

## 8. Ending and results

After everyone has been inspector, the TV shows space jail (everything caught), then the coin ranking. Fun stats: biggest smuggler (most contraband through), best inspector (most coins earned from fines), most wasted searches, best liar (most false claims that got through). Total Panic: places by coins. Team Panic: each team's coins are added up (or averaged, as the host picks in Team Panic).

## 9. Characters

Reference art: `space-customs-characters.html` (save it in docs/ beside this spec and open it in a browser). It has the SVG for every character and item; reuse the shapes, don't trace them. Same thick ink outline style as the Total Panic figures (`client/src/total/figures.jsx`), player colors from `PLAYER_COLORS`.
- **Officer Beep, the robot inspector:** boxy blue-gray robot with a cap, a visor and an antenna light. The visor glows in the current inspector's player color and his chest name tag shows their name. Poses: **Idle** (at the gate), **X-ray** (scanner out, beam on the crate), **Caught one** (red siren, holding the jail ticket), **Wasted search** (visor red, steam from his head). With two inspectors at 7+ players there are two Beeps, one per gate.
- **Smugglers:** one alien per player, round head in their player color, two antennae, a tan trench coat, and the panic item they wear in Total Panic (hat, cone, saucepan, duck and so on). Name under them. Poses, shown on the TV in a lineup beside the belt: **Innocent** (whistling, when their crate is at the gate), **Sweating** (the moment after SEARCH is tapped, before the crate opens; see open question 6), **Busted** (hands up behind space jail bars), **Got away** (sunglasses, thumbs up, at the end-of-round reveal).
- **Items:** the 9 item icons in the art file are what pops out of a searched crate and what sits in space jail.

## 9b. Screens

### TV
- Station checkpoint: starry window, robot inspector at the gate, belt across the bottom, striped gate, space jail cell on the left, coins along the top.
- Each crate: owner's color and name, weight. In the scan zone: bigger, with the claim in a speech bubble.
- SEARCH: crate pops open, item flies out. Contraband: siren, item drops into jail. Legal: sad trombone, coins slide to the owner.
- Round reveal at the end, then "Next inspector: Jo".

### Phone
- Smuggler: hand of 5 cards, 3 crate slots, SEAL. During the belt: own crates in order with a "coming up" marker, claim buttons when one is at the gate, TIP button.
- Inspector: the crate in the scan zone huge, with name and weight; SEARCH (big, red) and WAVE; X-RAY; scans left as dots; latest tip.
- Everyone: Tap to arm (sound) and wake lock, as in the other modes.

### Accessibility
- Never by color alone: crates show names. Claims are shown as text on the TV as well as said out loud. Buttons at least 44 px.

## 10. Fairness and tech
- The server holds all crate contents. The TV and the inspector's phone get only names, weights, claims and wiggles until a crate is opened. Each smuggler's phone gets only their own crates.
- SEARCH counts if the server gets it while the crate is in the scan zone, with the same slow wifi allowance the other games use.
- A player who drops: their crates still roll, with random claims. If the inspector drops, their remaining crates are all waved through and their turn counts as done.
- Bots: smugglers pick a risk level (careful, normal, bold) and claim truthfully about half the time. Bot inspectors search by weight, tips and a dice roll, and use the X-ray on a heavy crate.

## 11. Engine notes
- Own server mode and client folder, like the other games, so it can be dropped without touching another game.
- Reuse the engine's room, lobby, players, colors, Tap to arm, Total Panic places and Team Panic.
- Items, weights, shapes and coins live in a data file so they're easy to tune.
- Log like the others: claims true or false, searches and results, X-ray uses, tips true or false, coins per round.

## 12. Ideas for later (not in v1)
- Host lines: Ruby Nightcap runs the smuggling ring, Tank is the guard who keeps searching the wrong crate.
- Bribes: slide coins to the inspector as your crate reaches the gate.
- Special crates: a crate that's always searched, a diplomatic crate that can't be.
- A radio station for the checkpoint.

## 13. Open questions for the owner
1. Coins or points on screen? (Coins [default].)
2. Wrong search pays 3 coins [default]. Too harsh or too soft?
3. Two inspectors at once with 7+ players [default], or one inspector and only some players get a turn?
4. Should claims also be tapped on the phone [default], or only said out loud?
5. Keep the name Space Customs?
6. Should the TV show the Sweating pose automatically when a smuggler's contraband is next (a free tell for the inspector), or never? Default: never automatic. Sweating shows only for the moment after SEARCH is tapped, before the crate opens, whatever is inside.

## 14. Build phases (one fresh session each)

Rules for every phase:
- **Start:** read `docs/HANDOFF.md`, `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Update `docs/HANDOFF.md`. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.
- The UFO game is built, so this can start any time. It needs nothing new from the engine.

### Phase 1: Game logic on the server
**Done when:** tests with bots play full games at 3, 6 and 10 players: dealing, packing (and auto-packing), the belt and scan zone, claims, SEARCH and WAVE, X-ray, tips, coins, two inspectors at 7+, drop-outs, and the end ranking.

```
Panic Buttons, new mode: Space Customs (bluffing). Read docs/HANDOFF.md, docs/BUILD-LOG.md and docs/SPEC-space-customs.md first (the box at the top wins).
This session is Phase 1 only: the game on the server, plugged into the Panic Buttons engine, with bots, tests and a simulator. No screens yet.
- Item data file (section 4), deck, deal 5 and pack 3, auto-pack on timeout.
- Belt: shuffled crate line, scan zone timing, SEARCH/WAVE with the slow wifi allowance, claims, weights with variation, random wiggles.
- X-ray (once per round), tip-offs (once per game), coins (section 7), inspector rotation, two inspectors at 7+ players.
- Each phone gets only its own crates; the TV and inspector never get contents before a crate opens.
- Bots for smugglers and inspectors (section 10). A simulator that reports average coins for careful, normal and bold smugglers and for inspectors.
- Tests: full games at 3, 6 and 10 players, a test that no crate contents reach the TV or another phone early, and drop-outs.
Run all modes' tests, update the build log and the handoff, commit, and stop.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 5+ phones) from the menu to the ranking, with sounds.

```
Panic Buttons: Phase 2 of Space Customs. Read docs/HANDOFF.md, docs/BUILD-LOG.md (the Phase 1 entry) and docs/SPEC-space-customs.md: the box at the top (it wins), sections 2, 5, 6, 9 and 9b, and open docs/space-customs-characters.html for the art.
This session is Phase 2 only: the screens and sounds.
- Add it to the game list. It is game nine and the TV menu is laid out for eight, so give the menu a new layout.
- TV: checkpoint, belt, gate, crates with names, weights and claim bubbles, wiggles, X-RAY and tip banners, search animations, space jail, end-of-round reveal, final ranking and stats.
- Phones: smuggler hand, crate slots, SEAL, claim buttons at the gate, TIP; inspector big crate view, SEARCH, WAVE, X-RAY silhouette, scans left, latest tip.
- Sounds: belt hum, thud, siren, sad trombone, moo.
Play a full game in tabs. Fix what you find, update the build log and the handoff, commit, and stop.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 6 and 10 players) with no errors, and the build log has a short game night checklist.

```
Panic Buttons: Phase 3 (last) of Space Customs. Read docs/HANDOFF.md and docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play games in tabs with 3, 6 and 10 players. Tune belt speed, scan zone time, coins and the deck so careful and bold smuggling both pay off sometimes, and wasted searches hurt but don't ruin a game.
- Check readability across a room: names, weights and claims on the TV. Check a player dropping and rejoining, and the inspector dropping.
- Make sure every mode still starts from the menu and all tests pass.
Update the build log with a "ready for game night" checklist and the handoff, commit, and stop.
```

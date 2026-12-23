# Don't Move: Build Spec

A tense, physical race with one button. Hold to run toward the guard, and let go before it turns around. Anyone still holding when it looks is caught.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

> **Review, Dec 22 (this box wins over the text below)**
>
> **Fixed gaps, built in Phase 1**
> - **Rounds could last forever:** back to the start on every catch, and no time limit. A round now ends after 100 seconds, and whoever got farthest takes it.
> - **How long is the street?** The spec didn't say. It takes about 34 seconds of nonstop sprinting, which makes rounds about a minute and games about 6 (measured with simulated players).
> - **Spotters only exist in Sudden Death.** A race ends the moment someone reaches the guard, so nobody "finishes early". Anyone who walks in during the final is a Spotter too.
> - **Standing still paid:** someone who never pressed could take points and the Cold Feet bonus. Never leaving the start line now scores nothing, and Cold Feet needs at least half the street. It only counts in races.
> - **Points:** 6th place and lower get 1. Level players share the place. Sudden Death is 10, 8, 6, 4, 2 (the winner's +10 is the doubled 5, not on top of it).
> - **Everyone caught in the same look in Sudden Death:** the one who got farthest wins.
> - **Slow wifi:** you're only caught when your own phone reports the finger was still down after the look began. A phone that goes silent while running stops and is safe, even in Sudden Death.
> - **The 100 ms grace** also covers pressing a hair before the guard looks away. You don't move during it.
> - **A finish just before the look** beats being caught. Two at almost the same moment: the earlier one wins, not the faster wifi.
> - **Whistle:** it works only while the guard's back is turned. At any other time the tap does nothing and isn't used up. After a whistled fake, the next turn is always real. Its point is added when the final is over, because it would show who blew it. It also works in Gentle mode, or Spotters would have nothing to do.
> - **Phones that are away when Sudden Death starts** aren't in it. They'd win by not being there.
> - **Pause:** everyone stops unharmed and has to press again. The guard starts over with full notice.
> - Overall tie after "caught the fewest times": they share the win.
> - Wake Lock needs HTTPS, so phones use the pack's silent video instead.
>
> **Added Dec 23, after two playtesters played it twice**
> - **Difficulty** replaces the Gentle switch: Gentle, Normal, Hard. Hard looks about twice as often: its back is turned for 0.7 to 3 seconds and it looks for 1.2 to 2.5. Warnings are 0.6 to 0.45 s. Not shorter: the server log shows two playtesters need 0.41 to 0.46 s to let go. Numbers: `LEVELS` in `server/modes/dont-move.js`.
> - **The Whistle makes the guard really turn round** (it was a fake), within 1.5 s but never sooner than it could by itself. Nobody is told before it looks, then the TV shows "Whistle!", never who. In races every catch earns one, at most one at a time, gone when the race ends. In Sudden Death each Spotter has one, as before.
> - Catching anyone but yourself with it gives +1.
> - **Speed boost:** the closest call of a round runs twice as fast in the next round (`BOOST`) until the guard first looks, also in Sudden Death. The first turn never comes within 2 seconds.
> - **Laser:** the guard zaps whoever it catches.
>
> **Extra hard (Dec 23, the owner finds Hard more fun than Normal)**
> - Warnings 0.5 to 0.4 s, 1 fake in 3, back turned for 0.6 to 2.8 s, looks of 1 to 2 s. two playtesters let go after about 0.40 s by now, plus 0.1 s of grace, so 0.4 s is the floor.
> - Simulated at their speed, six players: caught 0.8 to 2.7 times a race (Hard 0.7 to 1.2), about 1 race in 5 runs out of time. Average players get caught 4 to 11 times a race: not for guests.
>
> **Handicap (Dec 23, the owner's idea)**
> - A setting, off at first. Between rounds, whoever is last overall picks somebody on their phone, who can't run for the first 3 seconds of the next round (`LOCKOUT`), Sudden Death included.
> - Last: the lowest score, then caught the most, then luck. While everybody is level nobody picks. 10 seconds to pick; no pick, no lock.
> - A finger that's already down runs as soon as the lock ends. If the guard is turning or looking right then, the lock lasts until it looks away, so nobody gets caught by it.
>
> **Items (Dec 23, the owner's idea: Mario shells for long sprints)**
> - A setting, on at first. A run of 3 seconds without stopping wins an item (2 on Hard, 1.7 on Extra hard: `sprint` in `LEVELS`). One per run, one at a time, kept through a catch, gone after the round. The phone shows how close you are, the TV shows who has what.
> - **Tire:** knocks over whoever is just ahead for 1.2 s (`STUN`), or the closest one behind if you lead. If the guard is busy when they're up, they stay down until it looks away, so a tire never gets anyone caught.
> - **Rocket:** 3 times as fast for 2 s (`ROCKET`). You can still get caught.
> - **Mirror:** works by itself. The laser bounces off once and you stay where you are, also in Sudden Death.
> - Further back means more tires and rockets. Mirrors are rare on purpose: when they were common, simulated players got caught about 70% less, and Hard wasn't hard any more. With items as they are, the owner's speed on Hard is caught 0.4 to 0.7 times a race (0.6 to 1.2 without).
>
> **For Phase 2**
> - Long presses: block text selection, the context menu and the magnifier, or phones will interrupt the hold. Make the whole screen the button, and keep holding if the finger slides.
> - Two fingers: still running until the last one lifts.
> - A finger already down at Go counts from Go. After a catch, a pause or a `move:stop`, it must come up first.
> - The host's crown needs the same press-and-hold as in Sewer Slap.
>
> **Kept as written** (section 11), until real people have played it: back to the start when caught, Sudden Death, the Whistle, fakes 1 in 4, the name Night Watchman. Warnings stay at 1.0 to 0.6 s. Shorter ones were simulated: they hardly bother quick players, but slow ones got caught about 6 times in one round.

Pack: Panic Buttons (decided).

---

## 1. Pitch

At the end of the street stands the Night Watchman, a tall old security robot with one big searchlight eye. When its back is turned, everyone runs. When it starts to turn, every phone flashes red. Let go in time and you freeze. Keep running and the searchlight catches you.

The guard is our own character. Don't copy any show's doll, music or look.

- **Players:** 3-10.
- **Length:** about 6-8 minutes: 4 race rounds and a Sudden Death final **[default]**.
- **Feel:** dead silence, then gasps, then everyone yelling at whoever got caught.

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | One big button. Holding it means running. Lifting your finger means stopping. | Use pointerdown and pointerup. Also treat pointercancel and the page losing focus as letting go. |
| Screen | Green while the guard's back is turned, red flash when it starts turning, grey when you're caught. | Readable at a glance in your hand. |
| Sound | Footsteps while you run, a warning siren when it turns, a spotlight "thunk" when someone is caught. | Same "Tap to arm" sound unlock as Hot Wire. |
| Vibration | Short buzz on the warning. | Android only. Never rely on it. |
| Keep screen awake | Phones stay on for the whole game. | Screen Wake Lock, same helper as Hot Wire. |
| Motion sensors | Not used. | Touch only, so every phone works the moment it joins. |

## 3. A race round, step by step

1. **Line up:** the TV shows every player at the start line in their color. The guard stands at the far end, back turned.
2. **Run:** hold the button to move forward. Moving speeds up the longer you keep holding, from a walk to a sprint over about 1.5 seconds **[default]**. Letting go stops you at once, and the next run starts at walking speed again. That's the risk: short taps are safe but slow.
3. **Warning:** the guard starts to turn. Every phone flashes red, the siren plays, and the TV shows the guard rotating. The warning lasts about 1.0 second at the start of the game, shrinking to 0.6 seconds by the final **[default]**.
4. **Look:** the guard faces the room for 2-4 seconds **[default]**. Anyone holding at the moment it faces, or who touches during the look, is caught.
5. **Caught:** the searchlight hits them on the TV. In race rounds, a caught player goes back to the start line. Their phone goes grey for the rest of the look.
6. **Back turned:** the guard turns away again, phones go green, and everyone runs.
7. **Finish:** the first player to reach the guard taps it out and the round ends. Players score by how far they got.

### Fake turns

The guard sometimes twitches like it's about to turn, then doesn't. Phones flash a yellow "?" instead of red, with a different, shorter sound. Letting go on a fake is safe but costs time. About 1 in 4 warnings is a fake **[default]**, and fakes never come twice in a row.

### Pace

The timing between turns is random, 2 to 6 seconds **[default]**, and the server never tells phones when the next turn comes. Later rounds lean toward shorter gaps.

## 4. Sudden Death final

- After the race rounds, the TV announces **SUDDEN DEATH**.
- Same race, but caught means out. Out players' phones go grey and they become Spotters (below).
- The last player standing, or the first to reach the guard, wins the final.
- The final is worth double points **[default]**.

## 5. Spotters

Players who finish a race round early or are out in Sudden Death become Spotters, so nobody sits bored.

- Once per round, a Spotter can tap **Whistle**. It makes the guard do one extra fake turn within the next 2 seconds.
- The TV shows a whistle icon but not who blew it.
- A Spotter whose whistle makes someone let go and get caught on the next real turn gets +1.

## 6. Scoring

- **Race rounds:** first to the guard gets 5, then 4, 3, 2, 1 by distance for the rest **[default]**.
- **Sudden Death:** double points by finishing order, winner +10.
- **Bonuses:** +1 for a "Cold Feet" round where you're never caught. +1 to a Spotter for a whistle catch.
- Ties: whoever was caught the fewest times overall.

## 7. Screens

### TV
- **Lobby intro:** an empty street at night. The Night Watchman stands with its back turned, its searchlight sweeping. Each player who joins appears at the start line, and the searchlight flicks toward them.
- **Race:** a side or slightly top-down view of the street, one lane per player in their color, the guard at the end. Players' figures run, then freeze mid-step.
- **Warning:** the guard's head starts to rotate, the light swings, the screen edge flashes red.
- **Caught:** the light locks on, a big "CAUGHT" over that player, and they get dragged back to the start.
- **Fake:** the guard twitches, a yellow "?" over its head.
- **Between rounds:** standings and a replay of the closest call: the player who let go latest without getting caught.
- **End:** winner, then fun stats: most caught, closest call, most fakes fallen for.

### Phone (racer)
- **Running:** green screen, big "Hold to run" button, a small progress bar for your distance and your place.
- **Warning:** red flash and "LET GO". A yellow "?" for a fake.
- **Caught:** grey, "Caught", until the guard turns away.
- **Finished:** "You made it" and your place.

### Phone (Spotter)
- A **Whistle** button that unlocks once per round, and a mini view of the race.

### Accessibility
- The warning always uses both color and a big word (LET GO or ?), plus its own sound.
- A host setting for **Gentle mode**: warnings 50% longer and no fakes.

## 8. Fairness and timing

- The server owns the guard: when it turns, fakes, how long it looks.
- Use the same clock sync as Sewer Slap. The server sends "warning starts at time T, guard faces at time F" a little ahead, so phones and the TV show it together.
- Phones send every press and release with their synced timestamp. The server decides who was holding at time F.
- **Grace:** a release up to 100 ms after F still counts as safe **[default]**, to cover small timing differences. Log how often grace is used per phone, so playtests can tune it.
- Position is worked out on the server from the press and release times, not sent by phones.
- **Reconnect:** a phone that drops counts as let go, so it's safe but stops. It rejoins where it was.
- **Stuck finger:** if a phone reports holding for more than 15 seconds without a release, treat it as let go (prevents a stuck touch).

## 9. Engine notes for the builder

Build this after Sewer Slap so the clock sync and scheduled events already exist.

1. **Press-and-release events** with synced timestamps.
2. **Server-side movement:** distance from hold time with the speed-up curve.
3. **Scheduled guard events** sent ahead, never revealing the next turn time early.
4. **Spotter role** reusing Hot Wire's Spark pattern.

## 10. Ideas for later (not in v1)

- **Obstacles:** puddles that slow you, a ledge you have to stop on.
- **Two guards:** one at each end, for big groups.
- **Theme skins:** a museum guard, a dragon guarding treasure, a teacher at the front of class.

## 11. Open questions for the owner

1. Caught in race rounds = back to start. OK, or lose half your distance?
2. Sudden Death final with elimination: keep it?
3. Spotter Whistle: fun, or too mean?
4. Fakes 1 in 4: right amount?
5. Name the guard: Night Watchman, or something else?

---

## 12. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays a full game: race rounds with real and fake turns, catches, finishes, Spotter whistles, Sudden Death eliminations and a winner.

```
New mode: Don't Move. Read docs/SPEC-dont-move.md and docs/BUILD-LOG.md first. Build it after Sewer Slap, since it reuses the clock sync and scheduled events.
This session is Phase 1 only: Don't Move on the server, plugged into the shared engine. No screens yet.
- Press and release events with synced timestamps (treat cancel, lost focus, a drop or a 15-second hold as let go).
- Movement worked out on the server from hold time with the walk-to-sprint curve in section 3.
- The guard: random gaps, warnings that shrink over the game, fake turns (1 in 4, never twice in a row), the look, catches with a 100 ms grace. Send guard events ahead with times; never send the next turn time early.
- Race rounds (caught = back to start), Sudden Death (caught = out), Spotters with one Whistle per round, scoring in section 6, Gentle mode.
- Write a full-game test with fake players, including releases right at the edge of the grace window.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 4+ phones) from the lobby to the winner screen, with sounds.

```
Phase 2 of Don't Move. Read docs/BUILD-LOG.md first, then docs/SPEC-dont-move.md sections 2, 7 and 9.
This session is Phase 2 only: the screens and sounds.
- Host can pick Don't Move from the mode menu, with a Gentle mode toggle.
- Phone: Tap to arm, wake lock, the big hold button, green/red/yellow/grey states with the words LET GO and ?, distance bar and place, finished screen, Spotter screen with Whistle.
- TV: lobby intro with the Night Watchman (our own design, a tall old security robot with one searchlight eye), lanes in player colors, running and frozen figures, turning animation, CAUGHT and drag-back, fake twitch, closest-call replay, Sudden Death title, end stats.
- Sounds: footsteps, siren, fake twitch, spotlight thunk, whistle. Small free files or Web Audio.
Play a full game in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 6 and 10 players) with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of Don't Move. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play 3 games in tabs with 3, 6 and 10 players. Fix bugs, timing that feels unfair and anything hard to read from across a room.
- Check that phones and the TV show the warning at the same moment, and log how often the grace window is used per phone.
- Check drops, rejoins and a stuck touch.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist, and stop. Report to the owner.
```

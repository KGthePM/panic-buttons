# Mayday: Build Spec

A co-op mode for the action pack. The whole room crews one sinking ship. Every phone is a station, and every fix needs two people to talk, because the info one person needs is on someone else's phone.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

Pack: Panic Buttons. Built on the Panic Buttons engine, separate from the earlier project.

---

> **Review, Dec 22, before building (this box wins over the text below)**
>
> **Decided by the owner**
> 1. **Fires need a caller.** The player whose station is burning sees it and yells for the Firefighter.
> 2. Fires never start at the Firefighter's own station.
> 3. With 7 or more players, either Patcher can fix a Middle leak.
> 4. Mayday has its own four code shapes (circle, square, triangle, star). Hot Wire no longer has any.
> 5. **A sea monster can rise dead ahead** (the owner's idea). It gives the rudder's Center a use.
> 6. Shooting and how pumping works were left to Claude, below.
>
> **Sea monster**
> - The Lookout sees it and yells "Monster!". The Helm steers to Center, which aims the cannon on the bow. The Lookout taps a big **Fire** button.
> - **No separate gunner.** The Lookout only talked before, so the cannon gives them something to do, and it works from 3 players. With two Lookouts, both see it and either can fire.
> - The shot hits only if the rudder is at Center when the tap arrives. Otherwise it splashes and the cannon reloads for 1 second, so mashing doesn't help.
> - Hit: it dives. Not hit in time: same as a missed wave, +12% water and one sailor knocked down.
> - Notice: 10 / 5 / 4 seconds on Calm Seas / Rough / Hurricane. It takes longer than a wave because two people have to act.
> - 1 in 3 waves is a monster instead. For how many problems run at once, and for clashing with rocks, it counts as a wave.
> - The Fire button only shows while there's a monster.
> - **It's a secret too:** until it's hit or lands, the TV shows the same dark shape as for a wave, and the Lookout's phone plays the same horn. The TV's countdown ring has no numbers, so the longer notice doesn't stand out.
> - Our own monster design. "Monsters hit" goes into the crew stats, for the Lookout and the Helm.
>
> **Pumping**
> - **Hold to pump** is at the bottom of every phone all the time, not only when idle.
> - While you hold, everything else on your station is hidden, info and buttons. Let go and it's back at once. So everyone chooses between pumping and watching, including the Lookout, Radio and Navigator, who otherwise pump for free.
> - Alerts still get through: the sound plays and the screen flashes, without saying what it is.
> - Water never goes below 0%.
>
> **Balance** (a rough simulation with guessed crews: 3 and 4 players sank almost every game, average crews of 7 and 8 were always rescued)
> - **Pumping is shared:** 2% per second when the whole crew holds, split evenly. That's still 0.5% each with 4 players.
> - **Problems follow the crew size.** Pause = how long after a problem ends before the next one takes its place.
>
>   | Players | At once, storms 1 / 2 / 3 | Pauses |
>   |---|---|---|
>   | 3 | 1 / 2 / 2 | x1.5 |
>   | 4 | 1 / 2 / 2 | x1 |
>   | 5 | 1 / 2 / 3 | x1.5 |
>   | 6 | 1 / 2 / 3 | x1 |
>   | 7 | 2 / 3 / 3 | x1.25 |
>   | 8 | 2 / 3 / 3 | x1 |
>
>   Base pauses: 3-6 s, 2-5 s and 1-3 s in storms 1, 2 and 3. These replace "leaks every 8-12 seconds". Leaks are picked twice as often as fires or rocks, waves (monsters included) 1.5 times. At most one wave, one rock, one fire, and one leak per spot. Sets of waves in storm 3 come one after the other.
> - In the simulation this rescues an average crew 65-85% of the time on Rough, at every size. `scripts/sim-mayday.mjs` runs the real rules, monsters included, and gives about the same: 67-88%. Calm Seas is 95-100%, Hurricane 23-40%.
> - **Difficulty:** storms are always 75 seconds.
>
>   | | Wave notice | Rock notice | Fire spreads after | Pauses |
>   |---|---|---|---|---|
>   | Calm Seas | 6 s | 10 s | 16 s | x1.5 |
>   | Rough | 3 s | 5 s | 8 s | x1 |
>   | Hurricane | 2.5 s | 4 s | 6 s | x0.7 |
>
> **Fixed gaps: rules**
> - **Rocks:** steer away. Rock left needs Right, rock right needs Left. Center gets hit too, or the Helm could park there and ignore the Navigator.
> - **Rock and wave clash:** in storms 1 and 2 they hit at least 1.5 seconds apart, so a good Helm can do both. In storm 3 they may truly clash.
> - **Finding the fire:** the Firefighter's phone says "Fire!" but not where, and lists the stations. Tapping the right one shows the flames. A wrong one costs 1.5 seconds, or tapping through the list would beat listening. The TV shows smoke over the ship, never which station.
> - **Smoke** hides information as well as buttons, or it wouldn't bother the Lookout or Radio. No pumping either. It stays on that one station until the fire is out.
> - **Codes** are checked when the last color is tapped. A new code clears whatever was already tapped, also on the other Patcher's phone.
> - **Leaks have no time limit,** so no countdown ring on the TV. Everything else has one.
> - **End of a storm:** open problems vanish, unfinished waves, monsters and rocks do no damage, smoke clears. Nothing starts that couldn't land before the end.
> - **Calm:** water drops by 20 points (50% becomes 30%), not by a fifth. Stars use the water at the end of storm 3, before any drain.
> - **Knocked down:** never someone who's away. If their finger is still on the pump afterwards, they carry on pumping.
> - **Pause** hides all station info, or the Radio could read out codes at leisure. Everything resumes with the time it had left.
> - **"Most waves called right"** can't be measured, because the phones don't hear anyone. Count waves taken well while you were Lookout or Helm. Fastest patch names both the Radio and the Patcher.
> - **Host ends the game early:** neither rescued nor sunk, no stars.
>
> **Fixed gaps: people**
> - **Stations need an intro.** Before storm 1 too, show the swap reveal, then your station and its job in a few words for at least 5 seconds. It happens inside the 10 seconds of calm.
> - **Swap:** everyone gets a different job from last time, and no job twice in a game where possible. A second Patcher or Lookout counts as the same job.
> - **At each swap, stations go only to phones that are there,** using the table for that number. So nobody stays missing for more than one storm.
> - **Reassign:** the server picks who takes over, one station at a time, keeping talking pairs apart. With 3 players a dropped Helm has to be split: the Radio can steer but not patch, the Lookout can patch but not steer. Their phone shows both stations. The owner gets it back on return.
> - **Down to 2 players:** Lookout + Radio and Helm + Patcher still works. With 1 left at a swap, the game ends.
> - **Latecomers,** and anyone back after a swap dealt them out, pump until the next swap. A ninth player waits for the next game.
>
> **For Phase 2**
> - **Keep the secret on the TV.** A wave at one edge of the screen gives away its side, so it rises behind the ship. Sailors must not point, look or tap colors in a way that tells. After a hit the side can be shown.
> - **Three color systems is too many.** Colors in codes mean codes, sailor colors mean players. Stations get an icon and a name, no color of their own.
> - **Hold to pump** works like Don't Move's hold: block long-press menus, and the server stops the pump if the phone goes silent.
> - Flames stay clear of the host's crown and the screen edges.
> - The last 10 seconds of storm 3, and water above 80%, need their own sound.
> - The pack's silent video replaces Wake Lock, and the Join tap turns sound on, so "Tap to arm" only shows after a reload.
>
> **Kept as written** until people have played it: 3 storms of 75 seconds, the station swap, rocks from 6 players, stars. A game is about 4 to 5 minutes, not 5-6.

Pack: Panic Buttons. Built on the Panic Buttons engine, separate from the earlier project.

---

> **Decided Dec 22, before building. These win over the sections below.**
> 1. **Fires need a caller.** The player whose station is burning sees it and yells for the Firefighter.
> 2. Fires never start at the Firefighter's own station.
> 3. With 7 or more players, either Patcher can fix a Middle leak.
> 4. Mayday has its own four code shapes (circle, square, triangle, star). Hot Wire no longer has any.
>
> Watch in the playtest: is Center ever useful on the rudder, and is pumping too easy for stations that only talk? Both were left as written on purpose.
> The game adds up to about 4 minutes (3 x 75 s plus breaks), not 5-6.

## 1. Pitch

A storm hits your little ship. Leaks spring, waves roll in, and the water keeps rising. A rescue boat is on its way. Keep the ship afloat through 3 storms until it arrives.

- **Players:** 3-8.
- **Length:** about 5-6 minutes: 3 storms of 75 seconds with short calm breaks **[default]**.
- **Feel:** everyone yelling colors and directions at each other, then a huge cheer or groan at the end.
- **Win or lose together.** No player scores.

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | Big buttons only: color code pads, left/center/right rudder, hold-to-pump, tap flames. | No typing, no motion. |
| Screen | Each phone shows only its station's info and controls. | Private info never appears on the TV. |
| Sound | Station alerts (wave horn for the Lookout, radio static for the Radio), clunk on a fix, splash on a hit. | Same "Tap to arm" sound unlock as Hot Wire. |
| Keep screen awake | Phones stay on the whole game. | Screen Wake Lock helper. |

## 3. Stations

Each station has one job and some info only it can see.

| Station | Sees | Does |
|---|---|---|
| **Lookout** | Incoming waves: which side (left or right) and a 3-2-1 countdown. | Yells it to the Helm. |
| **Helm** | Only the rudder. | Sets the rudder Left, Center or Right. Must point into each wave when it hits. |
| **Radio** | A short color code for every open leak, labeled Bow, Middle or Stern. | Reads codes out to the Patcher. |
| **Patcher** | Which spots are leaking, but not the codes. | Picks the spot, then taps the 3-4 color code. |
| **Firefighter** (5+ players) | Flames on their phone when a fire starts. | Taps out each flame before it spreads. |
| **Navigator** (6+ players) | Rocks ahead and which side. | Yells it to the Helm. Rocks and waves can clash, so the Helm has to choose. |

**Pump (everyone):** when your station has nothing to do, a big **Hold to pump** button shows. Holding drains water slowly. While you hold, your station buttons are hidden, so you have to let go to work.

### Stations by player count **[default]**

| Players | Stations |
|---|---|
| 3 | Lookout, Helm, Radio. The Helm also patches (Radio still has the codes). |
| 4 | Lookout, Helm, Radio, Patcher |
| 5 | + Firefighter |
| 6 | + Navigator |
| 7 | + second Patcher (Bow side / Stern side) |
| 8 | + second Lookout (one watches left, one right) |

Two stations that need to talk are never given to the same person.

## 4. Problems

All problems are timed by the server. The TV shows that each one exists and how long is left, never the details.

- **Wave:** Lookout sees it 3 seconds ahead. If the rudder doesn't point into it when it hits: +12% water and one random sailor is knocked down (their phone freezes for 2 seconds). Rudder right: no damage, and the TV shows a satisfying crest.
- **Leak:** appears at Bow, Middle or Stern. Each open leak adds about 1% water per second. The Radio sees a 3-color code (4 colors in storm 3). Patcher picks the spot and taps the code. Wrong code = new code, no other penalty.
- **Fire (5+):** starts at a station. The Firefighter's phone shows 3-5 flames that flicker around; tap each. Unfought for 8 seconds, it spreads: the station it's on gets "smoke" and that player's buttons go dark until it's out.
- **Rocks (6+):** Navigator sees them 5 seconds ahead. Wrong rudder when they pass = +15% water.

### Water and sinking
- Water starts at 0%. At 100% the ship sinks and the game ends.
- Pumping drains about 0.5% per second per person holding **[default]**.
- The ship tilts on the TV as water rises past 50%.

### Pace
- Storm 1: one problem at a time, gentle.
- Storm 2: two at a time, leaks every 8-12 seconds.
- Storm 3: three at a time, 4-color codes, waves come in sets.

## 5. Between storms

- 10 seconds of calm: the water drains by 20% **[default]** and the TV shows the rescue boat closer.
- **Station swap:** a slot-machine reveal on the TV and phones gives everyone a new station, so nobody gets comfortable.

## 6. Ending and results

- **Rescued:** if the ship is afloat when storm 3 ends, the rescue boat pulls up.
- **Stars:** 3 stars if water is under 30%, 2 under 60%, 1 otherwise.
- **Sunk:** the ship slowly goes under and the crew waves goodbye.
- **Crew stats:** fastest patch, most water pumped, most waves called right, who got knocked down most. Light ribbing, no individual winner.
- **Difficulty setting:** Calm Seas, Rough, Hurricane **[default: Rough]**. Changes problem rate and timers.

## 7. Screens

### TV
- **Lobby intro:** a small ship at a dock, clouds gathering. Each player who joins appears as a sailor in their color on deck.
- **Storm:** side view of the ship on rolling waves. Each sailor stands at their station with their name. Their sailor animates when they act.
- **Problems:** spraying water at a leak spot, flickering fire, a dark wave rising at the screen edge (no side shown), rocks as a vague shadow. Each has a small countdown ring.
- **Water:** the water line inside the hull, rising. The ship lists past 50%.
- **Rescue:** a timer and a rescue boat creeping closer on the horizon.
- **Hits:** the screen rocks, a sailor tumbles. Fixes get a clunk and a little sparkle.
- **Swap:** slot-machine station reveal.
- **End:** rescue cheer with stars, or a slow sink, then crew stats.

### Phone
- **Station header:** your station name, icon and color at the top, always visible.
- **Lookout / Navigator:** a big arrow left or right with a countdown, and an alert sound.
- **Helm:** three big buttons, Left / Center / Right, with the current one lit.
- **Radio:** a list of open leaks with their spot and color code (colors plus shapes).
- **Patcher:** three spot buttons (Bow, Middle, Stern) lit when leaking, then a 2x2 color pad.
- **Firefighter:** flames moving around the screen to tap.
- **Pump:** a big Hold to pump button when idle.
- **Knocked down / smoke:** grey screen with a short message.

### Accessibility
- Every color in a code also has a shape (circle, square, triangle, star), the same set as Hot Wire.
- Calm Seas difficulty doubles timers.

## 8. Fairness and tech

- The server owns problems, timers, water and codes.
- Each phone gets only its own station's private data. The TV gets only what everyone can see. Write a test that checks this.
- Phones send taps. The server checks codes and rudder position at the moment a wave or rock hits.
- **Reconnect:** a dropped player's station is unstaffed and its problems keep coming. The host can tap **Reassign** to give it to someone else. They rejoin on their station.

## 9. Engine notes for the builder

1. **Role assignment by player count**, with the rule that paired stations never go to one person.
2. **Per-role private views** (from the Panic Buttons engine).
3. **Problem queue** with server timers, several live at once.
4. **Shared resource:** the water level, updated a few times a second to the TV.
5. **Station swap** between storms.

## 10. Ideas for later (not in v1)

- **Saboteur variant:** one secret crew member wants the ship to sink.
- **Other ships:** a spaceship, a submarine, a pizza truck. Same game, new art and problems.
- **Captain:** an extra role who sees everything but can't touch anything, only shout.

## 11. Open questions for the owner

1. 3 storms of 75 seconds: right length?
2. Station swap between storms: keep it?
3. Should the Pump be everyone's idle job, or its own station?
4. Rocks and the Navigator from 6 players: too much for the Helm?
5. Stars for how well you did, or just rescued / sunk?

---

## 12. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays full games at 3, 5 and 8 players: stations assigned correctly, waves, leaks, fires, rocks, pumping, knockdowns, smoke, swaps, and both a rescue and a sinking.

```
New mode: Mayday (co-op). Read docs/SPEC-mayday.md and docs/BUILD-LOG.md first.
This session is Phase 1 only: Mayday on the server, plugged into the Panic Buttons engine. No screens yet.
- Station assignment by player count from section 3. Paired stations (Lookout/Helm, Radio/Patcher, Navigator/Helm) never go to one person.
- Problems from section 4 with server timers: waves (checked against the rudder when they hit), leaks with color codes, fires that spread and cause smoke (5+), rocks (6+). Several live at once, pace by storm.
- Water level, pumping from any idle player, knockdowns, sinking at 100%.
- 3 storms, calm breaks with drain, station swap, rescue, stars, crew stats, difficulty setting.
- Each phone gets only its station's private data; the TV gets only public data.
- Write full-game tests at 3, 5 and 8 players, plus a test that no private data (codes, wave sides, rock sides, monsters, which station is burning) ever reaches the TV or the wrong phone.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 5+ phones) from the lobby to the ending, with sounds.

```
Phase 2 of Mayday. Read docs/BUILD-LOG.md first, then docs/SPEC-mayday.md sections 2, 7 and 9.
This session is Phase 2 only: the screens and sounds.
- Host can pick Mayday from the mode menu, with the difficulty setting.
- Phone: Tap to arm, wake lock, station header, each station's screen from section 7, Hold to pump when idle, knocked-down and smoke screens. Colors always come with shapes.
- TV: dock lobby with sailors joining, side view of the ship with each player's sailor at their station, problems without details, countdown rings, water line and listing, rescue boat on the horizon, hit and fix animations, slot-machine station swap, rescue or sink ending, crew stats.
- Sounds: wave horn, radio static, clunk, splash, fire crackle, rescue horn. Small free files or Web Audio.
Play a full game in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 5 and 8 players) on each difficulty with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of Mayday. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play games in tabs with 3, 5 and 8 players on Calm Seas, Rough and Hurricane. Tune problem rates so Rough is winnable but tense. Fix bugs and anything hard to read on a phone or across a room.
- Check a player dropping mid-storm, the Reassign button and rejoining.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist, and stop. Report to the owner.
```

# Last Rocket Out: Build Spec

Musical chairs on a melting planet. While the volcano erupts, nobody can move. When the lava goes calm for a moment, rocks bob up and everyone races to tap one. There's always one rock too few, and the last jump is onto the escape rocket's only seat.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

> **Review, Dec 23, before building (this box wins over the text below)**
>
> Numbers come from a rough simulation with the reaction times and wifi delays in the server log from the first game night (people react in 262 to 462 ms, taps arrive up to 0.32 s late).
>
> **Fixed gaps**
> - **Mashing won the game.** Taps while the lava churned did nothing, so hammering the screen hit a rock the moment it appeared. Now any early tap is a slip, also during the eruption and the final jump, and another tap while you wait for your rocks starts that wait over. Taps in the first second of an eruption are ignored, or people still tapping from the last jump would slip.
> - **A slip is 0.7 seconds, not 1.** At 1 second a slipper fell in 79% of the time with 6 players and 96% with 3, so a slip simply meant out. At 0.7 it's 35% and 82% (without a slip: 17% and 33%).
> - **Games are much shorter than 4-7 minutes.** One run takes about 30 s with 3 players, 65 s with 6 and 2 minutes with 10. So a game is **3 runs** (setting: 1, 3 or 5), points add up, and everyone is back in for each run (agreed Dec 23).
> - **Two players on one rock.** The server can't know who was first until slow wifi has had its chance. The jump hides that: the rock greys out at once and you're "in the air" for 0.4 s, then you land or bounce off and can jump again. One jump at a time, so nobody claims two rocks.
> - **Reaction time is measured on the phone,** from showing the rocks to the tap, like in Sewer Slap. It's fairer than synced timestamps, because clock errors drop out. The 20 ms tie rule stays.
> - **The jump ends when the last rock is won.** That's after 0.5 to 1 s in the simulation. The 3 seconds only matter if somebody doesn't tap.
> - **Only one left because others didn't tap:** they take the rocket, no final. Nobody taps in the final: it replays, and after the second time both share it.
> - **Spectator burps:** at most one per jump for all Spectators together, or 8 of them would burp nonstop. A tap that comes too late isn't used up. The lava churns on for at least 1.5 s after any burp. The "never twice in a row" rule is only for natural burps.
> - **Gentle mode keeps Spectator burps,** or Spectators would have nothing to do. Natural burps are off.
> - **Away when a run starts:** in from the next run. Late joiners too.
> - **Pause:** the jump starts over with a new eruption. Nobody slips from it.
> - Level at the end: whoever won more runs, then they share it.
>
> **Settled while building Phase 1**
> - **Players who fall in together share the higher place** and its points.
> - **Sharing the rocket splits the points:** 8 each for two, not 10. Standing still shouldn't pay.
> - **Nobody jumps twice in a row, in any jump:** everyone still in shares the rocket. Otherwise phones that are away keep a run going forever.
> - **Rocks lie on a grid with empty spots** (6 for up to 4 rocks, else 12). With a rock on every spot, your thumb could wait anywhere.
> - **Closest jump** is the smallest gap between two taps on the same rock.
> - **Somebody leaves during a jump:** it starts over, as after a pause, or there'd be a rock too many.
> - **A run's points count when the run is over.** End the game halfway and only the bonuses of that run stay.
>
> **Look and sound**
> - **Waiting is not red.** In this pack red means "press me". Waiting is black rock with glowing cracks and WAIT, calm flips the screen to pale and cool. Dark to light is also easier to see at a glance.
> - **ROCKET is the pack's big red button.** It's the one moment you should press.
> - Yellow "?" for burps, the same sign as the fake turns in Don't Move.
> - Players are little astronauts with the same black outlines as the Don't Move runners. The outline matters here: several player colors are close to lava.
> - Its own world color: dark basalt with orange lava. The other four games are blue, green or near black.
> - Station: Sunburn FM, silent from the eruption until the jump is over. The rumble and the sudden quiet are the game.
> - The host's crown needs a press and hold, as in Sewer Slap, and never counts as a tap in the game.
> - Bots need human speed from the start (about 300 to 650 ms), some quick and some slow. They'll be in most games.
>
> **Kept as written:** 3-10 players, burps 1 in 4, the Spectator Burp, one tap for the final, scoring in section 6. Wake Lock needs HTTPS, so phones use the pack's silent video.

Pack: Panic Buttons. Built on the Panic Buttons engine, separate from the earlier project.

---

## 1. Pitch

The planet is erupting. The last escape rocket sits on the far shore of a lava lake, and the only way across is to jump from rock to rock. You can only jump when the lava calms down, and every rock you leave behind sinks. Each jump has one fewer rock than players. Whoever's left with nowhere to land falls in. The final jump is onto the launch pad, where the rocket has one seat. Whoever lands it blasts off as the planet explodes behind them.

The world and characters are our own. Use the same art style as the rest of Panic Buttons.

- **Players:** 3-10.
- **Length:** about 4-7 minutes. One jump per player beyond the first, so a 6-player game has 5 jumps **[default]**.
- **Feel:** a rumbling wait, then a mad scramble, then the whole room watching the final two.

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | Big rock buttons, one per rock this jump. Tap one to jump to it. | pointerdown counts, not pointerup, so it's as fast as possible. |
| Screen | Red and locked while the lava churns, rock buttons when it's calm, grey when you're out. | Rock letters and spots shuffle every jump so nobody can pre-aim. |
| Sound | Rumble and eruption while you wait, a sudden quiet "whoomp" when the lava calms, a splash when someone falls in, launch roar at the end. | Same "Tap to arm" sound unlock as Hot Wire. |
| Vibration | Short buzz when the lava calms. | Android only. Never rely on it. |
| Keep screen awake | Phones stay on for the whole game. | Screen Wake Lock, same helper as Hot Wire. |
| Motion sensors | Not used. | Touch only. |

## 3. A jump, step by step

1. **Erupting:** the volcano spews, the lava churns, and every phone is red with "WAIT". Tapping does nothing except during a fake (below). This lasts a random 3-9 seconds **[default]**; the server never tells phones when it ends.
2. **Calm:** the lava goes flat and quiet. On the TV, new rocks bob up ahead, one fewer than players still in. Phones flip to the rock buttons at the same moment.
3. **Jump:** tap a rock. The first tap on each rock wins it, and the TV shows that player leaping onto it. A rock that's taken greys out on every phone right away.
4. **Splash:** after everyone has jumped, or after 3 seconds of calm **[default]**, the player with no rock falls in. Their phone goes grey and they become a Spectator (below).
5. **Sink:** the rocks behind sink. The lava starts churning again for the next jump.

### Lava burps (fakes)

Sometimes the lava goes quiet and looks calm but burps instead. The phone shows a yellow "?" and no rock buttons appear. Tap during a burp and you **slip**: your rock buttons appear 1 second late on the next real calm **[default]**. About 1 in 4 calms is a burp **[default]**, never twice in a row, and never in the final jump.

### No-tap rule

If someone never taps during a calm, they don't get a rock. Everyone without a rock falls in, even if that's more than one player. If that would leave nobody standing, the jump replays **[default]**.

## 4. The final jump

- With two players left, the TV zooms to the launch pad: one rocket, one seat, both players on the last rock.
- The eruption is longer and builds louder, 6-12 seconds **[default]**, with no burps.
- When it calms, both phones show one big button: **ROCKET**.
- First tap wins. The rocket door slams, the TV shows the launch, and the planet explodes behind it. The other player is left waving on the rock.

## 5. Spectators

Players who fall in don't sit bored.

- Once per jump, a Spectator can tap **Burp** while the lava churns. It forces one extra burp within the next 2 seconds.
- The TV shows a bubble icon but not who sent it.
- A Spectator whose burp makes someone slip gets +1.
- Spectators can't burp in the final jump.

## 6. Scoring

- **Placing:** the rocket winner gets 10. Then points by how long you lasted: last to fall in gets 6, then 4, 3, 2, 1, 0 **[default]**.
- **Bonuses:** +1 for the fastest tap of each jump. +1 to a Spectator for each slip they cause.
- If the pack keeps a running score across games, Last Rocket Out adds to it like the others.

## 7. Screens

### TV
- **Lobby intro:** a melting planet seen from space, zooming down to a lava lake with a rocket on the far shore. Each player who joins appears on the shore in their color.
- **Erupting:** side or slightly top-down view of the lake, volcano in the background spewing, lava churning, players crouched on their current rock (or the shore for jump 1). A countdown never shows.
- **Calm:** the lava flattens, rocks bob up with letters, and players leap as they tap.
- **Splash:** the player left over slips into the lava with a big "SPLASH" and their name.
- **Burp:** a big bubble pops, a yellow "?" over the lake.
- **Final:** the zoom to the launch pad, both players on the last rock, the rocket with its door open.
- **Ending:** the launch and the planet exploding, then standings and fun stats: fastest tap, most slips, closest jump (smallest gap between the last two taps).

### Phone (player)
- **Erupting:** red screen, "WAIT", your place in the game.
- **Calm:** rock buttons with letters in shuffled spots, big enough to hit without looking twice. Taken rocks grey out.
- **Landed:** "Safe!" until the next eruption.
- **Fell in:** grey, "Splash", then the Spectator screen.
- **Final:** one huge ROCKET button.

### Phone (Spectator)
- A **Burp** button that unlocks once per jump, and a mini view of the lake.

### Accessibility
- Every state uses both color and a word (WAIT, ?, rock letters, Safe, Splash), plus its own sound.
- A host setting for **Gentle mode**: no burps, and the calm lasts 5 seconds instead of 3.

## 8. Fairness and timing

- The server owns the lava: when it calms, burps, and how many rocks appear.
- Use the same clock sync as Sewer Slap. The server sends "calm starts at time T" a little ahead, so phones and the TV flip together, but never early enough to reveal the next calm during the eruption.
- Phones send every tap with its synced timestamp. The server decides who got each rock by earliest timestamp, not by arrival order.
- A tap timestamped before T counts as a tap during the eruption (slip if it was a burp, ignored otherwise).
- **Ties:** taps on the same rock within 20 ms of each other go to the player with fewer fastest-tap bonuses so far **[default]**.
- **Reconnect:** a phone that drops during a calm misses that jump (and likely falls in). It can rejoin as a Spectator.

## 9. Engine notes for the builder

Build this after Don't Move so the clock sync and scheduled events already exist.

1. **Scheduled calm and burp events** sent just ahead, with the rock count.
2. **First-tap-wins claims** decided on the server by synced timestamp.
3. **Shuffled rock layouts** per phone each jump.
4. **Spectator role** reusing the Spotter pattern from Don't Move.

## 10. Ideas for later (not in v1)

- **Steal:** tap an occupied rock within 0.2 s of its owner to knock them off.
- **Big rocks:** some rocks hold two players, for big groups.
- **Other skins:** a sinking ship's lifeboats, a zombie city's last helicopter.

## 11. Open questions for the owner

1. One jump per player (whole game is one run), or play best of 2 runs?
2. Burps 1 in 4: right amount?
3. Spectator Burp: fun, or too mean?
4. Calm lasts 3 seconds: enough, or shorter for more panic?
5. Should the final be one tap, or a short best-of-3 tap-off?

---

## 12. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays a full game: eruptions, real calms and burps, rock claims, slips, splashes, Spectator burps, the final jump and a winner.

```
New mode: Last Rocket Out. Read docs/SPEC-last-rocket-out.md and docs/BUILD-LOG.md first. Build it after Don't Move, since it reuses the clock sync, scheduled events and Spotter pattern.
This session is Phase 1 only: Last Rocket Out on the server, plugged into the Panic Buttons engine. No screens yet.
- The lava: random eruptions (3-9 s), calms with one fewer rock than players, burps (1 in 4, never twice in a row, never in the final). Send calm and burp events just ahead with times; never reveal the next calm early.
- Taps with synced timestamps. First tap on each rock wins, decided by timestamp. Taps before the calm: slip on a burp (buttons 1 s late next calm), ignored otherwise. 20 ms tie rule.
- Splash after everyone jumps or 3 s of calm. Spectators with one Burp per jump. Final jump with one ROCKET button. Scoring in section 6. Gentle mode.
- Write a full-game test with fake players, including near-ties and slips.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 4+ phones) from the lobby to the launch, with sounds.

```
Phase 2 of Last Rocket Out. Read docs/BUILD-LOG.md first, then docs/SPEC-last-rocket-out.md sections 2, 7 and 9.
This session is Phase 2 only: the screens and sounds.
- Host can pick Last Rocket Out from the mode menu, with a Gentle mode toggle.
- Phone: Tap to arm, wake lock, red WAIT, shuffled rock buttons with taken ones greying out, Safe, Splash, Spectator screen with Burp, final ROCKET button.
- TV: space-to-lake intro, players on the shore in their colors, erupting volcano and churning lava, rocks bobbing up with letters, leaps, SPLASH, burp bubble, zoom to the launch pad for the final, launch and planet explosion, end stats.
- Sounds: rumble, eruption, calm whoomp, burp, splash, rocket launch. Small free files or Web Audio.
Play a full game in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 6 and 10 players) with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of Last Rocket Out. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play 3 games in tabs with 3, 6 and 10 players. Fix bugs, timing that feels unfair and anything hard to read from across a room.
- Check that phones and the TV flip to calm at the same moment, and log near-ties per jump.
- Check drops and rejoins mid-game.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist, and stop. Report to the owner.
```

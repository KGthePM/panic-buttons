# High Moon: Build Spec

A group quick draw with cowboy aliens. Everyone waits for the bell, then taps who to zap or taps Shield. Shots land in the order people tapped, so the fastest finger wins, and anyone who fires early gets zapped by the sheriff.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

> **Review, Dec 23, before building (this box wins over the text below)**
>
> Numbers come from a rough simulation with the reaction times in the server log from the first game night.
>
> **Fixed gaps**
> - **The final duel was often skipped.** One draw can zap several outlaws, so about 1 bounty in 4 or 5 ended without it. Now **shots stop counting once two are standing**, also when a tie would leave fewer. Only the sheriff can still take it below two: one left wins on the spot, nobody left replays the draw.
> - **Hiding was the best way to win.** With 2 shields and 6 players, somebody who always shields first won 27% of the time (fair is 17%). With **1 shield per bounty** it's 23%, and zaps are worth points. A bounty only has 2 or 3 draws anyway (agreed Dec 23).
> - **Bounties are much shorter than 3-5 minutes:** about 30 s with 3 players, 50 s with 6, a minute with 10. So a game is **3 bounties** (setting: 1, 3 or 5), and everyone is back in for each one (agreed Dec 23).
> - **Finding the right button under pressure.** Reading up to 9 names in half a second breaks the pack rule about reading. The targets are already visible while you wait, dimmed and in the same places, so you can pick your victim. The bell only lights them up.
> - **Early means pressing a button** (a target, Shield or ZAP), not brushing the edge of the screen. Out is a hard penalty for a thumb that slipped. The first second is ignored.
> - **Phones wait for the TV.** "You got zapped by Sam" shows when the replay reaches that shot, or the phone spoils it.
> - **Reaction time is measured on the phone,** from showing the bell to the tap, as in Sewer Slap and Last Rocket Out. The tie window stays 10 ms. The server waits 0.4 s for slow wifi before it sorts the shots.
> - **The draw ends as soon as everybody has acted.** The 3 seconds are for whoever doesn't tap.
> - **A tie in the duel:** both miss and they draw again. Nobody taps: same, and after the second time they share it.
> - **Rattles:** at most one per draw for all jars together. A tap that comes too late isn't used up. "Never two in a row" is only for natural fake outs.
> - **Still nobody zapped after Sundown:** three more quiet draws and whoever is standing shares the bounty. Phones that are away can't keep it going forever.
> - **Gentle mode has no turn to lose in the duel:** firing early there means your ZAP button comes 0.7 s late, like a slip in Last Rocket Out.
> - **Fastest draw** (+1) only counts for a shot that zapped somebody.
> - **Placing within one draw** follows the order of the zaps. Whoever the sheriff got comes below them.
> - **Away when a bounty starts:** in from the next one. Late joiners too. **Pause:** the draw starts over, unharmed.
> - Level at the end: whoever won more bounties, then they share it.
>
> **Settled while building Phase 1**
> - **The sheriff leaves only two:** the draw is cut short at once and the duel comes next. Early taps that arrive in the next 0.4 s still count, so two people who fall for the same fake out both go.
> - **A phone that hadn't heard the bell yet can't be early.** On slow wifi you'd hear the TV's bell, tap, and be out for it.
> - **Within 10 ms counts as the same moment, shields included:** the shield is up in time.
> - **An action that can't count isn't used up** (the sheriff just got your target, no shield left): the phone is told and you tap again.
> - **The sheriff got everybody twice in a row** counts as two quiet draws. Otherwise people who keep hammering replay forever.
> - **Sharing the bounty splits the points** of the places they fill, as in Last Rocket Out: 8 each for two.
> - **Fake outs, 1 in 3 and never two in a row:** 1 in 2 after a stare down without one, 0 after one with. That is exactly 1 in 3 for every draw. It also means the draw after one is safe, unless a jar rattles.
> - **A rattle earns one point,** however many it catches. Whoever the sheriff just zapped may rattle in the same draw.
> - **Gentle mode:** firing early costs the draw whose bell you're waiting for. You can't shield either.
> - **Points show up after the replay,** or the score gives it away.
> - **Somebody leaves during a draw:** it starts over, as after a pause.
> - **Grudge** for the end screen: who shot most often at the same person (at least 3 times).
>
> **Look and sound**
> - **The sheriff must not look like the Night Watchman.** Both are old robots that zap people. The Watchman is tall and thin with one eye, so the sheriff is short and round: a bell on legs with a tin star and a big moustache.
> - Aliens in the player colors, built like the Don't Move runners (bean, black outline), with a hat and antennae.
> - Its own world color: plum dusk over pale sand, so it doesn't look like the lava in Last Rocket Out. Sundown turns it orange.
> - **ZAP is the pack's big red button.** HANDS OFF is dark, not red, because red means "press me". Yellow "?" for fake outs, as in the other games.
> - Station: Heavy Boots, silent from the stare down until the replay is over.
> - The host's crown needs a press and hold and never counts as firing early.
> - Bots with human speed, some quick and some slow. Now and then one falls for a fake out.
>
> **Different enough from Last Rocket Out?** Both are "wait, then tap first" and end in a two-player tap race. Here the fun is who you pick and who picked you, so the screens should be about that: the replay, the names, the grudges. If the two feel alike when played, keep the better one.
>
> **Kept as written:** firing early is out (you're back within about a minute; the owner agreed, Dec 23), fake outs 1 in 3, mutual zaps both out, jars, Sundown, scoring in section 6. Wake Lock needs HTTPS, so phones use the pack's silent video.

Pack: Panic Buttons. Built on the Panic Buttons engine, separate from the earlier project.

---

## 1. Pitch

A dusty frontier town on a desert moon. A gang of alien outlaws just abducted the town's prize space cow, and now they're fighting over who gets to keep it. The town's old robot sheriff rings the bell at high noon, when the moon's two suns line up. When the bell rings, everyone draws their ray guns. Zapped outlaws get beamed into floating jars. The last outlaw standing rides off on the space cow into the two suns.

The aliens, the sheriff, the cow and the town are our own designs. Use the same art style as the rest of Panic Buttons.

- **Players:** 3-10.
- **Length:** about 3-5 minutes per bounty. The host can set 1 or 3 bounties per game **[default: 1]**.
- **Feel:** dead silence, someone flinches, then the whole room shouting over who zapped who.

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | One tap per draw: a target button (one per living outlaw) or Shield. | pointerdown counts, so it's as fast as possible. |
| Screen | "HANDS OFF" while waiting, target buttons at the bell, a jar when you're zapped. | Target buttons are in each outlaw's color and in the same order as the circle on the TV. |
| Sound | Wind and a ticking clock while waiting, the bell, ray gun zaps, jar "bloop", the cow's moo at the end. | Same "Tap to arm" sound unlock as Hot Wire. |
| Vibration | Short buzz on the bell. | Android only. Never rely on it. |
| Keep screen awake | Phones stay on for the whole game. | Screen Wake Lock, same helper as Hot Wire. |
| Motion sensors | Not used. | Touch only. |

## 3. A draw, step by step

1. **Stare down:** the TV shows the living outlaws in a circle on main street around the space cow. The two suns slowly slide together in the sky. Phones show "HANDS OFF". This lasts a random 3-10 seconds **[default]**, and the server never tells phones when the bell comes.
2. **Bell:** the suns line up, the sheriff rings the bell, and every phone flips to the target buttons and Shield at the same moment.
3. **Draw:** each outlaw gets one action: tap one target to fire at them, or tap Shield. You can't change your choice. The draw window lasts 3 seconds **[default]**.
4. **Shots land in tap order:** the server sorts every action by synced timestamp. Going down the list, each shot zaps its target, unless the target is shielded or the shooter was already zapped by an earlier shot. So if someone zaps you before you tap, your shot never fires.
5. **Shield:** covers you from every shot this draw. Each outlaw has 2 shields per bounty **[default]**. A shield only counts if you tapped it before the first shot at you landed.
6. **Replay:** the TV plays the shots back in order in slow motion, then the zapped outlaws get beamed into jars.
7. **No action:** an outlaw who doesn't tap at all just stands there. They can still be zapped.

### Fake outs

Sometimes something other than the bell happens: a space tumbleweed rolls through, the sheriff hiccups, a moon critter honks. Phones stay on "HANDS OFF" and show a yellow "?". Anyone who taps during the stare down or a fake out gets zapped by the sheriff and is out **[default]**. About 1 in 3 stare downs has a fake out **[default]**, never two in a row.

### Nobody left

If every remaining outlaw would be zapped in one draw, the draw doesn't count: everyone zapped this draw comes back and the draw replays **[default]**.

### Stalling

If two draws in a row zap nobody, the sheriff calls **Sundown**: shields are gone for the rest of the bounty **[default]**.

## 4. The final duel

- With two outlaws left, the TV goes close up: two outlaws, the cow between them, both suns almost touching.
- No shields in the duel. Phones show one big **ZAP** button.
- Fake outs still happen. Tap early and the sheriff zaps you, and your rival wins.
- First tap after the bell wins. The winner rides off on the space cow into the two suns.

## 5. Outlaws in jars

Zapped outlaws don't sit bored.

- Once per draw, a jarred outlaw can tap **Rattle** during the stare down. It causes one extra fake out within the next 2 seconds.
- The TV shows a jar shaking but not whose.
- A jarred outlaw whose rattle makes someone fire early gets +1.
- No rattles in the final duel.

## 6. Scoring

- **Placing:** the winner gets 10. Then by how long you lasted: last zapped gets 6, then 4, 3, 2, 1, 0 **[default]**.
- **Zaps:** +2 for each outlaw you zap.
- **Bonuses:** +1 for the fastest draw each round. +1 to a jarred outlaw for each rattle that catches someone.
- With 3 bounties, points add up across them.

## 7. Screens

### TV
- **Lobby intro:** a desert moon from space with two suns, zooming down to a frontier town. The robot sheriff sweeps the street. Each player who joins walks in as an alien outlaw in their color and takes a spot in the circle.
- **Stare down:** the circle around the space cow, wind, the two suns creeping together, the sheriff's hand near the bell rope.
- **Bell:** a loud ring, "DRAW!" across the screen.
- **Replay:** zaps in tap order with a small number on each shot, shields flashing as bubbles, "TOO SLOW" over anyone zapped before they fired.
- **Jars:** zapped outlaws float up into jars along the top of the screen, banging on the glass.
- **Fake out:** the tumbleweed, hiccup or honk, a yellow "?", and the sheriff zapping anyone who fired.
- **Sundown:** the sky turns orange, "SUNDOWN: no more shields".
- **Final duel:** the close up, then the ride off on the cow.
- **End:** standings, then fun stats: most zaps, fastest draw, most fake outs fallen for, best rattle.

### Phone (outlaw)
- **Stare down:** "HANDS OFF", your shields left, a yellow "?" on fake outs.
- **Draw:** target buttons for every living outlaw in their color, and a Shield button (greyed out with none left). After you tap: "Fired at Alexa" or "Shielded".
- **Zapped:** a jar, "You got zapped by Sam", then the jar screen.
- **Final duel:** one huge ZAP button.

### Phone (jar)
- A **Rattle** button that unlocks once per draw, and a mini view of the street.

### Accessibility
- Every state uses both color and a word (HANDS OFF, ?, DRAW, target names), plus its own sound.
- A host setting for **Gentle mode**: firing early costs you your next draw instead of knocking you out, and the draw window is 5 seconds.

## 8. Fairness and timing

- The server owns the bell, the fake outs and the order of shots.
- Use the same clock sync as Sewer Slap. The server sends "bell rings at time T" a little ahead, so phones and the TV flip together, but never early enough to reveal the bell during the stare down.
- Phones send every tap with its synced timestamp. The server sorts by timestamp, not arrival order.
- A tap timestamped before T, or during a fake out, counts as firing early.
- **Grace:** a tap up to 50 ms before T caused by clock drift should be rare; log every early tap's offset from T so playtests can tune a grace window **[default: no grace]**.
- **Ties:** two actions within 10 ms of each other count as simultaneous. Two outlaws who zap each other at the same moment both go into jars **[default]**.
- **Reconnect:** a phone that drops counts as no action. It can rejoin as an outlaw if still alive, or in a jar.

## 9. Engine notes for the builder

Build this after Last Rocket Out so the first-tap-wins logic and scheduled events already exist.

1. **Scheduled bell and fake out events** sent just ahead.
2. **Ordered resolution:** sort the draw's actions by synced timestamp and apply them in order.
3. **Per-player target lists** that match the TV circle order.
4. **Jar role** reusing the Spotter pattern from Don't Move.

## 10. Ideas for later (not in v1)

- **Bounty on your head:** the round's top zapper glows, and zapping them is worth double.
- **Two-shot gun:** a rare pickup lets one outlaw fire twice in a draw.
- **Cow stampede:** a random event where everyone has to shield or get trampled.

## 11. Open questions for the owner

1. Firing early = out. OK, or lose your next draw?
2. Shield covers every shot for one draw, 2 per bounty: right?
3. Outlaws who zap each other at the same moment both go out. Fun, or annoying?
4. Fake outs 1 in 3: right amount?
5. One bounty per game, or best of 3?

---

## 12. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays a full bounty: stare downs, bells and fake outs, ordered zaps, shields, early fires, jar rattles, Sundown, the final duel and a winner.

```
New mode: High Moon. Read docs/SPEC-high-moon.md and docs/BUILD-LOG.md first. Build it after Last Rocket Out, since it reuses the clock sync, scheduled events and first-tap logic.
This session is Phase 1 only: High Moon on the server, plugged into the Panic Buttons engine. No screens yet.
- The bell: random stare downs (3-10 s), fake outs (1 in 3, never twice in a row). Send bell and fake out events just ahead with times; never reveal the bell early.
- One action per outlaw per draw (a target or Shield), sent with synced timestamps. Resolve in timestamp order: a shot zaps its target unless the target shielded first or the shooter was already zapped. 10 ms ties count as simultaneous.
- Early fire or fire during a fake out = zapped by the sheriff. 2 shields per bounty. Nobody-left replay. Sundown after two draws with no zaps. Final duel with one ZAP button and no shields.
- Jars with one Rattle per draw. Scoring in section 6. Gentle mode. 1 or 3 bounties.
- Write a full-game test with fake players, including mutual zaps, shields against several shots and early fires.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full bounty plays in browser tabs (one TV, 4+ phones) from the lobby to the ride off, with sounds.

```
Phase 2 of High Moon. Read docs/BUILD-LOG.md first, then docs/SPEC-high-moon.md sections 2, 7 and 9.
This session is Phase 2 only: the screens and sounds.
- Host can pick High Moon from the mode menu, with Gentle mode and a 1 or 3 bounty setting.
- Phone: Tap to arm, wake lock, HANDS OFF with shields left, yellow ? on fake outs, target buttons in player colors in circle order plus Shield, "Fired at" and "Shielded" confirmations, zapped jar screen with Rattle, final ZAP button.
- TV: moon-to-town intro, alien outlaws in player colors circling the space cow, two suns sliding together, the robot sheriff and bell (all our own designs), DRAW, slow-motion replay in tap order with TOO SLOW, jars along the top, fake outs, Sundown, final duel close up, ride off on the cow, end stats.
- Sounds: wind, ticking, bell, fake out sounds, ray zaps, shield, jar bloop, moo. Small free files or Web Audio.
Play a full bounty in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 6 and 10 players) with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of High Moon. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play 3 games in tabs with 3, 6 and 10 players. Fix bugs, timing that feels unfair and anything hard to read from across a room.
- Check that phones and the TV flip at the bell at the same moment, and log every early tap's offset from the bell.
- Check drops and rejoins mid-bounty.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist, and stop. Report to the owner.
```

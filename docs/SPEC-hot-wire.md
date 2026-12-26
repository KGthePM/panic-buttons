# Hot Wire: Build Spec

> Copied from the earlier project on Dec 22 and owned here now. **Section 10 wins** over the sections above it. The build phases at the end are done; they describe the old project.


A fast, loud, physical mode. Almost no reading. A live wire jumps from phone to phone, and nobody knows when it blows.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

---

## 1. Pitch

Something in the network has gone wrong, and the signal is live. Whoever holds the wire has a phone that flashes red and crackles. To get rid of it, they redraw a short pattern, then pick who gets it next. The fuse is hidden. When it blows, the holder loses a life. Last one standing wins.

- **Players:** 3-10.
- **Length:** about 8-12 minutes per game. Rounds are 20-60 seconds.
- **Feel:** yelling, laughing, people shoving phones at each other's faces. It's the palate cleanser between Malfunction and Body Snatchers.

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Screen color | Holder's phone flashes red. Everyone else's sits dark with a calm pulse. | Works everywhere. |
| Sound | Crackle loop on the holder's phone, a "zap" when it passes, a boom on the TV and the loser's phone. | Phones block sound until the player taps once. The join screen ends with a big **"Tap to arm"** button that unlocks audio. |
| Vibration | Short buzz on pass and boom. | Android only. iPhone browsers don't allow it, so never rely on it. |
| Keep screen awake | Phones shouldn't lock mid-round. | Use the Screen Wake Lock API where it exists (iPhone Safari 16.4+, Chrome). Fall back to a "keep your screen on" tip. |
| Flashlight | Not used. | Browsers can't reach it. |

## 3. A round, step by step

1. **Arm:** TV shows the wire sparking across the screen. A random living player gets it first (see §10.15).
2. **Hold:** the holder's phone glows electric blue and crackles. A spark traces a pattern across a 3x3 grid of dots (see §10.5).
3. **Repeat:** the holder drags (or taps) the same line, like an Android pattern lock.
   - **Right:** the player picker appears.
   - **Wrong:** a short buzz, and a new pattern plays. No penalty beyond the lost time.
4. **Pick:** big tiles with every living player's name and color except the holder (see §10.3). Tap one to pass.
5. **Zap:** the wire jumps. The TV draws it flying from one player's color to the other's. The new holder's phone goes red at once.
6. **Boom:** when the hidden fuse ends, the server blows the wire. The holder's phone flashes white, then black, with a boom. The TV shows who blew up and how many lives they have left.
7. **Short break:** 4 seconds of scoreboard, then the next round arms itself. The host can pause between rounds.

### Fuse and pressure

- The fuse is a random length between 20 and 50 seconds on Easy and Normal **[default]**, longer on the harder levels (see Difficulty), chosen by the server and never sent to phones.
- The TV gives only a feel for it. Sparks and crackle speed up after 60% and again after 85%. Never show numbers.
- Patterns grow as the fuse burns: 4 dots at the start, 5 after 50%, 6 after 80% **[default]**. Hard adds one dot and Extra hard two (see Difficulty). The length is set when the pattern is dealt, so a holder never sees it change mid-pattern.

### Difficulty

A host setting with four levels. Normal is the default.

| Level | Dots (start, after 50%, after 80%) | Fuse | For |
|---|---|---|---|
| **Easy** | None: tap one big **Pass** button, then pick a player | 20-50 s | Kids, first-timers, late in the night |
| **Normal** | 4, 5, 6 | 20-50 s | Most tables |
| **Hard** | 5, 6, 7 | 24-60 s | People who know the game |
| **Extra hard** | 6, 7, 8 | 27-68 s | Showing off |

**Slow patterns** is a separate switch and works with every level that has a pattern. It also makes the fuse 25% longer.

## 4. Lives, elimination and Sparks

- Everyone starts with **3 lives** **[default]**. Lose them all and you're out.
- Players who are out become **Sparks**, so nobody sits on their phone bored. Once per round, a Spark can tap **Jam** on one living player. If that player gets the wire during that round, their line snaps partway once and they draw the same pattern again. The TV shows a small static burst on the jammed player's color, but not who jammed them.
- The game ends when one player is left.

## 5. Scoring

Hot Wire is about who's left standing. Points only matter if the host runs several modes in one night with a shared scoreboard.

- **Winner:** +5.
- **Survival:** +1 for every round you survive.
- **Clutch pass:** +1 when you pass with under 2 seconds left on the fuse. The server measures it, and the TV shouts "CLUTCH" on the next break.
- **Spark jam:** +1 to a Spark whose jammed player blows up that round.

## 6. Screens

### TV
- **Lobby intro:** a wire draped across a dark grid. Sparks crawl along it, and it snaps between player colors as people join.
- **Round:** every player's color and name around the edge, lives shown as small bolts. The wire is drawn to the holder. Sparks and crackle speed up with the fuse.
- **Pass:** the wire flies between the two players.
- **Boom:** white flash, screen shake, the loser's tile cracks. Then the scoreboard.
- **End:** winner on a big screen, then a replay strip of every boom in order.

### Phone (living player)
- **Waiting:** dark, calm, with your color and lives. A small line says who holds the wire.
- **Holding:** electric blue with a gold arc, crackle, the pattern, the same dots to draw on, then the player tiles.
- **Boom:** white flash, then "You lost a life" or "You're out".

### Phone (Spark)
- Grey, with a list of living players and a **Jam** button that unlocks once per round.

### Accessibility
- The pattern is read by position alone, never by color. Dots can be tapped in order instead of dragged, and Easy needs no drawing at all.
- A host setting slows the spark from 0.26 s to 0.48 s per dot.

## 7. Fairness and timing

- The server owns the fuse, the patterns and the boom. Phones only send lines and taps.
- The server deals each pattern and checks the answer, so nobody can cheat by reading the page.
- A pass counts only if the server gets it before the boom. If both land at once, the boom wins.
- Home wifi is fast enough for this. Still, log how long it takes from a tap to the server, so playtests can spot a slow phone.
- **Reconnect:** a holder who drops keeps the wire. The fuse keeps burning. That's the risk of a dead phone.

## 8. Engine notes for the builder

Most of the engine exists after Body Snatchers: mode picker, alive and ghost status, team-private views. New here:

1. **Fast events.** Passes and taps happen every second or two. Keep messages small, and don't send the whole room state on each pass.
2. **Hidden server timers.** The fuse lives only on the server. Clients get "speed up" signals at the 60% and 85% marks, never the end time.
3. **Lives.** A per-player counter that the scoreboard and TV can show.
4. **Sound unlock and wake lock.** Shared helpers on the phone, so other modes can use sound later.
5. **One-holder rule.** Only the current holder's pattern answers and passes are accepted. Late or duplicate messages are ignored.

## 9. Ideas for later (not in v1)

- **Double Wire:** two wires at once with 7+ players.
- **Decoy:** one phone flashes red without holding the wire, to make people flinch.
- **Theme skins:** the wire becomes a hot potato, a cursed VHS tape or a ringing phone. Same game, different art and sounds.

## 10. Decisions (Phase 1, 2026-12-22)

These settle the open questions below and override the sections above.

1. **Lives: auto by table size**, 3 up to 6 players and 2 from 7 (host can force 1, 2 or 3). Three lives each runs about 21 minutes at 10 players; auto gives about 5 min at 3 players, 12 at 6, 9 at 7 and 14 at 10.
2. **Fuse: 20-50 s**, as written. Longer on Hard and Extra hard, see 14.
3. **Passing straight back is allowed** (2026-12-23, after playing). The old rule hid whoever just passed to you with 4+ players left. People missed the player on the list, and with 4 left only 2 choices remained, so the next one was easy to guess.
4. **Spark Jam stays.** One Jam per Spark per round, one snapped line per jammed player per round, halfway along a right line. A wrong line doesn't use the Jam up. On Easy there is no line to snap, so the first Pass tap fizzles.
5. **Pattern lock, not color cards** (2026-12-22, after Phase 2: the cards with shapes looked cheesy). A 3x3 grid, **4, 5 then 6 dots**, because a 3-dot line is too easy. Lines only join neighbours, diagonals included, and never reuse a dot, so a line can't run over a dot that isn't part of it. The line sends itself at the last dot or the first wrong one. Lifting a finger early costs nothing.
6. **Jam points land on the end screen**, not at the boom. On the scoreboard they'd show who jammed whom.
7. **Clutch passes stay secret until the boom**, and count once per player per round. Showing one early would say the fuse is nearly out.
8. **Speed-up marks are jittered** by up to 5 points around 60% and 85%. Exact marks give away the end time.
9. **Offline players aren't offered as targets** unless nobody else is left: they can't pass, so the round would freeze.
10. **A kicked holder** loses the wire to a random player and nobody loses a life. **Host Skip** mid-round blows the wire now. **+30 s** does nothing while the fuse burns.
11. **Late joiners** come in next round with the lowest life count at the table.
12. **Wake lock needs a real fallback** (for Phase 2). Browsers only offer it on HTTPS, and the game runs on plain HTTP over home wifi.
13. **Difficulty replaces the Easy mode switch** (2026-12-22): Easy, Normal, Hard (+1 dot), Extra hard (+2). A Jam still snaps the line halfway, rounded up: 3 of 5 or 6 dots, 4 of 7 or 8.
14. **The fuse grows with the pattern** (2026-12-22, after playing Hard): 24-60 s on Hard, 27-68 s on Extra hard, and 25% more with Slow patterns. Longer patterns take longer to show, draw and redo, and the difficulty should come from the pattern, not from a shorter clock. By simulation (`scripts/sim-hot-wire.mjs`, player speeds are guesses) an average player now gets 6-7 passes a round at every level with a pattern, and gets rid of a late wire 20-24% of the time.
15. **Who starts is fully random** (2026-12-23, after playing). The last loser used to be left out, so with two players left the start simply alternated.
16. **Later rounds start on longer patterns** (2026-12-23: always starting on 4 gets boring). One dot more from round 3 and again from round 5, up to Extra hard's 6, 7, 8. Normal starts on 4, 5, then 6; Hard on 5, then 6, so it is never easier than Normal; Extra hard and Easy don't change. The fuse grows along with the level it plays like (14). `STEP_UP_ROUNDS` in `server/modes/hot-wire.js`.
17. **Faster** (2026-12-26, after "a bit boring"). Fuses are 15-35 s (Hard 18-42, Extra hard 20-47, Slow patterns still +25%), and every round burns 5% faster down to 60%: it goes by the round number, which everybody sees. The spark takes 0.18 s a dot (slow: 0.48 as before), the line rests 0.2 s, ARM is 1.5 s and the break 3 s. This replaces the times in 2, 14 and section 3. A holder now gets rid of a late wire less often (by simulation, average players on Normal: 12%, was 22%).
18. **Two wires with 6 or more still in** (2026-12-26). The second lights 6 s after the first, on somebody who isn't holding one. Each has its own secret fuse; both blow and each takes a life, and the round ends when both have, or when one side is all that's left. Holding both, you deal with the first you got, then the other; knocked out with the other in hand, it jumps on. +1 for surviving goes to those who didn't blow up at all that round. One Jam per Spark and one snapped line per player a round, as before. This replaces "Double Wire" in section 9. `TWO_WIRES` and `SECOND_WIRE_MS` in `server/modes/hot-wire.js`.

### The original questions

1. Lives: 3 each, or straight out on the first boom?
2. Fuse: 20-50 seconds feel right?
3. Should passing back to whoever just passed to you be blocked? (Default: blocked.)
4. Spark Jam: keep it, or have Sparks just watch?
5. Pattern lengths 3, 4, 5: too hard after a couple of drinks?

---

## 11. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays a full game: passes, wrong patterns, easy mode, booms, lives, Sparks jamming, clutch passes and a winner.

```
New mode for the earlier project. Read docs/SPEC-hot-wire.md (Hot Wire) and docs/BUILD-LOG.md first.
This session is Phase 1 only: Hot Wire on the server, plugged into the shared engine. No screens yet.
- Build the round loop from section 3: hidden fuse on the server, pattern dealing and checking (lengths grow with the fuse), player picker rules (no pass-back unless 2 players are left), boom, 4-second break.
- Easy mode setting (no pattern), slow pattern setting.
- Lives, elimination, Sparks with one Jam per round, scoring from section 5.
- Server owns the fuse, patterns and boom. Only the holder's messages count. A pass that lands after the boom is ignored.
- Send small events for passes. Never send the fuse length to phones.
- Write a full-game test with fake players, plus a test that no phone ever receives the fuse end time.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 4+ phones) from join to the winner screen, with sounds.

```
Phase 2 of Hot Wire. Read docs/BUILD-LOG.md first, then docs/SPEC-hot-wire.md sections 2, 6 and 8.
This session is Phase 2 only: the screens and sounds.
- Host can pick Hot Wire from the mode menu, with Easy mode and Slow patterns toggles.
- Phone: "Tap to arm" button that unlocks sound, Screen Wake Lock where supported, waiting/holding/boom screens, 2x2 color buttons with shapes, player tiles, Spark screen with Jam. Vibrate only where the browser allows it.
- TV: lobby wire intro, players around the edge with lives, wire drawn to the holder, speed-up at 60% and 85%, pass animation, boom flash and shake, scoreboard, end screen with replay strip.
- Sounds: crackle loop, zap, boom, wrong-tap buzz. Small free files or ones made with the Web Audio API.
Play a full game in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 6 and 10 players) with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of Hot Wire. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play 3 games in tabs with 3, 6 and 10 players. Fix bugs, awkward timing and anything hard to read from across a room.
- Check a holder dropping and rejoining keeps the wire and the fuse.
- Check passes that land right at the boom are handled the same way every time.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist, and stop. Report to the owner.
```

# Sewer Slap: Build Spec

A fast, loud, physical mode with no reading. Phones lie face up in a ring on the table, each one a manhole. Sewer folk pop out, and you slap them back down.

Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

> **Review, Dec 22 (this box wins over the text below)**
>
> **Changed Dec 23, after the owner played it: no Yanks for now**
> - It was hard to play as a human. You only watch and slap your own phone; no arrows, no stealing. This wins over every mention of Yanks below.
> - The code is still there: `yanks` in `server/modes/sewer-slap.js`. Turning it back on also needs the rule put back on the phone (`sewer-ui.jsx`) and the TV (`TvSewerSlap.jsx`).
> - Slapping while the lid rumbles still freezes you.
> - All phones may have a pop at once with 3 players, since none has to stay free to Yank.
> - The King has 4 health plus 2 per player (was 6 plus 2), because fewer pops get hit.
>
> **Added Dec 24: Hard and Extra hard**
> - Gentle mode is now one of four **Difficulty** settings. Normal and Gentle play as before. The numbers are in `LEVELS` in `server/modes/sewer-slap.js`.
> - **Rule for perks:** every perk brings its own trouble, and only to the player who earned it.
> - **Hard:** about twice the pops, a rumble of 0.65 s, slightly shorter windows.
>   - **Gator:** 3 slaps for +3. Fewer is nothing, and it counts as a miss.
>   - **Hot lid:** every 5 hits in a row pay +2 (not doubled in Mayhem). From then on that lid gets shorter pops and more cops, until a miss, a cop or a slap too soon. Streaks start over each round.
>   - **Even shares:** each player draws from their own shuffled pile of pops.
>   - **Help:** after 3 misses in a row, the next one is a plain dweller that stays up 30% longer.
> - **Extra hard:** faster again (rumble 0.5 s), plus:
>   - **Fake out:** the lid lifts, two eyes, nothing comes out. Slap it and you freeze. The TV's pipes don't give it away.
>   - **Burst:** 3 or 4 out of one lid after a single rumble, sometimes with a cop, never first.
> - **Saved for later:** disguises (a cop in gold, a dweller in a cop hat) and two things on one lid.
>
> **Fixed gaps, built in Phase 1**
> - **Mashing:** the rumble tells you when to tap, so mashing your own phone would beat every neighbor. Slapping a lid while it rumbles freezes you for 1 second, same as a bad Yank.
> - **Slow wifi:** the first tap to arrive isn't always the first tap made. The server waits up to 250 ms for a quicker one. Phones play the bonk at once; the points follow.
> - **Uneven pops:** points come from your own phone, so pops are shared out evenly instead of at random.
> - **3 players:** at least one phone always stays free to Yank (so 2 live pops at most).
> - **Full table:** pops come faster with more players, or 8 people would mostly wait.
> - **Losing a race:** a neighbor who Yanks but was beaten freezes. An owner who was beaten doesn't. A good Yank held up by slow wifi doesn't freeze.
> - **Late joiners** put their phone between the last player in the ring and the first, from the next round. A ninth waits for the next game.
> - **Same table, next game:** the ring is kept. The badges show for 3 seconds and the host can still redo it.
> - **Pause** calls off the pops on their way. Play starts again with full notice.
> - **Sudden death:** only the tied players' phones pop. Most golden pops wins; still level, they share it.
> - **King:** whoever lands the knockout gets +3, not everyone (Dec 22). 6 health plus 2 per player. A cop slap doesn't hurt him. Play goes on until the 20 seconds are up.
> - Wake Lock needs HTTPS, so phones use the pack's silent video instead.
>
> **For Phase 2**
> - Your own pop always beats an arrow: hide the arrows while your lid is up.
> - Both neighbors can pop at once: left half of the screen Yanks left, right half Yanks right.
> - The arrow never says what it's pointing at. Look at the phone or the TV: it may be a cop.
>
> **Decided by Dec 22:** 4 rounds and the 450 ms golden both stay until real people have played it.

Pack: Panic Buttons (decided).

---

## 1. Pitch

Something lives under the street. Every phone on the table is a manhole, and the TV shows the tunnels underneath. Sewer folk scurry through the pipes and pop up out of a phone. Slap them before they duck back down. Watch out for the golden one, and don't slap the sewer cop. In the last round, the Sewer King climbs out and it's Manhole Mayhem.

- **Players:** 3-8 **[default]**. More than 8 phones don't fit around most tables.
- **Length:** about 4-5 minutes per game: 4 rounds of 30 seconds plus the Manhole Mayhem round.
- **Feel:** hands everywhere, shouting, people glancing between the TV and the table.

## 2. The one big rule: you slap your own phone

A phone can tell it was touched, but not whose hand touched it. So the points have to come from the phone's owner. That's the only reliable way to know who scored.

- **Your phone is your manhole.** Sewer folk that pop out of your phone are yours to slap.
- **Steal from your neighbors.** When one pops out of the phone to your left or right, a **Yank** arrow lights up on your own phone, pointing that way. Tap it before the owner slaps theirs and you pull the dweller through the pipe to you and score it. A Yank that's too late or wrong freezes your phone for 1 second **[default]**.
- **Why neighbors only:** it keeps the table geometry real. You watch the two phones beside you plus your own, and the TV tells you what's coming.

This is a change from the first mockup, where anyone could slap anyone's phone. The owner should know it's there because a phone can't identify hands.

## 3. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | The whole screen is the slap target. Count the first touch only. | Use pointerdown, not click, for speed. Ignore extra touches for 150 ms. |
| Screen | Manhole art, dwellers popping, Yank arrows, freeze flash. | Must read from an arm's length away, looking down. Big shapes, high contrast. |
| Sound | Rumble before a pop, a bonk on a slap, a giggle when one escapes, a whistle for the cop. | Same "Tap to arm" sound unlock as Hot Wire. |
| Vibration | Short buzz on a slap. | Android only. Never rely on it. |
| Keep screen awake | Phones sit untouched for seconds at a time. | Screen Wake Lock, same helper as Hot Wire. |
| Motion sensors | Not used. | Needs HTTPS on iPhone. This pack uses touch, screen and sound only. |

## 4. Setup: the ring

The TV's street has to match the order of phones on the table.

1. Players place their phones face up in a circle, screens toward the middle, a little apart.
2. The TV says "Tap your phone in order, going clockwise". The host taps first, then the player to their left, and so on.
3. The server records that order. The TV draws the street in the same order, each manhole labeled with the player's name and color.
4. Each phone shows a big "You" badge in its color for a moment so everyone knows whose is whose.
5. A **Redo ring** button on the host's phone starts the order again.

## 5. A round, step by step

1. **Countdown:** the TV shows the street with all manholes closed. 3, 2, 1.
2. **Tunnels:** sewer folk appear in the tunnels on the TV, moving toward a manhole. About 1.2 s before a pop, the TV shows "Rumble under Chris" and Chris's phone plays a rumble with the lid wobbling.
3. **Pop:** the dweller appears on Chris's phone. It stays up for the **pop window**, about 900 ms at the start of a round and down to 550 ms by the end **[default]**.
4. **Slap or Yank:**
   - Chris slaps his phone: +1 for Chris.
   - Chris's neighbor taps Yank first: +1 for the neighbor, and the TV shows the dweller zipping through the pipe.
   - Nobody in time: it ducks down with a giggle. No points.
5. **Pace:** pops come faster as the 30 seconds run down. Up to 2 pops can be live at once, 3 in the last 10 seconds **[default]**.
6. **Break:** 4 seconds of scoreboard, with a slow-motion replay of the round's best slap.

### Who pops

| Kind | Look | Slap | Yank |
|---|---|---|---|
| Sewer dweller | Original goofy sewer creature, a few color variants | +1 | +1 |
| Golden dweller | Gold, sparkles, up for only 450 ms | +3 | +3 |
| Sewer cop | Little hat and whistle, waits a beat longer | -2 | -2 |

About 1 in 12 pops is golden and 1 in 8 is a cop **[default]**. The TV shows the kind in the tunnels too, so sharp players can read it early.

Art note: draw our own sewer characters. Don't copy any meme image or anyone's art.

## 6. Final round: Manhole Mayhem

- The TV flashes **MANHOLE MAYHEM** and the Sewer King climbs out of the middle of the street.
- 20 seconds **[default]**. Every phone pops often, and all points are doubled.
- The King has a health bar on the TV. Every slap from anyone hits him. If the room knocks him out before time runs out, whoever lands the knockout gets +3. This gives the table one shared goal in the middle of the fight.
- Then the final scoreboard and the winner.

## 7. Scoring summary

- Dweller +1, golden +3, cop -2 (doubled in Manhole Mayhem).
- Steals count the same as slaps.
- King knocked out: +3 for whoever lands the knockout.
- Ties: the player with more golden slaps wins, then a 10-second sudden death with only golden pops.

## 8. Screens

### TV
- **Lobby intro:** a quiet street at night. Manhole lids rattle as players join. One lid lifts and a pair of eyes peeks out.
- **Ring setup:** the street fills in, one manhole per tap.
- **Round:** the street along the top with each manhole in ring order, the tunnels below with sewer folk moving through them, a "Rumble under ..." banner, the timer and the scoreboard along the bottom.
- **Moments:** "STOLEN" when a Yank wins, "BUSTED" when someone slaps a cop, slow-motion replay of the best slap on the break.
- **Manhole Mayhem:** big title, the King in the middle, his health bar.
- **End:** winner, then fun stats: most steals, most cops slapped, fastest slap.

### Phone
- **Closed:** a manhole lid in your color, your name, your score.
- **Rumble:** the lid wobbles, rumble sound.
- **Pop:** the creature fills the screen.
- **Yank:** a big arrow toward the neighbor whose phone is popping.
- **Freeze:** a grey screen for 1 second after a bad Yank.
- **Slap feedback:** a big "+1", "+3" or "-2" splat.

### Accessibility
- Golden and cop have their own shapes and outlines, not just colors.
- A host setting for **Gentle mode**: pop windows 30% longer and no cops.

## 9. Fairness and timing

- The server decides every pop: which phone, which kind, and when.
- Phones sync their clocks with the server when they join and every 30 seconds. The server sends "pop at time T" a little ahead, so the phone and the TV show it at the same moment.
- The phone measures reaction time from when it showed the pop to the slap, and sends that. The server accepts it only if it falls inside the window and the pop is still live.
- If the owner's slap and a neighbor's Yank both land, the earlier reaction time wins. Exact ties go to the owner.
- Log reaction times and network delay per phone, so playtests can spot a slow phone.
- **Reconnect:** a phone that drops skips pops until it's back. Its manhole shows a "lid stuck" sign on the TV.

## 10. Engine notes for the builder

Most of the engine exists after Hot Wire: mode picker, sound unlock, wake lock, small fast events.

1. **Ring order.** A list of players in seating order, and a helper for each player's left and right neighbors. Other modes can reuse it later.
2. **Clock sync.** A simple time sync between phones and server so pops line up with the TV.
3. **Scheduled events.** The server sends "show this at time T" instead of "show this now".
4. **Reaction-time checks.** Phones send how fast they reacted, and the server checks it against the window.

## 11. Ideas for later (not in v1)

- **Team mode:** two halves of the table against each other.
- **Gator:** a big pop that needs 3 slaps in a row.
- **Theme skins:** moles in a garden, aliens from crop circles, ghosts in a graveyard.

## 12. Open questions for the owner

1. Is the slap-your-own-phone rule with neighbor steals OK? (A phone can't tell whose hand hit it.)
2. Rounds: 4 rounds of 30 seconds, then Manhole Mayhem. Too long or too short?
3. Cops at -2: fair, or too harsh?
4. Max 8 players: enough for your table?
5. Should Manhole Mayhem's King bonus stay, or should the last round be pure every-player-for-themselves? **Decided: +3 only for whoever lands the knockout.** For everyone, it never changed who won.
6. A game runs about 3 minutes plus ring setup, not 4-5. **Decided: keep 4 until it's been played.**
7. Golden is up for 450 ms, which is close to how fast people can react and move a hand. **Decided: keep it until tested with people.** 550 is the easy fix.

---

## 13. Build phases (one fresh build session each)

How every session works:
- **Start:** read `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Game logic on the server
**Done when:** a test with fake players plays a full game: ring setup, pops of all three kinds, slaps, Yanks, freezes, misses, Manhole Mayhem with the King, ties and a winner.

```
New mode: Sewer Slap. Read docs/SPEC-sewer-slap.md and docs/BUILD-LOG.md first.
This session is Phase 1 only: Sewer Slap on the server, plugged into the shared engine. No screens yet.
- Ring order from section 4, with left and right neighbor helpers.
- Clock sync between phones and server, and scheduled pops ("show at time T").
- The round loop from section 5: pop scheduling, kinds and odds, shrinking pop window, up to 2 live pops (3 in the last 10 seconds), slaps by the owner, Yanks by neighbors, 1-second freeze on a bad Yank.
- Reaction-time checks from section 9. Earlier reaction wins; exact ties go to the owner.
- Manhole Mayhem from section 6 (double points, King health, +3 for the knockout) and the scoring in section 7, with the tie-break.
- Gentle mode setting.
- Write a full-game test with fake players, including late slaps and both slap and Yank landing on the same pop.
Run all modes' tests, commit, add a BUILD-LOG entry, and stop. Report to the owner.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full game plays in browser tabs (one TV, 4+ phones) from ring setup to the winner screen, with sounds.

```
Phase 2 of Sewer Slap. Read docs/BUILD-LOG.md first, then docs/SPEC-sewer-slap.md sections 3, 8 and 10.
This session is Phase 2 only: the screens and sounds.
- Host can pick Sewer Slap from the mode menu, with a Gentle mode toggle.
- Phone: Tap to arm, wake lock, the whole screen as a slap target (pointerdown, first touch only), closed/rumble/pop/Yank/freeze screens, score splats. Vibrate only where allowed.
- TV: lobby intro, ring setup, street with manholes in ring order, tunnels with sewer folk moving toward their pop, Rumble banner, STOLEN and BUSTED moments, slow-motion best-slap replay, Manhole Mayhem title and King with health bar, end screen with stats.
- Draw our own sewer characters (dweller, golden, cop, King). Don't copy any meme image.
- Sounds: rumble, bonk, giggle, whistle, King roar. Small free files or Web Audio.
Play a full game in tabs. Fix what you find, commit, add a BUILD-LOG entry, and stop. Report to the owner with how to start it.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full games in tabs (3, 5 and 8 players) with no errors, and the BUILD-LOG has a short game night checklist.

```
Phase 3 (last) of Sewer Slap. Read docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play 3 games in tabs with 3, 5 and 8 players. Fix bugs, timing that feels off and anything hard to read looking down at a phone on a table.
- Check a phone dropping and rejoining mid-round, and the "lid stuck" sign.
- Check pops show on the phone and TV at the same moment, and log reaction times and network delay per phone.
- Make sure every mode still starts from the menu and all tests pass.
Commit, add a final BUILD-LOG entry with a "ready for game night" checklist (including "lay phones flat, cases on"), and stop. Report to the owner.
```

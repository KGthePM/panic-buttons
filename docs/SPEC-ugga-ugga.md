# Ugga Ugga: Build Spec

A co-op mode for the action pack, with space cavemen and space dinosaurs. The tribe runs home to its cave on a faraway moon, with a T. rex right behind. You see a danger, somebody else has the button for it, and the only way to tell them is to yell in caveman.

Lines marked **[default]** are choices the owner can change. All numbers are first guesses until the simulation (Phase 1) and real people have tried them. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

> **Status, Dec 26, 2026: approved by the owner. Phases 1, 2 and 3 are built, and it's in the game list for everybody. Next: people play it, then Phase 4.** What was chosen while building is in `BUILD-LOG.md`.
>
> **Decided by the owner**
> 1. The goal: as fun, interactive and cooperative as Mayday, the crowd favorite.
> 2. Dinosaurs, 3 to 10 players, people only, no phone motion.
> 3. About 4 to 5 minutes.
> 4. It ends with a headcount: how many made it to the cave.
> 5. Everybody gets one throw per game: a rock to free a friend, or meat to buy time.
> 6. Everybody has a role, and the roles make sense together.
> 7. The name.
> 8. **Space cavemen and space dinosaurs.** It's the look and the jokes only: no rule changes, and no space words to learn. See "The look" in section 10.
>
> **Suggested, and not objected to:** the boulder needs *exactly* the right number of hands, and the throws are dealt at random.
>
> **Changed by the simulation in Phase 2.** These win over the tables below:
> - **A miss costs 25% and a wrong word 12%,** a danger dealt with gives 2% back. Times 1.1 to 1.4 by size (a small tribe misses less), and times 0.5 by day, 1 at dusk, 1.25 at night.
> - **Dangers at once,** day / dusk / night: 3 players 1/1/2, 4 players 1/2/2, 5-6 2/2/3, 7-8 2/3/3, 9 3/3/4, 10 3/4/4.
> - **Pauses** are 1 to 2.5 s by day and at dusk, 0.8 to 1.8 s at night, for every size. The day starts with one danger at a time for 7 s, not 10.
> - **With two people to push** (3 players), the boulder needs one or two hands, so there's something to work out.
>
> This replaces an earlier, longer draft with a mammoth hunt. What was left out is in section 13.

---

## 1. Pitch

You're a tribe of space cavemen, a long way from your cave, and something large in a very small helmet has noticed. Run for the cave through day, dusk and night. Dangers pop up on one phone, and the button for them is on another. "GRONK! WHO'S GRONK?"

- **Players:** 3-10. People only.
- **Length:** about 4 to 5 minutes: 3 legs of 60 seconds of running plus the boulders, with 10 seconds of rest between them **[default]**.
- **Feel:** grown people yelling nonsense at each other in a hurry, and understanding it.
- **Win or lose together.** No player scores.

### Why it isn't Mayday in fur
| | Mayday | Ugga Ugga |
|---|---|---|
| Who you need | The same person all storm long | Somebody else every few seconds, and you don't know who |
| Your job | One station | Everybody calls and hits, with a role on top |
| Working together | In pairs | Pairs, chains of three, and the whole tribe at a boulder |
| When it goes wrong | The water rises | It eats somebody, and you can get them back |
| The end | Rescued or sunk | How many of us made it |

## 2. How the phones are used

| Feature | Use | Notes |
|---|---|---|
| Touch | Word buttons, PUSH (hold), torch, one throw. All big. | No typing, no motion, no microphone. |
| Screen | Each phone shows only its own dangers, words and role. | Secrets never appear on the TV. |
| Sound | The growl comes out of one phone. A knock for a danger on yours, a bonk for a hit. | The growling phone also flashes, for a loud room. |
| Keep screen awake | The pack's silent video. | As in the other games. |

## 3. Words and dangers

- Everybody has **word buttons,** like GRONK or SNARF. Every word is on exactly one phone.
- A **danger** shows up on one phone: a picture, its word in huge letters, and a shrinking ring. "Low branch: **GRONK!**" That person is the **caller**.
- The word is **never on the caller's own phone.** Whoever has it is the **hitter**, and taps it in time.
- **Hit:** the tribe ducks, jumps or swerves. The TV shows who did it.
- **Missed:** somebody trips, and the T. rex gets closer.
- **Wrong word** (nobody needs it right now): the T. rex gets a bit closer and that button is off for 1 second. So mashing doesn't work.
- **Just too late is no crime:** a tap up to 0.7 seconds after a danger ended costs nothing extra.
- **New words every leg.** Day: words that sound nothing alike. Night: families like GRONK, GLONK, BRONK and BONK.
- **The word list** is a data file of about 80 made-up words in sound-alike families, easy to edit. No real words, no insults in any language we can think of, nothing longer than two syllables.

### Nobody is forgotten
The server deals the next danger to a caller and a hitter who have been quiet longest, with some luck in it so nobody can predict it. **The aim: nobody waits longer than about 10 seconds for something to do.** The simulation measures this for every size.

## 4. Roles

Everybody calls, hits, pushes and has a throw. The role comes on top, and changes every leg. Nobody gets the same one twice if it can be helped.

| Role | What only they can do | Who they need |
|---|---|---|
| **Shaman** | Has the picture book: which creature is which word. | Some dangers are a **creature with no word**. "Big bird! What's big bird?" "SNARF!" "WHO'S SNARF?" |
| **Torchbearer** | Shines the torch left or right. | A growl comes from **one random phone** with an arrow. "It's on ME! LEFT!" |
| **Boulder Boss** | Sees how many hands the boulder needs, and how many are on it. | Everybody. "One more! TOO MANY!" |
| **Hunter** | One extra word button. | Whoever is yelling. |

**Shaman**
- Creatures only ever show up without a word, and the other dangers (branch, hole, log, mud, swamp, falling rock) always with one. So the book is never useless.
- The book has 4 creatures by day, 5 at dusk and 6 at night, always in view. Every leg has a new book. Remembering a creature within a leg is fair play.
- Caller, Shaman and hitter are three different people. With only two free people left, somebody in the mouth is the caller, or no creatures come.
- A creature gets 3 seconds more than other dangers, because three people have to talk.

**Torchbearer**
- Only at dusk and at night. By day they have an extra word button instead, like a Hunter.
- The growl never comes from a Torchbearer's phone. The TV only shows the torch flickering, not the side.
- One Torchbearer: two buttons, left and right. Two Torchbearers: one button each, their own side.
- Shining where nothing is counts as a wrong word. Otherwise both sides would always get tapped.

**Boulder Boss:** section 5.

### Who gets what

| Players | Roles | Word buttons, before extras |
|---|---|---|
| 3 | Shaman, Torchbearer, Boulder Boss | 3 |
| 4 | + 1 Hunter | 3 |
| 5-6 | + 2-3 Hunters | 2 |
| 7-8 | + a second Torchbearer, 3-4 Hunters | 2 |
| 9-10 | + a second Shaman, 4-5 Hunters | 2 |

- Two Shamans each have half the creatures, so you don't know which one to ask.
- Never more than 4 word buttons on a phone.

## 5. The boulder

- One by day, one at dusk, two at night **[default]**. It blocks the path: the tribe stops, and **the T. rex keeps coming.** Dangers keep coming too.
- Everybody gets a big **PUSH** button to hold. **Holding hides your word buttons, your torch and your throw,** but not your danger cards. So you can still yell, just not help.
- It needs **exactly** the right number of hands, held together for 2 seconds. Too few or too many, and it wobbles back.
- **Only the Boulder Boss** sees the number, and whether it's too few or too many. The wobble looks the same both ways for everybody else.
- The Boss may push too, but then the number is hidden.
- **When it rolls,** it rolls back into the T. rex. The T. rex falls behind, and everybody in its mouth is free.
- **Always possible:** never more hands than there are free people besides the Boss. If somebody drops out, the number goes down, and the Boss sees it change.
- **If the T. rex catches up while you're stuck,** it takes somebody and stamps the boulder to bits. The path is open, but nobody is freed.
- No boulder in the first 10 or the last 15 seconds of a leg, so the last stretch can only be saved by a rock.

The choice that makes the game: do I push with everybody, or stay on the word only I have?

## 6. The T. rex

**How close it is** is the game's one meter, 0 to 100%, seen on the TV as the real distance behind the tribe. It starts at 20%.

| What happens | Closer by |
|---|---|
| Danger or growl missed | +12% |
| Wrong word, or torch on the wrong side | +6% |
| Stuck at a boulder | +1.5% a second |
| Danger dealt with | -3% |
| Boulder moved | -30% |
| Rest between legs | -20% |

**At 100% it grabs somebody** and drops back to 40%. Who: a random free person, somebody who hasn't been grabbed yet if possible, never anybody who is away.

### In the mouth
- Your word buttons, role and throw are gone. Your words and role go to others right away, and their phone shows clearly what's new. A phone holds at most 4 words; any left over rest until you're back.
- **You're still playing:** you still get dangers and yell them, and you're the only one who sees **when the mouth is open**.
- You get your words and your role back when you're free.

| Players | Most in the mouth |
|---|---|
| 3-4 | 1 |
| 5-8 | 2 |
| 9-10 | 3 |

- **It catches up while its mouth is full:** the tribe is extinct. Game over.
- At least two people are always free, so there's always somebody to hit the word.

## 7. One throw each

Everybody is dealt one at the start, at random. The tribe always has at least one of each, and about half of each. One per person for the whole game.

**Rock: frees a friend**
- Only works while somebody is in the mouth, and only while the mouth is **open:** 2 seconds, every 4 to 6 seconds.
- Only people in the mouth see that it's open. The TV and the other phones just show it chewing.
- "Not yet... not yet... NOW!" Hit: whoever has been in there longest is out. Too early or late: *bonk*, off its nose, and the rock is gone.
- A throw counts until 0.3 seconds after the mouth closes, because yelling and wifi take time.

**Meat: buys time**
- For 5 seconds the T. rex eats, comes no closer whatever happens, and no new dangers start. Boulders stay where they are, so it's a good moment to push.
- Tap twice to throw, so nobody loses it by accident. One piece at a time.

**Use it or lose it:** you can't throw from inside the mouth. A freed person still has theirs.

## 8. The three legs

| Leg | What's new | Creatures | Growls |
|---|---|---|---|
| **Day** | Words, one boulder, the first few creatures | 1 in 5 dangers | none |
| **Dusk** | It gets dark: growls and the torch | 1 in 4 | 1 in 5 |
| **Night** | Everything, words that sound alike, two boulders | 1 in 3 | 1 in 5 |

**Dangers at once** (creatures and growls included, at most one of each)

| Players | Day / Dusk / Night | Pauses |
|---|---|---|
| 3 | 1 / 1 / 2 | x1.5 |
| 4 | 1 / 1 / 2 | x1 |
| 5-6 | 1 / 2 / 2 | x1 |
| 7-8 | 2 / 3 / 3 | x1 |
| 9-10 | 2 / 3 / 4 | x1 |

A pause is how long after one danger ends before the next takes its place: 2-4 s by day, 1.5-3 s at dusk, 1-2 s at night. The first 10 seconds of the day have one danger at a time, for everybody.

**Difficulty**

| | Time for a danger, day / dusk / night | The mouth is open | Pauses |
|---|---|---|---|
| Stroll | 10 / 9 / 8 s, no sound-alikes | 3 s | x1.5 |
| **Chase [default]** | 7 / 6 / 5 s | 2 s | x1 |
| Stampede | 5.5 / 4.5 / 4 s | 1.5 s | x0.7 |

Creatures get 3 seconds more. Growls get the time in the table.

**The aim on Chase:** an average tribe gets home 65-85% of the time, as in Mayday, usually without somebody. Getting *everybody* home should happen about 1 time in 4.

### Rest between legs
- 10 seconds, longer if a host is telling a joke. The T. rex sniffs around behind some trees.
- New roles appear as paintings on a cave wall, on the TV and the phones. Before the day too.
- At least 5 seconds to read your role, in a few words: "You're the Shaman. You know the creatures. Listen for: What's big bird?"
- People in the mouth stay there. They get a role again once they're free.
- Open dangers and growls vanish at the end of a leg and do no harm.

## 9. The end

- **The cave:** everybody runs in one by one, and the TV counts. "6 of 8 made it home."
- **Everybody home** is the big win, with its own ending: the T. rex sits outside and sulks.
- **Somebody's still in the mouth:** they wave from it. They're fine, it only wanted company.
- **Extinct:** a space museum, much later. The tribe is a cave painting on the wall, and a sign explains it wrong.

| Stars | |
|---|---|
| 3 | Everybody home |
| 2 | One short |
| 1 | More than one short |
| 0 | Extinct |

- **Awards** for the tribe, light ribbing, no winner: best yeller (their dangers were hit most), quickest finger, most time in the mouth, bravest rescue, most rocks on the nose, "TOO MANY" (pushed one too many most often).
- **People who are away at the end** don't count either way.
- **The host ends it early:** no headcount, no stars.

## 10. Screens

### The look: Stone Age, in space
- **The moon:** craters, bones, giant mushrooms, and a ringed planet in the sky. Night falls because the planet slides in front of the sun.
- **The tribe:** fur over a space suit, a fishbowl helmet, a bone for an antenna. Everything they own is made of rock, wood and string, and it works in space. Nobody explains why.
- **The T. rex:** a space suit with tiny sleeves for the tiny arms, and a helmet that's far too small, sitting on top of its head like a hat. So the mouth is free.
- **Creatures** are space dinosaurs with one thing you can yell: three eyes, a jetpack, a dish on its head. "Three eyes! What's three eyes?"
- **Low gravity:** jumps, stumbles and thrown rocks go high and slow. Only in the pictures, never in the timing.
- **Plain words stay:** boulder, torch, rock, meat, cave. People have to understand them mid-yell.
- **Not like the others:** High Moon has aliens and Last Rocket Out has a planet. This one is fur, bone and rock first, space second.

### TV
- **Lobby:** a crater in the morning, with a stone rocket that clearly won't fly again. Each player joins as a space caveperson in their color.
- **The run:** side view. The tribe in the middle, the T. rex on the left at its real distance, and the cave on the hill getting bigger. Names above heads.
- **Dangers:** something rustles ahead, with a ring. Never what it is or whose it is.
- **After a hit:** the danger shows itself as the tribe jumps it, with the hitter's name.
- **Boulder:** the path is blocked. The TV shows who is pushing, never how many are needed.
- **In the mouth:** a head and two arms sticking out, in the player's color, waving. The jaw always chews the same way.
- **Dusk and night:** dark, with a circle of light around the torch. Names stay readable.
- **Throws:** the rock in a big arc, *bonk* or free. The meat, and the T. rex forgetting everything.
- **Never too gory:** no blood, no bones, everybody comes out wet and annoyed.

### Phone
- **Top:** your role, icon and one line.
- **Danger card:** when one is yours. Big enough to read in half a second. At most two at once.
- **Word buttons:** a 2 x 2 grid at most. A word you just took over flashes.
- **Role strip:** the Shaman's book, the torch, or the Boss's number.
- **PUSH:** only while there's a boulder, across the bottom.
- **Throw:** small, in a corner away from the words. The rock is grey until somebody is in the mouth.
- **In the mouth:** teeth around the screen, your danger cards, and the mouth opening: **NOW!**

### Sound
- The growl plays on **one phone only,** never on the TV.
- The TV's music goes down during a leg. The T. rex's footsteps get louder the closer it is, and that's the warning.
- Boulder rumble, bonk, munching, a very small roar when it has something in its mouth.

### Accessibility
- Nothing depends on color. Words are in huge letters; within a sound-alike family, the letters that differ stand out.
- The growling phone flashes and shows the arrow, so it works without sound.
- Stroll has longer times and no sound-alikes.

## 11. Fairness and tech

- **The server owns everything:** dangers, words, roles, the number of hands, the mouth, the distance and all timers.
- **Private to one phone:** its dangers, its words, its role. The number of hands goes only to the Boss, the mouth only to whoever is in it, the growl only to one phone. A test checks this for the TV and every phone.
- **Every danger can be solved:** its word is on a connected phone of somebody else who is free. If that changes while it's running, the word moves and the danger gets its time back, or it vanishes without harm.
- **Holding** works like Mayday's pump and Don't Move: long-press menus are blocked, and the server lets go for a phone that goes silent.
- **Dropped out:** after 3 seconds their words and role move, as if grabbed. They get them back when they return.
- **Latecomers** join at the next leg, with a throw. Up to 10.
- **Down to 2 players** still works: no creatures and at most 1 in the mouth. No boulder with fewer than 2 free people; one that's already there rolls away. With 1 left at a rest, the game ends.
- **Pause** hides all cards, words, the book and the number. Everything goes on with the time it had left.
- **The host's phone** keeps its crown clear of the word buttons and PUSH.

## 12. How it fits the pack

- **Server mode** `ugga-ugga`: `minPlayers: 3`, `maxPlayers: 10`, `bots: false`. Dev rooms still get bots, for testing.
- **Reuse from Mayday:** the shared meter, several problems at once, roles that swap, private views, hold to pump, the simulation. Copy what's needed or lift it out if it's simple. Mayday must not change.
- **Total Panic:** `crew(room)` gives **2 points a star to everybody,** nothing for extinct, `null` if the host ended it. Like Mayday, so 6 points at most. The engine already keeps a crew game from being last.
- **Two co-op games now:** a Quick tournament (3 games) draws at most one of them **[default]**. The host may still pick both.
- **Team Panic:** a truce, as in Mayday, and left out of Total Panic with teams and with Humans vs Bots.
- **Words to fix:** "One ship, so no teams" (`server/engine/total.js`) and "Truce: one ship, no teams" (`TvApp.jsx`) must fit both games.
- **The seventh game:** the TV's game list is built for six (two rows of three). Full becomes 7 games. Lily's long welcome says "Six games" and has to be recorded again, and the README and landing page say six too.

### Radio station
A new one: **Primal FM,** 86.5 **[default]**. Drums, bones and grunting: "music from before music". Other names: Rock Bottom, The Big Beat. The owner makes or picks the loop. Until then the game plays Heavy Boots.

**During a leg** the music is low and never changes when a growl or danger comes, so it gives nothing away.

### Hosts (ideas, script and audition first, see `GAME-HOSTS.md`)
As in Mayday, **nobody talks during a leg.** The rests, the intro and the end carry the story.

- **Professor Nigel Fossil** (new), who makes nature films in space. He whispers from a bush about "the tribe" and never helps. Every rest he's a bit closer to the action, and in the end he's in the mouth too, still narrating. He gets every fact wrong with great confidence.
- **Brenda, the T. rex** (new). She isn't chasing them, she's **bringing something back:** somebody left their bag at her place, and nobody ever waits. She can't wave, because of the arms. In the rests she talks with her mouth full, but only when somebody really is in it. The effect has its reason on screen.
- **One guest from the radio:** Tank, who is friends with everything that bites, or Sebastian, who thinks Brenda is wearing a lovely perfume.
- **The story over an evening:** Nigel thinks he's making a film about a killer. Brenda thinks she's in a romance. They find out they've been talking to each other.
- **Moments worth their own lines:** everybody home, extinct on the first leg, a rock on the nose, somebody freed at the last second, the same person grabbed twice, a boulder stamped to bits, nobody ever grabbed.

## 13. Left out on purpose

- **From the earlier draft:** tracking with clues, the mammoth, making fire, digging the pit, the vine net, the camp fire, and the fire stick, which would show everybody everything.
- **From the brainstorm:** the eyes in the dark that make everybody let go. The boulder is the big group moment now.
- **Later, if it's a hit:** a river to cross, a baby dinosaur that joins the tribe, words the group makes up in the lobby.

If it turns out too busy, the torch goes first, then the second boulder at night.

## 14. Open questions

**For the owner, before Phase 4**
1. Is the station name right, and do you want to make the loop?
2. Do Nigel and Brenda sound like the right hosts?

Phase 1 doesn't need either answer.

**To find out by playing**
- [ ] Is yelling the words fun for the whole 4 minutes? Can people hear each other with 8 or more?
- [ ] Is *exactly* the right number of hands funny or annoying?
- [ ] Do people get the Shaman's chain without being told twice?
- [ ] Is being in the mouth fun, or do people feel left out?
- [ ] Does anybody forget they have a throw?
- [ ] Is the torch one thing too many?

---

## 15. Build phases (one fresh build session each)

The riskiest part comes first: if yelling words and moving boulders isn't fun with plain boxes on the screen, nothing else will save it.

How every session works:
- **Start:** read `docs/HANDOFF.md`, `docs/BUILD-LOG.md` and this spec.
- **End:** a dated entry in `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Update `docs/HANDOFF.md`. Commit. Don't push.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Keep testing light: `npm test` and one quick look at what changed.

### Phase 1: Words and the boulder, plain but playable
**Done when:** people can play a whole game on real phones with plain screens: words, the Boulder Boss, the T. rex, the mouth, and the headcount. The simulation has run for 3 to 10 players.

```
New mode: Ugga Ugga (co-op). Read docs/HANDOFF.md, docs/SPEC-ugga-ugga.md and docs/BUILD-LOG.md first.
This session is Phase 1 only: the core, on the server and with plain screens.
- Words and dangers (section 3), including the word list and dealing to whoever has been quiet longest.
- The Boulder Boss, and everybody else a Hunter for now. The boulder (section 5).
- The T. rex, the mouth and being extinct (section 6). Freed by a boulder only, no throws yet.
- Three legs with rests, difficulty, the headcount and stars. No creatures or growls yet.
- Plain screens for the phones and the TV: readable, big buttons, no art. In the game list only in dev mode.
- scripts/sim-ugga-ugga.mjs runs the real rules: how often a tribe gets home, and the longest anybody waits, for 3 to 10 players.
- Tests: full games at 3, 5, 8 and 10 players, a grabbed and a dropped player's words, and that no secret reaches the TV or the wrong phone.
Run npm test, commit, update the build log and the handoff, and stop. Tell the owner how to try it with people.
```

**Changed Dec 26:** the owner goes straight on to Phase 2, and plays it with people once it's done.

### Phase 2: The other roles and the throws
**Done when:** a full game has all four roles, creatures, growls, rocks and meat, still with plain screens, and the simulation is tuned to section 8.

```
Phase 2 of Ugga Ugga. Read docs/HANDOFF.md, docs/SPEC-ugga-ugga.md and docs/BUILD-LOG.md first. Nobody has played Phase 1 yet: tune with the simulation.
This session is Phase 2 only: the Shaman and the creatures, the Torchbearer and the growls, roles that change every leg (section 4), rocks and meat (section 7), latecomers and pause (section 11).
- Total Panic and Team Panic (section 12): crew(room), at most one co-op game in a Quick tournament, and texts that fit both co-op games.
- Extend the simulation and tune the numbers to section 8.
- Tests: every danger can be solved at every size, the mouth and the book stay secret, both kinds of throw, tournaments with this game in them.
Run npm test, commit, update the build log and the handoff, and stop.
```

### Phase 3: The real screens and sounds
**Done when:** a full game with the real art and sounds plays in the browser from the lobby to every ending, and it's in the game list for everybody.

```
Phase 3 of Ugga Ugga. Read docs/HANDOFF.md, docs/SPEC-ugga-ugga.md (sections 9 to 12) and docs/BUILD-LOG.md first.
This session is Phase 3 only: the TV and phone screens, the sounds, the awards, and all endings.
- The game list with seven games, on the TV and the host's phone.
- The radio station if the loop is there, otherwise Heavy Boots.
- Secrets stay secret on the TV: what a danger is, the growl's side, the number of hands, the open mouth.
Run npm test, look at one game in the browser, commit, update the build log and the handoff, and stop.
```

### Phase 4: Hosts and radio
**Done when:** the owner has listened and cut lines, and the rest is in the game.

```
Phase 4 of Ugga Ugga: the hosts. Read docs/HANDOFF.md, docs/GAME-HOSTS.md and docs/SPEC-ugga-ugga.md (section 12) first.
Write the script and show it to me before recording anything. Then the audition page, and stop so I can cut lines. Also Lily's welcome with seven games, and the station's DJ.
```

### Phase 5: Polish
**Done when:** the feedback from a real game night is worked in. Together with the polish of the other games.

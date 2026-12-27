# This UFO Will Blow: Build Spec

A co-op mode for the action pack. You've been abducted, and one of you pressed the button that said DO NOT PRESS. Fix the ship together, clear out the machine, start it up, and fly it home.

Lines marked **[default]** are choices the owner can change. All numbers are first guesses until people have tried them. **Build phases**, with one prompt per build session, are the last section.

> **Status, Dec 26, 2026: draft 2. The owner loves the rounds. Phases 1 to 5 are built** (the whole game, in the list for everybody since 0.19.0). Hosts are next. What was chosen while building is in `BUILD-LOG.md`. Different from section 4: about 60% of the hands are enough for the lid, the magnet and the snake, and a dropped magnet costs nothing. Different from section 5: pages only change readers when several people are free at once. Different from sections 2 and 7: the clock numbers, see there.
>
> **Decided by the owner**
> 1. Co-op like Mayday, inspired by the co-op bomb game *Bombanana!*, with aliens and a UFO. We take the spirit only: our own puzzles, art and names.
> 2. Everybody always has an action, and does something for somebody else. Few words.
> 3. The phones and the TV are the tools, like Jackbox.
> 4. **The repair line, all hands, fly it home.** They played a mockup of all three: "awesome! I love them, teamwork and interactive are great".
> 5. **Start the ship, the round where you read to each other.** It comes from their own first spec: "that's not wordy that's communication". So few words means short rules, not silence.
> 6. **The clock carries over between rounds.**
>
> **Turned down:** draft 1, with charades through a puppet on the TV. It was hard to see how you play. **Nothing gets acted out, in any form,** and every round has to be clear in a few seconds.
>
> **Taken from the owner's own first spec** (found after draft 2 was written): round 3 with its pages and its clues on the TV, the DO NOT PRESS button, the vent, the last button on a 3-2-1, the landing in the driveway, and the names of the difficulties. **Left out of it:** the heat meter, because the clock already does that job.
>
> **The mockup** is one HTML file, kept with the owner's helper files outside this repo (`ufo/rounds.html`). It has the look, the feel and working numbers for all four rounds with 2 to 4 people. **Copy from it,** and read this spec for everything it doesn't have: real people, 3 to 10 of them.

---

## 1. Pitch

The clock is running and the ship is in pieces. Hammer a part flat and flick it to whoever has the oven. Hold the lid while somebody reaches in. Read somebody the rule for their wires while somebody else reads you yours. Then everybody gets a rocket, and you find out who can steer.

- **Players:** 3-10. People only.
- **Length:** about 6 to 7 minutes: four rounds of up to 80 seconds, with 10 seconds of rest between them **[default]**.
- **Feel:** "WHO HAS THE OVEN?" "DON'T LET GO!" "YOUR SIDE! UP! UP!"
- **Win or lose together.** No player scores.

### Why it isn't Mayday or Ugga Ugga again
Those two are about **telling** somebody what you see. Here three of the four rounds have no secrets at all: everybody sees everything on the TV. It's about **handing over, holding on and timing it together.** You yell because you need somebody's hands. Only round 3 has something to tell, and there everybody tells and listens at the same time.

| | Phone | Who you need |
|---|---|---|
| **1. The repair line** | A machine | Whoever has the next one |
| **2. All hands** | A touchpad for your hand on the TV | Whoever is holding the lid |
| **3. Start the ship** | Your part, and a page for somebody else's | Whoever has your page |
| **4. Fly it home** | One big button | The other side of the ship |

## 2. The clock

- **One big clock on the TV,** in every round. At zero the ship blows and the game is over.
- It starts at **90 seconds. Rounds 2 and 3 add 40, the flight adds 55,** so time saved early helps later. The owner: yes, it carries over. (First 75 and 65. In the simulation everybody who survived round 1 then got home with over 100 seconds left. The flight takes 45 seconds however good you are, so it has a number of its own.)
- Mistakes cost seconds, and the TV says what happened, never who: "BURNT! -3".
- The last 15 seconds are red and tick out loud.
- It stands still in the rests, and while a host finishes a joke.

## 3. Round 1: the repair line

Every phone is one machine. Parts travel from phone to phone until they fit in the engine.

**On your phone:** your machine, the part that's on it, the parts waiting beside it, and the other machines along the top. **Do your bit, then flick the part to the next machine.** On the TV it flies across the room.

| Machine | What you do | Gone wrong |
|---|---|---|
| **Hammer** | Tap 3 times | - |
| **Oven** | Hold, let go on green | Too long: burnt, back to a cold lump, -3 s |
| **Drill** | Turn a circle with your thumb, twice | - |
| **Paint** | Wipe until it's covered | - |
| **Engine** | See which part fits, slam it in with a swipe | Wrong part: it bounces back out |
| **Airlock** | Pull the lever down to throw things out | Threw out a good part: it's gone |

- **What a part still needs** is shown on the part, as small icons that get ticked off.
- **First everybody makes the same part.** After three repairs the engine wants different ones, and the TV shows which: flat and hot, hot with holes, painted.
- **Wrong machine:** it bounces back to you with "NOT ME!". No time lost, only yours.
- **Bombs** land on somebody's phone with 9 seconds on them. Get it to the airlock. Too late: -6 s. Bombs can be passed on by anybody.
- **More than 4 parts waiting on one phone:** the oldest falls on the floor, -2 s. So don't just dump everything on one person.
- **Swap:** halfway through, everybody gets a different machine. The parts stay where they are.
- **VENT!** Once or twice, after the swap, steam fills the TV and a big **HOLD** covers a few phones: 2 with 3 or 4 players, 3 with 5 or more. The TV shows who. They all have to hold together for 3 seconds, and their machines stand still meanwhile. Done: **+5 s, the only way to win time back.** Not done within 10 seconds: -8 s. Never while a bomb is out.
- **Done** after enough repairs, shown as lamps on the TV.

**Machines by player count**

| Players | Machines |
|---|---|
| 3 | Hammer, Oven, and one person with Engine + Airlock |
| 4 | Hammer, Oven, Engine, Airlock |
| 5 | + Drill |
| 6 | + Paint |
| 7-10 | + a second Hammer, Oven, Drill, Paint, in that order |

- **At most 6 places to flick to,** so they stay big. If two people have an oven, there's one oven icon, and the part goes to whoever has less waiting.
- **New lumps land** on the phone that has been without work longest. The aim: nobody waits longer than about 5 seconds.
- **Repairs needed:** 6 with 3 or 4 players, 8 with 5 or 6, 10 with 7 or 8, 12 with 9 or 10.

## 4. Round 2: all hands

The TV shows a big open machine and **everybody's hand.** Your arm comes up from the bottom of the screen in your color, with your name on it.

**On your phone:** slide to move your hand, tap to grab, tap again to let go. It works like a laptop's touchpad, so you can keep your eyes on the TV.

**A machine gets jobs, one after the other.** Whatever *you* have to do glows in your color. The jobs give everybody a different part each time.

| Job | What happens |
|---|---|
| **Dead battery** | Two people hold the lid up, somebody grabs the battery and drops it in the bin. The holders get tired: after 6 seconds the lid shakes, and at 8 it slams |
| **New battery** | The other way round. If somebody lets go too early, it lands on fingers: -3 s, and that hand is dizzy for a moment |
| **Snake** | Everybody grabs the tail and pulls the same way. One person can't do it |
| **Wires** | Everybody grabs an end and plugs it in, and the wires cross. The one underneath has to go first |
| **Heavy magnet** | Three people carry it across. Too far apart and it drops |

- **Lids really do slam on anybody.** It says "OUCH!", the hand sulks, and everybody laughs. No names on the clock.
- **Holding on is work:** a holder has to follow the handle a little as the lid sags, or their grip slips. So nobody just parks a thumb.
- **Hands pass through each other.** Bumping would be chaos with ten.

**With more people**

| Players | |
|---|---|
| 3-5 | One machine, everybody on it |
| 6-10 | Two machines side by side, 3 to 5 people each, at the same time. The TV shows who belongs where, and your hand stays on your half |

- **More people than a job needs:** the job gets more handles. The lid has 2 to 4.
- **Every machine has 3 jobs,** and the last one is always the snake. With two machines it's **one long snake through both,** and all ten people pull.
- Whoever finishes their machine first may reach over and help the other one.

## 5. Round 3: start the ship

Everybody has a broken part and **somebody else's page.** The clues are on the TV.

**On your phone:** your part on top, and below it one short rule for another player: "BEN'S LEVER. Left light dark? Lever DOWN. Not dark? UP." You read it to Ben, Ana reads you yours, and everybody keeps looking up at the TV.

- **Pages go around in a circle:** A has B's, B has C's, the last one has A's. So nobody is ever left out, and the person you help isn't the one who helps you. **A new circle for every new part**, so you talk to more people **[default]**.
- **Your part says who has your page,** and the page says whose it is.
- **The clue board on the TV:** three lights (dark, on or blinking), three signs in a row, and the ship's number, like UFO-4.

| Part | What you do | A rule on somebody else's page |
|---|---|---|
| **Wires** | Cut one of four | "Middle light blinking? Cut RED. If not, cut the bottom one." |
| **Dial** | Turn it, then SET | "Ship's number, plus one for every dark light." |
| **Signs** | Tap three of four in order | "Tap the signs from the TV, RIGHT to LEFT." |
| **Lever** | Up or down | "Left light dark? Lever DOWN. Not dark? UP." |

- **Rules are 12 words at most,** and can be said in one breath. 4 to 6 of each kind, in a data file. No rule needs you to remember anything.
- **Fixed one? A new one comes** within a second or two, until the ship has had enough. So nobody finishes early and has to wait.
- **Wrong:** -5 s, and you may try again.
- **Halfway through, a light on the TV changes,** with a clunk and a banner. A rule that was just read out may now have another answer. Only the lights, only once on Cadet and Captain, three times on Commander.
- **Repairs needed:** 2 for every player, at least 8.
- **Every rule has exactly one right answer** for what the TV shows. It's checked at the moment you act, with 0.7 s of mercy after a change.
- **Banners never cover the clue board.**
- **If it's too loud with 8 or more,** try giving half the group a break: with 8 to 10, only 6 parts are open at once, and the others hold a lever that keeps the lights on **[only if people need it]**.

## 6. Round 4: fly it home

The ship hangs from its rockets. **Hold your button and your side goes up. Let go and it sinks.** Fly through the gaps in the rocks, and keep it level.

- **Hitting a rock:** -3 s, everything shakes, and there's a hole in the ship.
- **Two rockets** with 3 to 5 players. **Four** with 6 or more: two on each side, and each gives half the lift. If only one of you holds, that side sinks slowly.
- **Everybody else is crew,** and that's a real job:
  - **Cannon:** some rocks in the gap glow. Your cannon swings back and forth on the TV, tap to fire at the right moment.
  - **Holes:** a hole shows up on your phone. Hold your thumb on it for 3 seconds. An open hole costs 1 s every 3 seconds.
- **Three stretches with new seats each time,** so everybody flies at least once, at every size. The TV counts "3, 2, 1, SWAP!" in an empty piece of space, and the ship flies by itself for 2 seconds.
- **8 gaps, then Earth.** The gaps are wide at first and get closer together.

### The landing
Every phone turns into **the big red button** from the start of the game, and this time everybody has to press it. The TV shows a pulsing ring and counts 3, 2, 1. **Everybody presses on "1",** within 0.4 seconds, and the parachute opens. Missed: -4 s and again. After three misses it opens anyway, sideways **[default]**.

One button started it and one button ends it. It takes a few seconds and gives the game a last moment for the whole room.

## 7. Rests and the end

- **Rest:** 10 seconds. The next round in one picture and at most eight words, and your first machine or seat.
- **Home:** the ship lands crookedly in somebody's driveway, and everybody climbs out in their pajamas. So does the cow.
- **Boom:** a big soft one. Everybody floats in their own bubble, waving. Nobody is hurt.

| Stars | |
|---|---|
| 3 | Home with 40 s or more left |
| 2 | 20 s or more |
| 1 | Less than that |
| 0 | Boom |

- **Awards,** light ribbing, no winner, at most five: most parts fixed, most burnt, longest hold, most squashed fingers, best reader, best shot, and "Couldn't wait" for the red button.
- **The host ends it early:** no stars.

**Difficulty**

| | Clock at start / added / flight | Oven green | Lid holds | Gap in the rocks |
|---|---|---|---|---|
| Cadet | 120 / 60 / 75 s | 1.2 s | 11 s | +30% |
| **Captain [default]** | 90 / 40 / 55 s | 0.9 s | 8 s | as in the mockup |
| Commander | 80 / 35 / 50 s | 0.6 s | 6 s | -15% |

**The aim on Captain:** an average crew gets home 65-85% of the time, and **almost nobody blows up in round 1.** Losing the game after one minute is no fun. With a fourth round, the numbers for the clock are even more of a guess: the simulation has to set them.

## 8. Look and sound

- **The lobby:** everybody who joins shows up in the ship in their pajamas, around a big red button with a sign: DO NOT PRESS. When the game starts, one of them presses it. Alarm. The server picks who, and nobody finds out why.
- **The more seconds are gone, the more the ship shakes** on the TV.
- **Take the look from the mockup:** thick black outlines, a cream and mint ship, pajamas in the player colors, the cow in the corner.
- **You're the humans.** In High Moon the players are the aliens. This is the ship they stole the space cow with, and she's still on board.
- **Machines and hands always have a name on them,** never only a color.
- **Bubbles** like "NOT ME!" come from the game itself, when something bounces. The rest of the yelling is up to the people.
- **Sounds:** the TV has the clang, the hiss, the slam and the crunch. A phone only makes its own small ones: a part landing, the oven being ready, a bomb.
- **Accessibility:** nothing depends on color or sound. The oven's green zone is also a mark on the bar. Everything works with one thumb. Drawn motion is calmer for people who ask their device for that.

## 9. Fairness and tech

- **The server owns everything:** parts, machines, hands, the lid, the ship and the clock. Phones send taps, holds and movement.
- **One secret, in round 3:** a page goes only to the phone that reads it out, never to the TV or to the player it's for. A test checks this. The other rounds have no secrets.
- **Hands and the ship are live.** Phones send at most 20 moves a second, the server updates the TV 20 times a second, and the TV smooths it. **Measure this first, with 10 phones,** also in bar mode over cell data.
- **Your own hand** can't wait for the server and come back: the TV shows it as soon as it arrives, and the server only corrects it for lids and handles.
- **The vent and the last button** use the shared clock too, so a slow connection isn't punished. A phone that goes silent never counts against the others.
- **Work on a machine** happens on the phone at once, and the server checks it: 3 taps, long enough in the oven. The oven uses the phone's own times through the shared clock (`server-clock.js`).
- **Holding** stops for a phone that goes silent, as in Mayday.
- **Dropped out:** after 3 seconds their machine goes to somebody else, who then has two. Their waiting parts move along. A handle they held lets go slowly, never with a slam. In round 3 the circle closes without them, and nobody waits for their page. A rocket holds level by itself.
- **Latecomers** join at the next round, up to 10.
- **Down to 2 players** still works: two machines each, one lid holder is enough, two rockets. With 1 left at a rest, the game ends.
- **Pause** freezes everything. After a pause the ship gets 2 seconds of flying by itself.

## 10. How it fits the pack

- **Server mode** `ufo`: `minPlayers: 3`, `maxPlayers: 10`, `bots: false`. Dev rooms get bots.
- **Total Panic:** `crew(room)` gives 2 points a star, `null` if the host ended it. A Quick tournament already draws at most one co-op game. A Full one would have three of eight: watch if that's too many.
- **Team Panic:** a truce, as in the other two.
- **The eighth game:** two rows of four on the TV's game list. The README and the landing page count games too.
- **Lily's welcome:** Ugga Ugga's Phase 4 has a new one that says seven games. Better to leave the number out.
- **Station:** Sugar Rush until there's a loop of its own **[default]**. Name idea: Crop Circle FM.

### Hosts (ideas; script and audition first, see `GAME-HOSTS.md`)
Nobody talks during a round. The intro, the rests and the end carry the story.
- **The ship's computer** (new). Relentlessly polite customer service: "Your explosion is important to us."
- **Dante,** in his jar from High Moon, forgotten in the hold. He can't press anything, and says so.
- **The cow.** She says "moo", and the computer translates, at length.

## 11. Open questions

**Settled by the owner's first spec:** the name stays This UFO Will Blow, and the game ends with everybody pressing together.

**To find out by playing**
- [ ] Do people know what to do without an explanation?
- [ ] Can you find your own hand on the TV with 5 on one machine?
- [ ] Can people hear their own page in round 3, with everybody reading at once? Is that funny or a mess?
- [ ] Does everybody have enough to do in round 4, or is the crew bored?
- [ ] Is it too loud to hear "WHO HAS THE OVEN?" with 8, and does that matter?
- [ ] Is a boom in round 2 too early to be over?

If it turns out too busy, Paint goes first, then the vent, then the holes in round 4.

---

## 12. Build phases (one fresh build session each)

Each round is a small game of its own, so each gets a session, and people can try it right away. Phases 1 to 4 already use the mockup's look.

How every session works:
- **Start:** read `docs/HANDOFF.md`, `docs/BUILD-LOG.md` and this spec, and open the mockup.
- **End:** a dated entry in `docs/BUILD-LOG.md`, `docs/HANDOFF.md` up to date, commit. Don't push.
- Stop when the phase's "done when" is met.
- Keep testing light: `npm test` and one quick look at what changed.

### Phase 1: The repair line
**Done when:** people can play round 1 on real phones with 3 to 10 players, from the lobby to a simple end screen.

```
New mode: This UFO Will Blow (co-op). Read docs/HANDOFF.md, docs/SPEC-ufo.md and docs/BUILD-LOG.md first, and open the mockup named in the spec.
This session is Phase 1 only: the mode, the clock (section 2) and round 1 (section 3). In the game list only in dev mode.
- All six machines, the table by player count, the swap, bombs, the vent, parts that need different things.
- Bots for dev rooms that can work every machine.
- Tests: full rounds at 3, 6 and 10 players, somebody dropping out with parts waiting, every part can always be finished, and nobody waits long for work.
Run npm test, commit, update the build log and the handoff, and stop. Tell the owner how to try it with people.
```

### Phase 2: All hands
**Done when:** round 2 plays on real phones with one machine and with two.

```
Phase 2 of This UFO Will Blow. Read docs/HANDOFF.md, docs/SPEC-ufo.md and docs/BUILD-LOG.md first, and open the mockup. Trying round 1 went like this: <feedback>.
This session is Phase 2 only: round 2 (section 4).
- First the hands: 10 phones moving hands on the TV. Measure the delay before building jobs on top.
- The five jobs, two machines from 6 players, the long snake.
- Tests: every job at 3, 5, 6 and 10 players, a holder dropping out, and a lid slamming.
Run npm test, commit, update the build log and the handoff, and stop.
```

### Phase 3: Start the ship
**Done when:** round 3 plays on real phones with 3 to 10 players.

```
Phase 3 of This UFO Will Blow. Read docs/HANDOFF.md, docs/SPEC-ufo.md and docs/BUILD-LOG.md first, and open the mockup. Trying round 2 went like this: <feedback>.
This session is Phase 3 only: round 3 (section 5).
- The clue board, four kinds of parts, the rules in a data file, pages in a circle, the lights that change.
- Tests: every rule has exactly one right answer on every board, before and after the lights change. No page reaches the TV or the player it's for. Full rounds at 3, 6 and 10 players, and somebody dropping out of the circle.
Run npm test, commit, update the build log and the handoff, and stop.
```

### Phase 4: Fly it home
**Done when:** a whole game plays through all four rounds to both endings.

```
Phase 4 of This UFO Will Blow. Read docs/HANDOFF.md, docs/SPEC-ufo.md and docs/BUILD-LOG.md first, and open the mockup. Trying round 3 went like this: <feedback>.
This session is Phase 4 only: round 4 and the landing (section 6), rests, stars and difficulty (section 7), latecomers and pause (section 9), Total Panic and Team Panic (section 10).
- scripts/sim-ufo.mjs runs the real rules for 3 to 10 players: how often a crew gets home, and in which round they blow up.
Run npm test, commit, update the build log and the handoff, and stop.
```

### Phase 5: The real screens and sounds
**Done when:** it's in the game list for everybody, with the final art, sounds and awards.

```
Phase 5 of This UFO Will Blow. Read docs/HANDOFF.md, docs/SPEC-ufo.md (sections 7, 8 and 10) and docs/BUILD-LOG.md first.
This session is Phase 5 only: the lobby, the final TV and phone screens, the sounds, both endings, the awards, and the game list with eight games.
Run npm test, look at one game in the browser, commit, update the build log and the handoff, and stop.
```

### Phase 6: Hosts and radio
**Done when:** the owner has listened and cut lines, and the rest is in the game.

```
Phase 6 of This UFO Will Blow: the hosts. Read docs/HANDOFF.md, docs/GAME-HOSTS.md and docs/SPEC-ufo.md (section 10) first.
Write the script and show it to me before recording anything. Then the audition page, and stop so I can cut lines.
```

### Phase 7: Polish
**Done when:** the feedback from a real game night is worked in.

# Two new games: the plan

Dec 23, 2026. Last Rocket Out first, then High Moon. One phase per chat, as with the first four games.

| Step | What | Done when |
|---|---|---|
| 1. Last Rocket Out, Phase 1 | Rules on the server, bots, simulator. Not on the menu yet: a fifth card breaks it | Full games with fake players pass, `npm test` passes |
| 2. Last Rocket Out, Phase 2 | Phone, TV, sound. The menu gets room for six games | Playable from the menu |
| 3. High Moon, Phase 1 | Rules on the server, bots, simulator | As in step 1 |
| 4. High Moon, Phase 2 | Phone, TV, sound | Playable from the menu |
| 5. **Human testing, both games** | Keep, change or drop each one | The owner decides |
| 6. Phase 3, polish | Only for games that stay | |

**Both games get built before anyone tests them** (Dec 23). Don't wait for a playtest between steps 2 and 3.

**Why this order:** both games run on the same thing: a hidden wait, a signal shown everywhere at once, and the first tap wins. Last Rocket Out is the simpler one to build that with. High Moon then reuses it. If testing shows the core feels off, fix it once for both.

## Rules for the build
- **Easy to drop.** Not every game may make the final cut (Dec 23). Each game stays in its own files (server mode, client folder, tests) plus its lines in the two game lists. Taking one out never touches another game.
- **The shared part** goes into `server/engine/`: the hidden wait, early taps, waiting for slow wifi and sorting by reaction time. Sewer Slap and Don't Move keep their own code; they work and people have played them.
- **Wait 0.4 s for slow wifi,** not Sewer Slap's 0.25. On the first game night taps arrived up to 0.32 s late.
- **Log like the others** (⏱ lines): reaction times, delays, early taps and how early, how often a rock changed hands.
- **Testing stays light:** `npm test`, the simulator and one look in Chrome per phase. No long browser scripts.
- The specs' original prompts are replaced by the prompts below.

## The menu
Tried with six games: four across pushes the title and the QR code off the screen. Three across fits, with a smaller title and join card and one or two lines per game. It has to look right with four, five and six games, because games may go again. Check the list on a small phone too.

## Prompts

```
Panic Buttons, in this repo. Read docs/HANDOFF.md, docs/PLAN-new-games.md and
docs/SPEC-last-rocket-out.md (the box at the top wins). Build Phase 1 only: the rules on
the server with bots, tests and a simulator. No screens. Update the build log and the
handoff, commit, and stop.
```
For the other phases, change the game and the phase. Phase 2 also reads the game's Phase 1 entry in the build log.

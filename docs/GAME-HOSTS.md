# Game hosts: how we do them

The radio DJs also host the games: an intro, quips about what just happened, a line in the breaks. Don't Move was the first (Dec 24, 2026) and the owner loved it. This is the recipe for the next one.

## What worked
- **Audition before building.** Write too many lines, record them all, and let the owner listen on a page with a Cut button. Only then wire it in.
- **A demo round at the top of that page:** the lines over the game's real sounds. It shows the timing better than any list.
- **Lines that play into the game win.** "You won, and you got caught the most. You weren't racing. You were dating." beats any "Busted." The owner: fewer throwaways, more of the clever ones.
- **A small cast.** One host with a clear character and one or two guests who want something different: Nell enjoys it, Tank is scared, Sebastian flirts. Not every DJ in every game.
- **Running jokes** (Tank keeps giving the robot presents) and short conversations with the punchline last.
- **Quiet is part of it.** Not every moment gets a line, so people look forward to the next one. That's the radio's secret too.

## Writing the lines
- Look at the game first: what does the host see? (The Watchman has one eye, no mouth and arms that don't move. Three jokes came from that.)
- Group them by **moment**, and give each moment that only sometimes happens (a comeback, a mirror save, a tie) its own lines. Those are the ones people talk about.
- The intro has the rules in it: what to do, when to stop, how to win.
- Quips during play: 1 to 2 seconds. Between rounds: up to 7, conversations included.
- No player names, they can't be recorded. Colors can: one line per player color, in the order of `PLAYER_COLORS`.
- No words that sound like an instruction in the game (run, hold, let go). A test checks this for Don't Move.
- Nothing that depends on a number or a setting that can change.

## Steps
1. Lines in `scripts/dj_script.json`, under `games`, by moment.
2. `python3 scripts/render_djs.py --game <id> --out DIR/clips`. 5 minutes, up to 20 when the PC is busy: run it in the background.
3. The demo round: adapt `scripts/host-audition/scene.mjs`, then the page with `scripts/host-audition/build.py`. Publish it as a private artifact.
4. The owner cuts lines. Trim, and add lines for situations that turned up.
5. `python3 scripts/render_djs.py --game <id>`: into the game, with the captions' timing.
6. Wire it in:
   - Server mode: `INTRO` in `phases`, and `hostWaits` with the phases that wait for the last word (`server/engine/host.js`). `roundData` is still empty during the intro: check `onPlayerKicked`.
   - `<game>/host.js`: what a moment is worth. Pure functions, with tests.
   - `<game>/useHost.js`: when to talk.
   - TV: an intro screen, and `<HostCaption>` where it covers nothing.
   - Phones: an intro screen, with "Skip the intro" for the host.
7. `npm test` (`test/host.test.mjs` checks that every line is recorded), and watch one game with bots, with a log of every line and phase.

Don't Move is the example for all of it: `client/src/dontmove/`.

## Rules that must hold
- **Never give away a secret.** Neither by what is said nor by when a line starts or stops. In Don't Move the TV knows of a turn half a second early, so a line only stops when the siren does.
- **Never over a sound people need to hear.**
- **The game waits for a punchline** between rounds, and never during play. The host's Skip cuts the line off.
- **Everything works without sound,** through the captions. "Turn DJs off" turns off the hosts and the intro too.
- **One voice at a time:** the radio DJs wait for the host.

## Next: Hot Wire (a proposal, to check with the owner)
**Cast:** Lefty and The Other Lefty, both retired bomb squad, both "the real one", arguing over how to do this. Maybe Roxy Fuse as the guest, who flirts with the bomb. All three are on Hot Wire's own station, Cold Sweat. Dante stays on the radio.

**The big idea: the bomb interrupts them.** They bicker now and then while the wire is live, and the boom cuts them off in the middle of a word. Nobody can plan that joke, and it's different every time. So the boom must stop the voice at once (`hushHost`), and a few lines should be long and pompous, begging to be cut off.

**Moments:** the boom (first of the game, last life, somebody out), a clutch pass (the wire handed over just before the boom), the same person blown up again, a wire passed straight back, a jam, Sparks, only two left, the winner, a winner on their last life.

**Watch out for**
- The fuse is a secret. Whether they talk may depend on passes and on time since the round began, never on `wire.stage` or anything else about the fuse, or silence becomes a warning.
- Never say who jammed whom, and nothing about a clutch pass before the boom (both are secrets until then, see section 10 of `SPEC-hot-wire.md`).
- The crackle and the pass sound are the game here. Try the voice over them in the demo round first: it may have to be rare, or only in the first part of a round.
- People draw patterns from memory: no numbers, dots or directions in any line while the wire is live.
- Boom is 2.5 s and the break 4 s, so conversations need `hostWaits`.

**After that:** Sewer Slap with Kiki Pop, Mayday with Miles Overdue, Last Rocket Out with Sunny Burns, High Moon with Tank. Only for games that make the final cut.

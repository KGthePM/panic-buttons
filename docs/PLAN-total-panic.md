# Plan: Total Panic and Team Panic

Agreed with the owner on Dec 25, 2026, after a playtest of all six games with three people and some bots: a blast. One step per chat. After each step: tests, build log, handoff, then stop so people can play it.

| Step | What | Done when |
|---|---|---|
| 1. Total Panic | Lineup, points, standings between games, the big winner screen | A whole tournament plays through with people and with bots |
| 2. Team Panic | Teams for a single game and for Total Panic | All three ways to split up work, and everybody can see who is with whom |
| 3. Host lines | The hosts talk about both modes. Script and audition first (`GAME-HOSTS.md`) | The owner has listened and approved |
| 4. Vote | Phones choose the next game | |

## Total Panic (the tournament)
Players join the lobby once and go through several games to one winner: the **Last Button Standing**.

**Decided**
- **Lineup:** Shuffle (random, no repeats) or Host's pick. Vote comes in step 4.
- **Length:** Quick is 3 games, Full is all 6.
- **Skipped when it doesn't fit:** Mayday with bots (`bots: false` in its mode), and any game that can't take the group. Mayday and Sewer Slap take up to 8. Full is then shorter.
- **Points by finishing place,** never by adding up game scores: every game scores differently.
- **The last game counts double.**
- **Mayday:** the whole crew gets the same bonus for a rescue. So it's never the last game.
- **Between games:** standings on the TV, then everyone smashes the button for the next one.
- **Lily's boat** may be a joke in the hosts' lines, never something you need to know. New players don't get the inside jokes.

**To work out while building** (pick a sensible default and tell the owner)
- The points per place, the size of the Mayday bonus, and a tie for first at the end.
- People who come late, leave, or come back; the host ending or skipping a game in the middle.
- Which settings each game uses.

**In the code**
- `resetGame` in `server/engine/Room.js` sets every score to 0 for each game, so the tournament's points need their own place in the room.
- There is no shared list of finishing places yet. Sewer Slap, Don't Move, Last Rocket Out and High Moon have `gameData.winners`, sometimes several; Hot Wire has one `gameData.winner`; Mayday has `outcome` and `stars`. Below the winners, places can come from `score`.
- Between games a phone that is gone for 3 minutes loses its seat (`LOBBY_SEAT_MS`). Its points shouldn't be lost with it.

## Team Panic (teams)
**Decided**
- **Splitting up:** Humans vs Bots, Random, or Captains, who take turns picking on their phones. The host can move anyone afterwards.
- **Works for** a single game and for Total Panic.
- **Team score:** the host picks Average or Sum. Average is the default: with uneven teams, Sum favors the bigger one.
- **Hitting a teammate stays possible.** Nobody wants to, because the team has to win together. The game's job is to make the teams easy to see:
  - Everyone keeps their own color, and gets a team color and a badge on the TV and phones. Never by color alone.
  - Teammates are clearly marked wherever you pick a target, like passing the wire in Hot Wire or zapping in High Moon.
- **Bots go after the other team.**
- **Humans vs Bots** leaves out Mayday.

**To work out while building:** what Mayday means with two teams of people, since everybody is on one ship.

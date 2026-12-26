# Plan: Total Panic and Team Panic

Agreed with the owner on Dec 25, 2026, after a playtest of all six games with three people and some bots: a blast. One step per chat. After each step: tests, build log, handoff, then stop so people can play it.

| Step | What | Done when |
|---|---|---|
| 1. Total Panic (built Dec 25, waiting for people to play it) | Lineup, points, standings between games, the big winner screen | A whole tournament plays through with people and with bots |
| 2. Team Panic (built Dec 25, waiting for people to play it) | Teams for a single game and for Total Panic | All three ways to split up work, and everybody can see who is with whom |
| 3. Host lines (built Dec 25) | The hosts talk about both modes. Script and audition first (`GAME-HOSTS.md`) | The owner has listened and approved |
| 4. Vote | Phones choose the next game | |

## Total Panic (the tournament)
Players join the lobby once and go through several games to one winner, who is **Panic Proof**. (First called the Last Button Standing; the owner changed it on Dec 25: it's about being brave, not about buttons.)

**Decided**
- **Lineup:** Shuffle (random, no repeats) or Host's pick. Vote comes in step 4.
- **Length:** Quick is 3 games, Full is all 6.
- **Skipped when it doesn't fit:** Mayday with bots (`bots: false` in its mode), and any game that can't take the group. Mayday and Sewer Slap take up to 8. Full is then shorter.
- **Points by finishing place,** never by adding up game scores: every game scores differently.
- **The last game counts double.**
- **Mayday:** the whole crew gets the same bonus for a rescue. So it's never the last game.
- **Between games:** standings on the TV, then everyone smashes the button for the next one.
- **Lily's boat** may be a joke in the hosts' lines, never something you need to know. New players don't get the inside jokes.

**Worked out while building** (defaults, the owner hasn't judged them yet)
- **Points:** 10, 7, 5, 4, 3, 2, and 1 for everybody after that. A tie: both get the points of that place, and the next place is skipped.
- **Mayday:** 2 points a star for the whole crew, nothing for sinking.
- **Level at the end:** most games won, then the better place in the last game. Still level: they share it.
- **Coming late:** you start level with whoever is last. Joined in the middle of a game: no points for that one.
- **Leaving:** your points wait for you. The same phone or the same name gets them back.
- **The host ends a game early:** the places count as they are. If nobody had scored yet there are no points, and the host can play it again.
- **"Swap this game"** in the lobby takes another one. With none left the tournament gets shorter, but it never loses its last game.
- **Settings:** whatever the host last set for each game, and they can still change them in its lobby.
- **A shuffled lineup is a surprise:** you only see the next game.
- **Host's pick** is made up front, in order. If Mayday would be last, it moves one earlier.

**In the code**
- **Rules:** `server/engine/total.js`. The room moves it along (`openTotal` to `swapTotal` in `Room.js`), with three phases between games: `TOTAL`, `STANDINGS`, `CHAMPION`.
- **Screens:** `client/src/total/`. The ten characters are in `figures.jsx`, one for each player color, and their poses in `figures.css`. All phases between games are listed in `client/src/phases.js`.
- **Phones and TV get it as `st.tour`:** the word "total" is a secret the Hot Wire test looks for.
- **A new game** needs nothing if it sets `gameData.winners` and scores. Otherwise it has `places(room)`, or `crew(room)` when everybody wins or loses together.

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

**Worked out while building** (defaults, the owner hasn't judged them yet)
- **Names:** Team Scream (pink cape, round badge with a screaming face) and Team Sweat (blue cape, square badge with a drop). With Humans vs Bots: Team Human (heart) and Team Bot (robot).
- **Mayday is a truce:** one ship, so everybody plays together and the teams are back for the next game. A Total Panic with teams leaves it out.
- **Hot Wire counts lives,** every other game counts points. Average: per person. Games for the last one standing (Hot Wire, High Moon, Last Rocket Out) stop as soon as only one team is left. Sewer Slap has no sudden death with teams.
- **Total Panic with teams:** points by place as before, plus 5 for everybody on the team that wins a game (10 in the last one). The best team is Panic Proof, and the other one faints.
- **Teams stay on** from game to game until the host taps "No teams".
- **Coming late:** you join the smaller team, or your own kind with Humans vs Bots. In Total Panic you start at your team's average, or at 0 with Sum. Coming back: your old team.
- **A game's own hosts skip their last line** in a team game: it would name one winner. Lily and Ruby have that one.

**In the code**
- **Rules:** `server/engine/teams.js`. The phase is `TEAMS`, phones and TV get it as `st.teams`. Who somebody may go after: `room.foes(id, ids)`. Is one team left: `room.oneTeam(ids)`.
- **Screens:** `client/src/teams/`. Names, colors and badges are in `teams.jsx`; put `<TeamBadge>` next to every name, and mark `isMate` where you pick a target.
- **A new game** needs nothing on the server if it counts points. Otherwise it has `teamCounts(room, id)`, or `crew` for a truce.

# Plan: a downloadable app

Agreed Dec 31, 2026: Electron, downloaded from GitHub Releases. The full game first, a lite version later. **Phases 1 and 2 are built (Dec 31). All three builds start and close cleanly on GitHub's computers. Next: a real Windows computer and a real Mac.**

## Decided
- **Lite is the same Electron app with smaller audio.** One app, two audio sets. (The other idea, a small program without Electron that opens the normal browser, would be about 100 to 120 MB. Not chosen.)
- **The Git install keeps working** as it does now.

## Sizes (measured Dec 31, version 0.24.0)

| Part | Now | Lite |
|---|---|---|
| FM music, 9 tracks | 38 MB | about 20 MB at 96 kbps |
| AM songs, 6 | 22 MB | left out |
| Host lines, 1,176 | 48 MB | about 36 MB at 48 kbps |
| DJ lines, 175 | 13 MB | about 10 MB at 48 kbps |
| The rest of the pages | about 1 MB | about 1 MB |
| Electron 45.8.3, zipped | 121 to 159 MB | the same |
| **Download, estimated** | **240 to 280 MB** | **190 to 225 MB** |

The first real build, the Linux `.deb`, is **218 MB**. So the estimates are on the high side, at least for Linux.

The voice numbers for lite come from a sample of 58 host lines. Nobody has listened to the smaller files yet. Electron alone is over 120 MB, so lite can't go below that.

## Phase 1: the app on this computer
- [x] A `desktop/` folder, with its own `package.json` so Git players never download Electron: start the server, wait for `/api/status`, open `/tv` in a window.
- [x] The server runs in its own process (`utilityProcess`), so the window can't slow it down.
- [x] Quitting asks the server to stop and waits for it, so bar mode's tunnel and the camping wifi close. Signals aren't enough on Windows.
- [x] Let the app tell the server where the built pages are. `server/` never imports Electron.
- [x] Sound without a click, the screen stays awake, one copy at a time, links open in the normal browser.
- [x] Clear messages when port 3003 is taken or there is no network.
- [x] A `full` or `lite` build setting, and one list of which audio goes in each. Only `full` gets built for now.
- [x] An icon.

**To build it:** `cd desktop && npm ci && npm run dist` (needs Node 22.12 or newer). The result is in `desktop/out/`. **To test it:** `xvfb-run -a node test/qa-desktop.mjs`.

**Still to do:** install the `.deb` and play a game with real phones. The owner does that later (Dec 31).

**Done when** a packaged build plays a whole game on Linux with real phones, and leaves nothing running afterwards.

## Phase 2: GitHub Releases
**Built and pushed Dec 31. The first test build passed on all three:** Windows 233 MB, Mac 237 MB, Linux 219 MB. The draft release itself hasn't run yet, that needs a tag.
- [x] `.github/workflows/app.yml`: a tag like `v0.24.0` runs the tests, builds all three and puts them in one **draft** release with that version's changelog lines. It stops if the tag isn't the version in `package.json`. Started by hand it only builds, and the files are on the run's page for a week.
- [x] Every build is installed, started and closed on GitHub's own computers (`desktop/smoke.mjs`): `/api/status`, the TV page, a room, the music, and nothing left running, a stand-in for the tunnel included.
- [x] The app says when a new version is out, on the game list only. `findRelease` in `scripts/updates.mjs` looks at the latest published release, for a file of the same system and edition.
- [x] The files have the same name in every release, so the links never change: `releases/latest/download/Panic-Buttons-Windows.exe`, `-Mac-Apple.dmg`, `-Linux.deb`. Lite: `Panic-Buttons-Lite-Windows.exe` and so on.
- [x] A build stops when there's a home folder or an email address in it (`desktop/private.mjs`).
- [x] `CREDITS.md`, also inside the app: some of the voices require it.
- [x] README on the branch `readme-downloads`, landing page on the branch `downloads` of its own repo. **Both wait for the first published release,** because their links don't work before that.
- [x] Push, run it by hand, and look at the three builds.
- [ ] The checklist below, on a real Windows computer and a real Mac.
- [ ] Settle the rights (below), then tag and publish.

### How to release
1. **Test builds:** push `main`, then on GitHub: Actions, App, Run workflow. A push without a new version number bothers nobody.
2. **The first release can be `v0.24.0`,** the version that's on `main` already. Then Git players aren't offered an update with nothing new in it.
3. **Tag:** `git tag v0.24.0 && git push origin v0.24.0`. Try the files in the draft, then publish it by hand. Leave "pre-release" off: the links and the notice skip those.
4. **After publishing:** merge and push `readme-downloads`, then `downloads` in the landing repo (that goes live).
5. **Later versions:** tag and publish first, push the new number on `main` after that, or together.

### Mac without paid signing
- Apple chips refuse an app without any signature. electron-builder 26 only makes its own ("ad hoc") when told to: `identity: "-"`. With `hardenedRuntime: false`, because that would refuse to load Electron next to such a signature.
- electron-builder's page says such an app only runs on the computer that built it. In practice others should be able to allow it by hand, **but only a real Mac with a downloaded file can prove it.**
- Allowing it: System Settings, Privacy & Security, Open Anyway. Control-click and Open is gone since macOS 15.
- "Damaged" instead of "can't check" means the signature is broken. Then it's our bug.

### Checklist for a real computer
Use a **downloaded** file, not one from a USB stick: only downloads get the warnings.
- [ ] **Windows:** install it. Do the README's steps match what you see?
- [ ] The firewall question: click Allow. Write down what it says, and whether it asks for an administrator. Without administrator rights Windows blocks it, whatever you click.
- [ ] Is the wifi Public or Private (Settings, Network & internet)? Windows makes new ones Public. **Does a phone get in on Public?** Then switch to Private and try again.
- [ ] Two phones, one iPhone and one Android if possible. Scan, join, play a whole Hot Wire. Is there sound without a click?
- [ ] Close the window. Is "Panic Buttons" gone from Task Manager?
- [ ] Click Cancel at the firewall once, on purpose. How do people get out of that? (Windows Security, Firewall, Allow an app.)
- [ ] **Mac:** open the `.dmg`, drag it to Applications, open it. Does it say "can't check" or "damaged"? Does Open Anyway work?
- [ ] Play once with the Mac's firewall off and once with it on (System Settings, Network, Firewall). With it on, does it ask, and does a phone get in after Allow?
- [ ] Close the window. Is it gone from Activity Monitor?
- [ ] **All:** wifi off, start it. No message about updates, and no error.

## Phase 3: lite
- [ ] Make the smaller audio in the build, from the same originals. Don't keep a second set in Git.
- [ ] Listen to it on a TV before choosing the final quality.
- [ ] Leave out the AM songs, and hide AM on the TV and on the phones. A missing file plays silence today.
- [ ] Check that the loops still loop cleanly.

## Still open
1. **The music.** The owner has to say which tool made the six AM songs, on which plan, and where the nine FM loops come from. In a release only when those terms allow it.
   - **Suno:** made on the free plan, Suno owns them and only personal, non-commercial use is allowed. Made while on a paid plan, the owner owns them.
   - **Udio:** downloads have been restricted since its deal with Universal (Oct 2025). Its terms page couldn't be read. Check it first.
   - **ElevenLabs:** needs a paid plan to download, and a free game like this seems fine.
   - **Google:** doesn't claim what you make.
2. **Two voices.** Slippery Pete ("jean") comes from the EARS dataset, for **non-commercial use only**. Fine in a free game with credit, not in a paid pack. Udo ("juergen") has no license written down anywhere. The others are free to use, with credit.
3. **A license for the repo.** Without one, people may look at the code on GitHub but have no permission to change or share it. Suggested: an open license for the code, and "all rights reserved" for the characters, voices and music, because those can't all be given away.
4. **Intel Macs:** no download. They can use Git.
5. **Bar mode** still needs cloudflared installed separately.
6. **What Lite is:** the landing page says "without the music", this plan says smaller music without the AM songs. Make them the same in Phase 3.

# Plan: a downloadable app

Agreed Dec 31, 2026: Electron, downloaded from GitHub Releases. The full game first, a lite version later. **Phase 1 is built (Dec 31), and waits for a try with real phones.**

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

**Still to do before Phase 2:** install the `.deb` and play a game with real phones.

**Done when** a packaged build plays a whole game on Linux with real phones, and leaves nothing running afterwards.

## Phase 2: GitHub Releases
- [ ] A version tag starts the builds on GitHub Actions. They land in a draft release: try it, then publish by hand.
- [ ] Windows: an installer. Mac: a `.dmg` for Apple chips (Intel is open). Linux: a `.deb` first, because Electron AppImages can fail on Ubuntu 24.04.
- [ ] The app says when a new version is out and links to it. It checks Releases, not `main` like the launcher: `main` gets its new number before the builds exist. It links to the same edition, full or lite.
- [ ] README and landing page: download buttons, and what to do about the security warnings.
- [ ] No names, emails or home folders in the builds.
- [ ] Try it on a real Windows computer and a real Mac, above all the firewall: can phones get in?

## Phase 3: lite
- [ ] Make the smaller audio in the build, from the same originals. Don't keep a second set in Git.
- [ ] Listen to it on a TV before choosing the final quality.
- [ ] Leave out the AM songs, and hide AM on the TV and on the phones. A missing file plays silence today.
- [ ] Check that the loops still loop cleanly.

## Still open
1. **Unsigned at first?** Windows and Mac warn about unsigned apps. Suggested: yes, with clear instructions. Apple signing is $99 a year.
2. **A Windows computer to test on?** If there is none, call that version a beta.
3. **Rights:** the repo has no license file, and the terms for the AI songs and the voices need a check before the first release.
4. **Bar mode** still needs cloudflared installed separately.

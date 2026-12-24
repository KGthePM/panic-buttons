#!/usr/bin/env python3
"""The audition page: every line of a game's hosts, with Cut buttons and a list to copy.

  python3 scripts/render_djs.py --game hot-wire --out DIR/clips
  python3 scripts/host-audition/build.py DIR --game hot-wire --title "The Leftys host Hot Wire" --host Lefty --intro "Who they are, in one line."

Writes DIR/index.html and DIR/clips.js. A DIR/scene.mp3 (scene.mjs) becomes the demo
round at the top. Publish those files as a private artifact, or open index.html.
A DIR/when.json { moment: "when it plays" } puts a line under each heading.
--host: whose name is left out when they speak alone.
"""
import argparse
import base64
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("dir", type=Path)
for name in ("game", "title", "host", "intro"):
    ap.add_argument(f"--{name}", required=True)
ap.add_argument("--demotitle", default="One round, start to finish")
ap.add_argument("--demo", default="The game's real sounds, at TV volume.")
args = ap.parse_args()


def seconds(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                                capture_output=True, text=True, check=True).stdout)


moments = json.loads((HERE.parent / "dj_script.json").read_text())["games"][args.game]
when = json.loads((args.dir / "when.json").read_text()) if (args.dir / "when.json").exists() else {}
groups, clips = [], {}
for moment, lines in moments.items():
    group = {"id": moment, "title": moment.replace("-", " ").capitalize(), "when": when.get(moment, ""), "lines": []}
    for n, line in enumerate(lines, 1):
        mp3 = args.dir / "clips" / f"{args.game}-{moment}-{n}.mp3"
        clips[f"{moment}-{n}"] = base64.b64encode(mp3.read_bytes()).decode()
        group["lines"].append({"id": f"{moment}-{n}", "s": seconds(mp3), "turns": [t.split(": ", 1) for t in ([line] if isinstance(line, str) else line)]})
    groups.append(group)
html = (HERE / "page.html").read_text()
for key in ("game", "title", "host", "intro", "demo", "demotitle"):
    html = html.replace("{{" + key.upper() + "}}", getattr(args, key))
if not (args.dir / "scene.mp3").exists():
    html = re.sub(r"<!--DEMO-->.*?<!--/DEMO-->", "", html, flags=re.S)
(args.dir / "index.html").write_text(html.replace("/*DATA*/", json.dumps(groups, ensure_ascii=False)))
(args.dir / "clips.js").write_text("const CLIPS=" + json.dumps(clips) + ";\n")
print(f"{len(clips)} lines, {sum(len(l['turns']) > 1 for g in groups for l in g['lines'])} of them conversations")
